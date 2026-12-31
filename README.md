# Broukrutha R

My portfolio for software engineering and applied AI roles. Each project describes an engineering decision, includes a small interactive example and links to the underlying code or evaluation.

| Project | URL fragment | Example |
| --- | --- | --- |
| [AI Calling Agent](https://github.com/broukrutha/Ai-Calling-Agent#retrieval) | `#voice` | Compare passage retrieval on 83 questions. The score measures retrieval only. |
| [AgentSphere](https://github.com/broukrutha/AgentSphere/blob/main/agentsphere/backend/core/runs.py) | `#agents` | Approve or skip a simulated write after a parallel run. |
| [PixVault](https://github.com/broukrutha/PixVault#does-it-work) | `#pixvault` | Compare two face recognizers on five portraits after JPEG compression. |
| [Relay](https://github.com/broukrutha/relay-ndr/blob/main/docs/evidence.md) | `#relay` | See how a conditional reply affects a simulated booking. |

The examples replay fixed results and scenarios in the browser. They need no API keys and make no bookings or calls.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

## Build and check

```sh
npm run build
npx playwright install chromium
npm test
```

The build type-checks the TypeScript and creates a static site in `dist/`. Preview it with `npm run preview`. Relative asset paths support hosting in a subdirectory.

Playwright starts its own preview server on port 4181. Set `CHROMIUM_PATH` to use an existing Chromium executable. Tests cover the project examples, browser history, responsive layouts, keyboard controls, animation, automated axe checks and a JavaScript-disabled visit.

## How it works

- `index.html` contains the profile, experience, contact links and project summaries. With scripts disabled, each project links directly to GitHub.
- `src/cases.ts` handles deep links, dialog navigation and the technical write-ups. `src/experiments.ts` contains each example and its data.
- `src/sculpture.ts` projects three parametric curves onto a canvas. Drag or use the arrow keys to rotate, press Space to pause and select the caption to switch shapes. Animation pauses off screen and starts paused when reduced motion is enabled.
- `src/covers.ts` draws the project illustrations. GSAP animates the foreground separately from the static artwork. The PixVault image comes from [the project homepage](https://github.com/broukrutha/PixVault/blob/main/docs/home.jpg).
- `public/` contains the monogram, PixVault image and public résumé. Fonts are bundled locally through Fontsource.
