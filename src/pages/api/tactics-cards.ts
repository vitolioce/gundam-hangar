import type { APIRoute } from 'astro';
import catalog from '../../data/tactics.json';
import { catalogResponse } from '../../lib/public-catalog';

export const prerender = true;
export const GET: APIRoute = () => catalogResponse(catalog);
