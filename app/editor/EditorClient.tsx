'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { SEED_PROJECTS, loadProjects, saveProjects, type Paragraph, type Chapter, type Project } from '../../lib/seed';

export default function EditorClient() {
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [mode, setMode] = useState<'paragraph' | 'fulltext'>('paragraph');
  const [apiKey, setApiKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
  const [activePara, setActivePara] = useState<number | null>(null);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Load state with guaranteed seed fallback ---
  useEffect(() => {
    const user = localStorage.getItem('ntp_user');
    if (!user) { router.replace('/login'); return; }

    // loadProjects() always returns at least SEED_PROJECTS
    const all: Project[] = loadProjects();
    const activeIdRaw = localStorage.getItem('ntp_active_project');
    const activeId = activeIdRaw ? Number(activeIdRaw) : all[0]?.id;

    let p = all.find(x => x.id === activeId) || all[0];
    if (!p) p = SEED_PROJECTS[0];

    // Ensure chapters/paragraphs exist (defensive)
    if (!p.chapters || p.chapters.length === 0) {
      p = { ...p, chapters: SEED_PROJECTS[0].chapters };
    }
    if (!p.chapters[0].paragraphs || p.chapters[0].paragraphs.length === 0) {
      p.chapters[0].paragraphs = SEED_PROJECTS[0].chapters[0].paragraphs;
    }

    setProject(p);
    setApiKey(localStorage.getItem('ntp_gemini_key') || '');
    const savedMode = (p.chapters[0]?.mode as any) || 'paragraph';
    setMode(savedMode);
  }, [router]);

  const currentChapter = project?.chapters?.[chapterIdx];

  // --- Autosave ---
  const persist = (updater: (p: Project) => Project) => {
    if (!project) return;
    const next = updater(project);
    setProject(next);
    const all = loadProjects();
    const replaced = all.map((x: Project) => x.id === next.id ? next : x);
    saveProjects(replaced);
  };

  const scheduleSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      persist(p => ({ ...p }));
    }, 1000);
  };

  // --- Toast ---
  const showToast = (msg: string, type: string = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2800);
  };

  // --- Translation via NEXT.js API route ---
  const translateChunk = async (text: string): Promise<string | null> => {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, apiKey })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `HTTP ${res.status}`);
    }
    const data = await res.json();
    // Notify if fallback was used (MyMemory instead of Gemini)
    if (data?.engine === 'mymemory') {
      showToast('⚠️ Gemini 不可用 — 用了免费 MyMemory 翻译（质量较低）', 'info');
    }
    return data.translation;
  };

  // --- Translate handlers ---
  const translateParagraph = async (pid: number) => {
    if (!currentChapter) return;
    const para = currentChapter.paragraphs.find(p => p.id === pid);
    if (!para) return;

    setTranslating(true);
    showToast('Translating...', 'info');
    try {
      const result = await translateChunk(para.source);
      if (result) {
        persist(p => ({
          ...p,
          chapters: p.chapters.map((c, i) => i === chapterIdx
            ? { ...c, paragraphs: c.paragraphs.map(pp => pp.id === pid
                ? { ...pp, target: result, translated: true, autoTranslated: true } : pp) }
            : c)
        }));
        showToast('Done ✓', 'success');
      }
    } catch (e: any) {
      showToast(e.message || 'Translation failed', 'error');
    } finally {
      setTranslating(false);
    }
  };

  const translateAllParagraphs = async () => {
    if (!confirm('Translate all untranslated paragraphs?')) return;
    if (!currentChapter) return;
    const pending = currentChapter.paragraphs.filter(p => !p.target.trim());
    if (pending.length === 0) { showToast('All done', 'info'); return; }

    setTranslating(true);
    showToast(`Translating ${pending.length} paragraphs...`, 'info');
    let done = 0;
    for (const p of pending) {
      try {
        const result = await translateChunk(p.source);
        if (result) {
          persist(pr => ({
            ...pr,
            chapters: pr.chapters.map((c, i) => i === chapterIdx
              ? { ...c, paragraphs: c.paragraphs.map(pp => pp.id === p.id
                  ? { ...pp, target: result, translated: true, autoTranslated: true } : pp) }
              : c)
          }));
        }
      } catch (e) { /* skip */ }
      done++;
      showToast(`${Math.round((done / pending.length) * 100)}%`, 'info');
      await new Promise(r => setTimeout(r, 150));
    }
    setTranslating(false);
    showToast('Complete ✓', 'success');
  };

  const translateFulltext = async () => {
    if (!currentChapter) return;
    const source = currentChapter.sourceFull || currentChapter.paragraphs.map(p => p.source).join('\n\n');
    if (!source.trim()) return;
    if (currentChapter.targetFull?.trim()) {
      if (!confirm('Overwrite existing translation?')) return;
    }

    setTranslating(true);
    showToast('Translating full chapter (may take a while)...', 'info');
    try {
      const result = await translateChunk(source);
      if (result) {
        // Also split into paragraphs so Paragraph Mode shows the translation too
        const myanmarParas = result.split(/\n+/).filter(s => s.trim());
        const n = currentChapter.paragraphs.length;
        const filledParas = currentChapter.paragraphs.map((p, idx) => {
          let seg: string;
          if (myanmarParas.length === n) {
            seg = myanmarParas[idx] || '';
          } else if (myanmarParas.length > 0) {
            // Distribute proportionally by character count
            const total = currentChapter.paragraphs.reduce((s, pp) => s + pp.source.length, 0);
            const start = currentChapter.paragraphs.slice(0, idx).reduce((s, pp) => s + pp.source.length, 0);
            const end = start + p.source.length;
            const allChars = result;
            const from = Math.floor((start / total) * allChars.length);
            const to = Math.floor((end / total) * allChars.length);
            seg = allChars.slice(from, to).trim();
          } else {
            seg = '';
          }
          return { ...p, target: seg || p.target, translated: true, autoTranslated: true };
        });

        persist(p => ({
          ...p,
          chapters: p.chapters.map((c, i) => i === chapterIdx
            ? { ...c, sourceFull: source, targetFull: result, autoTranslatedFull: true, paragraphs: filledParas }
            : c)
        }));
        showToast('Full chapter translated ✓ (paragraphs synced too)', 'success');
      }
    } catch (e: any) {
      showToast(e.message || 'Translation failed', 'error');
    } finally {
      setTranslating(false);
    }
  };

  // --- File upload (.txt novel → paragraphs) ---
  const splitIntoParagraphs = (text: string): string[] => {
    // Normalize line endings
    let normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

    // Split on double newlines (typical paragraph separator)
    let parts = normalized.split(/\n\s*\n/).map(s => s.trim()).filter(s => s.length > 0);

    // If too few paragraphs, try splitting on Chinese sentence-ending punctuation
    if (parts.length <= 3) {
      const sentenceSplit = normalized.split(/(?<=[。！？.!?])\s*\n/);
      if (sentenceSplit.length > parts.length) {
        parts = sentenceSplit.map(s => s.trim()).filter(s => s.length > 0);
      }
    }

    // If still too few, try splitting by characters (long paragraphs)
    if (parts.length <= 3) {
      // Split long text by sentence endings
      parts = normalized
        .split(/(?<=[。！？.!?])\s*/)
        .map(s => s.trim())
        .filter(s => s.length > 1);
    }

    return parts;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate
    if (!file.name.match(/\.(txt|md|text)$/i)) {
      showToast('Please upload a .txt or .md file', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('File too large (max 5MB)', 'error');
      return;
    }

    const confirmMsg = `Upload "${file.name}"?\nThis will REPLACE current chapter's content with the new text.`;
    if (!confirm(confirmMsg)) {
      // Reset input so same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = (ev.target?.result as string) || '';
        const paragraphs = splitIntoParagraphs(text);

        if (paragraphs.length === 0) {
          showToast('File is empty', 'warning');
          return;
        }

        // Build new Paragraph array
        const newParas: Paragraph[] = paragraphs.map((src, i) => ({
          id: Date.now() + i,
          source: src,
          target: '',
          translated: false,
          autoTranslated: false
        }));

        persist(p => ({
          ...p,
          chapters: p.chapters.map((c, i) => i === chapterIdx
            ? { ...c, paragraphs: newParas, sourceFull: text, targetFull: undefined }
            : c)
        }));

        // Force paragraph mode since we have paragraphs now
        setMode('paragraph');
        showToast(`Imported ${paragraphs.length} paragraphs from ${file.name} ✓`, 'success');
      };
      reader.readAsText(file, 'UTF-8');
    } catch (err: any) {
      showToast(err.message || 'Failed to read file', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // --- Export helpers ---
  const buildTargetText = () => {
    if (mode === 'fulltext' && currentChapter?.targetFull?.trim()) {
      return currentChapter.targetFull;
    }
    return currentChapter?.paragraphs
      .filter(p => p.target.trim())
      .map(p => p.target)
      .join('\n\n') || '';
  };

  const buildSourceText = () => {
    if (mode === 'fulltext' && currentChapter?.sourceFull?.trim()) {
      return currentChapter.sourceFull;
    }
    return currentChapter?.paragraphs.map(p => p.source).join('\n\n') || '';
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
    showToast(`Downloaded: ${filename} ✓`, 'success');
    setShowExport(false);
  };

  const doExport = (format: 'txt-target' | 'txt-bilingual' | 'md' | 'txt-all') => {
    if (!project || !currentChapter) return;
    const safeName = (project.name + '_' + currentChapter.name).replace(/[\\/:*?"<>|]/g, '_');

    if (format === 'txt-target') {
      const text = buildTargetText();
      if (!text.trim()) { showToast('No translation yet', 'warning'); return; }
      downloadFile(text, `${safeName}_Burmese.txt`, 'text/plain');
    }

    else if (format === 'txt-bilingual') {
      const src = buildSourceText().split('\n\n');
      const tgt = (mode === 'fulltext' && currentChapter?.targetFull?.trim())
        ? currentChapter.targetFull.split('\n\n')
        : currentChapter?.paragraphs.filter(p => p.target.trim()).map(p => p.target) || [];
      const lines: string[] = [];
      const max = Math.max(src.length, tgt.length);
      for (let i = 0; i < max; i++) {
        if (src[i]) lines.push(`CN: ${src[i]}`);
        if (tgt[i]) lines.push(`MY: ${tgt[i]}`);
        lines.push('');
      }
      downloadFile(lines.join('\n'), `${safeName}_Bilingual.txt`, 'text/plain');
    }

    else if (format === 'md') {
      const lines: string[] = [];
      lines.push(`# ${project.name}`);
      if (project.author) lines.push(`*Author: ${project.author}*`);
      lines.push('');
      for (let ci = 0; ci < project.chapters.length; ci++) {
        const ch = project.chapters[ci];
        lines.push(`## Chapter ${ch.id} · ${ch.name}`);
        lines.push('');
        if (ci === chapterIdx) {
          // Use current editor data
          const tgt = buildTargetText();
          if (tgt.trim()) {
            lines.push(tgt);
          } else {
            lines.push('*（尚未翻译）*');
          }
        } else {
          const tgt = ch.paragraphs.filter(p => p.target.trim()).map(p => p.target).join('\n\n');
          if (tgt.trim()) lines.push(tgt);
          else lines.push('*（尚未翻译）*');
        }
        lines.push('');
      }
      downloadFile(lines.join('\n'), `${safeName}.md`, 'text/markdown');
    }

    else if (format === 'txt-all') {
      // 导出所有章节的纯译文 TXT
      const lines: string[] = [];
      for (let ci = 0; ci < project.chapters.length; ci++) {
        const ch = project.chapters[ci];
        lines.push(`=== Chapter ${ch.id} · ${ch.name} ===`);
        lines.push('');
        if (ci === chapterIdx) {
          const tgt = buildTargetText();
          if (tgt.trim()) lines.push(tgt);
        } else {
          const tgt = ch.paragraphs.filter(p => p.target.trim()).map(p => p.target).join('\n\n');
          if (tgt.trim()) lines.push(tgt);
        }
        lines.push('');
      }
      downloadFile(lines.join('\n'), `${project.name}_ALL_Burmese.txt`, 'text/plain');
    }
  };

  // --- Fulltext mode handlers ---
  const setFulltextTarget = (val: string) => {
    if (!currentChapter) return;
    persist(p => ({
      ...p,
      chapters: p.chapters.map((c, i) => i === chapterIdx
        ? { ...c, targetFull: val, autoTranslatedFull: false }
        : c)
    }));
    scheduleSave();
  };

  // --- Mode switch ---
  const switchMode = () => {
    if (!project || !currentChapter) return;
    if (mode === 'paragraph') {
      // Merge paragraphs → fulltext
      const sourceFull = currentChapter.paragraphs.map(p => p.source).join('\n\n');
      const targetFull = currentChapter.paragraphs.filter(p => p.target.trim()).map(p => p.target).join('\n\n');
      persist(p => ({
        ...p,
        chapters: p.chapters.map((c, i) => i === chapterIdx
          ? { ...c, sourceFull, targetFull, mode: 'fulltext' as const }
          : c)
      }));
      setMode('fulltext');
    } else {
      persist(p => ({
        ...p,
        chapters: p.chapters.map((c, i) => i === chapterIdx
          ? { ...c, mode: 'paragraph' as const }
          : c)
      }));
      setMode('paragraph');
    }
  };

  // --- Stats ---
  const totalChunks = currentChapter?.paragraphs.length || 0;
  const doneChunks = currentChapter?.paragraphs.filter(p => p.target.trim()).length || 0;
  const progress = mode === 'fulltext'
    ? (currentChapter?.targetFull?.trim() ? 100 : 0)
    : totalChunks > 0 ? Math.round((doneChunks / totalChunks) * 100) : 0;

  // --- Loading / guards ---
  if (!project || !currentChapter) {
    return <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center text-[var(--color-text-muted)]">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex flex-col">
      {/* Nav */}
      <nav className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => router.replace('/dashboard')}
                    className="w-9 h-9 rounded-xl bg-[var(--color-accent)] flex items-center justify-center text-white font-bold text-sm shadow-accent">←</button>
            <div>
              <div className="font-semibold text-[var(--color-text)]">{project.name}</div>
              <div className="text-xs text-[var(--color-text-muted)]">Chapter {currentChapter.id} · {currentChapter.name}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={switchMode} className="btn-ghost">
              {mode === 'paragraph' ? '📄 Paragraph Mode' : '📜 Fulltext Mode'}
            </button>
            {mode === 'paragraph' ? (
              <button onClick={translateAllParagraphs} className="btn-primary !w-auto !px-4">
                🤖 Translate All
              </button>
            ) : (
              <button onClick={translateFulltext} className="btn-primary !w-auto !px-4">
                🤖 Translate Full
              </button>
            )}
            <button onClick={() => fileInputRef.current?.click()} className="btn-ghost !px-4">📂 Upload .txt</button>
            <button onClick={() => setShowExport(true)} className="btn-ghost !px-4">📤 Export</button>
            <button onClick={() => setShowSettings(true)} className="btn-ghost">⚙️</button>
          </div>
        </div>
      </nav>

      {/* Progress bar */}
      <div className="h-1 bg-[var(--color-surface-2)]">
        <div
          className="h-full bg-[var(--color-accent)] transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Editor body */}
      <div className="flex-1 flex gap-4 p-4 min-h-0">
        {/* Source */}
        <div className="flex-1 card overflow-hidden flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">中文 · Chinese</span>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {mode === 'fulltext' ? (
              <div className="font-myanmar text-sm leading-relaxed text-[var(--color-text)] whitespace-pre-wrap bg-[var(--color-surface-2)] rounded-lg p-4 border border-[var(--color-border)]">
                {currentChapter.sourceFull || currentChapter.paragraphs.map(p => p.source).join('\n\n')}
              </div>
            ) : (
              <div className="space-y-2">
                {currentChapter.paragraphs.map(p => (
                  <div
                    key={p.id}
                    onClick={() => setActivePara(p.id)}
                    className={`p-3 rounded-lg text-sm leading-relaxed cursor-pointer transition-colors border ${
                      activePara === p.id
                        ? 'bg-[var(--color-accent)]/10 border-[var(--color-accent)]'
                        : p.target.trim()
                          ? 'bg-emerald-500/5 border-emerald-500/25 text-[var(--color-text-muted)]'
                          : 'bg-[var(--color-surface-2)] border-transparent hover:border-[var(--color-border)]'
                    }`}
                  >
                    {p.source}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Target */}
        <div className="flex-1 card overflow-hidden flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] font-myanmar">မြန်မာဘာသာ · Burmese</span>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {mode === 'fulltext' ? (
              <textarea
                className="font-myanmar w-full h-full min-h-[400px] bg-[var(--color-surface-2)] border border-[var(--color-border)] focus:border-[var(--color-accent)] focus:outline-none rounded-lg p-4 text-sm leading-relaxed resize-none text-[var(--color-text)]"
                placeholder="မြန်မာဘာသာပြန်ရေးပါ... / Type your Burmese translation here..."
                value={currentChapter.targetFull || ''}
                onChange={e => setFulltextTarget(e.target.value)}
              />
            ) : (
              <div className="space-y-2">
                {currentChapter.paragraphs.map(p => (
                  <div key={p.id} className="flex gap-2">
                    <textarea
                      className={`font-myanmar flex-1 min-h-[60px] rounded-lg p-3 text-sm leading-relaxed resize-y border focus:border-[var(--color-accent)] focus:outline-none bg-[var(--color-surface-2)] ${
                        p.autoTranslated ? 'border-[var(--color-warning)]/60' : 'border-[var(--color-border)]'
                      } text-[var(--color-text)]`}
                      placeholder="မြန်မာဘာသာပြန်ရေးပါ..."
                      value={p.target || ''}
                      onChange={e => {
                        const val = e.target.value;
                        persist(pr => ({
                          ...pr,
                          chapters: pr.chapters.map((c, i) => i === chapterIdx
                            ? { ...c, paragraphs: c.paragraphs.map(pp => pp.id === p.id
                                ? { ...pp, target: val, translated: !!val.trim(), autoTranslated: false } : pp) }
                            : c)
                        }));
                        scheduleSave();
                      }}
                      onFocus={() => setActivePara(p.id)}
                    />
                    <button
                      onClick={() => translateParagraph(p.id)}
                      disabled={translating}
                      className="shrink-0 px-3 py-2 rounded-lg bg-[var(--color-accent)]/15 hover:bg-[var(--color-accent)]/25 text-[var(--color-accent-light)] border border-[var(--color-accent)]/40 text-xs font-medium disabled:opacity-40 transition-colors"
                      title="Translate"
                    >
                      →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.text"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Settings modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowSettings(false)}>
          <div className="card w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Translation Settings</h2>
              <button onClick={() => setShowSettings(false)} className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] text-xl leading-none">×</button>
            </div>
            <div>
              <label className="field-label">Gemini API Key</label>
              <input
                type="password"
                className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] text-sm text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-none font-mono"
                placeholder="AIza..."
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
              />
              <p className="text-[11px] text-[var(--color-text-muted)] mt-2">
                Get one free at <a className="text-[var(--color-accent-light)] hover:underline" href="https://aistudio.google.com/apikey" target="_blank">aistudio.google.com/apikey</a>
              </p>
            </div>
            <button
              onClick={() => {
                localStorage.setItem('ntp_gemini_key', apiKey);
                showToast('Settings saved ✓', 'success');
                setShowSettings(false);
              }}
              className="btn-primary mt-6"
            >
              Save Settings
            </button>
          </div>
        </div>
      )}

      {/* Export modal */}
      {showExport && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowExport(false)}>
          <div className="card w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Export Translation</h2>
              <button onClick={() => setShowExport(false)} className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] text-xl leading-none">×</button>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mb-4">Project: {project?.name} · Chapter {currentChapter?.name}</p>

            <div className="space-y-2">
              <button onClick={() => doExport('txt-target')} className="w-full text-left p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-2)]/70 border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group">
                <div className="flex items-center gap-3">
                  <span className="text-xl">📄</span>
                  <div>
                    <div className="text-sm font-medium text-[var(--color-text)]">纯译文 TXT · Burmese Only</div>
                    <div className="text-xs text-[var(--color-text-muted)]">当前章节的缅甸语译文</div>
                  </div>
                </div>
              </button>

              <button onClick={() => doExport('txt-bilingual')} className="w-full text-left p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-2)]/70 border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group">
                <div className="flex items-center gap-3">
                  <span className="text-xl">🔗</span>
                  <div>
                    <div className="text-sm font-medium text-[var(--color-text)]">双语对照 TXT · Bilingual</div>
                    <div className="text-xs text-[var(--color-text-muted)]">中文 / Burmese 逐段对照</div>
                  </div>
                </div>
              </button>

              <button onClick={() => doExport('md')} className="w-full text-left p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-2)]/70 border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group">
                <div className="flex items-center gap-3">
                  <span className="text-xl">📝</span>
                  <div>
                    <div className="text-sm font-medium text-[var(--color-text)]">Markdown · 完整章节</div>
                    <div className="text-xs text-[var(--color-text-muted)]">带标题，适合发布到博客</div>
                  </div>
                </div>
              </button>

              <button onClick={() => doExport('txt-all')} className="w-full text-left p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-2)]/70 border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group">
                <div className="flex items-center gap-3">
                  <span className="text-xl">📚</span>
                  <div>
                    <div className="text-sm font-medium text-[var(--color-text)]">全书 TXT · All Chapters</div>
                    <div className="text-xs text-[var(--color-text-muted)]">所有已翻译章节合并</div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg text-sm font-medium shadow-lg ${
          toast.type === 'error' ? 'bg-[var(--color-danger)]'
          : toast.type === 'success' ? 'bg-[var(--color-success)]'
          : toast.type === 'warning' ? 'bg-[var(--color-warning)] text-black'
          : 'bg-[var(--color-accent)]'
        } text-white z-50`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
