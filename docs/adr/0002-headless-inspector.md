# The Inspector is headless: Schema as data, Consumer renders every control

A Block Definition declares its editable props as data, never as markup. The
library turns that Schema into Control Descriptors — kind, current value, setter
— and the Consumer renders all of them in their own design system. The library
ships no Inspector DOM whatsoever.

A Control Descriptor's `kind` is an **open string**, not a closed union. A
Consumer's custom Block can declare a bespoke kind such as `product-picker` and
handle it in their own switch. This is what makes bespoke controls possible
_without_ an escape hatch that lets a Block ship its own markup.

## Considered options

Letting a Block Definition export its own Inspector component was rejected: a
Consumer could then never restyle the built-in Blocks' controls without
reimplementing every one of them, which defeats the point of the library
owning no interface. A "Schema by default, component override when needed"
hybrid was rejected for the same reason — any Block using the hatch silently
opts out of the Consumer's theming.
