import serverless from 'serverless-http';
import { app, flushCloudState, syncFromSupabase } from '../../server.ts';

const baseHandler = serverless(app);

interface ServerlessEvent {
  path?: string;
  rawUrl?: string;
  [key: string]: unknown;
}

export async function handler(event: ServerlessEvent, context: Record<string, unknown>) {
  // Preserve /api prefix when Netlify rewrites /api/* -> /.netlify/functions/api/:splat
  const normalizedEvent: ServerlessEvent = { ...event };
  if (
    typeof normalizedEvent.path === 'string' &&
    normalizedEvent.path.startsWith('/.netlify/functions/api')
  ) {
    const suffix = normalizedEvent.path.slice('/.netlify/functions/api'.length);
    normalizedEvent.path = `/api${suffix.startsWith('/') || suffix === '' ? suffix : `/${suffix}`}`;
  }
  if (
    typeof normalizedEvent.rawUrl === 'string' &&
    normalizedEvent.rawUrl.includes('/.netlify/functions/api')
  ) {
    normalizedEvent.rawUrl = normalizedEvent.rawUrl.replace('/.netlify/functions/api', '/api');
  }

  await syncFromSupabase();
  const response = await baseHandler(normalizedEvent as never, context as never);
  await flushCloudState();
  return response;
}
