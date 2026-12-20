# Responsive: structural props are ordinary props; Mobile Overrides are opt-in per prop

Responsiveness is split in two, because the two halves cost wildly different
amounts.

**Structural behaviour** — stacking columns, hiding a Block on small screens —
is an ordinary boolean prop. The Block's renderer emits a fixed class and the
root emits one static stylesheet. No per-Block machinery.

**Per-prop Mobile Overrides** — this heading is smaller on phones — require a
generated class per Block, collection during render and a `<style>` injected
into the head, because inline styles beat stylesheet rules and the override must
carry `!important`. Overrides are therefore allowed only on props whose Schema
opts in, realistically font size, padding and alignment.

Those three because they are the props whose desktop value actually fails at
375px: type sized for a wide column overflows, padding tuned for 600px eats the
line length, and an alignment chosen for a two-column row is wrong once the
columns stack. Everything else an Author can set is either a colour, which reads
the same at any width, or a width Outlook desktop ignores.

The shortlist is empirical rather than derived. It is what survives contact with
real mail clients, and it is expected to grow one prop at a time, each earning
its place on the same test: does the desktop value break on a phone, and will a
mail client honour the override.

## Considered options

Making every prop a breakpoint object (`{ base, mobile }`) was rejected: it
changes the type of every value in the system — resolution, migrations,
Validators and every Consumer-rendered control — in exchange for a capability
Outlook desktop ignores entirely.

## Consequences

Mobile Overrides are stored sparsely and reset by deletion, matching how Schema
defaults already resolve. Only two or three Control Descriptors ever gain an
override affordance, so a Consumer's Inspector stays simple.

The generated class is offered, not applied. `MobileRenderContext.className` is
handed to the Definition and reaches the email only if its `render` puts it on
an element — the library emits arbitrary markup through somebody else's
function and cannot know which node the override belongs on. So a Definition
that declares `mobile` on a Schema entry takes on an obligation to render that
class, and one that declares the first without the second is silently inert:
the Author's override is collected, the rule is emitted into the head, and
nothing in the email wears the selector.

Nothing checks the obligation. `assertNoOverridableRecognisedKinds` catches the
inverse mistake — an override declared on a prop the library writes itself —
because that is decidable from the Schema alone. This one is not: whether a
class reaches an element is only knowable by running `render`. It is therefore
a rule a Definition author has to hold, and the first thing to suspect when an
override does nothing. ADR-0020 settles how the Preset holds it: every
shipped Definition puts the class on the element its props style, and a render
test checks it.

ADR-0025 replaces the Preset's `hideOnMobile` with one `showOn` choice, and adds
the one structural behaviour that is not a class: showing a Block only on a
phone, through a wrapper the library builds.
