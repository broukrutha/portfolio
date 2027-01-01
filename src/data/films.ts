import type { ImageMetadata } from 'astro'
import agents from '../films/agentsphere.mp4'
import agentsPhone from '../films/agentsphere-phone.mp4'
import agentsPhoneStill from '../films/agentsphere-phone.jpg'
import agentsStill from '../films/agentsphere.jpg'
import pixvault from '../films/pixvault.mp4'
import pixvaultPhone from '../films/pixvault-phone.mp4'
import pixvaultPhoneStill from '../films/pixvault-phone.jpg'
import pixvaultStill from '../films/pixvault.jpg'
import relay from '../films/relay.mp4'
import relayPhone from '../films/relay-phone.mp4'
import relayPhoneStill from '../films/relay-phone.jpg'
import relayStill from '../films/relay.jpg'
import voice from '../films/voice.mp4'
import voicePhone from '../films/voice-phone.mp4'
import voicePhoneStill from '../films/voice-phone.jpg'
import voiceStill from '../films/voice.jpg'
import type { Project } from './projects'

interface Cut {
  src: string
  still: ImageMetadata
  /** When each step starts, in seconds. */
  starts: [number, number, number]
}
export interface Film {
  wide: Cut
  phone: Cut
  /** Describes the still, which stands in for the film when nothing may move. */
  alt: string
  /** How it was recorded. */
  note: string
  steps: [name: string, text: string][]
}

/** Recordings of the real products, 14 to 30 seconds each. */
export const films: Record<Project['slug'], Film> = {
  'voice-agent': {
    wide: { src: voice, still: voiceStill, starts: [0, 5, 9] },
    phone: { src: voicePhone, still: voicePhoneStill, starts: [0, 4.45, 7.85] },
    alt: 'The voice agent’s console. It has answered a typed question and opened the passage that the answer came from.',
    note: 'Recorded on the live demo with typed questions. The demo takes speech too.',
    steps: [
      ['Ask a question', 'The agent searches the uploaded documents before it answers.'],
      ['Check the source', 'One click opens the passage behind the answer.'],
      ['Switch to Telugu', 'It notices the new language and answers in it.'],
    ],
  },
  relay: {
    wide: { src: relay, still: relayStill, starts: [0, 6.22, 14.54] },
    phone: { src: relayPhone, still: relayPhoneStill, starts: [0, 5.75, 12.45] },
    alt: 'Relay’s operations desk shows how a delivery was booked, from the customer’s words to what the courier system holds now.',
    note: 'Recorded on the public demo. The order, the names and the courier are simulated.',
    steps: [
      ['A delivery is missed', 'The customer opens the chat and asks for Monday morning.'],
      [
        'They change their mind',
        '“Subah nahi, shaam ko” means “not morning, evening”. Relay reads the new time back and waits for a yes.',
      ],
      ['The desk has the proof', 'Staff see the messages, the booking and what the courier holds now.'],
    ],
  },
  agentsphere: {
    wide: { src: agents, still: agentsStill, starts: [0, 6.19, 10.27] },
    phone: { src: agentsPhone, still: agentsPhoneStill, starts: [0, 6, 9.84] },
    alt: 'AgentSphere during a run, with the words “3 at once”. Research, design and coding agents work at the same time while a reviewer waits.',
    note: 'Recorded on my machine with scripted model replies, so a whole run fits in 20 seconds.',
    steps: [
      ['Describe the task', 'AgentSphere splits it between agents and shows the plan.'],
      ['Allow the code step', 'The coding agent waits until you hold the button.'],
      [
        'Watch three at once',
        'Research, design and code run together. A reviewer then checks the result.',
      ],
    ],
  },
  pixvault: {
    wide: { src: pixvault, still: pixvaultStill, starts: [0, 9.47, 19.8] },
    phone: { src: pixvaultPhone, still: pixvaultPhoneStill, starts: [0, 9.33, 21.1] },
    alt: 'PixVault’s result page. A portrait is split into before and after, and three recognisers each report that it no longer matches.',
    note: 'Recorded in the PixVault app, with the wait cut short. The portrait is a public-domain photo from NASA. I edited the copy for this test.',
    steps: [
      ['Protect a photo', 'PixVault finds the face and changes its brightness, a little at a time.'],
      [
        'Test the result',
        'Three recognisers stop matching this face. One of them took no part in the change.',
      ],
      ['Check a copy', 'The shuttle is gone from this copy. PixVault finds the edit and marks it.'],
    ],
  },
}
