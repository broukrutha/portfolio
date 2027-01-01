import type { ShapeName } from '../lines/shapes'

export interface Project {
  slug: 'voice-agent' | 'relay' | 'agentsphere' | 'pixvault'
  name: string
  /** One sentence that says what it is, for the home page and search results. */
  summary: string
  /** The same in a few words, for the list of all projects. */
  brief: string
  still: ShapeName
  code: string
  /** Public demo URL. Keep credentials out of these links. */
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
      'A phone agent that answers questions from your documents and books appointments in English and Indian languages.',
    brief: 'Answers calls from your documents and books appointments, in English and Indian languages.',
    still: 'voice',
    code: github + 'Ai-Calling-Agent',
    demo: 'https://broukrutha-voice-agent.vercel.app/#playground',
    builtWith: ['Python', 'FastAPI', 'LiveKit', 'ChromaDB'],
  },
  {
    slug: 'relay',
    name: 'Relay',
    summary:
      'A chat assistant for missed deliveries. It finds a new time with the customer, books it with the courier and keeps the proof.',
    brief: 'Rebooks missed deliveries over chat and keeps the proof.',
    still: 'route',
    code: github + 'relay-ndr',
    demo: 'https://relay-ndr.vercel.app/desk',
    builtWith: ['Python', 'FastAPI', 'PostgreSQL'],
  },
  {
    slug: 'agentsphere',
    name: 'AgentSphere',
    summary:
      'A workspace where a team of AI agents splits up a task, works side by side and merges the results into files.',
    brief: 'Runs a team of AI agents on one task, with your approval where it matters.',
    still: 'lanes',
    code: github + 'AgentSphere',
    builtWith: ['LangGraph', 'FastAPI', 'PostgreSQL', 'Next.js'],
  },
  {
    slug: 'pixvault',
    name: 'PixVault',
    summary:
      'An app that changes a portrait slightly, then checks whether two face recognition models can still match it after JPEG compression.',
    brief: 'Changes a portrait so face recognition struggles to match it, then tests the result.',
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
  session:
    'https://www.linkedin.com/posts/broukrutha-ranga_artificialintelligence-aiineducation-edtech-activity-7473610390380269569-_gTO',
  resume: '/Broukrutha-R-Resume.pdf',
}
