# Forgiving editor, strict render path

The same Document is handled with opposite policies depending on where it is,
because the cost of being wrong is opposite in each place.

**In the editor, never destroy or block.** A Block whose type is not registered
is preserved byte-identically — props, children and id — and surfaced through a
Chrome Slot; loading and saving a Document can never silently delete content
nobody understood. Deleting a Required Block is always permitted, because
refusing it would make redesigning a footer impossible; the Document simply
becomes invalid and says so through a Diagnostic carrying a one-click fix.

**On the render path, refuse.** Rendering a Document to markup throws on an
unknown Block and on a missing Required Block. A send job that fails loudly is
strictly better than fifty thousand recipients receiving an email with a hole in
it, or one with no unsubscribe link.

## Consequences

Validation lives inside the render call rather than in a separate function the
Consumer must remember to invoke. Rendering is the single exit from the library,
so it is the only place a guarantee can actually be made — an opt-in check is
one forgotten line away from a non-compliant campaign, and that line would live
in the Consumer's codebase. An explicit opt-out exists for previews.

Because required-ness is declared per Block Definition rather than baked in, a
transactional editor simply is not configured with a Required unsubscribe Block.

Restoring a Required Block appends it to the root, then selects and scrolls to
it — a compliance repair must never happen off-screen. This means every Required
Block Definition must be placeable at the root, checked when the editor is
constructed so a wiring mistake surfaces in development rather than in front of
an Author with an unsendable email.
