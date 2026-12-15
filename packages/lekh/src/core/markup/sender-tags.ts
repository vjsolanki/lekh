/**
 * The sender's tags, found in a string and put back in finished HTML.
 *
 * A Merge Tag is stored as the sender's own text (ADR-0046). Whatever turns
 * the rendered tree into a string escapes `& < > " '`, so
 * `{{ first_name | default: "friend" }}` arrives with `&quot;` in it and the
 * sender's template engine cannot read it. Nothing inside the tree can write a
 * raw quote into an attribute, so the putting back is a pass over the final
 * string.
 *
 * The rule follows how HTML reads a string, not a guess at what looks
 * dangerous. The inside of a tag goes out as stored unless that could start
 * markup, leave its attribute, or end a comment a browser is inside. Then the
 * tag stays escaped, as it was before this module existed: a tag that does not
 * work, never markup that is unsafe.
 */

import { commentEnd } from "./inline-markup";

/** One pair of delimiters the sender's template engine reads. */
export interface TagDelimiters {
  readonly open: string;
  readonly close: string;
}

/** Every pair the sender reads. The Consumer says this once (ADR-0046). */
export type TagSyntax = readonly TagDelimiters[];

/** Liquid, Jinja, Handlebars and most senders: `{{ }}` and `{% %}`. */
export const DEFAULT_TAG_SYNTAX: TagSyntax = [
  { open: "{{", close: "}}" },
  { open: "{%", close: "%}" },
];

/** One sender tag, and where it sits in the string it was found in. */
export interface FoundTag {
  /** Index of the opener's first character. */
  readonly start: number;
  /** Index just past the closer. */
  readonly end: number;
  readonly open: string;
  readonly close: string;
  /** The text between opener and closer, as found. */
  readonly inner: string;
}

/**
 * Every sender tag in a plain string, in order.
 *
 * The earliest opener wins, and the longer one if two start together. Its
 * closer is the first one after it. An opener with no closer is not a tag, and
 * the scan carries on just past it. Tags do not nest or overlap.
 */
export function findTags(
  text: string,
  syntax: TagSyntax = DEFAULT_TAG_SYNTAX,
): readonly FoundTag[] {
  checkSyntax(syntax);

  const found: FoundTag[] = [];
  // Where each pair's opener next turns up. Kept between steps, so a long
  // string with many tags is not searched from the start for each one.
  const next = syntax.map(() => -1);
  // A closer that is not ahead of here is not ahead of anywhere later either.
  // Remembering that keeps a run of unclosed openers from costing a search to
  // the end of the string each.
  const closerGone = syntax.map(() => false);

  let from = 0;
  while (from < text.length) {
    let winner = -1;
    let at = -1;
    for (const [index, pair] of syntax.entries()) {
      let opener = next[index] ?? -1;
      if (opener < from) {
        opener = text.indexOf(pair.open, from);
        next[index] = opener === -1 ? text.length : opener;
        opener = next[index] ?? text.length;
      }
      if (opener >= text.length) continue;
      const longer =
        opener === at && pair.open.length > (syntax[winner]?.open.length ?? 0);
      if (at === -1 || opener < at || longer) {
        winner = index;
        at = opener;
      }
    }
    const pair = syntax[winner];
    if (pair === undefined) break;

    const innerStart = at + pair.open.length;
    const closer =
      closerGone[winner] === true ? -1 : text.indexOf(pair.close, innerStart);
    if (closer === -1) {
      closerGone[winner] = true;
      from = innerStart;
      continue;
    }
    const end = closer + pair.close.length;
    found.push({
      start: at,
      end,
      open: pair.open,
      close: pair.close,
      inner: text.slice(innerStart, closer),
    });
    from = end;
  }
  return found;
}

/** A pair with an empty side would match everywhere, or never close. */
function checkSyntax(syntax: TagSyntax): void {
  for (const pair of syntax) {
    if (pair.open === "" || pair.close === "") {
      throw new Error(
        "A tag syntax needs an opening and a closing delimiter. One of them is empty.",
      );
    }
  }
}

