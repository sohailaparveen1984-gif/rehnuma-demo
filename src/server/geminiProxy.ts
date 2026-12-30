import { GoogleGenAI } from '@google/genai';
import { stripPii } from '../utils/security.ts';

/**
 * Shared server-side Gemini Interactions API helper.
 * Reads GEMINI_API_KEY exclusively from process.env on the server.
 */

export const MAX_OUTPUT_TOKENS = 1024;
export const GEMINI_TIMEOUT_MS = 25000;

const dailyUsage = new Map<string, number>();

function getDailyCap(): number {
  const parsed = Number(process.env.GEMINI_DAILY_REQUEST_CAP ?? '200');
  if (!Number.isFinite(parsed) || parsed <= 0) return 200;
  return Math.min(Math.floor(parsed), 5000);
}

export function checkDailyQuota(): { allowed: boolean; used: number; cap: number } {
  const dayKey = new Date().toISOString().slice(0, 10);
  const cap = getDailyCap();
  const used = dailyUsage.get(dayKey) ?? 0;
  if (used >= cap) {
    return { allowed: false, used, cap };
  }
  dailyUsage.set(dayKey, used + 1);
  // Keep only recent days
  if (dailyUsage.size > 7) {
    const oldest = dailyUsage.keys().next().value;
    if (oldest) dailyUsage.delete(oldest);
  }
  return { allowed: true, used: used + 1, cap };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: GEMINI_TIMEOUT_MS,
    },
  });
}

export async function runSafeGeminiGeneration(rawPrompt: string): Promise<{
  ok: boolean;
  status: number;
  text?: string;
  error?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: 'AI service is not configured on this server yet.',
    };
  }

  const quota = checkDailyQuota();
  if (!quota.allowed) {
    return {
      ok: false,
      status: 429,
      error: 'Daily AI usage limit reached. Please try again tomorrow.',
    };
  }

  const cleanedPrompt = stripPii(rawPrompt);
  if (!cleanedPrompt) {
    return { ok: false, status: 400, error: 'Prompt cannot be empty after removing private details.' };
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: cleanedPrompt,
      system_instruction:
        'Provide concise, accurate, general hospital information for Rehnuma Cosmos Hospital in Budaun, Uttar Pradesh. Do not offer medical diagnoses or request personal identifiers. Keep replies under 350 words.',
      generation_config: {
        max_output_tokens: MAX_OUTPUT_TOKENS,
        thinking_level: 'low',
      },
      store: false,
    });

    return {
      ok: true,
      status: 200,
      text: interaction.output_text ?? '',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream error';
    console.error('[gemini-proxy] Generation failed:', message);
    return {
      ok: false,
      status: 502,
      error: 'Unable to complete request right now. Please try again shortly.',
    };
  }
}

export async function streamSafeGeminiGeneration(
  rawPrompt: string,
  onDelta: (chunk: string) => void
): Promise<{ ok: boolean; status: number; error?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: 'AI service is not configured on this server yet.',
    };
  }

  const quota = checkDailyQuota();
  if (!quota.allowed) {
    return {
      ok: false,
      status: 429,
      error: 'Daily AI usage limit reached. Please try again tomorrow.',
    };
  }

  const cleanedPrompt = stripPii(rawPrompt);
  if (!cleanedPrompt) {
    return { ok: false, status: 400, error: 'Prompt cannot be empty after removing private details.' };
  }

  try {
    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      input: cleanedPrompt,
      system_instruction:
        'Provide concise, accurate, general hospital information for Rehnuma Cosmos Hospital in Budaun, Uttar Pradesh. Do not offer medical diagnoses or request personal identifiers. Keep replies under 350 words.',
      generation_config: {
        max_output_tokens: MAX_OUTPUT_TOKENS,
        thinking_level: 'low',
      },
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        onDelta(event.delta.text);
      }
    }
    return { ok: true, status: 200 };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream error';
    console.error('[gemini-proxy] Stream failed:', message);
    return {
      ok: false,
      status: 502,
      error: 'Unable to complete streaming response right now.',
    };
  }
}
