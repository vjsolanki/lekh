import { describe, expect, it } from "vitest";

import {
  DEFAULT_TAG_SYNTAX,
  DiagnosticCode,
  DocumentValidationError,
  findTags,
  renderDocument,
  restoreTags,
  toHtml,
  type Block,
  type EmailDocument,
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

  // ADR-0033 judges a link with its tags stepped over (ADR-0046), so the `:`
  // in a fallback is not read as the end of a scheme.
  it.each(ROWS)("%s as a button's href", (stored, quote) => {
    expect(sent(button({ href: stored }))).toContain(
      `href=${quote}${stored}${quote}`,
    );
  });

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

/** A link, as text or the html Block stores it, whose tag has a fallback. */
const link = (fallback: string): string =>
  `<a href='{{ url | default: "${fallback}" }}'>shop</a>`;

describe("a link in text or in the html Block that holds a Merge Tag", () => {
  it("keeps a rich-text link whose tag falls back to a web link", () => {
    expect(sent(text(link("https://shop.com")))).toContain(
      `<a href='{{ url | default: "https://shop.com" }}'`,
    );
  });

  it("drops a rich-text link whose tag falls back to a script link", () => {
    const out = sent(text(link("javascript:alert(1)")));

    expect(out).not.toContain("javascript:");
    expect(out).not.toContain("{{ url");
    expect(out).toContain("shop");
  });

  it("keeps an html Block link whose tag falls back to a web link", () => {
    expect(sent(html(link("https://shop.com")))).toContain(
      `<a href='{{ url | default: "https://shop.com" }}'>shop</a>`,
    );
  });

  it("drops an html Block link whose tag falls back to a script link", () => {
    const out = sent(html(link("javascript:alert(1)")));

    expect(out).not.toContain("javascript:");
    expect(out).toContain("<a>shop</a>");
  });
});

/** The codes a validated render refuses with, or none when it renders. */
function refusedWith(document: EmailDocument, syntax?: TagSyntax): string[] {
  try {
    renderDocument(document, { definitions, ...(syntax ? { syntax } : {}) });
  } catch (error) {
    if (!(error instanceof DocumentValidationError)) throw error;
    return error.diagnostics.map((diagnostic) => diagnostic.code);
  }
  return [];
}

// ADR-0033: the Diagnostic and the emit path are one check, so a link is
// reported exactly when it is dropped.
describe("the validator and the emit path agree on a link with a tag", () => {
  it.each([
    ['{{ first_name | default: "friend" }}', "'"],
    ["https://shop.com/?u={{ id }}", '"'],
    ["mailto:{{ email }}", '"'],
    ['{{ n | default: "tel:123" }}', "'"],
    ['{{ t | date: "%H:%M" }}', "'"],
  ])("%s is kept, with no Diagnostic", (href, quote) => {
    const document = alone(button({ href }));

    expect(refusedWith(document)).toEqual([]);
    expect(unchecked(document)).toContain(`<a href=${quote}${href}${quote}`);
  });

  it.each([
    "{{ x }}javascript:alert(1)",
    "java{{ x }}script:alert(1)",
    "ht{{ x }}tps://a",
    "{{ x }}:alert(1)",
    "{{ url | default: 'JaVaScRiPt:alert(1)' }}",
  ])("%s is dropped, with a url-unsafe Diagnostic", (href) => {
    const document = alone(button({ href }));

    expect(refusedWith(document)).toEqual([DiagnosticCode.urlUnsafe]);
    const out = unchecked(document);
    expect(out).toContain('<a href=""');
    expect(out).not.toContain("{{");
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

/** Rendered and stringified with one syntax, validation on or off. */
const withSyntax = (
  block: Block,
  syntax: TagSyntax | undefined,
  validate = true,
): string =>
  toHtml(
    renderDocument(alone(block), {
      definitions,
      validate,
      ...(syntax ? { syntax } : {}),
    }),
    { doctype: false, ...(syntax ? { syntax } : {}) },
  );

describe("a link is judged with the sender's own syntax", () => {
  const stored = '*|ARCHIVE:"x"|*';

  it("keeps a button's href that is one of the Consumer's tags", () => {
    expect(withSyntax(button({ href: stored }), MAILCHIMP)).toContain(
      `<a href='${stored}'`,
    );
  });

  it("drops the same href when the syntax is not given", () => {
    const document = alone(button({ href: stored }));

    expect(refusedWith(document)).toEqual([DiagnosticCode.urlUnsafe]);
    expect(refusedWith(document, MAILCHIMP)).toEqual([]);
    expect(withSyntax(button({ href: stored }), undefined, false)).toContain(
      '<a href=""',
    );
  });

  it("reads a default tag as plain text under another syntax", () => {
    const document = alone(
      button({ href: '{{ first_name | default: "friend" }}' }),
    );

    expect(refusedWith(document, MAILCHIMP)).toEqual([
      DiagnosticCode.urlUnsafe,
    ]);
  });

  it("still drops a script link beside one of the Consumer's tags", () => {
    const document = alone(button({ href: "*|X|*javascript:alert(1)" }));

    expect(refusedWith(document, MAILCHIMP)).toEqual([
      DiagnosticCode.urlUnsafe,
    ]);
  });

  it("judges a link in text and in the html Block with it too", () => {
    const written = `<a href='${stored}'>shop</a>`;

    for (const block of [text, html]) {
      expect(withSyntax(block(written), MAILCHIMP)).toContain(
        `<a href='${stored}'`,
      );
      expect(withSyntax(block(written), undefined)).not.toContain("ARCHIVE");
    }
  });
});
