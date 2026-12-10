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
 * Split long text into chunks for MyMemory (5000 char limit per request).
 */
function splitText(text: string, maxLen = 1500): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  const sentences = text.split(/(?<=[。！？.!?\n])/);
  let buf = '';
  for (const s of sentences) {
    if ((buf + s).length > maxLen) {
      if (buf) chunks.push(buf.trim());
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf) chunks.push(buf.trim());
  return chunks.filter(c => c.length > 0);
}

/**
 * MyMemory free translator — no API key, no geographic restrictions.
 * Handles chunking for long text.
 */
async function translateWithMyMemory(text: string): Promise<string | null> {
  try {
    const chunks = splitText(text);
    const results: string[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunks[i])}&langpair=zh|my`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!resp.ok) {
        console.warn('[MyMemory] chunk', i, 'failed: HTTP', resp.status);
        continue;
      }
      const data = await resp.json();
      const translated = data?.responseData?.translatedText;
      if (typeof translated === 'string' && translated.trim()) {
        results.push(translated.trim());
      }
      // Small delay between chunks to respect rate limit
      if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 300));
    }

    if (results.length === 0) return null;
    return results.join('\n\n').trim();
  } catch (e: any) {
    console.warn('[MyMemory] exception:', e?.message);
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

    // --- Step 1: Try Gemini (best quality) ---
    let geminiNote = '';
    if (apiKey) {
      const gemini = await translateWithGemini(text, apiKey);
      if (gemini.ok) {
        return NextResponse.json(
          { translation: gemini.text, model: gemini.model, engine: 'gemini' },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      // Gemini failed — ANY reason (geo-block, bad key, etc.) → fallback
      const errMsg = gemini.error.toLowerCase();
      if (errMsg.includes('location') && errMsg.includes('not support')) {
        geminiNote = '⚠️ Gemini 因地区限制不可用，已自动切换到免费翻译';
      } else if (errMsg.includes('api key not valid') || errMsg.includes('apikey')) {
        geminiNote = '⚠️ API Key 无效，已自动切换到免费翻译';
      } else {
        geminiNote = `⚠️ Gemini 不可用（${gemini.error.slice(0, 40)}），已自动切换`;
      }
      console.warn('[translate] Gemini failed, falling back to MyMemory:', gemini.error);
    }

    // --- Step 2: Always fall through to MyMemory ---
    const myMemory = await translateWithMyMemory(text);
    if (myMemory) {
      return NextResponse.json(
        {
          translation: myMemory,
          model: 'mymemory',
          engine: 'mymemory',
          note: geminiNote || '使用免费翻译（MyMemory）'
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Both failed
    return NextResponse.json(
      { error: '翻译服务暂时不可用 — MyMemory 免费服务也挂了，请稍后再试' },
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
    hasGeminiKey: !!(process.env.GEMINI_API_KEY || process.env.HAS_USER_KEY),
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    fallback: 'mymemory (always available)'
  });
}
