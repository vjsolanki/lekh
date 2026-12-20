# The Subject is not Document data

An email has three things that read like its title. Its name ("Autumn sale v2")
is a label in the Consumer's own list. Its Subject is sent in the headers. Its
Preheader is hidden text at the top of the body.

**Only the Preheader is Document data. It is a root prop and renders like any
other. The Subject and the name stay the Consumer's, kept beside their own ids
and dates, and set by whatever sends the email.**

## Why the Subject stays out

lekh builds the body. The Subject is a header, and every sending tool already
has its own field for it. ADR-0020 says a prop reaches the email only through
render, and the Subject would be the one prop that never did.

The case for carrying it anyway was the editor: an Author writes the Subject
beside the Preheader, an Agent could suggest "a shorter subject", and undo
would cover it. That is a nice editor feature, not something the email needs,
and not worth a prop that render has to skip.

## Rejected

- **The Subject as a root prop that never renders.** Lets an Agent suggest it
  and undo cover it, at the cost of a Document that holds more than what
  renders. Dropped: the sender already owns the Subject.
- **None of them in the Document.** Every Consumer would rebuild the hidden
  Preheader markup, which is fiddly across mail clients.
