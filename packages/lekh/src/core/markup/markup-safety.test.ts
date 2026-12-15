import { describe, expect, it } from "vitest";

import { sanitiseHtml, sanitiseInlineMarkup } from "../../index";
import { SAFE_LINKS, SCRIPTABLE_LINKS } from "../../testing/attacks";
import { definitionsResponsive } from "../../testing/blocks";
import { markupOf, stylesheetOf } from "../../testing/markup";
import { block, documentOf, onMobile } from "../../testing/tree";

/**
 * One attack table, through both public sanitisers and the mobile stylesheet.
 * The rules themselves are in `core/markup-safety.unit.test.ts`.
 */

describe("a link that could run script", () => {
  it.each(SCRIPTABLE_LINKS)(
    "is dropped from rich text with %s, and its words kept",
    (_, href) => {
      expect(sanitiseInlineMarkup(`<a href="${href}">click</a>`)).toBe("click");
    },
  );

  it.each(SCRIPTABLE_LINKS)(
    "is dropped from an HTML Block with %s, and its words kept",
    (_, href) => {
      expect(sanitiseHtml(`<a href="${href}">click</a>`, "lekh-h-x")).toBe(
        "<a>click</a>",
      );
    },
  );
});

describe("a link an email may carry", () => {
  it.each(SAFE_LINKS)("passes through rich text unchanged: %s", (href) => {
    expect(sanitiseInlineMarkup(`<a href="${href}">x</a>`)).toBe(
      `<a href="${href}">x</a>`,
    );
  });

  it.each(SAFE_LINKS)("passes through an HTML Block unchanged: %s", (href) => {
    expect(sanitiseHtml(`<a href="${href}">x</a>`, "lekh-h-x")).toBe(
      `<a href="${href}">x</a>`,
    );
  });
});

// ADR-0046: both sanitisers judge a link with its sender tags stepped over.
describe("a link holding a sender tag", () => {
  const kept = `{{ url | default: &quot;https://shop.com&quot; }}`;
  const mailchimp = [{ open: "*|", close: "|*" }];

  it("passes through rich text when its fallback is a web link", () => {
    expect(sanitiseInlineMarkup(`<a href="${kept}">x</a>`)).toBe(
      `<a href="${kept}">x</a>`,
    );
  });

  it("passes through an HTML Block when its fallback is a web link", () => {
    expect(sanitiseHtml(`<a href="${kept}">x</a>`, "lekh-h-x")).toBe(
      `<a href="${kept}">x</a>`,
    );
  });

  it.each(SCRIPTABLE_LINKS)(
    "is dropped from both with %s as its fallback, or beside it",
    (_, href) => {
      for (const written of [
        `{{ url | default: &quot;${href}&quot; }}`,
        `{{ x }}${href}`,
        `${href}{{ x }}`,
      ]) {
        expect(sanitiseInlineMarkup(`<a href="${written}">click</a>`)).toBe(
          "click",
        );
        expect(sanitiseHtml(`<a href="${written}">click</a>`, "lekh-h-x")).toBe(
          "<a>click</a>",
        );
      }
    },
  );

  it("is judged with the syntax each sanitiser is given", () => {
    const link = `<a href="*|ARCHIVE:x|*">x</a>`;

    expect(sanitiseInlineMarkup(link, {}, mailchimp)).toBe(link);
    expect(sanitiseInlineMarkup(link)).toBe("x");
    expect(sanitiseHtml(link, "lekh-h-x", mailchimp)).toBe(link);
    expect(sanitiseHtml(link, "lekh-h-x")).toBe("<a>x</a>");
  });
});

/**
 * The mobile stylesheet of an email whose one text Block overrides its size.
 *
 * Validation is off. A string where a number goes is a `prop-wrong-shape`
 * error that stops a validated render, and this is the CSS check that still
 * stands when nothing validated.
 */
function stylesheetWith(fontSize: unknown): string {
  return stylesheetOf(
    markupOf(
      documentOf(
        block("email", {}, [
          onMobile(block("text", { id: "copy" }), { fontSize }),
        ]),
      ),
      { definitions: definitionsResponsive, validate: false },
    ),
  );
}

describe("a Mobile Override and the CSS check", () => {
  it("emits its declaration when it passes", () => {
    expect(stylesheetWith(18)).toContain(
      ".lekh-m-copy{font-size:18px!important}",
    );
  });

  it.each([
    ["an expression", "expression(alert(1))"],
    ["a javascript url", "url(javascript:alert(1))"],
    ["a second declaration", "1px;behavior:url(x.htc);x:"],
    ["a brace that closes the rule", "1px}body{display:none"],
  ])("emits no declaration for %s", (_, fontSize) => {
    expect(stylesheetWith(fontSize)).not.toContain("font-size");
  });
});
