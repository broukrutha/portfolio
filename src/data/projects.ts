import type { StillName } from '../lines/svg'

export interface Project {
  slug: 'voice-agent' | 'relay' | 'agentsphere' | 'pixvault'
  name: string
  /** One sentence that says what it is, for the home page and search results. */
  summary: string
  still: StillName
  code: string
  /** The public entry point. Never include access tokens in these URLs. */
  demo?: string
  builtWith: string[]
}

const github = 'https://github.com/broukrutha/'

/** In the order the site shows them. */
export const projects: Project[] = [
  {
    slug: 'voice-agent',
    name: 'AI Calling Agent',
    summary:
      'A multilingual voice agent that answers questions from documents and books appointments after confirmation.',
    still: 'voice',
    code: github + 'Ai-Calling-Agent',
    demo: 'https://broukrutha-voice-agent.vercel.app/#playground',
    builtWith: ['Python', 'FastAPI', 'LiveKit', 'ChromaDB'],
  },
  {
    slug: 'relay',
    name: 'Relay',
    summary:
      'A missed-delivery assistant that agrees on a new time, books it with the courier and records the customer’s consent.',
    still: 'route',
    code: github + 'relay-ndr',
    demo: 'https://relay-ndr.vercel.app/desk',
    builtWith: ['Python', 'FastAPI', 'PostgreSQL'],
  },
  {
    slug: 'agentsphere',
    name: 'AgentSphere',
    summary:
      'A workspace where AI agents split up a task, work in parallel and ask for approval before changing data.',
    still: 'lanes',
    code: github + 'AgentSphere',
    builtWith: ['LangGraph', 'FastAPI', 'PostgreSQL', 'Next.js'],
  },
  {
    slug: 'pixvault',
    name: 'PixVault',
    summary:
      'A computer vision experiment that tests how small changes to a portrait affect face matching after JPEG compression.',
    still: 'face',
    code: github + 'PixVault',
    builtWith: ['Python', 'PyTorch', 'OpenCV'],
  },
]

export const project = (slug: Project['slug']) => projects.find((p) => p.slug === slug)!

/** The project after this one. The last leads back to the first. */
export const nextProject = (slug: Project['slug']) =>
  projects[(projects.findIndex((p) => p.slug === slug) + 1) % projects.length]!

export const links = {
  email: 'rangabroukrutha@gmail.com',
  github: 'https://github.com/broukrutha',
  linkedin: 'https://www.linkedin.com/in/broukrutha-ranga-653578282/',
  resume: '/Broukrutha-R-Resume.pdf',
}