/**
 * Final HTML with the inside of each sender tag put back as stored, where
 * that is safe (ADR-0046).
 *
 * `toHtml` runs this. A Consumer with their own stringifier calls it on the
 * string they made. Running it twice changes nothing more.
 *
 * It reads the string the way a browser does, and knows three places:
 *
 * - Text between elements. A tag goes out as stored unless it holds a `<` that
 *   would start markup.
 * - A quoted attribute value. The same, and a tag holding the attribute's own
 *   quote has the attribute rewritten in the other quote. If the tags in one
 *   value hold both quotes, none of them is touched.
 * - Everything else is left alone: `<style>`, `<script>`, `<title>` and the
 *   other elements whose content is not escaped text, an ordinary comment, and
 *   an unquoted attribute value.
 *
 * Outlook's conditional comments hold markup Outlook renders, links in VML
 * among it, so that markup is walked like any other.
 */
export function restoreTags(
  html: string,
  syntax: TagSyntax = DEFAULT_TAG_SYNTAX,
): string {
  checkSyntax(syntax);

  let out = "";
  let at = 0;
  // A browser reads `<!--[if mso]> … <![endif]-->` as one comment. Up to
  // here, nothing put back may end that comment.
  let hiddenUntil = 0;

  while (at < html.length) {
    const hidden = at < hiddenUntil;
    const markup = nextMarkup(html, at);
    if (markup > at) {
      out += restoreText(html.slice(at, markup), syntax, hidden);
      at = markup;
      continue;
    }

    if (html.startsWith("<!--", at)) {
      const end = commentEnd(html, at);
      if (end === undefined) break;
      CONDITIONAL_OPENER.lastIndex = at;
      const opener = CONDITIONAL_OPENER.exec(html)?.[0];
      // Step over the opener alone and walk what follows. In the
      // `<!--[if !mso]><!-->` form the comment ends at once and the markup
      // after it is live in every client. In the `<!--[if mso]>` form a
      // browser is still inside the comment, and `hiddenUntil` says so.
      const stop =
        opener !== undefined && at + opener.length <= end
          ? at + opener.length
          : end;
      hiddenUntil = Math.max(hiddenUntil, end);
      out += html.slice(at, stop);
      at = stop;
      continue;
    }

    // In SVG or MathML this is text up to `]]>`. In HTML it is a comment that
    // ends sooner. Leaving the longer stretch alone is right for both.
    if (html.startsWith("<![CDATA[", at)) {
      const close = html.indexOf("]]>", at);
      if (close === -1) break;
      out += html.slice(at, close + 3);
      at = close + 3;
      continue;
    }

    TAG_HEAD.lastIndex = at;
    const head = TAG_HEAD.exec(html);
    if (head === null) {
      // A doctype, `<![endif]-->`, `<?xml … ?>` or `</>`: a browser reads
      // each as a comment that ends at the first `>`.
      const close = html.indexOf(">", at);
      if (close === -1) break;
      out += html.slice(at, close + 1);
      at = close + 1;
      continue;
    }

    const closing = head[1] === "/";
    const element = readElement(html, at + head[0].length, (value, quote) =>
      // A browser throws away an end tag's attributes.
      closing
        ? quote + value + quote
        : restoreValue(value, quote, syntax, hidden),
    );
    if (element === undefined) break;
    out += head[0] + element.text;
    at = element.end;

    const name = (head[2] ?? "").toLowerCase();
    if (!closing && RAW_TEXT.has(name)) {
      const end = rawTextEnd(html, name, at);
      out += html.slice(at, end);
      at = end;
    }
  }

  // Whatever is left never closed: a comment or a tag that runs off the end.
  // A browser drops it or reads it as a comment, so it goes out untouched.
  return out + html.slice(at);
}

/** `<` followed by one of these starts a tag, a comment or a declaration. */
const MARKUP_START = /<[a-z/!?]/iu;

