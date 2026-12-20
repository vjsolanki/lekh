# Inspector changes that arrive as a stream

Research notes, 2026-10-04. Nothing here is implemented yet.

**Decided in [ADR-0032](../adr/0032-a-pending-change-is-shown-not-stored.md).**
The ADR wins where it differs from Part 4. The main differences: the noun is
"Pending Change", not "preview"; one Pending Change may hold several props on
one Block; the fold option is `newGroupDelay`, not `setMergeDelay`; and Undo
mid-gesture commits then undoes.

## What this is for

Dragging a colour picker fires about a hundred change events. So does a
slider, a scrubbed number, or typing into a padding box. Today each one is a
full `set`. That means one Op, one History entry and one announcement each.
Undo then takes a hundred presses to walk back one drag.

This note looks at how other editors turn a stream of values into one change.
Then it recommends a public API for lekh. It uses the words in `CONTEXT.md`:
Control Descriptor, Op, History, Inspector, Canvas, origin, Stage.

## How the sources were checked

- **Code** is cited at a pinned commit, with file and line. Each file was
  downloaded and read, not summarised by a search engine. Commits used:
  - ProseMirror history `445409bc99c8`
  - CodeMirror commands `5b9bac974f2c`
  - Lexical `4ac0ea7d3055`
  - Slate `0f847cb9b059`
  - Yjs `4d75cc8e4024`
  - Loro `c00c9fa501f8`
  - tldraw `db1c86ea7857`
  - Excalidraw `ed10ac7dca7e`
  - GrapesJS `7fe07c839c37`
  - Radix primitives `f7ecd5ab16f5`
  - Tiptap `13675ea215a3`
  - VS Code `0817aaa82459`
  - redux-undo `405d6d4bcb63`
- **Docs** are official pages only: Qt, Apple, WHATWG HTML, React, Figma,
  Excalidraw, Tiptap, Immer, Unlayer, CodeMirror.
- **Papers** are cited by DOI. The ACM pages refused to load (HTTP 403), so I
  could not read Prakash & Knister or Berlage myself. Claims about them are
  marked **UNVERIFIED**. The Stewen & Kleppmann paper was read on arXiv.
- **lekh claims** cite `file:line` in this repo. No build output was read.
- Anything I could not trace to a source is marked **UNVERIFIED**.

---

## Part 1. What lekh does today

- A Control Descriptor has one writer, `set(value)`
  ([controls.ts:79](../../packages/lekh/src/core/controls.ts)). It calls
  `editor.setProp`.
- `setProp` ends in `setPropNow`, which calls `commit`
  ([editor.ts:896](../../packages/lekh/src/core/editor.ts),
  [editor.ts:715](../../packages/lekh/src/core/editor.ts)). Every call records
  a History entry, emits the Op, and announces.
- The History can already fold one entry into the one below. But only a lone
  `text-edit` marker on the same Block
  ([history.ts:122](../../packages/lekh/src/core/history.ts)). A `set-prop`
  never folds.
