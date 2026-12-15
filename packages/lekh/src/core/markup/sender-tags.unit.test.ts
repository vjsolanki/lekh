import { array, assert, constantFrom, property } from "fast-check";
import { parseHTML } from "linkedom";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SAFE_LINKS, SCRIPTABLE_LINKS } from "../../testing/attacks";
import {
  DEFAULT_TAG_SYNTAX,
  findTags,
  restoreTags,
  type TagSyntax,
} from "./sender-tags";

/** A stored value as React writes it in text, in a link and in alt text. */
const inText = (stored: string): string =>
  renderToStaticMarkup(createElement("p", null, stored));
const inHref = (stored: string): string =>
  renderToStaticMarkup(createElement("a", { href: stored }, "go"));
const inAlt = (stored: string): string =>
  renderToStaticMarkup(createElement("img", { alt: stored }));

/** The five rows of #1, and the quote each needs round it in an attribute. */
const ROWS: readonly (readonly [stored: string, quote: string])[] = [
  ["{{ first_name }}", '"'],
  ["{% if a and b %}x{% endif %}", '"'],
  ['{{ first_name | default: "friend" }}', "'"],
  ["{{ first_name | default: 'friend' }}", '"'],
  ["{% if orders > 2 %}VIP{% endif %}", '"'],
];

const MAILCHIMP: TagSyntax = [{ open: "*|", close: "|*" }];

describe("finding tags", () => {
  it.each<readonly [name: string, text: string, found: readonly string[]]>([
    ["a tag", "Hi {{first_name}}!", ["{{first_name}}"]],
    ["both default pairs", "{% if a %}{{ b }}", ["{% if a %}", "{{ b }}"]],
    ["the first closer", "{{ a }} }}", ["{{ a }}"]],
    ["no tag inside a tag", "{{ a {% b }} %}", ["{{ a {% b }}"]],
    ["nothing for an opener never closed", "Hi {{first_name", []],
    ["a tag after an opener never closed", "{{ a {% b %}", ["{% b %}"]],
    ["nothing in plain text", "Hi there", []],
    ["nothing in an empty string", "", []],
  ])("finds %s", (_, text, found) => {
    expect(findTags(text).map((tag) => text.slice(tag.start, tag.end))).toEqual(
      found,
    );
  });

  it("says where a tag is and what it holds", () => {
    expect(findTags("Hi {{ a }}!")).toEqual([
      { start: 3, end: 10, open: "{{", close: "}}", inner: " a " },
    ]);
  });

  it("reads the Consumer's own syntax", () => {
    expect(findTags("Hi *|FNAME|* {{ a }}", MAILCHIMP)).toEqual([
      { start: 3, end: 12, open: "*|", close: "|*", inner: "FNAME" },
    ]);
  });

  it("takes the longer of two openers that start together", () => {
    const syntax: TagSyntax = [
      { open: "{{", close: "}}" },
      { open: "{{{", close: "}}}" },
    ];
    expect(findTags("{{{ a }}} {{ b }}", syntax)).toEqual([
      { start: 0, end: 9, open: "{{{", close: "}}}", inner: " a " },
      { start: 10, end: 17, open: "{{", close: "}}", inner: " b " },
    ]);
  });

  it("stays quick over a long run of openers never closed", () => {
    expect(findTags("{{".repeat(200_000))).toEqual([]);
  });

  it.each<readonly [name: string, syntax: TagSyntax]>([
    ["opener", [{ open: "", close: "}}" }]],
    ["closer", [{ open: "{{", close: "" }]],
  ])("refuses an empty %s", (_, syntax) => {
    expect(() => findTags("a", syntax)).toThrow(/empty/u);
    expect(() => restoreTags("a", syntax)).toThrow(/empty/u);
  });

  it("defaults to the two pairs most senders read", () => {
    expect(DEFAULT_TAG_SYNTAX).toEqual([
      { open: "{{", close: "}}" },
      { open: "{%", close: "%}" },
    ]);
  });
});

describe("the five rows of #1", () => {
  it.each(ROWS)("%s comes back in text", (stored) => {
    expect(restoreTags(inText(stored))).toBe(`<p>${stored}</p>`);
  });

  it.each(ROWS)("%s comes back in a link", (stored, quote) => {
    expect(restoreTags(inHref(stored))).toBe(
      `<a href=${quote}${stored}${quote}>go</a>`,
    );
  });

  it.each(ROWS)("%s comes back in alt text", (stored, quote) => {
    expect(restoreTags(inAlt(stored))).toBe(
      `<img alt=${quote}${stored}${quote}/>`,
    );
  });
});

