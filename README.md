# Broukrutha R

My portfolio: who I am, and four projects with the decision, the measurement and the mistake behind each one.

One bundle of blue lines runs through the whole site. It takes the shape of a caller's voice, a delivery route with a lost reply, three agents at work and a face. The build draws these shapes as still images. The site is complete without any motion, and motion is added on top of it.

| Page | What it is about |
| --- | --- |
| `/` | Profile, the four projects, experience and contact |
| `/work/voice-agent/` | [AI Calling Agent](https://github.com/broukrutha/Ai-Calling-Agent): finding the right passage without making the caller wait |
| `/work/relay/` | [Relay](https://github.com/broukrutha/relay-ndr): what to do when a courier's reply gets lost |
| `/work/agentsphere/` | [AgentSphere](https://github.com/broukrutha/AgentSphere): agents that keep working after the tab closes |
| `/work/pixvault/` | [PixVault](https://github.com/broukrutha/PixVault): testing whether a changed portrait still matches |

Every number comes from the project's own repository, and its limits stand next to it. The "try it" panels replay fixed results in the browser. They make no calls or bookings and need no keys.

## Run it

Use Node.js 22.23.4 or later.

```sh
npm ci
npm run dev
```

## Build and test

```sh
npm run build
npx playwright install chromium
npm test
```

The build checks the types and writes a static site to `dist/`. The tests run against that build, so build first. They cover the first screen at five sizes, every page at nine widths, links, the "try it" panels, keyboard use, a visit without JavaScript and automated accessibility checks. Set `CHROMIUM_PATH` to use a Chromium you already have.

## Where things are

- `src/lines/shapes.ts` holds the line shapes. Each is a function from a line, a position along it and a time to a point, so any shape can turn into any other.
- `src/lines/svg.ts` draws the shapes as SVG files during the build, with a lighter version for phones.
- `src/data/projects.ts` lists the projects and contact links.
- `src/pages/` has one file per page, and `src/layouts/Case.astro` is the frame the case studies share.
- `src/components/Replay.astro` is the "try it" panel.

## Credits

Built with [Astro](https://astro.build). The typeface is a smaller copy of [Mona Sans](https://github.com/github/mona-sans) under the SIL Open Font License; see [`src/fonts`](src/fonts). The face comes from PixVault's engraved face, which was built from [MediaPipe's](https://github.com/google-ai-edge/mediapipe) generic face model (Apache 2.0). The portrait in the PixVault screenshot is a public-domain NASA photo.
