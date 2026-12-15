import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { restoreTags, type TagSyntax } from "./core/markup/sender-tags";

export interface ToHtmlOptions {
  /** Prepend the HTML doctype that mail clients expect. Defaults to `true`. */
  doctype?: boolean;
  /**
   * The sender's delimiters: what a Merge Tag looks like. Defaults to `{{ }}`
   * and `{% %}`. See ADR-0046.
   */
  syntax?: TagSyntax;
}

/**
 * Stringify a rendered element to HTML.
 *
 * Offered as a convenience, not a requirement — `renderDocument` stops at a
 * React element so a Consumer can reach for any stringifier they prefer.
 *
 * Uses `renderToStaticMarkup`, so the output carries no hydration markers —
 * mail clients receive plain HTML.
 *
 * React 19 puts a `<link rel="preload">` in the head for every image. A mail
 * client has nothing to preload, and React 18 writes none, so they go: the
 * same email is the same bytes whichever React the Consumer runs.
 *
 * Last, the inside of each Merge Tag is put back as stored, where that is safe
 * (ADR-0046). React escapes `& < > " '`, so
 * `{{ first_name | default: "friend" }}` would reach the sender with `&quot;`
 * in it. The pass lives here because the escaping does: `renderDocument` stops
 * at a React element, and nothing inside the tree can write a raw quote into
 * an attribute. A Consumer with their own stringifier calls `restoreTags` on
 * the string they made.
 */
export function toHtml(
  element: ReactElement,
  options: ToHtmlOptions = {},
): string {
  const { doctype = true, syntax } = options;
  const markup = restoreTags(
    renderToStaticMarkup(element).replaceAll(
      /<link rel="preload" as="image"[^>]*\/>/gu,
      "",
    ),
    syntax,
  );

  return doctype
    ? `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">${markup}`
    : markup;
}
