import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/translate
 *
 * Body: { text: string, apiKey?: string }
 *   - apiKey is optional. If omitted, uses GEMINI_API_KEY env var (preferred).
 *   - Providing apiKey via body lets users supply their own key from browser.
 *
 * Uses Gemini generateContent API to translate Chinese → Burmese.
 *
 * Deploy note (Render):
 *   Set GEMINI_API_KEY in Render service env vars.
 */

const SYSTEM_PROMPT = `You are a professional Chinese-to-Burmese (မြန်မာဘာသာ) translator
specializing in novel / literary translation.

Rules:
1. Translate ONLY from Chinese (zh) to Burmese (မြန်မာဘာသာ).
2. Output ONLY the Burmese translation — no explanation, no notes, no markdown.
3. Maintain novel tone and natural Burmese flow.
4. Keep proper nouns (personal names, place names) consistent.
5. Preserve paragraph breaks and line structure.
6. Do NOT include the original Chinese in your output.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const text: string = (body?.text || '').trim();
    const userKey: string = (body?.apiKey || '').trim();

    if (!text) {
      return NextResponse.json({ error: 'Empty text' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY || userKey;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API key not configured. Set GEMINI_API_KEY env var or provide one in settings.' },
        { status: 401 }
      );
    }

    // Pick model — try latest Pro, fall back to Flash for safety
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120_000);

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\n${text}` }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192
        }
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      console.error('[translate] Gemini error:', err);
      const msg = err?.error?.message || `Gemini API error (${resp.status})`;
      return NextResponse.json({ error: msg }, { status: resp.status });
    }

    const data = await resp.json();
    const translation: string = (data?.candidates?.[0]?.content?.parts || [])
      .map((p: any) => p?.text || '')
      .join('')
      .trim();

    if (!translation) {
      return NextResponse.json({ error: 'Empty response from Gemini' }, { status: 502 });
    }

    return NextResponse.json({ translation, model }, {
      headers: { 'Cache-Control': 'no-store' }
    });
  } catch (e: any) {
    console.error('[translate] exception:', e);
    if (e?.name === 'AbortError') {
      return NextResponse.json({ error: 'Request timed out (120s)' }, { status: 504 });
    }
    return NextResponse.json(
      { error: e?.message || 'Internal error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'cmtrans-novel-portal',
    hasGeminiKey: !!process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash'
  });
}