describe("putting tags back in text", () => {
  it.each([
    [
      "a less-than that starts nothing",
      "<p>{% if orders &lt; 2 %}few{% endif %}</p>",
      "<p>{% if orders < 2 %}few{% endif %}</p>",
    ],
    [
      "an ampersand",
      "<p>{% if a &amp;&amp; b %}</p>",
      "<p>{% if a && b %}</p>",
    ],
    [
      "a numeric entity",
      "<p>{{ a | default: &#39;x&#39; }}</p>",
      "<p>{{ a | default: 'x' }}</p>",
    ],
    [
      "two tags and the words between them",
      "<p>{{ a | d: &quot;x&quot; }} &amp; {{ b | d: &quot;y&quot; }}</p>",
      '<p>{{ a | d: "x" }} &amp; {{ b | d: "y" }}</p>',
    ],
    [
      "the Consumer's own syntax",
      "<p>*|IF:A &gt; 2|* {{ b &gt; 2 }}</p>",
      "<p>*|IF:A > 2|* {{ b &gt; 2 }}</p>",
    ],
  ])("restores %s", (_, html, restored) => {
    const syntax = html.includes("*|") ? MAILCHIMP : undefined;
    expect(restoreTags(html, syntax)).toBe(restored);
  });

  it.each([
    [
      "a tag holding an element",
      "<p>{{ &lt;img src=x onerror=alert(1)&gt; }}</p>",
    ],
    ["a tag holding an end tag", "<p>{{ a &lt;/p&gt; }}</p>"],
    ["a tag holding a comment", "<p>{{ a &lt;!-- }}</p>"],
    ["a tag holding a processing instruction", "<p>{{ &lt;?x }}</p>"],
    [
      "a tag whose less-than meets a letter in its closer",
      "<p>[[ a &lt;b]</p>",
    ],
    ["an opener never closed", "<p>Hi {{first_name &quot;a&quot;</p>"],
    ["a tag cut in two by an element", "<p>{{ a &gt; <b>b</b> }}</p>"],
    ["text beside a tag", "<p>&lt;script&gt;alert(1)&lt;/script&gt;{{a}}</p>"],
    ["text between two tags", "<p>{{a}} &quot;&lt;b&gt;&quot; {{b}}</p>"],
    ["a tag that would decode twice", "<p>{{ a | d: &amp;quot; }}</p>"],
    [
      "a tag holding its own closer once decoded",
      "<p>{{ a &#125;&#125; b }}</p>",
    ],
    ["an entity that names no character", "<p>{{ &#0; &#xD800; }}</p>"],
  ])("leaves %s as it was", (_, html) => {
    const syntax: TagSyntax = [
      ...DEFAULT_TAG_SYNTAX,
      { open: "[[", close: "b]" },
    ];
    expect(restoreTags(html, syntax)).toBe(html);
  });
});

