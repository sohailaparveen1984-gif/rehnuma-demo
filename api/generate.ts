import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateSchema } from '../src/utils/security.ts';
import { checkRateLimit, extractClientIp } from '../src/server/rateLimit.ts';
import {
  runSafeGeminiGeneration,
  streamSafeGeminiGeneration,
} from '../src/server/geminiProxy.ts';

export const config = {
  maxDuration: 30,
};

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => VercelResponse;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const ip = extractClientIp(req.headers, 'unknown');
    const rl = await checkRateLimit(`vercel:ai:${ip}`, 10, 60);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({ error: 'Too many requests. Please wait before trying again.' });
    }

    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid prompt input.',
      });
    }

    if (parsed.data.stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      const result = await streamSafeGeminiGeneration(parsed.data.prompt, (delta) => {
        res.write(`data: ${JSON.stringify({ delta })}\n\n`);
      });
      if (!result.ok) {
        res.write(`data: ${JSON.stringify({ error: result.error })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    const result = await runSafeGeminiGeneration(parsed.data.prompt);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.status(200).json({ text: result.text ?? '' });
  } catch (err) {
    console.error('[vercel/api/generate] Error:', err instanceof Error ? err.message : 'unknown');
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Unable to process AI request.' });
    }
    res.end();
  }
}
