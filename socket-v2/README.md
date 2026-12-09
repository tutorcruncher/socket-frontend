# TutorCruncher Socket v2

A ground-up rebuild of the embeddable TutorCruncher Socket widget:
**Vite + React 18 + TypeScript + Tailwind v4**, following the TutorCruncher2
**UI2** design system. It talks to TutorCruncher's widget API
(`/widgets/<public_key>/...`, TutorCruncher2 `TutorCruncher/widgets/`), and each
widget is set up in TutorCruncher under Settings > Integrations > Widgets.

## Embedding

TutorCruncher's widget editor gives the snippet:

```html
<script src="https://.../socket.js" async></script>
<div data-tc-widget="pk_..."></div>
```

The bundle mounts every `[data-tc-widget]` on the page (and any added later), reads
the widget's kind and settings from `GET options/`, and draws it. Optional
attribute: `data-api-root`. A page can also mount one itself with
`tcWidgets.mount('pk_...', { element: '#here' })` (`window.socket(...)` is the same).

## Why a rebuild

The original (`../`) is React 16 class components, CRA + react-app-rewired, raw XHR,
hand-rolled SCSS. This project modernises that with hooks, a typed API layer
(TanStack Query), a component-based design system, and a single self-contained
`socket.js` bundle built by Vite.

## Architecture

```
src/
  embed.tsx              # Library entry: mounts [data-tc-widget], defines window.socket()
  main.tsx               # Dev-only harness (tabbed demo); not in the bundle
  preview.tsx            # The widget editor's preview page (preview.html)
  Root.tsx               # A widget: router, query cache, config
  styles/socket.css      # Tailwind v4 + UI2 tokens, scoped under .tcs-root
  config/                # Config types, defaults/strings, buildConfig, React context
  api/                   # fetch client, response types, TanStack Query hooks, options
  lib/                   # formatting, calendar, utils, sign-in session, editor-origin check
  components/
    ui/                  # Design-system primitives (Button, Modal, Card, Badge,
                         #   Alert, Spinner, EmptyState, Markdown, Stars, Icons)
    shared/              # Photo, ErrorView, and the pieces flows share: FlowLayout
                         #   (stepper + rail), SummaryList, TermsCheckbox, DeliveryToggle
    contractors/         # Contractors list/grid, filters, pagination, detail modal
    enquiry/             # Dynamic schema-driven form + plain/modal entry points, and
                         #   the subject enquiry (lesson request with preferred times)
    appointments/        # Lessons: search, calendar, signed-in booking, my bookings
    packages/            # Buy prepaid credit: cards, checkout, confirmation
    App.tsx              # Mode router
```

### Key design decisions

- **Embeddable, style-isolated.** Tailwind utilities use the `tw:` prefix and the
  reset is scoped to `.tcs-root`, so the widget never leaks styles into (or inherits
  a broken reset from) the host page. Modals portal into a `.tcs-root` container.
- **Configured in TutorCruncher.** What a widget shows comes from its settings in
  TutorCruncher (`GET options/`), not the embed. The embed may still pass
  `messages`, `event_callback` and the `format_*` hooks; `window.socket()` returns
  `{ goto, config }`.
- **Single bundle.** `vite build` emits one `dist/socket.js` (IIFE) with CSS injected
  by JS, so embeds include one `<script>`.
- **Small bundle (~99 kB gzip).** React is aliased to `preact/compat` and
  `react-select` was replaced by a custom `Combobox`, cutting the bundle from
  ~243 kB → ~71 kB gzip. `@sentry/react` was swapped for a tiny dependency-free
  error reporter (`lib/errorReporter.ts`).
- **Typed data layer.** TanStack Query gives caching, dedup, request cancellation and
  loading/error states the legacy app lacked.

## Routing on a host page

The widget runs on a customer's own server (which has no SPA catch-all), so there are
two safe `router_mode`s, and **no `history` mode** (it would 404 on a host refresh):

- **`hash`** (default for tutors, lessons and the enquiry modal): deep-links to
  `abc.com/#/2418960-amala-h`. The `#` is never sent to the server, so direct visits
  and refreshes always load `abc.com/` and the widget re-opens the view client-side.
  No host config required, and links are shareable.
- **`memory`** (default for `enquiry`, `subject-enquiry` and `packages`, which never navigate): keeps all
  routing in memory and **never touches the host URL**: no `#/` is appended. Trade-off:
  no deep-linking and the back button won't close a modal. Opt into it for any mode if
  you want zero URL impact.