describe("putting tags back in an attribute", () => {
  it.each([
    [
      "a tag holding the other quote",
      `<a href="{{ a | d: &#x27;x&#x27; }}">`,
      `<a href="{{ a | d: 'x' }}">`,
    ],
    [
      "a tag holding the attribute's quote, in the other quote",
      `<a href="{{ a | d: &quot;x&quot; }}">`,
      `<a href='{{ a | d: "x" }}'>`,
    ],
    [
      "the same for a single-quoted attribute",
      `<a href='{{ a | d: &#x27;x&#x27; }}'>`,
      `<a href="{{ a | d: 'x' }}">`,
    ],
    [
      "a tag and keeps the rest of the value escaped",
      `<a href="https://a.test/?q=&quot;&#x27;&amp;u={{ u | d: &quot;x&quot; }}">`,
      `<a href='https://a.test/?q=&quot;&#x27;&amp;u={{ u | d: "x" }}'>`,
    ],
    [
      "a tag and escapes a bare quote left beside it",
      `<a title="it's {{ a | d: &quot;x&quot; }}">`,
      `<a title='it&#x27;s {{ a | d: "x" }}'>`,
    ],
    [
      "each value on its own",
      `<a href="{{ a | d: &quot;x&quot; }}" title="{{ b | d: &#x27;y&#x27; }}">`,
      `<a href='{{ a | d: "x" }}' title="{{ b | d: 'y' }}">`,
    ],
    [
      "a greater-than, which a quoted value may hold",
      `<img alt="{% if a &gt; 2 %}" src="a.png"/>`,
      `<img alt="{% if a > 2 %}" src="a.png"/>`,
    ],
    [
      "a tag after a value with no quotes and one with no value",
      `<input disabled width=600 alt = "{{ a &gt; b }}">`,
      `<input disabled width=600 alt = "{{ a > b }}">`,
    ],
  ])("restores %s", (_, html, restored) => {
    expect(restoreTags(html)).toBe(restored);
  });

  it.each([
    [
      "tags holding both quotes in one tag",
      `<a href="{{ a | d: &quot;it&#x27;s&quot; }}">`,
    ],
    [
      "tags holding both quotes between them",
      `<a href="{{ a | d: &quot;x&quot; }}{{ b | d: &#x27;y&#x27; }}">`,
    ],
    ["a tag holding an element", `<img alt="{{ &lt;b&gt; }}"/>`],
    ["a value with no quotes", `<a href={{&quot;a&quot;}}>`],
    ["an end tag's attributes", `</a href="{{ &gt; }}">`],
    ["a tag that never closes", `<a href="{{ a &gt; b }}`],
    ["a value that never closes", `<a href="{{ a &gt; b }}>go</a>`],
  ])("leaves %s as it was", (_, html) => {
    expect(restoreTags(html)).toBe(html);
  });

  it("never lets a tag end its attribute", () => {
    const stored = '{{ x" onmouseover="alert(1) }}';
    const restored = restoreTags(inHref(stored));
    expect(restored).toBe(`<a href='${stored}'>go</a>`);
    expect(attributesOf(restored)).toEqual([["a", ["href"]]]);
  });

  it("never lets a tag with both quotes end its attribute", () => {
    const stored = `{{ x" onmouseover='alert(1)' y="}}`;
    const restored = restoreTags(inHref(stored));
    expect(restored).toBe(inHref(stored));
    expect(attributesOf(restored)).toEqual([["a", ["href"]]]);
  });
});

describe("what is not walked", () => {
  it.each([
    ["a stylesheet", "<style>a::after{content:&quot;{{ &gt; }}&quot;}</style>"],
    ["a script", "<script>var a = '{{ a &gt; b }}';</script>"],
    ["a title", "<title>{{ a &gt; b }}</title>"],
    ["a title in capitals", "<TITLE>{{ a &gt; b }}</TITLE >"],
    ["a textarea", "<textarea>{{ a &gt; b }}</textarea>"],
    ["an element that never ends", "<style>{{ a &gt; b }}<p>{{ &gt; }}</p>"],
    ["a comment", "<!-- {{ a &gt; b }} <p>{{ &gt; }}</p> -->"],
    ["a comment that never ends", "<!-- {{ a &gt; b }} <p>{{ &gt; }}</p>"],
    ["a doctype", "<!DOCTYPE html {{ &gt; }}>"],
    ["a CDATA section", "<svg><![CDATA[ > {{ ]]&gt; }} <b> ]]></svg>"],
  ])("leaves %s as it was", (_, html) => {
    expect(restoreTags(html)).toBe(html);
  });

  it("carries on after each of them", () => {
    expect(
      restoreTags(
        "<style>{{ &gt; }}</style><!-- {{ &gt; }} --><p>{{ a &gt; b }}</p>",
      ),
    ).toBe("<style>{{ &gt; }}</style><!-- {{ &gt; }} --><p>{{ a > b }}</p>");
  });
});

describe("Outlook's conditional comments", () => {
  it("restores a tag in the markup only Outlook reads", () => {
    expect(
      restoreTags(
        `<!--[if mso]><v:roundrect href="{{ url | default: &quot;https://a.test&quot; }}"><center>{{ a | d: &#x27;x&#x27; }}</center></v:roundrect><![endif]-->`,
      ),
    ).toBe(
      `<!--[if mso]><v:roundrect href='{{ url | default: "https://a.test" }}'><center>{{ a | d: 'x' }}</center></v:roundrect><![endif]-->`,
    );
  });

  it("restores a tag in the markup every other client reads", () => {
    expect(
      restoreTags(
        `<!--[if !mso]><!--><a href="{{ a | d: &quot;x&quot; }}">{{ b &gt; 2 }}</a><!--<![endif]-->`,
      ),
    ).toBe(
      `<!--[if !mso]><!--><a href='{{ a | d: "x" }}'>{{ b > 2 }}</a><!--<![endif]-->`,
    );
  });

  it("restores tags after the comment closes", () => {
    expect(
      restoreTags("<!--[if mso]><i>x</i><![endif]--><p>{{ a --&gt; b }}</p>"),
    ).toBe("<!--[if mso]><i>x</i><![endif]--><p>{{ a --> b }}</p>");
  });

  // A browser is inside a comment here. A tag that ended it would show every
  // reader the markup meant for Outlook alone.
  it.each([
    ["in text", "<!--[if mso]><p>{{ a --&gt; b }}</p><![endif]-->"],
    ["with a bang", "<!--[if mso]><p>{{ a --!&gt; b }}</p><![endif]-->"],
    ["in an attribute", `<!--[if mso]><a href="{{ a --&gt; b }}"><![endif]-->`],
  ])("leaves a tag that would end the comment %s", (_, html) => {
    expect(restoreTags(html)).toBe(html);
    expect(attributesOf(restoreTags(html))).toEqual([]);
  });
});

