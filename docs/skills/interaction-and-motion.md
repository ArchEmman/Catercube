# Interaction design and motion

**Use when implementing state changes, feedback, onboarding, or gestures.** Distilled from wshobson interaction-design and Impeccable/Unslop design principles.

## Motion has a job
Use motion to confirm user action, explain spatial change, draw focus to important feedback, or preserve continuity. If it does none of these, remove it. Favor a small consistent motion scale: short feedback around 100–150ms, simple state transitions 200–300ms, larger overlays/route transitions 300–500ms only where useful. Treat these as starting points, not mandates.

## Behavior
- Define the event/state being communicated, including before/after, loading, success, failure, retry, and interruption.
- Feedback must match server-confirmed truth: payment pending is not paid; booking request is not accepted; upload progress is not completed.
- Use transforms/opacity for composited animation where possible. Avoid layout-thrashing animation, persistent pulsing, excessive parallax, and motion blocking input.
- Ensure animations are interruptible and do not delay primary actions. Clean up timers/listeners and avoid memory leaks.
- Respect OS/browser reduced-motion preferences and provide a useful static state.
- Do not require drag/swipe when a visible accessible button alternative can accomplish the action. Gestures should work on touch and not accidentally consume page scroll.
- Loading UI should clarify progress or preserve expected layout; errors name what happened and provide a next action; empty state invites a relevant first action.
- Use action labels consistent with outcome across CTA, confirmation, and status text. Avoid generic “Submit” where a specific verb is clearer.

Review motion on an actual rendered experience and, where relevant, low-end hardware. Do not infer touch behavior from screenshot or desktop emulation.