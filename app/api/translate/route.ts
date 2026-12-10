import { NextRequest, NextResponse } from 'next/server';

const SYSTEM_PROMPT = `You are a professional Chinese-to-Burmese (မြန်မာဘာသာ) translator
specializing in novel / literary translation.

Rules:
1. Translate ONLY from Chinese (zh) to Burmese (မြန်မာဘာသာ).
2. Output ONLY the Burmese translation — no explanation, no notes, no markdown.
3. Maintain novel tone and natural Burmese flow.
4. Keep proper nouns (personal names, place names) consistent.
5. Preserve paragraph breaks and line structure.
6. Do NOT include the original Chinese in your output.`;

/**
 * MyMemory free translator — no API key, no geographic restrictions.
 * Quality is lower than Gemini but works everywhere.
 */
async function translateWithMyMemory(text: string): Promise<string | null> {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=zh|my`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!resp.ok) return null;
    const data = await resp.json();
    const result = data?.responseData?.translatedText;
    if (!result || typeof result !== 'string') return null;
    return result;
  } catch {
    return null;
  }
}

/**
 * Gemini translator — premium quality, may be geo-restricted.
 */
async function translateWithGemini(text: string, apiKey: string): Promise<{ ok: true; text: string; model: string } | { ok: false; error: string }> {
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\n${text}` }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 8192 }
      }),
      signal: AbortSignal.timeout(120_000)
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      const msg = err?.error?.message || `HTTP ${resp.status}`;
      return { ok: false, error: msg };
    }

    const data = await resp.json();
    const translation = (data?.candidates?.[0]?.content?.parts || [])
      .map((p: any) => p?.text || '')
      .join('')
      .trim();

    if (!translation) return { ok: false, error: 'Empty response from Gemini' };
    return { ok: true, text: translation, model };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Network error' };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const text: string = (body?.text || '').trim();
    const userKey: string = (body?.apiKey || '').trim();

    if (!text) {
      return NextResponse.json({ error: 'Empty text' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY || userKey;
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

    // Try Gemini first (best quality)
    if (apiKey) {
      const gemini = await translateWithGemini(text, apiKey);
      if (gemini.ok) {
        return NextResponse.json(
          { translation: gemini.text, model: gemini.model, engine: 'gemini' },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      // Location not supported → fall back silently
      const errMsg = gemini.error.toLowerCase();
      const isGeoBlocked = errMsg.includes('location') && errMsg.includes('not support');
      const isKeyInvalid = errMsg.includes('api key not valid') || errMsg.includes('apikey');

      if (isKeyInvalid && !process.env.GEMINI_API_KEY) {
        // User-supplied key is invalid — tell them
        return NextResponse.json(
          { error: '❌ API Key 无效 — 请检查 Key 是否正确，或去 aistudio.google.com/apikey 重新生成' },
          { status: 401 }
        );
      }

      console.warn('[translate] Gemini failed, falling back to MyMemory:', gemini.error);
    }

    // Fallback: MyMemory (free, global, no key)
    const myMemory = await translateWithMyMemory(text);
    if (myMemory) {
      return NextResponse.json(
        { translation: myMemory, model: 'mymemory', engine: 'mymemory', note: 'Gemini unavailable — used free fallback' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Both failed
    return NextResponse.json(
      { error: '翻译服务暂时不可用，请稍后再试' },
      { status: 502 }
    );
  } catch (e: any) {
    console.error('[translate] exception:', e);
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
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    fallback: 'mymemory (always available)'
  });
}