Legacy embeds that still pass `router_mode: 'history'` are coerced to `hash` with a
console warning, so they keep working (and stop 404-ing on refresh).

## Setup

```sh
npm install
cp .env.example .env.local   # API root and the demo's widget keys
npm run dev                  # tabbed demo at http://127.0.0.1:5173
npm run build                # -> dist/socket.js and dist/preview.html
npm run typecheck
npm run lint                 # ESLint 9 (eslint.config.js): TypeScript and React hooks rules
npm test                     # Vitest, once; `npm run test:watch` to keep it running
```

Tests sit beside the code they cover (`src/**/*.test.ts`) and run in Node with the
timezone and locale fixed (`vitest.config.ts`). They cover the pure logic: config
resolution, URL building and error messages, tutor links, date grouping and the month
grid, money and duration formatting, the editor-origin check and the sign-in's expiry.

## The editor's preview

TutorCruncher's widget editor frames `preview.html?kind=<kind>[&key=<public key>]`
and posts it the unsaved settings on every change, and on every step:

```
{type: 'tc-widget-preview', version: 1, kind, name, key, config, labels, branch, screen}
```

The page draws the widget from those settings and example data (`api/example.ts`,
which follows the API's rules for what a card, profile and form show). It never
calls the API, never sends a form and never signs anyone in. `screen` opens the
part the editor's step is about: `profile` and `contact` (a tutor), `request` (a
lesson request). It asks for the settings with `tc-widget-preview-ready` once it
is listening.

It accepts messages only from its parent frame on `https://*.tutorcruncher.com`,
plus any origins in `VITE_PREVIEW_PARENT_ORIGINS` (and TutorCruncher2 on
`localhost:8000` under `npm run dev`). Wherever it is published, the host must send
a `Content-Security-Policy: frame-ancestors` naming only TutorCruncher's origins.

`npm run dev` serves it at `http://localhost:5173/preview.html`, which is
TutorCruncher2's default `WIDGETS_PREVIEW_URL`. `npm run build` writes
`dist/preview.html` and its assets beside `dist/socket.js`; the example data is in
the preview's own script, not in `socket.js`.

### Local testing against TutorCruncher2

Run TutorCruncher2 on `:8000`, then in its Widget settings tick **Allow localhost**
and create one widget per demo tab. Put their public keys in `.env.local`
(`VITE_DEMO_KEY_*`) with `VITE_WIDGETS_API_ROOT=http://localhost:8000/widgets`.

The demo must run on `http://127.0.0.1:5173`, not `localhost:5173`: TutorCruncher
treats `localhost:5173` as its widget editor's preview page, which may only read
(no enquiries, no sign-in, no captcha). `npm run dev` binds to 127.0.0.1, and the
demo redirects a `localhost` visit there.

Signing in to book lessons uses a TutorCruncher Client login in a pop-up; the
branch's Client login must be on. Enquiries need the Turnstile captcha, which
TutorCruncher serves; its local site key is Cloudflare's always-pass test key.

## Status

| Section | State |
|---|---|
| Core embed + config + design system | ✅ Done |
| Tutors (grid/list, category and location filters, pagination, profile modal, contact form) | ✅ On TutorCruncher's API |
| Enquiry (form from the widget's fields, inline or modal, Turnstile captcha, terms) | ✅ On TutorCruncher's API |
| Lessons (search by lesson type and online/classroom, calendar, sign in to book, my bookings, cancel) | ✅ On TutorCruncher's API. Guest booking and paying at booking wait on TutorCruncher |
| Subject enquiry (subject, weekly preferred times, contact; inline or modal) | ✅ On TutorCruncher's API |
| Packages (buy prepaid credit) | 🔨 UI on a mock layer: TutorCruncher has no packages API yet (ROADMAP §3.8) |
| Bundle optimisation (preact, custom combobox, no Sentry) | ✅ Done |
| UX polish (skeletons, photo fallbacks, modal focus-trap, reduced-motion) | ✅ Done |

See **[ROADMAP.md](./ROADMAP.md)** for the prioritised next steps, known gaps, and the
API fields needed to unlock reviews / pricing / availability.

### Known follow-ups

- **Guest booking and payments**: TutorCruncher sends `guest_booking` and `payment` as
  null for now, so lessons are booked signed in and invoiced as usual.
- **Component tests**: the tests cover pure logic only. Rendering flows (booking,
  enquiry submit) would need a DOM environment and Testing Library.
- **Further bundle trimming**: per-mode code-split is intentionally skipped to keep the
  single-file embed; TanStack Query/marked/dompurify are the remaining large deps.
