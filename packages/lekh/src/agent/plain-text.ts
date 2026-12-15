import {
  DEFAULT_TAG_SYNTAX,
  findTags,
  type TagSyntax,
} from "../core/markup/sender-tags";

/**
 * Email HTML as plain text, for a model to read back what it wrote.
 *
 * Not a send-quality converter: lekh ships none (`renderDocument`). It keeps
 * the words, breaks lines where blocks end, spells out a link's address, and
 * drops the head, comments and Outlook's conditional sections. The preview
 * text stays, first, as an inbox shows it. Pure string work, so it runs with
 * no DOM.
 *
 * A sender tag is the sender's text, never markup (ADR-0046). Final HTML can
 * hold one raw, as `{% if orders < 2 %}`, and its `<` must not be read as the
 * start of an element. So each tag is lifted out before the markup is read and
 * put back at the end, spacing and all. A tag in a dropped region goes with
 * the region.
 *
 * A tag written raw comes out as written. A tag still escaped in the HTML, as
 * `{{ name | default: &quot;x&quot; }}`, comes out as the Author stored it,
 * like the text around it. That is what the sender reads only where the tag
 * was put back raw. Pass `syntax` when the sender reads other delimiters.
 */
export function plainTextOf(
  html: string,
  options: { readonly syntax?: TagSyntax } = {},
): string {
  const kept = html
    .replaceAll(/<!--[\s\S]*?-->/gu, "")
    .replaceAll(/<(head|style|script|title)\b[\s\S]*?<\/\1\s*>/giu, "");
  const { held, tags, slot } = liftTags(
    kept,
    options.syntax ?? DEFAULT_TAG_SYNTAX,
  );

  const text = held
    .replaceAll(
      /<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a\s*>/giu,
      (
        _,
        double: string | undefined,
        single: string | undefined,
        inner: string,
      ) => linkText(double ?? single ?? "", inner),
    )
    .replaceAll(/<br\b[^>]*>/giu, "\n")
    .replaceAll(/<li\b[^>]*>/giu, "\n- ")
    .replaceAll(
      /<\/?(?:p|div|h[1-6]|table|tr|td|th|ul|ol|blockquote|hr|body)\b[^>]*>/giu,
      "\n\n",
    )
    .replaceAll(/<\/li\s*>/giu, "")
    .replaceAll(/<[^>]*>/gu, "");

  return (
    decode(text)
      // What pads the preview text out, and other marks nobody reads.
      .replaceAll(/[\u200B-\u200F\u2060\uFEFF\u00AD]|\u034F/gu, "")
      .replaceAll("\u00A0", " ")
      .split("\n")
      .map((line) => line.replaceAll(/[ \t\r\f\v]+/gu, " ").trim())
      .join("\n")
      .replaceAll(/\n{3,}/gu, "\n\n")
      .trim()
      .replaceAll(slot, (_, index: string) => tags[Number(index)] ?? "")
  );
}

/** HTML with each sender tag swapped for a slot no pass here reads. */
interface Lifted {
  readonly held: string;
  /** Each different tag once, as it is shown. A slot holds its index. */
  readonly tags: readonly string[];
  /** Finds a slot. Its one group is the index. */
  readonly slot: RegExp;
}

/**
 * Lifts the sender's tags out of HTML, so nothing inside one is read as
 * markup, as an entity or as spacing.
 *
 * A slot is a run of a private-use character, longer than any run the HTML
 * holds, then the index. So nothing already in the HTML can pass for one. The
 * same tag gets the same slot, so a link whose words are its address still
 * reads as one.
 */
function liftTags(html: string, syntax: TagSyntax): Lifted {
  const runs = html.match(/\uE000+/gu) ?? [];
  const longest = Math.max(0, ...runs.map((run) => run.length));
  const mark = "\uE000".repeat(longest + 1);

  const tags: string[] = [];
  let held = "";
  let at = 0;
  for (const tag of findTags(html, syntax)) {
    const shown = decode(html.slice(tag.start, tag.end), ESCAPED);
    let index = tags.indexOf(shown);
    if (index === -1) index = tags.push(shown) - 1;
    held += `${html.slice(at, tag.start)}${mark}${index}\uE001`;
    at = tag.end;
  }
  held += html.slice(at);

  return { held, tags, slot: new RegExp(`${mark}(\\d+)\uE001`, "gu") };
}

/** A link's words, and where it goes when the words do not say. */
function linkText(href: string, inner: string): string {
  const words = decode(inner.replaceAll(/<[^>]*>/gu, "")).trim();
  const to = decode(href).trim();
  if (to === "" || to.startsWith("#") || words === to) return inner;
  if (words === "") return href;
  return `${inner} (${href})`;
}

const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00A0",
};

/**
 * What a stringifier's escaping stands for, and no more. A tag put back raw
 * holds none of these, so reading them out of a tag changes only one that is
 * still escaped. `&nbsp;` inside a tag is the Author's own text and stays.
 */
const ESCAPED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
};

/** HTML character references, the few that email markup carries. */
function decode(
  text: string,
  named: Readonly<Record<string, string>> = NAMED,
): string {
  return text.replaceAll(
    /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/giu,
    (match, name: string) => {
      if (name.startsWith("#")) {
        // `Number` reads "0x41" as hex and "65" as decimal.
        const code = Number(
          name[1] === "x" || name[1] === "X"
            ? `0${name.slice(1)}`
            : name.slice(1),
        );
        return code >= 0 && code <= 0x10_ff_ff
          ? String.fromCodePoint(code)
          : match;
      }
      return named[name.toLowerCase()] ?? match;
    },
  );
}