/** `<!--[if mso]>`, `<!--[if !mso]>`, `<!--[if (gte mso 9)|(IE)]>`. */
const CONDITIONAL_OPENER = /<!--\[if[^\]>]*\]>/iuy;

/** A start or end tag's `<`, its slash and its name. */
const TAG_HEAD = /<(\/?)([a-z][^\t\n\f\r />]*)/iuy;

const SPACE = /[\t\n\f\r ]/u;
const NAME_END = /[\t\n\f\r />=]/u;
const UNQUOTED_END = /[\t\n\f\r >]/u;

/**
 * Elements whose content a browser does not read as escaped text. A tag in a
 * stylesheet or a script was never escaped, and is not this module's to judge.
 */
const RAW_TEXT = new Set([
  "style",
  "script",
  "title",
  "textarea",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
]);

/** Where markup next starts at or after `from`, or the end of the string. */
function nextMarkup(html: string, from: number): number {
  let index = html.indexOf("<", from);
  while (index !== -1) {
    if (MARKUP_START.test(html.slice(index, index + 2))) return index;
    index = html.indexOf("<", index + 1);
  }
  return html.length;
}

/** Where the end tag of a raw-text element starts, or the end of the string. */
function rawTextEnd(html: string, name: string, from: number): number {
  const end = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "giu");
  end.lastIndex = from;
  return end.exec(html)?.index ?? html.length;
}

function skipSpace(html: string, from: number): number {
  let index = from;
  while (SPACE.test(html[index] ?? "")) index += 1;
  return index;
}

/**
 * The rest of a tag after its name, with each quoted attribute value passed
 * through `restore`, or `undefined` if the tag never closes.
 *
 * Attributes are read the way a browser reads them, so the tag ends where a
 * browser ends it: a quoted value runs to its closing quote, `>` included, and
 * an unquoted one to whitespace or `>`.
 */
function readElement(
  html: string,
  start: number,
  restore: (value: string, quote: '"' | "'") => string,
): { readonly text: string; readonly end: number } | undefined {
  let text = "";
  let index = start;
  for (;;) {
    const nameStart = skipSpace(html, index);
    const character = html[nameStart];
    if (character === undefined) return undefined;
    if (character === ">" || character === "/") {
      text += html.slice(index, nameStart + 1);
      index = nameStart + 1;
      if (character === ">") return { text, end: index };
      continue;
    }

    // A name runs to whitespace, `/`, `>` or `=`. A leading `=` is part of it.
    let nameEnd = nameStart + 1;
    while (nameEnd < html.length && !NAME_END.test(html[nameEnd] ?? "")) {
      nameEnd += 1;
    }
    const equals = skipSpace(html, nameEnd);
    if (html[equals] !== "=") {
      text += html.slice(index, nameEnd);
      index = nameEnd;
      continue;
    }

    const valueStart = skipSpace(html, equals + 1);
    const quote = html[valueStart];
    if (quote === '"' || quote === "'") {
      const close = html.indexOf(quote, valueStart + 1);
      if (close === -1) return undefined;
      text +=
        html.slice(index, valueStart) +
        restore(html.slice(valueStart + 1, close), quote);
      index = close + 1;
      continue;
    }

    // An unquoted value has no quote to keep a tag inside, so it is left.
    let valueEnd = valueStart;
    while (valueEnd < html.length && !UNQUOTED_END.test(html[valueEnd] ?? "")) {
      valueEnd += 1;
    }
    text += html.slice(index, valueEnd);
    index = valueEnd;
  }
}

/** A tag found in a run, and what it is written as if it may be put back. */
interface Plan {
  readonly tag: FoundTag;
  readonly restored: string | undefined;
}

/**
 * Each tag in a run of escaped text, with its stored form where that form may
 * be written.
 *
 * It may not when:
 *
 * - It holds a `<` followed by a letter, `/`, `!` or `?`. That starts markup.
 * - It holds its own closer once decoded. The sender would read a shorter tag
 *   than the Author stored, and so would a second pass.
 * - Decoding it again would change it again, as `&amp;quot;` does. A second
 *   pass could not tell it had been here, and would write something else.
 * - A browser is inside a comment here, and the tag would end it.
 */
