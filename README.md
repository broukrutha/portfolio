# Broukrutha R

I’m an AI Specialist Intern at UBS. This portfolio shows how I approach retrieval, voice latency, reliable workflows and computer vision, with source code and small interactive examples.

Start with the [Calling Agent Playground](https://broukrutha-voice-agent.vercel.app/#playground). Ask “What can you help me with?” by voice or text, then check the timing and sources under **Last turn**. Confirming an appointment creates a real booking. The portfolio only links to the agent. It never activates the microphone, sends a prompt or loads a third-party demo on its own.

| Page | What it is about |
| --- | --- |
| `/` | Profile, four projects with films of each one in use, a list of all projects, experience and contact |
| `/work/voice-agent/` | [AI Calling Agent](https://github.com/broukrutha/Ai-Calling-Agent): finding the right passage without making the caller wait |
| `/work/relay/` | [Relay](https://github.com/broukrutha/relay-ndr): what to do when a courier's reply gets lost |
| `/work/agentsphere/` | [AgentSphere](https://github.com/broukrutha/AgentSphere): agents that keep working after the tab closes |
| `/work/pixvault/` | [PixVault](https://github.com/broukrutha/PixVault): testing whether a changed portrait still matches |

Project measurements include the test conditions and their limits. For example, the 82 of 83 result measures passage retrieval on local sample documents with ChromaDB. The public demo uses a different search backend. The case study panels replay fixed examples in the browser and require no credentials.

## Motion and navigation

Scroll, and the opening knot unties into a caller's voice that leads to the first project. You can also drag the knot, rotate it with the arrow keys or change it between Knot, Orbit and Signal. The project drawings are 3D surfaces that turn towards the pointer, the line above the contact details can be plucked, and films and photos turn to face you as they arrive.

Each project has a film of 14 to 30 seconds, recorded from the real product, with a separate version for phones. It downloads when you come close, plays only while it is on screen and follows three steps. Press a step to jump to it. The text under each film says what was simulated or scripted.

The UBS panel is a knowledge graph in 3D. Drag it to turn it, point at a name to see its links, or press **Next example**. It traces an obligation to its policies and controls, then shows a conflict, a gap and an overlap, and Observability is a small dashboard in the style of Grafana that follows a latency spike to one slow request and to the log line that explains it. All of its names, passages and numbers are made up.

The round button in the corner pauses everything on every page, and so does Space while the knot has focus. The page follows the system preference for reduced motion and uses native scrolling.

WebGL 2 draws the knot and the project surfaces, with a Canvas 2D fallback. Nothing is drawn while it is out of view, and devices without a graphics chip get a lighter version. With JavaScript disabled the build serves SVG drawings and shows all UBS panels and case study outcomes.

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

The build checks the types and writes a static site to `dist/`. The tests run against that build, so build first. They cover the first screen at five sizes, every page at nine widths, demo destinations, the films and their steps, the UBS graph, keyboard and mobile navigation, the motion and its controls, graphics fallbacks, a visit without JavaScript and automated accessibility checks. Set `CHROMIUM_PATH` to use a Chromium you already have.

## Where things are

- `src/components/Hero.astro`, `Work.astro`, `Index.astro`, `Experience.astro` and `Session.astro` contain the homepage sections. `Film.astro` shows a product film with its steps.
- `src/films/` holds the films and their stills, and `src/data/films.ts` their steps, timings and notes.
- `src/motion/` contains the knot (`sculpture.ts`, `ribbon.ts`), the star trails, the pictures in space (`depth.ts`), the films (`film.ts`), headlines and results (`type.ts`), the UBS graph (`graph.ts`) and its observability dashboard (`dash.ts`), the pause switch and the navigation.
- `src/lines/surface.ts` draws the project illustrations as 3D surfaces. `src/lines/animate.ts` is the 2D version for devices without WebGL 2.
- `src/lines/shapes.ts` holds the line shapes. Each is a function from a line, a position along it and a time to a point, so any shape can turn into any other.
- `src/lines/svg.ts` draws the shapes as SVG files during the build, with a lighter version for phones.
- `src/data/projects.ts` lists the projects and contact links.
- `src/pages/` has one file per page, and `src/layouts/Case.astro` is the frame the case studies share.
- `src/components/Replay.astro` is the "try it" panel.

## Credits

Built with [Astro](https://astro.build) and [GSAP](https://gsap.com). The typeface is a smaller copy of [Mona Sans](https://github.com/github/mona-sans) under the SIL Open Font License. See [`src/fonts`](src/fonts). The face comes from PixVault's engraved face, which was built from [MediaPipe's](https://github.com/google-ai-edge/mediapipe) generic face model (Apache 2.0). The portrait in the PixVault film and case study is a public-domain NASA photo. The photos of the school session come from [my LinkedIn post](https://www.linkedin.com/posts/broukrutha-ranga_artificialintelligence-aiineducation-edtech-activity-7473610390380269569-_gTO), and the photo of the NOVUS trophy from a teammate’s post.
