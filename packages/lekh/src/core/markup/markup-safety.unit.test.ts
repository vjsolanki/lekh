import { describe, expect, it } from "vitest";

import {
  SAFE_LINKS,
  SCRIPTABLE_LINKS,
  UNSAFE_DECLARATIONS,
} from "../../testing/attacks";
import {
  classSafe,
  decodeEntities,
  escapeAttribute,
  escapeText,
  escapeWrittenAttribute,
  isSafeDeclaration,
  isSafeUrl,
  safeUrl,
} from "./markup-safety";

describe("the URL check", () => {
  it.each(SCRIPTABLE_LINKS)("refuses %s", (_, href) => {
    expect(isSafeUrl(decodeEntities(href))).toBe(false);
  });

  it.each(SAFE_LINKS)("allows %s", (href) => {
    expect(isSafeUrl(decodeEntities(href))).toBe(true);
  });

  it("allows a data image only for an image", () => {
    expect(isSafeUrl("data:image/png;base64,AAAA", true)).toBe(true);
    expect(isSafeUrl("data:image/png;base64,AAAA")).toBe(false);
  });

  it("refuses a named entity it cannot decode before the scheme", () => {
    expect(isSafeUrl("javascript&colon;alert(1)")).toBe(false);
    // After the path starts, an entity can no longer be a scheme's colon.
    expect(isSafeUrl("/a&copy;b")).toBe(true);
  });

  it("reads a URL prop's value as text, not markup", () => {
    expect(safeUrl("https://example.com")).toBe("https://example.com");
    expect(safeUrl("vbscript:x")).toBe("");
    expect(safeUrl(42)).toBe("");
  });
});

/** A sender tag put into a decoded link, `at` characters in. */
const spliced = (href: string, at: number): string => {
  const decoded = decodeEntities(href);
  return `${decoded.slice(0, at)}{{ x }}${decoded.slice(at)}`;
};

// ADR-0046: a link holding a sender tag is judged with the tag stepped over.
describe("the URL check, with a sender tag in the link", () => {
  it.each([
    "https://shop.com/?u={{ id }}",
    "{{ url }}",
    "{{ base }}/path?t=1:2",
    "mailto:{{ email }}",
    '{{ first_name | default: "friend" }}',
    "{{ first_name | default: 'friend' }}",
    '{{ url | default: "https://shop.com" }}',
    '{{ n | default: "tel:123" }}',
    '{{ t | date: "%H:%M" }}',
    "{% if a and b %}x{% endif %}",
    "{% if orders > 2 %}VIP{% endif %}",
  ])("allows %s", (href) => {
    expect(isSafeUrl(href)).toBe(true);
  });

  it.each([
    "javascript:{{ x }}",
    "java{{ x }}script:alert(1)",
    "{{ x }}javascript:alert(1)",
    "{{ x }}:alert(1)",
    "ht{{ x }}tps://a",
    "{{ x }}https://a",
    "https{{ x }}://a",
    '{{ url | default: "javascript:alert(1)" }}',
    "{{ url | default: 'JaVaScRiPt:alert(1)' }}",
    '{{ url | default: " java\tscript:alert(1)" }}',
    '{{ url | default: "javascript&colon;alert(1)" }}',
    '{{ url | default: "javascript&#58;alert(1)" }}',
    '{{ a | default: "x" }}{{ b | default: "vbscript:x" }}',
    'https://shop.com/?u={{ id | default: "javascript:x" }}',
  ])("refuses %s", (href) => {
    expect(isSafeUrl(href)).toBe(false);
  });

  it.each(SCRIPTABLE_LINKS)("refuses %s after a tag", (_, href) => {
    expect(isSafeUrl(`{{ x }}${decodeEntities(href)}`)).toBe(false);
  });

  it.each(SCRIPTABLE_LINKS)("refuses %s before a tag", (_, href) => {
    expect(isSafeUrl(`${decodeEntities(href)}{{ x }}`)).toBe(false);
  });

  it.each(SCRIPTABLE_LINKS)(
    "refuses %s with a tag in its scheme",
    (_, href) => {
      expect(isSafeUrl(spliced(href, 1))).toBe(false);
      expect(isSafeUrl(spliced(href, 2))).toBe(false);
      expect(isSafeUrl(spliced(href, 4))).toBe(false);
    },
  );

  it.each(SCRIPTABLE_LINKS)("refuses %s as a tag's fallback", (_, href) => {
    const decoded = decodeEntities(href);

    expect(isSafeUrl(`{{ url | default: "${decoded}" }}`)).toBe(false);
    expect(isSafeUrl(`{{ url | default: '${decoded}' }}`)).toBe(false);
    // As markup would hold it too: the sender writes the word into markup.
    expect(isSafeUrl(`{{ url | default: "${href}" }}`)).toBe(false);
    expect(isSafeUrl(`https://a.test/{{ u | default: "${decoded}" }}`)).toBe(
      false,
    );
  });

  it.each(SAFE_LINKS)("allows %s with a tag after it", (href) => {
    expect(isSafeUrl(`${decodeEntities(href)}{{ id }}`)).toBe(true);
  });

  it("judges the rest of a tag after a quote that never closes", () => {
    expect(isSafeUrl('{{ url | default: "javascript:alert(1) }}')).toBe(false);
    expect(isSafeUrl('{{ url | default: "friend }}')).toBe(true);
  });

  it("is not thrown off by a stray or an escaped quote before a fallback", () => {
    expect(isSafeUrl(`{{ user's | default: "javascript:alert(1)" }}`)).toBe(
      false,
    );
    expect(isSafeUrl(String.raw`{{ u | default: "a\"javascript:x" }}`)).toBe(
      false,
    );
  });

  it("reads an opener with no closer as no tag at all", () => {
    expect(isSafeUrl("javascript:alert(1){{ x")).toBe(false);
    expect(isSafeUrl('{{ first_name | default: "friend"')).toBe(false);
    expect(isSafeUrl("https://shop.com/?u={{ id")).toBe(true);
  });

  it("keeps the data image allowance outside a tag only", () => {
    expect(isSafeUrl("data:image/png;base64,{{ bytes }}", true)).toBe(true);
    expect(isSafeUrl("data:image/png;base64,{{ bytes }}")).toBe(false);
    expect(isSafeUrl("data:{{ type }}image/png;base64,AAAA", true)).toBe(false);
    expect(isSafeUrl("data:text/html,{{ x }}", true)).toBe(false);
    expect(
      isSafeUrl('{{ src | default: "data:image/png;base64,AAAA" }}', true),
    ).toBe(false);
  });

  const custom = [{ open: "*|", close: "|*" }];

  it("steps over tags in the syntax it is given", () => {
    expect(isSafeUrl('*|ARCHIVE:"x"|*', false, custom)).toBe(true);
    expect(isSafeUrl("https://shop.com/?u=*|ID|*", false, custom)).toBe(true);
    expect(isSafeUrl("*|X|*javascript:alert(1)", false, custom)).toBe(false);
    expect(isSafeUrl("java*|X|*script:alert(1)", false, custom)).toBe(false);
    expect(isSafeUrl('*|URL:"javascript:alert(1)"|*', false, custom)).toBe(
      false,
    );
  });

  it("reads a tag of another syntax as plain text", () => {
    expect(isSafeUrl('*|ARCHIVE:"x"|*')).toBe(false);
    expect(isSafeUrl('{{ a | default: "friend" }}', false, custom)).toBe(false);
  });

  it("judges a URL prop with the syntax it is given", () => {
    expect(safeUrl('*|ARCHIVE:"x"|*', custom)).toBe('*|ARCHIVE:"x"|*');
    expect(safeUrl('*|ARCHIVE:"x"|*')).toBe("");
  });

  it("leaves a URL in CSS on the rule for a link with no tag", () => {
    expect(
      isSafeDeclaration("background", "url({{ a | default: 'b:c' }})"),
    ).toBe(false);
  });
});

