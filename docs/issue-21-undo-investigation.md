# Issue #21: multiline paste and undo investigation

## Status

This document records investigation findings and the PR includes a candidate
implementation plus a regression test for review. It does not claim issue #21
is conclusively fixed: the exact behavior could not be reproduced consistently
against the published version.

## Reported behavior

The initial issue described typing text, pasting a line ending in a newline,
typing more text, and pressing Ctrl/Cmd+Z. The undo result was incorrect.

The more specific reproduction reported later is:

1. Type `Type\n`.
2. Paste `Two lines\n\nCopied together\n`.
3. Press Backspace five times.
4. Type `Type\n`.
5. Press Ctrl/Cmd+Z repeatedly until the paste action should be undone.

At that point, `Two lines` was reported to remain in the document. The expected
result is that the whole pasted block is removed, not just part of it.

## Local reproduction and implementation attempts

- With the original controlled textarea in Chromium, the simpler sequence
  (`typed before`, paste `pasted line\n`, `typed after`, Ctrl+Z) produced
  `typed beforepasted line\ntyped afte`: only the last character of the later
  typing was undone.
- A first proposed workaround prevented Ctrl/Cmd+Z. The user correctly noted
  that disabling undo is not the expected behavior.
- A subsequent workaround tracked the paste and removed it immediately on
  Ctrl/Cmd+Z. That did not handle backspaces within the paste and did not
  preserve the browser's normal undo sequence.
- The candidate in this PR tracks pasted text through backspaces and reacts to
  native `historyUndo` input when the browser reaches the paste action. It does
  not blanket-disable Ctrl/Cmd+Z. A Chromium Playwright test for the specific
  sequence passed with this candidate, but its complexity raises
  maintainability concerns. It has not been established as a reliable fix for
  the published app, and should be reviewed with that limitation in mind.

## Relevant implementation details

- `TextInput` in `components.js` is a controlled `<textarea>` whose value is
  `doc.totalString`.
- On each change, React state is updated through `onDocChange`; `TextRenderer`
  separately renders the document.
- A selection-change handler keeps the textarea selection at the end.
- These details may interact with the browser's native undo history, especially
  around multiline paste and subsequent backspaces. This is a plausible cause,
  not a confirmed root cause.
- A native input trace is needed to determine which undo action leaves the
  residual text and whether behavior differs by browser or version.

## Test observations

- The focused Playwright test used the system clipboard and was restricted to
  Chromium because the configured clipboard permissions are not supported by
  Firefox and WebKit.
- The exact backspace-and-undo sequence passed with the later local candidate;
  that result only verifies the candidate and test in the local Chromium
  environment.
- In a full suite run, the undo test and most other tests passed. Three
  syntax-highlighting screenshot comparisons failed in Chromium, Firefox, and
  WebKit: expected page height was 1176px and actual height was 1195px. The
  screenshot test does not exercise undo.
- A later run excluding that screenshot comparison reported 22 passed and 2
  skipped. The skipped cases were the Chromium-only clipboard regression in
  Firefox and WebKit.

## Recommended next investigation

Reproduce against both the published build and the local app, then capture the
browser's native input history during the exact sequence. For example, run this
in DevTools before typing:

```js
const input = document.querySelector('#cursor');
for (const type of ['keydown', 'beforeinput', 'input']) {
  input.addEventListener(type, (event) => {
    console.log(type, event.inputType, event.key, JSON.stringify(input.value));
  });
}
```

Record the browser and version, whether the text was pasted from a real
clipboard, and the textarea value after each undo. Compare the sequence of
`historyUndo` events and values to identify whether the paste is split into
multiple undo units or the controlled value update alters the native history.
Only then decide whether to keep the candidate implementation or whether this
edge case should remain documented without custom undo bookkeeping.