function planTags(
  text: string,
  syntax: TagSyntax,
  hidden: boolean,
): readonly Plan[] {
  return findTags(text, syntax).map((tag) => {
    const inner = decodeEscapes(tag.inner);
    const whole = tag.open + inner + tag.close;
    const safe =
      !inner.includes(tag.close) &&
      decodeEscapes(inner) === inner &&
      !MARKUP_START.test(whole) &&
      !(hidden && commentEnds(whole) > 0);
    return { tag, restored: safe ? whole : undefined };
  });
}

/** The text between elements, with its tags put back. */
function restoreText(text: string, syntax: TagSyntax, hidden: boolean): string {
  let out = "";
  let at = 0;
  for (const { tag, restored } of planTags(text, syntax, hidden)) {
    out +=
      text.slice(at, tag.start) + (restored ?? text.slice(tag.start, tag.end));
    at = tag.end;
  }
  out += text.slice(at);

  // Each tag was judged alone. These judge the run as a whole, so delimiters
  // nobody expected cannot join a tag to the text beside it and make a `<b` or
  // a `-->` that neither held.
  if (MARKUP_START.test(out)) return text;
  if (hidden && commentEnds(out) > commentEnds(text)) return text;
  return out;
}

/**
 * One quoted attribute value with its tags put back, quotes included.
 *
 * A stringifier writes every attribute in `"`, so a tag holding `"` cannot go
 * back as it stands. The attribute is rewritten in `'` instead, and the other
 * way round. Tags holding both between them have no quote that fits, and the
 * whole value is left as it was.
 */
function restoreValue(
  value: string,
  quote: '"' | "'",
  syntax: TagSyntax,
  hidden: boolean,
): string {
  const asWritten = quote + value + quote;
  const plans = planTags(value, syntax, hidden);
  const restored = plans.flatMap((plan) => plan.restored ?? []);
  const double = restored.some((tag) => tag.includes('"'));
  const single = restored.some((tag) => tag.includes("'"));
  if (double && single) return asWritten;

  const other = quote === '"' ? "'" : '"';
  const swap = quote === '"' ? double : single;
  const outer = swap ? other : quote;
  // The rest of the value was written for the old quote. Nothing in it may
  // close the new one.
  const beside = (rest: string): string =>
    swap ? rest.replaceAll(outer, outer === '"' ? "&quot;" : "&#x27;") : rest;

  let out = "";
  let at = 0;
  for (const { tag, restored: stored } of plans) {
    out +=
      beside(value.slice(at, tag.start)) +
      (stored ?? beside(value.slice(tag.start, tag.end)));
    at = tag.end;
  }
  out += beside(value.slice(at));

  if (out.includes(outer)) return asWritten;
  if (hidden && commentEnds(out) > commentEnds(value)) return asWritten;
  return outer + out + outer;
}

/** How many times a browser inside a comment would find its end here. */
function commentEnds(text: string): number {
  return text.match(/--!?>/gu)?.length ?? 0;
}

const ESCAPE = /&(?:(amp|lt|gt|quot);|#(\d+);?|#[xX]([\da-fA-F]+);?)/gu;

const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
};

/**
 * What a stringifier's escaping stood for: the named entities one writes, and
 * every numeric one, `&#x27;` among them.
 *
 * Any other named entity stays as written. The Author typed `&copy;` inside
 * the tag, and the sender should read just that.
 */
function decodeEscapes(text: string): string {
  return text.replaceAll(
    ESCAPE,
    (whole: string, name?: string, decimal?: string, hex?: string) => {
      if (name !== undefined) return NAMED[name] ?? whole;
      const code =
        decimal === undefined
          ? Number.parseInt(hex ?? "", 16)
          : Number.parseInt(decimal, 10);
      const real =
        code > 0 && code <= 0x10_ff_ff && !(code >= 0xd8_00 && code <= 0xdf_ff);
      return real ? String.fromCodePoint(code) : whole;
    },
  );
}