describe("the entity decoder", () => {
  it.each([
    ["a named entity", "a &amp; b", "a & b"],
    ["a named entity in capitals", "&AMP;", "&"],
    ["a decimal entity", "&#106;", "j"],
    ["a hex entity", "&#x6A;", "j"],
    ["a decimal entity without its semicolon", "&#106x", "jx"],
    ["a hex entity without its semicolon", "&#x09script", "\tscript"],
  ])("decodes %s", (_, written, decoded) => {
    expect(decodeEntities(written)).toBe(decoded);
  });

  it.each([
    ["a named entity it does not know", "&copy;"],
    ["a named entity without its semicolon", "&amp"],
    ["a code point of nothing", "&#0;"],
    ["a code point past the last", "&#x110000;"],
  ])("leaves %s as written", (_, written) => {
    expect(decodeEntities(written)).toBe(written);
  });
});

describe("escaping", () => {
  it("escapes text so it reads as words", () => {
    expect(escapeText('a & <b> "c"')).toBe('a &amp; &lt;b&gt; "c"');
  });

  it("escapes all four characters in an attribute", () => {
    expect(escapeAttribute('a & <b> "c"')).toBe(
      "a &amp; &lt;b&gt; &quot;c&quot;",
    );
  });

  it("escapes a written attribute and keeps its entities as written", () => {
    expect(escapeWrittenAttribute('&copy; & <b> "c" &#106 &amp')).toBe(
      "&copy; &amp; &lt;b&gt; &quot;c&quot; &#106 &amp",
    );
  });

  it("leaves a written attribute that is already escaped alone", () => {
    const once = escapeWrittenAttribute('a & <b> "c"');
    expect(escapeWrittenAttribute(once)).toBe(once);
  });
});

describe("the CSS declaration check", () => {
  it.each(UNSAFE_DECLARATIONS)("refuses %s", (_, property, value) => {
    expect(isSafeDeclaration(property, value)).toBe(false);
  });

  it.each([
    ["color", "red"],
    ["font-size", "18px !important"],
    ["font-family", '"Segoe UI", sans-serif'],
    ["background-image", "url('https://x.test/a.png')"],
    ["--brand", "#123456"],
    ["content", '"a;b"'],
    ["colo\\72", "red"],
    ["background-image", 'image-set("a.png" 1x, "https://x.test/b.png" 2x)'],
    ["content", '"Note: this"'],
  ])("allows %s: %s", (property, value) => {
    expect(isSafeDeclaration(property, value)).toBe(true);
  });
});

describe("the class-name check", () => {
  it("leaves a plain id alone", () => {
    expect(classSafe("copy-2")).toBe("copy-2");
  });

  it("escapes what a class cannot carry, one-to-one", () => {
    expect(classSafe("a.b")).toBe("a_2eb");
    expect(classSafe("a_2eb")).toBe("a_5f2eb");
    expect(classSafe("a{b}")).toMatch(/^[\w-]+$/u);
  });
});
