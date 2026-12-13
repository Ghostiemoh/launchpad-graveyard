# Motion language

Launchpad Graveyard shows financial data. Motion has one job: guide the eye to the number that matters, then get out of the way. Tokens live in `src/components/motion.tsx` (`MOTION`, `TIMING`, `DETAIL_TIMING`). Everything that moves uses them.

## Personality: Corporate (calm, precise)

Calm-sharp on the tone matrix: deliberate, clean, unhurried. No bounce, no overshoot. Bounce on money reads as a toy.

| Property | Choice |
|---|---|
| Entrance curve | `cubic-bezier(0.22, 1, 0.36, 1)`: fast start, soft landing. Used for every entrance, line draw, number roll and button press. |
| Exit curve | `cubic-bezier(0.4, 0, 1, 1)`, only if something has to leave |
| Base unit | 0.4s. Micro 0.2s (rows, buttons, chart points), enter 0.4s (cards), big 0.8s (number rolls, line draws) |
| Stagger | 60ms between grouped items. Chart lines 120ms (2x). Home sections 180ms (3x). |
| Travel | Cards rise 12px, rows 8px. Buttons press to 0.97. Zero overshoot anywhere. |
| Holds | Sections land one at a time, each finishing its move before the next is the focus |
| Reduced motion | `MotionConfig reducedMotion="user"`: movement off, content shows at once. Number rolls render as plain text. |

## Hierarchy

| Tier | What | How it moves |
|---|---|---|
| Hero | The headline figure: "98%" on the home page, the lifespan on a death certificate, the dead count on a wallet page | The only number that rolls. 0.8s, first thing after the shell. |
| Support | Cards, table rows, fact rows, chart lines | Rise or draw on the entrance curve, staggered, never competing with the hero |
| Texture | Page background | Two glows (blue top left, teal top right) and a faint blue one low on the page, drifting a few percent of the screen over 30s, 38s and 46s loops. Transform only, so it never repaints. Brightest point 25/255 against text at about 239. Stops for reduced motion, pauses in hidden tabs. `AmbientBackground` and `.ambient` in `globals.css`. |

## Restraint

- One number roll per page. The method figures below the fold used to roll as well; that was a second "wow" and is gone.
- Cards below the fold rise when scrolled to, not on a timer while off screen.
- Nothing loops while someone is reading. Charts draw once.
- Hover and press: transform only, 0.2s, on the entrance curve. No colour animations on data.

## Storyboards

Home and detail-page timelines are at the top of `src/components/motion.tsx`. Change a delay there, not inline.

## Checklist before shipping motion

- Uses `MOTION` tokens: no stray `ease`, `linear`, springs or magic numbers
- Durations are 0.2s, 0.4s or 0.8s
- Staggers are multiples of 60ms
- Exactly one hero per page, and only it rolls
- Works with reduced motion on
