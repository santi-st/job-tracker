# Material UI, used only through wrappers in `frontend/src/components/`

The frontend uses **Material UI** (`@mui/material` v9, styled with Emotion) for its visual components: fields, selects, buttons, cards, chips, skeletons, alerts and, coming next, the confirmation dialog (wireframe 3.4) and the date picker for Interviews (5.1). Those last two are the pieces that would cost the most to build by hand with good accessibility.

**MUI is only imported inside `src/components/`.** Features and pages use our own components (`Button`, `TextField`, `Select`…), which wrap MUI's with the project's defaults. ESLint enforces it: `no-restricted-imports` fails on `@mui/*` or `@emotion/*` anywhere else in `src/`.

How it's wired:

- `components/theme/tokens.ts` holds the design tokens (from `design/figma-plugin`) and is their **single source**. The MUI theme (`theme.ts`) is built from it, and so are the `--color-*`, `--text-*` and `--touch-target` CSS variables the CSS Modules use (`css-variables.ts`, emitted on `:root` by `GlobalStyles`). They can't drift apart.
- `components/AppProviders.tsx` (a Client Component, in the root layout) wraps the app in `AppRouterCacheProvider` from `@mui/material-nextjs/v16-appRouter`, which puts the styles Emotion generates while streaming into `<head>`, so the server HTML arrives styled.
- `enableCssLayer` puts MUI's styles in `@layer mui`. Unlayered CSS (our CSS Modules) always wins over a layer, so adjusting a MUI component never means fighting its selectors.
- `globals.css` declares `@layer base, mui;` and keeps its reset (`box-sizing`, `body`) in `base`, **below** MUI. Unlayered, that reset beat MUI on every element: it forced `border-box` on MUI's inputs, whose height assumes `content-box`, and the select's text vanished. The one global rule left unlayered is the focus ring, which must beat MUI's `outline: 0` on buttons; fields are left out of it because they show focus with their own border.

## Considered options

- **Keep writing every component by hand** (CSS Modules only). Least JavaScript, but dialogs, menus and date pickers with correct focus and keyboard handling are a lot of work and easy to get subtly wrong.
- **Import MUI directly from `features/` and pages.** Less code now, but the defaults (native selects, sizes, variants) would be decided at every call site, components would know about MUI as well as their entity, and replacing MUI would touch the whole app.
- **A headless library (Radix, React Aria) plus our own CSS.** Accessible behavior without a visual system: we'd still style everything. A good fit if the look must match the wireframes exactly; less so for "solve aesthetics and behavior" at once.
- **Pigment CSS** (MUI's zero-runtime styling). Removes Emotion's runtime, but it needs its own build plugin and still lags behind Emotion; worth revisiting if the JavaScript cost starts to matter.

## Consequences

- **More JavaScript in the browser.** Client JS of a production build (gzip, all chunks): 190.7 KB without MUI, 221.1 KB with Emotion, the theme and the provider, 253.5 KB with the generic components wrapped, **257.4 KB** with the cards, grid and page frame too (+35%). CSS went down, from 2.3 to 1.7 KB, as styles moved to Emotion. MUI's components are Client Components: what used to be HTML from the server now also ships its JavaScript.
- **Working without JavaScript needs care.** Where it matters (the status filter), the wrapper uses the native element (`NativeSelect`) instead of MUI's JavaScript menu.
- **The look is Material, tuned by the theme.** Close to the wireframes, not identical. Status colors and the touch target come from the tokens, so the contrast checked in the design still holds.
- **One place to change.** A new default, a different variant or another library is a change inside `src/components/`; features keep their props.
- **Wrappers are extra code to write**: thin, and tested like any other component.
- **MUI's `Card` clips what's drawn outside it** (`overflow: hidden`), our focus ring included: `CardLink` sets `overflow: visible` so a keyboard User sees which card has the focus.
- **Next's `Link` inside MUI** (`component={Link}`) needs a `"use client"` wrapper in Next 16, since a function can't be passed to a Client Component from the server. That wrapper also lives in `src/components/`.
