# Figma plugin: UI MVP

Generates the Job Tracker wireframes in Figma: user flows, components with variants and color
variables, and 19 screens (17 mobile at 390 px, 2 desktop at 1280 px), with focus order notes.

## Build

From this folder, in PowerShell (Docker, no local Node needed):

```powershell
docker run --rm -v "${PWD}:/app" -w /app node:24-alpine sh -c "npm ci && npm run check"
```

`check` runs the type checker, builds `dist/code.js` and runs it against a fake of the Figma API.
It fails if a text is under 4.5:1 contrast, or a button or field is under 44 px or has a border
under 3:1. It also writes `dist/preview.html`, an approximation of the result.
It does **not** replace running the plugin in Figma.

## Run

1. In Figma Desktop, create a new design file in **Drafts**.
2. Plugins > Development > Import plugin from manifest, and pick `manifest.json` (only once).
3. Plugins > Development > Job Tracker UI MVP.

It only runs in an empty file, so it never overwrites prototype links or manual edits.

## Structure

`tokens.ts` (colors, type) → `primitives.ts` (auto layout) → `components.ts` (variants) →
`screens.ts` and `flows.ts` (content) → `main.ts` (startup).

## Known gaps

- Notes have no screens: the API has no endpoints for them yet.
- Only the list and the detail have a desktop version.
