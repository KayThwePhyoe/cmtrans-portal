import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/test-key
 * Quick test: does this API key work with Gemini?
 * Body: { apiKey: string }
 */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const userKey = (body?.apiKey || '').trim();
    if (!userKey) {
      return NextResponse.json({ ok: false, error: 'No API key provided' }, { status: 400 });
    }

    // Basic format check
    if (!userKey.startsWith('AIza')) {
      return NextResponse.json({
        ok: false,
        error: 'API key format looks wrong. Should start with "AIza"'
      }, { status: 400 });
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${userKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Say "OK"' }] }],
        generationConfig: { maxOutputTokens: 10 }
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      const msg = err?.error?.message || `HTTP ${resp.status}`;

      // Friendly error mapping
      let userMsg = msg;
      if (resp.status === 400 && msg.includes('API key not valid')) {
        userMsg = '❌ API Key 无效 — 请去 https://aistudio.google.com/apikey 重新生成';
      } else if (resp.status === 429) {
        userMsg = '⚠️ 今日免费额度用完了 — 明天再来或升级计划';
      } else if (resp.status === 403) {
        userMsg = '❌ 这个 API Key 没有权限 — 检查 AI Studio 的 API 开关';
      } else if (msg.includes('timed out') || msg.includes('fetch failed')) {
        userMsg = '🌐 网络连不上 Google — 可能需要代理/VPN';
      }

      return NextResponse.json({ ok: false, error: userMsg, raw: msg }, { status: resp.status });
    }

    return NextResponse.json({ ok: true, message: '✅ API Key 有效！可以开始翻译了。' });
  } catch (e: any) {
    return NextResponse.json({
      ok: false,
      error: e?.message || 'Network error (可能需要代理/VPN才能连 Google)'
    }, { status: 500 });
  }
}
