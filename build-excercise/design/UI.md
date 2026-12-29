# Look and components

The choices for [the screens](REQUIREMENTS.md#screens). Light theme only. The code in `src` does not use these yet.

## Color

Neutral ground, one blue for actions and links, and four status colors.

| Token            | Hex       | Use                              | Contrast     |
| ---------------- | --------- | -------------------------------- | ------------ |
| `ink`            | `#17232f` | Text                             | 14.8 on page |
| `muted`          | `#4f5d6d` | Secondary text                   | 6.3 on page  |
| `page`           | `#f5f7f9` | Background                       |              |
| `surface`        | `#ffffff` | Cards and tables                 |              |
| `divider`        | `#dfe4ea` | Lines between things             | Decorative   |
| `control-border` | `#7b8794` | Edges of buttons and inputs      | 3.4 on page  |
| `primary`        | `#1d4f91` | Buttons, links, focus ring       | 7.6 on page  |
| `action`         | `#a8321f` | Needs action. Tint `#fbeeeb`     | 5.9 on tint  |
| `confirm`        | `#7a5200` | To confirm. Tint `#fbf2dc`       | 6.2 on tint  |
| `ok`             | `#1f6b4a` | Paid or received. Tint `#e8f3ec` | 5.7 on tint  |
| `waiting`        | `#4f5d6d` | Not due. Tint `#eceff3`          | 5.8 on tint  |

Text passes WCAG AA (4.5:1) and control edges and the focus ring pass 3:1.

## Status is never color alone

| Status         | Icon            | Words              |
| -------------- | --------------- | ------------------ |
| Needs action   | `CircleAlert`   | "Action needed"    |
| To confirm     | `TriangleAlert` | "To confirm"       |
| Paid, received | `CircleCheck`   | "Paid", "Received" |
| Not due        | `Clock`         | "Not due"          |

Amounts say "short" or "over" in words.

## Type

Inter, served by the app through `@fontsource-variable/inter`, with `system-ui` behind it. Tabular figures everywhere, and money aligns right.

| Use                        | Size | Weight   |
| -------------------------- | ---- | -------- |
| Page title, summary figure | 30px | 700      |
| Section heading            | 18px | 600      |
| Body                       | 16px | 400      |
| Tables, labels, buttons    | 14px | 400, 600 |
| Status chips               | 12px | 600      |

Nothing is smaller than 12px. Sizes are set in `rem` so browser zoom and text settings work.

## Components

[shadcn/ui](https://ui.shadcn.com) on Base UI, its default. The components are copied into the repo and styled with the Tailwind 4 setup already here.

- Add only what a screen uses: Button, Card, Table, Badge, Tabs, Input, Textarea.
- Keep the native element where it does the job: `<select>`, `<details>`, the file input.
- Copied files must pass `pnpm check` as they are written here. Fix them rather than relaxing the rules.

## Icons

[Lucide](https://lucide.dev) through `lucide-react`. Only imported icons are bundled. Icons are hidden from screen readers by default, so the words next to them carry the meaning. An icon-only button needs an `aria-label`.

## Usability rules

- Controls are at least 44px tall.
- Every control works by keyboard and shows a 2px `primary` focus ring.
- Every input has a visible label.
- Wide tables scroll inside their own box.
- One primary button on a screen.
- Loading, empty and error states say what happened and what to do.
