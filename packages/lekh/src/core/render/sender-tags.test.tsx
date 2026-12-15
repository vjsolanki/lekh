import { describe, expect, it } from "vitest";

import {
  DEFAULT_TAG_SYNTAX,
  findTags,
  renderDocument,
  restoreTags,
  toHtml,
  type Block,
  type TagSyntax,
} from "../../index";
import { SCRIPTABLE_LINKS } from "../../testing/attacks";
import { alone, definitions, markup, unchecked } from "../../testing/preset";

// #1 and ADR-0046: a Merge Tag reaches the markup as the sender reads it.
//
// Every check here is on the raw string. A DOM parser decodes entities, so it
// would show a tag as stored whether or not it was escaped on the way out.

/** The five stored values of #1, and the quote an attribute holding one needs. */
const ROWS: readonly (readonly [stored: string, quote: string])[] = [
  ["{{ first_name }}", '"'],
  ["{% if a and b %}x{% endif %}", '"'],
  ['{{ first_name | default: "friend" }}', "'"],
  ["{{ first_name | default: 'friend' }}", '"'],
  ["{% if orders > 2 %}VIP{% endif %}", '"'],
];

/** A stored value ADR-0033 reads a scheme in: a `:` before any `/`, `?`, `#`. */
const SCHEME_LIKE = /^[^/?#]*:/u;

const text = (content: string): Block => ({
  id: "subject",
  type: "text",
  props: { content },
});

const heading = (content: string): Block => ({
  id: "subject",
  type: "heading",
  props: { content },
});

const button = (props: Record<string, unknown>): Block => ({
  id: "subject",
  type: "button",
  props: { label: "Go", href: "https://example.com", ...props },
});

const image = (alt: string): Block => ({
  id: "subject",
  type: "image",
  props: {
    asset: { src: "https://example.com/a.png", width: 800, height: 600, alt },
  },
});

const html = (value: string): Block => ({
  id: "subject",
  type: "html",
  props: { html: value },
});

const sent = (block: Block): string => markup(alone(block));

describe("a Merge Tag comes out as stored", () => {
  it.each(ROWS)("%s in a text Block's content", (stored) => {
    expect(sent(text(`Hi ${stored}!`))).toContain(`Hi ${stored}!`);
  });

  it.each(ROWS)("%s in a heading's content", (stored) => {
    expect(sent(heading(`Hi ${stored}!`))).toContain(`Hi ${stored}!`);
  });

  it.each(ROWS)("%s in a button's label", (stored) => {
    expect(sent(button({ label: `Hi ${stored}!` }))).toContain(`Hi ${stored}!`);
  });

  it.each(ROWS.filter(([stored]) => !SCHEME_LIKE.test(stored)))(
    "%s as a button's href",
    (stored, quote) => {
      expect(sent(button({ href: stored }))).toContain(
        `href=${quote}${stored}${quote}`,
      );
    },
  );

  // Not `restoreTags`: the link never reaches the markup. ADR-0033 reads
  // whatever comes before the first `:` as a scheme when no `/`, `?` or `#`
  // comes first, so `{{ first_name | default` is a scheme off the allowlist
  // and the href is dropped, with a `url-unsafe` error. Letting it through
  // needs a decision, not a fix: the render path is not told the sender's
  // syntax, and a tag's fallback can itself be a `javascript:` link (pinned
  // below as dropped).
  it.todo(`{{ first_name | default: "friend" }} as a button's href`);
  it.todo(`{{ first_name | default: 'friend' }} as a button's href`);

  it.each(ROWS)("%s inside a button's href", (stored, quote) => {
    const href = `https://example.com/?name=${stored}`;

    expect(sent(button({ href }))).toContain(`href=${quote}${href}${quote}`);
  });

  it.each(ROWS)("%s in an image's alt text", (stored, quote) => {
    expect(sent(image(`Hi ${stored}!`))).toContain(
      `alt=${quote}Hi ${stored}!${quote}`,
    );
  });

  // The html Block keeps the Author's markup (ADR-0028), so a tag in it was
  // fine before ADR-0046. Pinned so the pass over the final HTML keeps it so.
  it.each(ROWS)("%s in the html Block", (stored) => {
    expect(sent(html(`<p>Hi ${stored}!</p>`))).toContain(
      `<p>Hi ${stored}!</p>`,
    );
  });
});

describe("an attack beside a Merge Tag stays inert", () => {
  it("keeps a script beside a tag in a button's label escaped", () => {
    const out = sent(
      button({ label: '<script>alert(1)</script>{{ a | default: "x" }}' }),
    );

    expect(out).not.toContain("<script");
    expect(out).toContain(
      '&lt;script&gt;alert(1)&lt;/script&gt;{{ a | default: "x" }}',
    );
  });

  it("keeps a script beside a tag out of text and a heading", () => {
    for (const block of [text, heading]) {
      const out = sent(
        block('<script>alert(1)</script>{{ a | default: "x" }}'),
      );

      expect(out).not.toContain("<script");
      expect(out).toContain('{{ a | default: "x" }}');
    }
  });

  it("keeps a quote beside a tag in alt text inside its attribute", () => {
    const out = sent(image(`" onerror="alert(1) {{ a | default: "x" }}`));

    expect(out).toContain(
      `alt='&quot; onerror=&quot;alert(1) {{ a | default: "x" }}'`,
    );
  });

  it("keeps an apostrophe beside a tag in alt text inside its attribute", () => {
    const out = sent(image(`' onerror='alert(1) {{ a | default: "x" }}`));

    expect(out).toContain(
      `alt='&#x27; onerror=&#x27;alert(1) {{ a | default: "x" }}'`,
    );
  });

  // ADR-0033 judges a URL prop first. A tag in it does not make it safe.
  //
  // The rows are written as markup would hold them. A prop is text, so a row
  // with an entity in it is not a script link here, and is left out.
  it.each(SCRIPTABLE_LINKS.filter(([, link]) => !link.includes("&")))(
    "still drops %s with a tag after it from a button's href",
    (_, link) => {
      const document = alone(button({ href: `${link}{{ a | default: "x" }}` }));

      expect(() => markup(document)).toThrow(/url-unsafe/u);
      // With validation off the emit path drops the link, tag and all.
      const out = unchecked(document);
      expect(out).toContain('<a href=""');
      expect(out).not.toContain("{{ a");
    },
  );
});

describe("an attack inside a Merge Tag stays inert", () => {
  it("leaves a tag holding an element escaped in a button's label", () => {
    const out = sent(button({ label: "{{ <img src=x onerror=alert(1)> }}" }));

    expect(out).not.toContain("<img src=x");
    expect(out).toContain("{{ &lt;img src=x onerror=alert(1)&gt; }}");
  });

  it("writes no element from a tag holding one in text or a heading", () => {
    for (const block of [text, heading]) {
      const out = sent(block("{{ <img src=x onerror=alert(1)> }}"));

      expect(out).not.toContain("<img");
      expect(out).not.toContain("onerror");
    }
  });

  it("keeps a tag holding a quote in a button's href inside the attribute", () => {
    const out = sent(button({ href: '{{ x" onmouseover="alert(1) }}' }));

    // In a `'`-quoted attribute a `"` is a character like any other.
    expect(out).toContain(`<a href='{{ x" onmouseover="alert(1) }}' style="`);
  });

  it("leaves a tag holding both quotes in a button's href escaped", () => {
    const out = sent(button({ href: `{{ x" onmouseover='alert(1) }}` }));

    expect(out).toContain('href="{{ x&quot; onmouseover=&#x27;alert(1) }}"');
  });

  it("drops a button's href whose tag falls back to a script link", () => {
    const document = alone(
      button({ href: '{{ url | default: "javascript:alert(1)" }}' }),
    );

    expect(() => markup(document)).toThrow(/url-unsafe/u);
    expect(unchecked(document)).not.toContain("javascript:");
  });

  it("leaves a tag holding an element escaped in alt text", () => {
    const out = sent(image('{{ "><script>alert(1)</script> }}'));

    expect(out).not.toContain("<script");
    expect(out).toContain(
      'alt="{{ &quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; }}"',
    );
  });
});

const MAILCHIMP: TagSyntax = [{ open: "*|", close: "|*" }];

const rendered = (block: Block, syntax?: TagSyntax): string =>
  toHtml(renderDocument(alone(block), { definitions }), {
    doctype: false,
    ...(syntax ? { syntax } : {}),
  });

describe("the sender's own syntax", () => {
  it("restores the Consumer's tags and leaves the default ones escaped", () => {
    const out = rendered(
      button({ label: '*|IF:NAME="x"|* {{ a | default: "x" }}' }),
      MAILCHIMP,
    );

    expect(out).toContain('*|IF:NAME="x"|* {{ a | default: &quot;x&quot; }}');
  });

  it("does the same in an attribute", () => {
    expect(
      rendered(image('*|IF:NAME="x"|* {{ a | default: "x" }}'), MAILCHIMP),
    ).toContain(`alt='*|IF:NAME="x"|* {{ a | default: &quot;x&quot; }}'`);
  });

  it("reads the default syntax when given none", () => {
    expect(
      rendered(button({ label: '*|IF:NAME="x"|* {{ a | default: "x" }}' })),
    ).toContain('*|IF:NAME=&quot;x&quot;|* {{ a | default: "x" }}');
  });
});

// A Consumer with their own stringifier runs the pass themselves.
describe("the pass, from the entry point", () => {
  it("puts tags back in a string the Consumer made", () => {
    expect(restoreTags("<p>{{ a | default: &quot;x&quot; }}</p>")).toBe(
      '<p>{{ a | default: "x" }}</p>',
    );
  });

  it("finds tags with the default syntax", () => {
    expect(
      findTags("Hi {{ a }}", DEFAULT_TAG_SYNTAX).map((tag) => tag.inner),
    ).toEqual([" a "]);
  });
});
