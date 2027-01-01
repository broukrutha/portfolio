import type { APIRoute, GetStaticPaths } from 'astro'
import { drawStill, stills, type StillName } from '../../lines/svg'

export const getStaticPaths = (() =>
  Object.keys(stills).map((name) => ({ params: { name } }))) satisfies GetStaticPaths

export const GET: APIRoute = ({ params }) =>
  new Response(drawStill(params['name'] as StillName), { headers: { 'Content-Type': 'image/svg+xml' } })
