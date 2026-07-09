# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository overview

This repo contains a single file: `index.html`. It is a self-contained, client-side-only interactive demo/pitch mockup for "World Set AI," a fictional AI-powered parenting and co-parenting platform. There is no backend, no build system, no package manager, no test suite, and no framework beyond a CDN-loaded Tailwind CSS and Google Fonts. Everything — markup, styles, and application logic — lives inside `index.html`.

There is currently no README, no `.cursor/rules`, no `.github/copilot-instructions.md`, and no other config files in the repo.

## Running the app

There is no build or dev server. Open `index.html` directly in a browser, or serve the directory with any static file server, e.g.:

```
python3 -m http.server 8000
```

Then visit `http://localhost:8000/index.html`.

There is no lint, test, or build command — none are configured, and none should be invented.

## Architecture

The whole app is a hand-rolled, framework-free single-page app driven by a global `state` object and a `render()` function that does a full innerHTML re-render of `<div id="app">` on every state change (no virtual DOM, no diffing).

Key pieces, in the order they appear in `index.html`:

- **`<head>`**: Tailwind is loaded via `<script src="https://cdn.tailwindcss.com">` and configured inline (custom `brand`/`sand`/`ink`/`cream`/`amber` color palette, `Fraunces`/`Inter` fonts). A `<style>` block defines small reusable utility classes used throughout the markup (`.card`, `.btn`, `.btn-p/.btn-o/.btn-g`, `.inp`, `.badge`, `.navlink`, `.timeline`/`.dot`, etc.) — prefer reusing these classes over inventing new inline styles when adding markup.
- **`state`**: a single mutable object holding all app data — auth (`authed`, `email`), current view/nav (`view`, `menuOpen`), UI filter/search fields (`recordsTab`, `marketCat`, `marketQuery`, `vaultQuery`, `assistantInput/Output`), and the seeded demo data collections: `children`, `custody` (custody exchanges), `evidence` (evidence vault entries), `school`, `medical`, `providers` (marketplace listings), `rewrites` (canned AI message-rewrite examples), and `tip` (dashboard AI tip). Dates for seed data are generated relative to "today" via `isoFromNow(n)` so the demo always looks current.
- **Helpers**: `isoFromNow`, `fmt`, `daysUntil`, `rel` (relative date formatting), `esc` (HTML-escaping — always used when interpolating user-entered or state text into markup), `badge()` (renders a colored pill).
- **Routing**: there is no router/URL state. `go(view)` sets `state.view` and calls `render()`. `login()`/`logout()` toggle `state.authed` and reset `state.view`.
- **Page/view functions**: each major screen is a function that returns an HTML string: `landing()` (marketing/pitch-deck page mirroring an investor deck section-by-section), `authScreen()` (demo login, accepts any credentials), and, once "authed," `shell(content)` (sidebar/topbar app chrome) wrapping one of `pageDashboard()`, `pageAssistant()`, `pageCalendar()`, `pageVault()`, `pageRecords()`, `pageMarketplace()`, `pageSettings()`. `NAV` is the single source of truth for sidebar/mobile-menu links.
- **Mutation functions**: plain functions like `addCustody()`, `addEvidence()`, `addSchool()`, `addMedical()`, `doRewrite()` read values directly out of the DOM by `getElementById`, validate with a bare `alert()` on missing fields, push/unshift into the relevant `state` array, and call `render()`. There is no persistence — a page refresh resets all data to the seeded defaults.
- **`calmRewrite(text)`**: looks up a canned rewrite from `state.rewrites` by exact (case-insensitive) input match, otherwise falls back to a generic templated response. This simulates the "AI message rewriting" feature without calling any real AI API.
- **Entry point**: `render()` is called once at the bottom of the script and thereafter on every state change; it always fully replaces `#app`'s `innerHTML` based on `state.authed` and `state.view`.

### Conventions to follow when editing

- Keep everything in `index.html` unless the user explicitly asks to split it into multiple files/introduce a build step — this is intentionally a single-file demo.
- Follow the existing style: template strings built with plain string concatenation/`.map().join("")`, inline `onclick="..."` handlers referencing global functions, Tailwind utility classes plus the custom `.card`/`.btn`/`.inp`/`.badge` classes defined in the `<style>` block.
- Always run user-supplied/state-derived text through `esc()` before interpolating into HTML strings to avoid breaking markup or introducing XSS.
- New "AI" features should follow the existing pattern of canned/simulated responses (see `calmRewrite`) rather than calling a real external API, since there is no backend and no API keys configured.
- The "Technology Stack" section in `landing()` (React Native, Firebase/Supabase, OpenAI APIs, AWS, Twilio) describes an aspirational future product, not the actual implementation of this demo — don't treat it as the real architecture.