describe("the attack rows", () => {
  // The rows are links as markup writes them, so each is a value beside a tag
  // and a value inside one. Beside a tag it is not the sender's, and not a
  // byte of it may change. ADR-0033 judges the link before it gets this far.
  it.each<readonly [name: string, href: string]>([
    ...SCRIPTABLE_LINKS,
    ...SAFE_LINKS.map((link) => [link, link] as const),
  ])("leaves %s beside a tag as it was", (_, href) => {
    const html = `<a href="${href}{{ a }}" title="{{ b }}${href}">${href}{{ c }}</a>`;
    expect(restoreTags(html)).toBe(html);
  });

  it.each(SCRIPTABLE_LINKS)(
    "adds no element or attribute for %s inside a tag",
    (_, href) => {
      const html = `<a href="{{ ${href} }}">{{ ${href} }}</a>`;
      const restored = restoreTags(html);
      expect(attributesOf(restored)).toEqual([["a", ["href"]]]);
      expect(restoreTags(restored)).toBe(restored);
    },
  );
});

/** Every element in a piece of markup, with the names of its attributes. */
function attributesOf(
  html: string,
): readonly (readonly [string, readonly string[]])[] {
  const { document } = parseHTML(
    `<!doctype html><html><head></head><body>${html}</body></html>`,
  );
  return [...document.body.querySelectorAll("*")].map((element) => [
    element.localName,
    element.getAttributeNames(),
  ]);
}

/** Pieces an attacker, or an honest Author, might put in or beside a tag. */
const PIECES = [
  "{{",
  "}}",
  "{%",
  "%}",
  '"',
  "'",
  "<",
  ">",
  "&",
  " ",
  "a",
  "=",
  "/",
  "!",
  "-->",
  "<b>",
  "</p>",
  "</a>",
  "<!--",
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  ' onmouseover="alert(1)',
  " onmouseover='alert(1)",
  "&quot;",
  "&#x27;",
  "&lt;",
  "&amp;",
  "javascript:alert(1)",
] as const;

const stored = array(constantFrom(...PIECES), { maxLength: 12 }).map((pieces) =>
  pieces.join(""),
);

describe("for any stored value", () => {
  it("adds no element and no attribute", () => {
    assert(
      property(stored, (value) => {
        for (const html of [
          inText(value),
          inHref(value),
          inAlt(value),
          `<!--[if mso]>${inText(value)}${inHref(value)}<![endif]-->`,
        ]) {
          expect(attributesOf(restoreTags(html))).toEqual(attributesOf(html));
        }
      }),
      { numRuns: 2000 },
    );
  });

  it("changes nothing the second time", () => {
    assert(
      property(stored, (value) => {
        for (const html of [inText(value), inHref(value), inAlt(value)]) {
          const once = restoreTags(html);
          expect(restoreTags(once)).toBe(once);
        }
      }),
      { numRuns: 2000 },
    );
  });

  it("changes nothing outside a tag", () => {
    assert(
      property(stored, (value) => {
        const html = inText(value);
        const restored = restoreTags(html);
        const kept = findTags(html).map((tag) => tag.start);
        // Up to its first tag, the text is byte for byte what it was.
        const first = kept[0] ?? html.length;
        expect(restored.slice(0, first)).toBe(html.slice(0, first));
        if (kept.length === 0) expect(restored).toBe(html);
      }),
      { numRuns: 1000 },
    );
  });
});

describe("running it twice", () => {
  it.each(ROWS)("changes nothing more for %s", (value) => {
    for (const html of [inText(value), inHref(value), inAlt(value)]) {
      const once = restoreTags(html);
      expect(restoreTags(once)).toBe(once);
    }
  });
});
