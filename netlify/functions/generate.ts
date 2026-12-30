import { generateSchema } from '../../src/utils/security.ts';
import { checkRateLimit, extractClientIp } from '../../src/server/rateLimit.ts';
import { runSafeGeminiGeneration } from '../../src/server/geminiProxy.ts';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}

export async function handler(event: NetlifyEvent) {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { Allow: 'POST', 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed.' }),
    };
  }

  try {
    const ip = extractClientIp(event.headers, 'unknown');
    const rl = await checkRateLimit(`netlify:ai:${ip}`, 10, 60);
    if (!rl.allowed) {
      return {
        statusCode: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(rl.retryAfterSec),
        },
        body: JSON.stringify({ error: 'Too many requests. Please wait before trying again.' }),
      };
    }

    let rawBody: unknown = {};
    try {
      rawBody = event.body ? JSON.parse(event.body) : {};
    } catch {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Request body must be valid JSON.' }),
      };
    }

    const parsed = generateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: parsed.error.issues[0]?.message || 'Invalid prompt input.',
        }),
      };
    }

    const result = await runSafeGeminiGeneration(parsed.data.prompt);
    if (!result.ok) {
      return {
        statusCode: result.status,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: result.error }),
      };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: result.text ?? '' }),
    };
  } catch (err) {
    console.error('[netlify/functions/generate] Error:', err instanceof Error ? err.message : 'unknown');
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Unable to process AI request.' }),
    };
  }
}
