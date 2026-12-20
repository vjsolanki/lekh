# lekh ships agent tools, never a model client

Consumers want an Agent in their editor: a chat beside the Canvas, an MCP
server that Claude, ChatGPT, Claude Code or Codex can reach, a nightly job that
builds the digest. Research and the prototype are in PR #118.

**lekh never calls a model. It ships what any model needs: tool definitions
with JSON Schema inputs, a dispatcher that runs them against an editor, and a
Suggestion to put the result in front of an Author. The Consumer picks the
model, holds the keys, pays for it, and draws every pixel of the chat.**

## Why not an agent loop with provider adapters

Models and their SDKs change every month. An agent loop means owning
streaming, retries, rate limits and every provider's quirks, forever. It is the
same line ADR-0004 drew for collaboration: lekh describes the changes, the
Consumer owns the channel.

## What lekh does ship

- **`lekh/agent`, with ready tools.** `read_email`, `describe_blocks`,
  `suggest`, `render_preview`, as name, description and JSON Schema input,
  which every model SDK and every MCP server takes. The descriptions are the
  hard part — name Blocks by id, which tags rich text allows, what a colour
  may be — and only lekh knows them. The building blocks stay public for a
  Consumer who wants their own tools.
- **A `suggestion` Slot**, drawn by the Consumer like every other piece of
  Chrome. No chat component: the library owns none of the visible interface,
  and a chat is the most opinionated interface there is.
- **Docs, not packages, for MCP.** A plain MCP server example, then the Canvas
  as an MCP App on top. What is left after `agentTools` is storage, auth and
  wiring, all the Consumer's, and a `lekh/mcp` package would tie lekh to an
  MCP SDK and a spec that still moves. One can come later without breaking
  anything.

## Rules that follow

- **An Agent only gets Assets the Consumer already resolved.** An Edit with a
  raw URL on an Asset prop is refused. The Consumer gives the Agent its own
  image tool. Invented and hot-linked image URLs never reach a Suggestion, and
  where images come from stays the Consumer's call (ADR-0010, ADR-0030).
- **A prop is open to an Agent only when lekh can describe it.** Every kind the
  library knows is described for it. A Consumer's own kind needs a JSON Schema
  on its Schema entry, or the prop is left out and an Edit to it is refused.
  Any entry may close its prop to Agents.
- **Focus is a hint.** A tool set focused on one Block reads it first and says
  so. It still accepts Edits anywhere: the Author sees every Block a
  Suggestion touches before anything lands.
- **No Comment model.** A Suggestion carries an opaque `meta` the Consumer
  uses to tie it to their own thread. Comments are a product of their own.
