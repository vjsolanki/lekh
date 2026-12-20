---
status: accepted
---

# A Display Condition is the sender's text on the Block, and the library wraps it

An Author wants a coupon to reach VIP customers only. The sender decides who
gets it, from an instruction in the markup such as
`{% if customer.vip %} … {% endif %}`. lekh had nothing for this (#1).

**A Block stores its condition as `{ label, before, after, data? }`.** `before`
and `after` are the sender's own text. This is ADR-0046's rule for the same
reason: the stored email keeps working when the Consumer changes what they
offer, and an Author builds most conditions on the spot, so there is often no
name to store.

- `label` is stored, unlike a Merge Tag's. A tag's label lives in the Consumer's
  list. A condition built on the spot has its words nowhere else.
- `data` is the Consumer's own, plain JSON that lekh keeps and never reads. A
  rule builder needs it to reopen a rule, and it has to travel with the Block
  through copy, duplicate and undo.

**The library writes the wrapper, round the whole Block.** `before` goes ahead
of everything the Block emits and `after` follows it, outside the mobile-only
wrapper of ADR-0025. A Definition's `render` takes no part. This is a second
rule on the path to the email beside ADR-0020's, and it is not an appearance
channel: nothing inside the Block's markup changes.

**`before` and `after` must be nothing but sender tags**, read by the `syntax`
option and the rules of ADR-0046. Anything else is an error Diagnostic, so a
validated render refuses the Document. With validation off, the emit path drops
the Block rather than its wrapper. Sending a coupon to everyone is worse than a
hole.

**Any Block an Author places may carry one. The root and a Structural Block may
not.** A condition on the root is a send list, which is the Consumer's. A column
cut from a row leaves the rest short of a hundred per cent (ADR-0016). An Author
puts the condition on what is inside the column.

**The Consumer builds the rule, and may offer a list.** The control hands over
whatever condition the Consumer's UI made. `displayConditions` is an optional
list of ready-made ones: it becomes the control's options, and it is the only
way an Agent can set a condition, by picking one and copying it exactly. A menu,
not a gate.

**It is a second choice beside `showOn`, not part of it.** ADR-0025 made device
visibility one choice so no pair of switches could hide a Block everywhere. A
condition is about which recipient, decided by the sender before the email
leaves. Every pairing still means something. A conditional Block inside another
is allowed, and the sender applies both.

**A Required Block under a condition does not count.** The requirement becomes
at least one that reaches every recipient, whether the condition is on the Block
or on anything round it. The existing missing-Required-Block error says so.

## Considered options

- **Store a name the Consumer resolves at render.** A condition removed from the
  list would break every stored email using it, or show the Block to everyone.
- **Only containers carry a condition.** An Author would have to restructure the
  email to put one on a button.
- **A Definition opts in.** The wrapper is outside the Block, so there is
  nothing for a Definition to do, and a forgotten line would read as a bug.
- **A Required Block refuses a condition.** The section round it can still take
  one, so the count has to be checked anyway.
- **A preview that picks which conditions hold.** The Consumer's own endpoint
  fills the markup with the sender's engine, as for Merge Tags.
- **An else branch, or several versions of one Block.** Two Blocks with two
  conditions say the same thing with nothing new to store.

## Consequences

lekh cannot tell that two conditions between them cover everyone. An email with
one unsubscribe Block per language is refused. The way round is one unsubscribe
Block with no condition and the wording that varies in conditional Blocks beside
it.

The wrapper is text between table rows wherever a Block is a row. That is fine
once the sender has filled it in, and each Preset Block's markup needs checking
for it, in Outlook as well.

A stored label does not follow a renamed attribute. Only an Author reads it.