- The docs app wires the colour well to React `onChange`
  ([inspector.tsx:926](../../apps/docs/src/components/editor/inspector.tsx)).
  React's `onChange` "behaves like the browser `input` event" and fires on
  every change ([React docs: `<input>`](https://react.dev/reference/react-dom/components/input)).
  So one drag across the native picker is many undo entries. This is the bug.
- The number control already avoids it by hand. It keeps a local draft and
  calls `set` once on release. Its comment says why: "every `set` is an undo
  entry" ([inspector.tsx:964](../../apps/docs/src/components/editor/inspector.tsx)).
  The cost: the Canvas shows nothing until the release.
- The column resize does the same. It draws `share.preview(latest)` in the
  strip, then calls `share.set(latest)` once
  ([inspector.tsx:261](../../apps/docs/src/components/editor/inspector.tsx),
  [inspector.tsx:271](../../apps/docs/src/components/editor/inspector.tsx)).
  `Share` is the only two-phase write lekh has today. Its preview never
  reaches the Canvas either.
- Text already coalesces. Tiptap's history groups keystrokes with
  `newGroupDelay` (500 ms default in lekh,
  [tiptap.tsx:690](../../packages/lekh/src/tiptap.tsx)). When Tiptap folds a
  change into its last entry, lekh passes `coalesce` so its own History folds
  too ([tiptap.tsx:217](../../packages/lekh/src/tiptap.tsx)). The Op still
  goes out ([editor.ts:1117](../../packages/lekh/src/core/editor.ts)).
- ADR-0014 says "There is no public way to batch"
  ([0014:56](../adr/0014-one-writer-into-the-history-and-a-stated-order.md)).

The rules any fix has to keep:

1. Headless Inspector. The Consumer draws every control (ADR-0002).
2. Every Document change is an Op. The Op stream is public, and Consumers
   persist patches from it (ADR-0004).
3. Ops carry an origin. Remote Ops never enter local undo (ADR-0004).
4. `core/history.ts` is the one writer of the stacks (ADR-0014).
5. Announcement order is stated: Document settled, then Op listeners, then
   change listeners, then reveal (ADR-0014).
6. Getters return stable snapshots (ADR-0011).

---

## Part 2. Prior art

Each entry answers four questions:

- **One step:** how a continuous gesture becomes one undo step.
- **API:** what the public API looks like.
- **Events:** what fires during the gesture, and what fires at the end.
- **Sync:** what persistence and collaboration see.

### 2.1 The web platform: `input` vs `change`

- **One step:** not the platform's job. But it already splits live from
  committed.
- **API:** two events. The spec says "The `input` event fires whenever the
  user has modified the data of the control. The `change` event fires when the
  value is committed" ([HTML §4.10.5.5 Common event behaviors](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
- **Events:** the spec's own example is a range slider. "While the user is
  dragging the control's knob, `input` events would fire whenever the
  position changed, whereas the `change` event would only fire when the user
  let go of the knob" ([same section](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
  For a colour control it says a dialog that only changes on close has a
  commit action, while one that "changes the color interactively" might have
  none ([same section](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
  So `change` is not guaranteed for every colour UI.
- The spec also lets browsers throttle `input`: "user agents may wait for a
  suitable break in the user's interaction" ([same section](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
- Script changes fire neither event ([same section](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
- React's `onChange` is the `input` event, not `change`
  ([React docs](https://react.dev/reference/react-dom/components/input)).
  This trips almost everyone.

### 2.2 Radix Slider

- **API:** `onValueChange` and `onValueCommit`
  ([slider.tsx:105-106](https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5/packages/react/slider/src/slider.tsx#L105-L106)).
- **Events:** `onValueChange` on every move. `onValueCommit` once at slide
  end, and only if the value changed from the start of the slide
  ([slider.tsx:175-178](https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5/packages/react/slider/src/slider.tsx#L175-L178)).
  Keyboard steps and Home/End commit at once, every press
  ([slider.tsx:247-273](https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5/packages/react/slider/src/slider.tsx#L247-L273)).
- So a Radix slider already hands a Consumer the exact two calls lekh would
  need. Wiring is one line each.

### 2.3 Apple AppKit: `NSUndoManager` and continuous controls

- **One step:** `groupsByEvent` is true by default. The manager "automatically
  creates undo groups around each pass of the run loop"
  ([Apple: groupsByEvent](https://developer.apple.com/documentation/foundation/undomanager/groupsbyevent)).
  You can open your own groups with `beginUndoGrouping()`, and nest them
  ([Apple: beginUndoGrouping](<https://developer.apple.com/documentation/foundation/undomanager/beginundogrouping()>)).
- **API:** a control's `isContinuous` says whether it "sends its action
  message continuously to its target during mouse tracking"
  ([Apple: isContinuous](https://developer.apple.com/documentation/appkit/nscontrol/iscontinuous)).
- **Events:** continuous controls send many actions. Non-continuous ones send
  one at mouse-up.
- **UNVERIFIED:** that a continuous slider drag in AppKit lands in one undo
  group because mouse tracking runs inside one run-loop pass. I could not find
  this stated in Apple's docs.

### 2.4 Qt: `QUndoCommand::mergeWith` and macros

- **One step:** merge-by-key. A command has an `id()`. "`QUndoStack::push()`
  will only try to merge two commands if they have the same ID, and the ID is
  not -1" ([Qt: QUndoCommand::id](https://doc.qt.io/qt-6/qundocommand.html#id)).
  `mergeWith()` folds the new command into the one on top
  ([Qt: mergeWith](https://doc.qt.io/qt-6/qundocommand.html#mergeWith)). If it
  succeeds, the new command is deleted
  ([Qt: QUndoStack::push](https://doc.qt.io/qt-6/qundostack.html#push)).
- **API:** also `beginMacro()` / `endMacro()` for explicit groups. While a
  macro is open, the stack holds back `indexChanged` and `cleanChanged`, and
  emits `indexChanged()` once at `endMacro()`
  ([Qt: beginMacro](https://doc.qt.io/qt-6/qundostack.html#beginMacro),
  [endMacro](https://doc.qt.io/qt-6/qundostack.html#endMacro)).
- **Events:** each merged push still runs `redo()` on the command, so the model
  changes every time. Only the stack entry count stays at one.
- A command can mark itself obsolete, and the stack drops it
  ([Qt: setObsolete](https://doc.qt.io/qt-6/qundocommand.html#setObsolete)).
  That is how a drag that ends where it began leaves no entry.

### 2.5 ProseMirror history (and Tiptap)

- **One step:** time plus adjacency. A new group starts when the gap is over
  `newGroupDelay` or the change is not adjacent to the last one
  ([history.ts:279-282](https://github.com/ProseMirror/prosemirror-history/blob/445409bc99c8/src/history.ts#L279-L282)).
  Default 500 ms ([history.ts:376-393](https://github.com/ProseMirror/prosemirror-history/blob/445409bc99c8/src/history.ts#L376-L393)).
- **API:** transaction metadata. `addToHistory: false` keeps a transaction
  out of undo. `closeHistory(tr)` stops later steps joining the current group
  ([history.ts:363-368](https://github.com/ProseMirror/prosemirror-history/blob/445409bc99c8/src/history.ts#L363-L368)).
  Steps kept out of history are still mapped through, so later undos stay
  correct ([history.ts:293-297](https://github.com/ProseMirror/prosemirror-history/blob/445409bc99c8/src/history.ts#L293-L297)).
- **Events:** every transaction updates the state and the view. Grouping is
  only a history decision.
- **Sync:** the collab module tags rebased transactions so history can remap
  them ([history.ts:287-292](https://github.com/ProseMirror/prosemirror-history/blob/445409bc99c8/src/history.ts#L287-L292)).
- **Tiptap** wraps this. Its options are `depth` (100) and `newGroupDelay`
  (500) ([Tiptap: UndoRedo](https://tiptap.dev/docs/editor/extensions/functionality/undo-redo),
  [undo-redo.ts](https://github.com/ueberdosis/tiptap/blob/13675ea215a3/packages/extensions/src/undo-redo/undo-redo.ts)).
  lekh already uses this for text.

### 2.6 CodeMirror 6

- **One step:** time plus adjacency plus a user-event label. Changes join the
  last event only if the `userEvent` matches `input.type` or `delete`, the gap
  is under `newGroupDelay`, and `joinToEvent` agrees
  ([history.ts:307](https://github.com/codemirror/commands/blob/5b9bac974f2c/src/history.ts#L307),
  [history.ts:319-336](https://github.com/codemirror/commands/blob/5b9bac974f2c/src/history.ts#L319-L336)).
- **API:**
  - `Transaction.userEvent`, a dotted label like `input.type`, `select.pointer`,
    `move.drop` ([CodeMirror ref: userEvent](https://codemirror.net/docs/ref/#state.Transaction^userEvent)).
  - `Transaction.addToHistory` annotation
    ([ref](https://codemirror.net/docs/ref/#state.Transaction^addToHistory)).
  - `isolateHistory` with `"before"`, `"after"` or `"full"`
    ([history.ts:8-14](https://github.com/codemirror/commands/blob/5b9bac974f2c/src/history.ts#L8-L14)).
  - Config: `newGroupDelay` (500), `joinToEvent(tr, isAdjacent)`
    ([history.ts:22-34](https://github.com/codemirror/commands/blob/5b9bac974f2c/src/history.ts#L22-L34)).
- **Events:** every transaction dispatches. Grouping is history-only.
- **Lesson:** the label tells history what kind of change it is. History then
  decides. The caller does not hold anything open.

### 2.7 Lexical

- **One step:** time plus change type, overridable by tags. Same change type
  within `delay` merges ([index.ts:346-357](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical-history/src/index.ts#L346-L357)).
  Default delay 300 ms in the history extension
  ([index.ts:785](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical-history/src/index.ts#L785)).
- **API:** `editor.update(fn, { tag })`
  ([LexicalEditor.ts:142-145](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical/src/LexicalEditor.ts#L142-L145)).
  `history-merge` says "merge with the previous history entry".
  `history-push` forces a new entry
  ([LexicalUpdateTags.ts:17-27](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical/src/LexicalUpdateTags.ts#L17-L27)).
  Merge wins only when push is absent
  ([index.ts:318-326](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical-history/src/index.ts#L318-L326)).
- **How merge works:** the undo entry keeps the state from before the first
  change. Later changes only move `current`
  ([index.ts:595-626](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical-history/src/index.ts#L595-L626)).
- **Events:** update listeners fire for every update. Tags ride along so a
  listener can tell.

### 2.8 Slate

- **One step:** Ops applied in the same tick merge into one batch. So do
  adjacent text inserts and removes
  ([with-history.ts:82-100](https://github.com/ianstormtaylor/slate/blob/0f847cb9b059/packages/slate-history/src/with-history.ts#L82-L100),
  [with-history.ts:129-150](https://github.com/ianstormtaylor/slate/blob/0f847cb9b059/packages/slate-history/src/with-history.ts#L129-L150)).
  There is no time window.
- **API:** scoped helpers that take a sync function
  ([history-editor.ts:78-128](https://github.com/ianstormtaylor/slate/blob/0f847cb9b059/packages/slate-history/src/history-editor.ts#L78-L128)):
  - `withMerging(editor, fn)`: merge into the previous batch.
  - `withNewBatch(editor, fn)`: start a batch, then merge as usual.
  - `withoutMerging(editor, fn)`: never merge.
  - `withoutSaving(editor, fn)`: keep out of history.
- **Events:** `onChange` fires once per microtask, with all Ops of that tick
  ([apply.ts:44-49](https://github.com/ianstormtaylor/slate/blob/0f847cb9b059/packages/slate/src/core/apply.ts#L44-L49)).
- **Lesson:** a merged batch keeps every Op. Undo replays all of them in
  reverse ([with-history.ts:49-56](https://github.com/ianstormtaylor/slate/blob/0f847cb9b059/packages/slate-history/src/with-history.ts#L49-L56)).
  For a colour drag that is a hundred inverse Ops for one press.

### 2.9 Yjs `UndoManager`

- **One step:** time. Changes within `captureTimeout` (500 ms) merge into the
  last stack item ([UndoManager.js:226-232](https://github.com/yjs/yjs/blob/4d75cc8e4024/src/utils/UndoManager.js#L226-L232)).
- **API:** `captureTimeout`, `trackedOrigins` (default `[null]`),
  `captureTransaction` ([UndoManager.js:126-134](https://github.com/yjs/yjs/blob/4d75cc8e4024/src/utils/UndoManager.js#L126-L134)).
  `stopCapturing()` forces the next change into a new item
  ([UndoManager.js:305-330](https://github.com/yjs/yjs/blob/4d75cc8e4024/src/utils/UndoManager.js#L305-L330)).
- **Sync:** only transactions whose origin is tracked are captured
  ([UndoManager.js:208-213](https://github.com/yjs/yjs/blob/4d75cc8e4024/src/utils/UndoManager.js#L208-L213)).
  Remote edits carry another origin and are never undone locally. By default
  undo will not overwrite remote attribute changes either
  ([UndoManager.js:134](https://github.com/yjs/yjs/blob/4d75cc8e4024/src/utils/UndoManager.js#L134)).
- **Events:** every transaction is a document update. Peers see every step of
  the drag.

### 2.10 Loro `UndoManager`

- **One step:** time. `mergeInterval`, default 1000 ms. Also explicit
  `groupStart()` / `groupEnd()`
  ([lib.rs:5599-5610](https://github.com/loro-dev/loro/blob/c00c9fa501f8/crates/loro-wasm/src/lib.rs#L5599-L5610),
  [lib.rs:7229-7246](https://github.com/loro-dev/loro/blob/c00c9fa501f8/crates/loro-wasm/src/lib.rs#L7229-L7246)).
- **Sync:** undo is local and "cannot revert changes made by other peers"
  ([lib.rs:5606-5607](https://github.com/loro-dev/loro/blob/c00c9fa501f8/crates/loro-wasm/src/lib.rs#L5606-L5607)).
  `excludeOriginPrefixes` keeps chosen origins out.
- **Remote mid-group:** "If a remote import is received within the group, its
  possible that the undo item will be split and the group will be
  automatically ended" ([lib.rs:7235-7236](https://github.com/loro-dev/loro/blob/c00c9fa501f8/crates/loro-wasm/src/lib.rs#L7235-L7236)).
  The code splits only when the remote change overlaps the group
  ([undo.rs:433-451](https://github.com/loro-dev/loro/blob/c00c9fa501f8/crates/loro-internal/src/undo.rs#L433-L451)).

### 2.11 Automerge

- No undo manager today. The changelog says "The undo/redo feature is removed
  for now" ([automerge-classic CHANGELOG](https://github.com/automerge/automerge-classic/blob/main/CHANGELOG.md)).
  A request to bring it back was closed
  ([automerge#985](https://github.com/automerge/automerge/issues/985)).
  Nothing to copy.

### 2.12 tldraw

- **One step:** marks. Everything since the last mark is one pending diff
  ([HistoryManager.ts:45-66](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/editor/src/lib/editor/managers/HistoryManager/HistoryManager.ts#L45-L66)).
  A gesture calls `markHistoryStoppingPoint()` at its start. All its changes
  pile into one entry.
- **API** ([Editor.ts:1615-1745](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/editor/src/lib/editor/Editor.ts#L1615-L1745)):
  - `markHistoryStoppingPoint(name?)` returns a mark id.
  - `bailToMark(id)` undoes back to the mark, and the undone part cannot be
    redone.
  - `squashToMark(id)` folds everything since the mark into one entry.
  - `run(fn, { history: 'record' | 'record-preserveRedoStack' | 'ignore' })`.
    `ignore` keeps it off both stacks
    ([history-types.ts](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/editor/src/lib/editor/types/history-types.ts)).
- **Drag:** the translate tool marks at start
  ([Translating.ts:85](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/tldraw/src/lib/tools/SelectTool/childStates/Translating.ts#L85)).
  Cancel calls `bailToMark`
  ([Translating.ts:197-198](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/tldraw/src/lib/tools/SelectTool/childStates/Translating.ts#L197-L198)).
- **Slider:** the style panel slider calls `onHistoryMark` on pointer down
  ([TldrawUiSlider.tsx:66-69](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/tldraw/src/lib/ui/components/primitives/TldrawUiSlider.tsx#L66-L69)).
  That is `editor.markHistoryStoppingPoint`
  ([StylePanelContext.tsx:32](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/tldraw/src/lib/ui/components/StylePanel/StylePanelContext.tsx#L32)).
  Then each value change writes the shapes for real.
- **Events:** store listeners are flushed at most once per frame, with
  adjacent entries squashed
  ([Store.ts:495-503](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/store/src/lib/Store.ts#L495-L503),
  [Store.ts:518-550](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/store/src/lib/Store.ts#L518-L550)).
- **Sync:** history ignores any change whose source is not `user`
  ([HistoryManager.ts:46](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/editor/src/lib/editor/managers/HistoryManager/HistoryManager.ts#L46)).
  Peers do see the drag as it happens.

### 2.13 Excalidraw

This is the closest match to lekh's problem.

- **One step:** a snapshot that only moves on a capture. Each update says how
  it should be captured
  ([store.ts:38-69](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/element/src/store.ts#L38-L69)):
  - `IMMEDIATELY`: undoable now. "Should be used for most of the local
    updates, except ephemerals such as dragging or resizing."
  - `NEVER`: never undoable. "such as remote updates or scene initialization."
  - `EVENTUALLY`: not captured now. It lands in the next `IMMEDIATELY`.
- **How it works:** `EVENTUALLY` does not move the snapshot. `IMMEDIATELY`
  diffs against the snapshot and emits one delta
  ([store.ts:363-385](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/element/src/store.ts#L363-L385)).
  So a drag of a hundred steps diffs once, from the start of the drag.
- **API:** `updateScene({ elements, appState, captureUpdate })`
  ([Excalidraw API docs](https://docs.excalidraw.com/docs/@excalidraw/excalidraw/api/props/excalidraw-api)).
  Plus an `onIncrement` prop
  ([types.ts:861-863](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/excalidraw/types.ts#L861-L863)).
  The docs page does not list `onIncrement`. It is in the types only.
- **Events:** two kinds of increment. A `DurableIncrement` carries a change
  and a delta. An `EphemeralIncrement` carries only the change
  ([store.ts:476-492](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/element/src/store.ts#L476-L492)).
  During a drag, listeners get ephemeral ones. At the end, one durable one.
- **Where the commit happens:** pointer up calls `scheduleCapture()` after a
  resize ([App.tsx:11042-11043](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/excalidraw/components/App.tsx#L11042-L11043)).
  Property actions such as stroke colour return `IMMEDIATELY`
  ([actionProperties.tsx:361-401](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/excalidraw/actions/actionProperties.tsx#L361-L401)).
- **A sharp edge (my reading of the code, not tested):** `NEVER` moves the
  snapshot ([store.ts:378-383](https://github.com/excalidraw/excalidraw/blob/ed10ac7dca7e/packages/element/src/store.ts#L378-L383)).
  So a remote update landing mid-drag would fold the local drag so far into
  the baseline. That part of the drag would no longer be undoable.

### 2.14 GrapesJS

- **One step:** a `partial` flag. Partial updates are skipped by the undo
  manager ([undo_manager/index.ts:40](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/undo_manager/index.ts#L40)).
  The "before" value is kept from the first change until a non-partial one
  lands ([index.ts:75-101](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/undo_manager/index.ts#L75-L101)).
  So the final entry goes from the value before the drag to the value after.
- **API:** `property.upValue(value, { partial })`. "If `true` the update on
  targets won't be considered complete (not stored in UndoManager)"
  ([Property.ts:337-343](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/style_manager/model/Property.ts#L337-L343)).
  Also `um.skip(fn)` ([index.ts:343-355](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/undo_manager/index.ts#L343-L355)).
- **Colour picker** ([InputColor.ts:138-175](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/domain_abstract/ui/InputColor.ts#L138-L175)):
  - `move` sends the colour as partial.
  - `change` sends it as complete.
  - Closing the picker without choosing puts the old colour back.
  - Selecting another component mid-pick commits the moved colour.
- **Sync:** partial updates do not count as changes for storage
  ([Editor.ts:493-497](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/editor/model/Editor.ts#L493-L497)).
  Autosave sees only the committed value.

### 2.15 Figma

- **Plugins:** "By default, plugin actions are not committed to undo
  history." Everything a plugin does lands in one step until it calls
  `figma.commitUndo()` ([Figma: commitUndo](https://developers.figma.com/docs/plugins/api/properties/figma-commitundo/)).
- **Multiplayer:** the server keeps "the latest value that any client has
  sent for a given property". Conflicts end with the last value sent. A client
  ignores server values that conflict with its own unacknowledged changes, to
  stop flicker ([Figma blog: multiplayer](https://www.figma.com/blog/how-figmas-multiplayer-technology-works/),
  section "Syncing object properties").
- **Undo rule:** "if you undo a lot, copy something, and redo back to the
  present … the document should not change" (same post, "Implementing undo").
- **UNVERIFIED:** whether Figma sends every step of a drag to peers or only
  the end. The post does not say.

### 2.16 VS Code / Monaco

- **One step:** explicit undo stops.
- **API:** `pushUndoStop()` and `popUndoStop()`. `executeEdits` "will land on
  the undo-redo stack, but no 'undo stop' will be pushed"
  ([monaco.d.ts:6299-6314](https://github.com/microsoft/vscode/blob/0817aaa82459/src/vs/monaco.d.ts#L6299-L6314)).
  Extensions get `edit(cb, { undoStopBefore, undoStopAfter })`
  ([vscode.d.ts:1300-1313](https://github.com/microsoft/vscode/blob/0817aaa82459/src/vscode-dts/vscode.d.ts#L1300-L1313)).
- **Lesson:** a stop is a boundary, not a group. The caller marks where steps
  end.

### 2.17 redux-undo and Immer

- **redux-undo:** `groupBy(action, state, history)` returns a key. Consecutive
  states with the same non-null key are one step. `groupByActionTypes` keys by
  action type. `filter` keeps actions out
  ([README, "Grouping Actions" and "Filtering Actions"](https://github.com/omnidan/redux-undo/blob/405d6d4bcb63/README.md#grouping-actions)).
  The group resets after an undo or redo.
- **Immer:** `produceWithPatches` returns `[nextState, patches, inversePatches]`.
  Immer "does not guarantee the generated set of patches will be optimal"
  ([Immer: Patches](https://immerjs.github.io/immer/patches/)). Squashing a
  stream of patches is left to you.

### 2.18 Unlayer (data point only)

- `design:updated` fires "when the design changes". It "is also triggered
  while text is being edited" ([Unlayer: events](https://docs.unlayer.com/builder/events)).
  The docs say nothing about colour drags or debouncing. **UNVERIFIED** how
  often it fires during a colour drag.

### 2.19 Papers

- **Stewen & Kleppmann, "Undo and Redo Support for Replicated Registers"**,
  PaPoC 2024 ([arXiv:2404.11308](https://arxiv.org/abs/2404.11308)). A
  register is one value, like a lekh prop. Two principles:
  - Local undo: "An undo by a user undoes her own last operation on the
    register, thereby possibly also undoing the effects of operations by other
    users, if they lie temporally in between."
  - Undo Redo Neutrality: n undos then n redos restore the state.
  - Their survey: Google Sheets, Excel Online, Google Slides, PowerPoint
    Online and Figma all show local undo. Miro blocks undo when another user
    changes the same register.
- **Prakash & Knister, "A framework for undoing actions in collaborative
  systems"**, ACM TOCHI 1(4), 1994 ([doi:10.1145/198425.198427](https://doi.org/10.1145/198425.198427)).
  **UNVERIFIED:** the paper's content. I could not open it.
- **Berlage, "A selective undo mechanism for graphical user interfaces based
  on command objects"**, ACM TOCHI 1(3), 1994 ([doi:10.1145/196699.196721](https://doi.org/10.1145/196699.196721)).
  **UNVERIFIED:** the paper's content beyond its title and abstract snippet in
  search results.
- **Sun, "Undo as concurrent inverse in group editors"**, ACM TOCHI 9(4), 2002
  ([doi:10.1145/586081.586085](https://doi.org/10.1145/586081.586085)). Listed
  for completeness. **UNVERIFIED** content.

### 2.20 Summary table

| System               | How a drag becomes one step                | Live writes reach the model? | What persistence / peers see during the drag |
| -------------------- | ------------------------------------------ | ---------------------------- | -------------------------------------------- |
| HTML `<input>`       | `input` live, `change` on commit           | n/a                          | n/a                                          |
| Radix Slider         | `onValueChange` / `onValueCommit`          | n/a                          | n/a                                          |
| Qt                   | `id()` + `mergeWith`                       | yes, each push               | each change                                  |
| ProseMirror / Tiptap | time + adjacency                           | yes                          | every transaction                            |
| CodeMirror           | time + adjacency + `userEvent`             | yes                          | every transaction                            |
| Lexical              | time + type, or `history-merge` tag        | yes                          | every update                                 |
| Slate                | same tick, or `withMerging`                | yes                          | every Op                                     |
| Yjs                  | `captureTimeout`, `stopCapturing`          | yes                          | every update                                 |
| Loro                 | `mergeInterval`, `groupStart/End`          | yes                          | every commit                                 |
| tldraw               | mark at start, all since mark is one entry | yes                          | squashed per frame                           |
| Excalidraw           | `EVENTUALLY` then `IMMEDIATELY`            | yes, as ephemeral            | ephemeral increments, then one durable       |
| GrapesJS             | `partial` updates skipped                  | yes                          | storage skips partials                       |
| Figma plugins        | one step until `commitUndo()`              | yes                          | **UNVERIFIED**                               |
| Monaco               | `pushUndoStop()`                           | yes                          | every edit                                   |

---

## Part 3. The patterns

Five patterns cover everything above.

### P1. Time-based coalescing

Changes close together in time fold into one entry. Often also "same target"
or "adjacent". ProseMirror, CodeMirror, Lexical, Yjs, Loro, lekh's own text.

- Good: needs no API. A Consumer who wires plain `onChange` gets sane undo.
- Good: History can do it alone, so the one-writer rule holds.
- Bad: it is a guess. Two deliberate clicks inside the window merge. A slow
  drag with a pause splits.
- Bad: Ops and announcements still fire per event. The Op log still holds a
  hundred patches.
- Fit with origin and remote: fine. Only local entries fold. A remote Op in
  between should break the fold.

### P2. Merge by key

The new command merges into the top one when their keys match. Qt `id()`,
redux-undo `groupBy`, Lexical's change type, lekh's `text-edit` fold.

- Good: precise. "Same Block, same prop, same Stage" is a natural key for lekh.
- Good: also History-only. The merged entry can be one `set-prop` Op whose
  `previousValue` is from the first and `value` from the last. Undo then sends
  one inverse Op, not a hundred (unlike Slate).
- Bad: on its own it merges forever. Setting a colour now and again an hour
  later would be one step. It needs a boundary: time (P1), or an explicit
  end (P3).

### P3. Explicit begin and end

The caller says when a gesture starts and ends. Qt macros, `NSUndoManager`
groups, Loro `groupStart/End`, tldraw marks, Monaco undo stops, Figma
`commitUndo`.

- Good: exact. No guessing.
- Bad: a group can be left open. A Consumer who forgets `end` breaks every
  later undo. tldraw's marks avoid this because a mark has no "end".
- Bad: an open group is state the library has to reconcile. What happens on a
  remote Op, a selection change, a Block deletion?
- Bad for lekh: a general begin/end is a public batch API. ADR-0014 said no.

### P4. Preview, then commit (two-phase value)

Live values are shown but not committed. One commit writes the final value.
HTML `input`/`change`, Radix `onValueChange`/`onValueCommit`, Excalidraw
`EVENTUALLY`/`IMMEDIATELY`, GrapesJS `partial`, lekh's own `Share.preview`.

Two flavours:

- **P4a, live writes kept out of history.** Excalidraw and GrapesJS still
  change the model on every move. Only the undo record waits.
- **P4b, live values kept out of the model.** The model holds the committed
  value. The preview is a separate overlay. lekh's `Share.preview` works this
  way, but only in the Consumer's strip.

Tradeoffs:

- Good: matches the platform and Radix one to one. Wiring is trivial.
- Good: P4b gives one Op, one entry and one announcement per gesture. The Op
  log stays an honest list of edits. Patches stay small. Peers see one change.
- Good: cancel is free in P4b. Drop the overlay. Nothing to undo.
- Bad: P4a still sends a hundred Ops. To keep patches clean it needs a second
  Op kind or a flag ("ephemeral"), and every Consumer has to learn to skip it.
- Bad: P4b needs the Canvas to draw "Document plus preview". That is new
  library work.
- Bad: needs a commit. A control that never commits leaves a preview hanging.
  So it needs a fallback.

### P5. Tag the change

Each write carries a label that history reads. CodeMirror `userEvent`, Lexical
`history-merge`, ProseMirror `addToHistory`, tldraw `run({ history })`.

- Good: one write path. The label says what to do.
- Bad: the label is a promise the caller has to keep right. "Merge into
  previous" from a Consumer can glue their edit onto an unrelated one.
- Bad for lekh: a public "do not record" tag would let a Consumer change the
  Document with no way back. That breaks "undo is the inverse Op".

### How each pattern fares against lekh's rules

| Rule                             | P1 time   | P2 key          | P3 begin/end                | P4a live writes | P4b overlay                      | P5 tag    |
| -------------------------------- | --------- | --------------- | --------------------------- | --------------- | -------------------------------- | --------- |
| Headless Inspector               | ok        | ok              | ok                          | ok              | ok                               | ok        |
| Op is the only write             | ok        | ok              | ok                          | ok              | ok (preview is not the Document) | ok        |
| Op stream = edits, small patches | 100 Ops   | 100 Ops         | 100 Ops                     | 100 Ops         | **1 Op**                         | 100 Ops   |
| Origin, remote never undone      | ok        | ok              | needs rules                 | ok              | ok                               | risky     |
| One History writer               | ok        | ok              | needs open state in History | ok              | ok                               | ok        |
| Stated announcement order        | unchanged | unchanged       | must hold announcements     | unchanged       | new channel, order to state      | unchanged |
| No public batch (ADR-0014)       | ok        | ok              | breaks it                   | ok              | ok                               | ok        |
| Works with plain `onChange`      | **yes**   | with a boundary | no                          | no              | no                               | no        |

No one pattern wins every row. P4b wins on the Op log. P1 + P2 win on the
Consumer who wires only `onChange`. So the recommendation is both.

---

## Part 4. Recommendation for lekh

### 4.1 The shape in one paragraph

Give the Control Descriptor three new calls beside `set`: `preview`,
`commit` and `cancel`. A preview is shown on the Canvas but is not in the
Document. It makes no Op, no History entry and no change announcement. A
commit writes one ordinary `set-prop` through the existing path. So one
gesture is one Op, one undo step, one announcement. Separately, make the
History fold repeated `set` calls on the same Block, prop and Stage that
arrive close together. That is the safety net for a Consumer who only wires
`onChange`.

### 4.2 Types

```ts
// core/controls.ts
export interface ControlDescriptor {
  // ...everything there today...

  /**
   * Write the value now. One Op, one announcement.
   *
   * Repeated sets of this prop, on this Stage, close together in time, fold
   * into one History entry. So a control wired only to `onChange` still undoes
   * in one step. Prefer `preview` + `commit` for anything continuous.
   */
  readonly set: (value: unknown) => void;

  /**
   * Show the value on the Canvas without writing it.
   *
   * No Op, no History entry, no change announcement. Call it on every move.
   * Ends at `commit`, `cancel`, or the next action the Author takes.
   */
  readonly preview: (value: unknown) => void;

  /**
   * Write the previewed value, or `value` if given, as one change.
   *
   * Exactly what `set` does, once. Does nothing when the result equals the
   * stored value, so a gesture that ends where it began leaves no undo entry.
   */
  readonly commit: (value?: unknown) => void;

  /** Drop the preview. The Canvas goes back to the stored value. */
  readonly cancel: () => void;
}
```

```ts
// core/editor.ts
export interface Editor {
  // ...

  /** Show a value for one prop without writing it. False when refused. */
  preview(blockId: string, prop: string, value: unknown): boolean;
  /** Write the open preview as one action. False when there is none. */
  commitPreview(): boolean;
  /** Drop the open preview. False when there is none. */
  cancelPreview(): boolean;

  /**
   * The Ops a commit would apply now, not yet applied. `undefined` when no
   * preview is open. A stable snapshot (ADR-0011).
   */
  getPreview(): Preview | undefined;
  /** Called when the preview opens, moves, commits or is dropped. */
  subscribeToPreview(listener: () => void): Unsubscribe;
}

export interface Preview {
  readonly blockId: string;
  /** The same Ops `setProp` would record, built by the same rule. */
  readonly ops: readonly SetPropOp[];
}

export interface EditorOptions {
  // ...
  /**
   * How close together two sets of the same prop must be to share an undo
   * step. Default 500 ms, the same as the Text Engine's grouping.
   */
  readonly setMergeDelay?: number;
}
```

Why the preview holds Ops: a width is not one prop. Setting it moves a
neighbour ([editor.ts:978-995](../../packages/lekh/src/core/editor.ts)). So the
preview is "the Ops `setProp` would record". It is built by the same
`divisions.opsForSet` rule. The Canvas draws `ops.reduce(applyOp, root)`. The
pure `applyOp` already exists ([op.ts](../../packages/lekh/src/core/op.ts)).
This is `Share.preview` grown up: the same rule at two moments, now reaching
the Canvas.

### 4.3 What fires, and when

| Moment                        | Document                           | Op listeners | History       | Change listeners | Preview listeners            |
| ----------------------------- | ---------------------------------- | ------------ | ------------- | ---------------- | ---------------------------- |
| `preview(v)`                  | unchanged                          | nothing      | nothing       | nothing          | told                         |
| `preview(v)` again            | unchanged                          | nothing      | nothing       | nothing          | told                         |
| `commit()`                    | one `set-prop` (or the width pair) | one Op each  | one entry     | once             | told, after change listeners |
| `cancel()`                    | unchanged                          | nothing      | nothing       | nothing          | told                         |
| `set(v)` ×100, close together | 100 changes                        | 100 Ops      | **one** entry | 100 times        | nothing                      |

Ordering on commit: the preview is cleared and the Op applied before any
listener runs. That extends ADR-0014's first rule ("the Document has settled
before any listener runs"). Then Op listeners, then change listeners, then
preview listeners, then reveal. Preview last means the Canvas never draws a
frame with neither the preview nor the new value.

`previousValue` on the committed Op is read at commit time, not at preview
start. That matters when a remote Op landed in between (see 4.5).

### 4.4 What undo sees

- A committed gesture is one entry with one Op (two for a width). Undo sends
  one inverse Op.
- A run of folded `set` calls is one entry too. The History keeps one Op
  whose `previousValue` is from the first call and `value` from the last.
  Undo sends one inverse Op, not a hundred.
- The fold is History's own rule, like the `text-edit` fold
  ([history.ts:122-130](../../packages/lekh/src/core/history.ts)). It applies
  only when the top entry is a lone `set-prop` with the same Block, prop and
  Stage, and the gap is under `setMergeDelay`. The History needs a clock.
  Inject it in `HistorySetup`, as Lexical injects `dateNow`
  ([index.ts:520-550](https://github.com/facebook/lexical/blob/4ac0ea7d3055/packages/lexical-history/src/index.ts#L520-L550)).
- A fold ends at any other entry, an undo, a redo, a commit, or a remote Op
  touching the same prop. A `commit` is isolated on both sides, like
  CodeMirror's `isolateHistory: "full"`. An explicit gesture never glues
  onto a guess.
- If a folded run ends back at the first value, the entry is dropped. Qt does
  the same with obsolete commands
  ([Qt: setObsolete](https://doc.qt.io/qt-6/qundocommand.html#setObsolete)).

### 4.5 Edge cases

| Case                                                                         | What happens                                                                                                                                                                                 | Precedent                                                                                                                                                                                  |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Escape                                                                       | Consumer calls `cancel()`. Canvas shows the stored value. Nothing to undo.                                                                                                                   | tldraw `bailToMark`; GrapesJS restores on close                                                                                                                                            |
| Picker closed without commit                                                 | Same as Escape if the Consumer calls `cancel`. If it does nothing, the preview stays until the next action commits it (row below).                                                           | GrapesJS `hide`                                                                                                                                                                            |
| Selection changes mid-gesture                                                | The preview is committed first, as its own action, then the selection moves. What the Author saw is what they get.                                                                           | GrapesJS commits the moved colour on select ([InputColor.ts:170-176](https://github.com/GrapesJS/grapesjs/blob/7fe07c839c37/packages/core/src/domain_abstract/ui/InputColor.ts#L170-L176)) |
| Any other local action (insert, delete, `set` on another prop, Stage switch) | Commit the preview first, as its own entry, then run the action.                                                                                                                             | none exact; keeps "one action, one entry"                                                                                                                                                  |
| Undo or redo pressed mid-gesture                                             | Cancel the preview. Do nothing else on that press.                                                                                                                                           | **open question**, see 4.9                                                                                                                                                                 |
| Block deleted locally mid-gesture                                            | Covered by "any other local action": the preview commits, then the delete. Undoing the delete brings back the new colour.                                                                    |                                                                                                                                                                                            |
| Remote Op removes the Block                                                  | `settle` drops the preview, the same place it drops a stale selection ([editor.ts:676](../../packages/lekh/src/core/editor.ts)). Preview listeners are told. A later `commit` returns false. | Loro ends a group on an overlapping remote change                                                                                                                                          |
| Remote Op sets the same prop                                                 | The preview stays on screen. On commit, `previousValue` is the remote value. Undo restores the remote value, not the pre-gesture one.                                                        | Figma keeps unacknowledged local values; Stewen & Kleppmann "local undo"                                                                                                                   |
| Remote Op elsewhere                                                          | No effect on the preview. Remote Ops never enter local undo, as today.                                                                                                                       | Yjs `trackedOrigins`, tldraw `source`                                                                                                                                                      |
| A second `preview` on a different prop                                       | Commits the first, opens the second. One preview at a time.                                                                                                                                  |                                                                                                                                                                                            |
| `commit()` with no preview open but a value                                  | Same as `set(value)`, isolated. Lets Radix keyboard steps call `onValueCommit` alone.                                                                                                        | Radix commits each key step                                                                                                                                                                |

### 4.6 The fallback: a Consumer who only wires `onChange`

They call `control.set(v)` a hundred times. With the fold:

- Undo: one step. Fixed.
- Canvas: live, as today.
- Op stream: a hundred Ops. Still correct, still in order. Patch storage
  grows, but every patch is true.
- Announcements: a hundred. As today.

That is the same deal lekh already makes for text: the engine coalesces, the
History folds, and every Op still goes out
([editor.ts:1121-1124](../../packages/lekh/src/core/editor.ts)). The docs page
for the Inspector should say: "wire `onChange` to `set` and undo works; wire
`preview` and `commit` and your saved patches stay small too."

### 4.7 Should `editor.batch(fn)` exist too?

Not for this. Three reasons.

1. A gesture is not synchronous. It spans many pointer events. A
   `batch(fn)` that runs `fn` once cannot hold it. tldraw draws the same line:
   `run(fn)` is sync, marks are for gestures
   ([Editor.ts:1615-1745](https://github.com/tldraw/tldraw/blob/db1c86ea7857/packages/editor/src/lib/editor/Editor.ts#L1615-L1745)).
   Slate's helpers are sync too.
2. Preview and commit do not need one. `commitPreview` is one `setProp`, or
   the width pair `setProp` already writes as one action.
3. ADR-0014 named the one real edge: a Consumer's `fix` composing several
   calls announces per call. That is a separate question with a separate
   answer. If it is ever added, it should be `asOneAction` made public: one
   History entry, one announcement, Ops still one by one, sync only, and no
   way to keep it open across events.

So: keep ADR-0014's "no public batch". Write a new ADR for preview/commit and
the `set` fold, and have it say that preview is not a batch.

### 4.8 Consumer examples

A native colour input. `input` previews, `change` commits.

```tsx
function ColourControl({ control }: { control: ControlDescriptor }) {
  return (
    <input
      type="color"
      defaultValue={String(control.value)}
      // React's onChange is the native `input` event: fires on every move.
      onChange={(event) => control.preview(event.target.value)}
      // The native `change` event: fires when the picker commits.
      ref={(input) => {
        if (!input) return;
        const onCommit = () => control.commit(input.value);
        input.addEventListener("change", onCommit);
        return () => input.removeEventListener("change", onCommit);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") control.cancel();
      }}
    />
  );
}
```

React has no prop for the native `change` event, hence the listener in a ref
callback. Some browsers' colour pickers have no commit step at all (HTML spec,
2.1). In that case `commit` never comes, the preview stays, and the next
action commits it. The `set` fold is there for Consumers who do not bother.

A Radix slider. The names already match.

```tsx
import { Slider } from "radix-ui";

function NumberSlider({ control }: { control: ControlDescriptor }) {
  const value = Number(control.value);
  return (
    <Slider.Root
      defaultValue={[value]}
      min={Number(control.constraints?.min ?? 0)}
      max={Number(control.constraints?.max ?? 100)}
      onValueChange={([next]) => control.preview(next)}
      onValueCommit={([next]) => control.commit(next)}
    >
      <Slider.Track>
        <Slider.Range />
      </Slider.Track>
      <Slider.Thumb onKeyDown={(e) => e.key === "Escape" && control.cancel()} />
    </Slider.Root>
  );
}
```

The docs app's scrubbed number would change in two lines: `setDraft(latest)`
becomes `control.preview(latest)`, and the release calls `control.commit()`.
The Canvas would then move during the scrub, which it does not today.

### 4.9 Open questions, answered (2026-10-04)

1. **Undo mid-gesture:** commit, then undo. Redo brings it back.
2. **`value` shows the preview?** No. `value` is the stored value.
3. **Consumer's own preview pane:** yes, via
   `getDocumentWithPendingChange()`. The long name warns against saving it.
4. **Peers see the drag?** No. Only the committed value.
5. **Merge window:** an option, named `newGroupDelay` like the Text Engine's.
   Default 500 ms.
6. **Commits fold?** A `commit(v)` with nothing pending is `set(v)`, fold
   included. A commit that ends a real drag stays isolated.
7. **Several props:** yes. `editor.preview(blockId, { ...props })`, one Block
   only.
8. **Name:** verb `preview`, noun Pending Change (`CONTEXT.md`).

Also decided: `Share.preview` opens a Pending Change and `Share.widthsIf`
keeps the maths; Escape is the Consumer's `cancel()`, and the Canvas cancels
when it has focus; Diagnostics read the stored Document.

### 4.10 What I could not verify

- AppKit: that a continuous slider drag is one undo group by default.
- Figma: whether peers receive every step of a drag.
- Unlayer: how often `design:updated` fires during a colour drag.
- Excalidraw: the remote-mid-drag snapshot effect is my reading of the code,
  not a test.
- Excalidraw `onIncrement` is in the types but not on the docs page.
- Prakash & Knister, Berlage, Sun: paper content. ACM returned 403.
