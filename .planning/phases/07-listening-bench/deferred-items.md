# Phase 7 deferred items

Found while executing a plan, outside that plan's scope, not fixed.

| Found in | Item | File | Note |
|----------|------|------|------|
| 07-11 | The demo's explanation says "The moving background is decorative, not a spectrogram or a visualisation of these bands." Phase 3 removed the moving background, so the sentence describes something that is not on the page. | dashboard-next/src/components/experience/DemoState.tsx | Delete the sentence, or leave it until the page retires (Phase 17). |
| 07-11 | Legacy muted text (`--text-muted` #6b6560 on the glass panel) is about 2.7:1, below WCAG AA 4.5:1. The new playing, citation and source lines use it, as the plan asked. `a11y.spec.ts` excludes `color-contrast` on every `/experience` state, so no test reports it. | dashboard-next/src/styles/legacy.css | Legacy look; affects every legacy muted line, not only the new ones. |
