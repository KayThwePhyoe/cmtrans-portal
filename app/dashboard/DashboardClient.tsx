'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

type Paragraph = { id: number; source: string; target: string; translated: boolean; autoTranslated: boolean };
type Chapter = { id: number; name: string; paragraphs: Paragraph[] };
type Project = {
  id: number; name: string; author: string; status: string;
  createdAt: string; updatedAt: string; chapters: Chapter[];
};

const seedProjects: Project[] = [
  {
    id: 1, name: '活着 · To Live', author: '余华', status: 'draft',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    chapters: [{
      id: 1, name: '第一章',
      paragraphs: [
        { id: 0, source: '我比现在年轻十岁的时候，获得了一个游手好闲的职业，去乡间收集民间歌谣。', target: '', translated: false, autoTranslated: false },
        { id: 1, source: '那年的夏天，我整日游荡在田野和村庄之间。', target: '', translated: false, autoTranslated: false },
        { id: 2, source: '黄昏来临的时候，我遇到了一个老人。', target: '', translated: false, autoTranslated: false }
      ]
    }]
  },
  {
    id: 2, name: '三体 · The Three-Body Problem', author: '刘慈欣', status: 'draft',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    chapters: [{
      id: 1, name: 'Chapter 1',
      paragraphs: [
        { id: 0, source: '汪淼的眼睛睁开的时候，他发现自己躺在一片草地上。', target: '', translated: false, autoTranslated: false },
        { id: 1, source: '天空的颜色很奇怪，是那种他从未见过的紫红色。', target: '', translated: false, autoTranslated: false }
      ]
    }]
  },
  {
    id: 3, name: '红楼梦', author: '曹雪芹', status: 'draft',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    chapters: [{
      id: 1, name: '第一回',
      paragraphs: [
        { id: 0, source: '甄士隐梦幻识通灵 贾雨村风尘怀闺秀', target: '', translated: false, autoTranslated: false },
        { id: 1, source: '此开卷第一回也。作者自云：因曾历过一番梦幻之后，故将真事隐去。', target: '', translated: false, autoTranslated: false }
      ]
    }]
  }
];

function calcProgress(p: Project) {
  const all = p.chapters.flatMap(c => c.paragraphs);
  if (all.length === 0) return 0;
  const done = all.filter(par => par.target && par.target.trim()).length;
  return Math.round((done / all.length) * 100);
}

export default function DashboardClient() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const user = localStorage.getItem('ntp_user');
    if (!user) { router.replace('/login'); return; }
    const stored = localStorage.getItem('ntp_projects');
    const data = stored ? JSON.parse(stored) : seedProjects;
    if (!stored) localStorage.setItem('ntp_projects', JSON.stringify(seedProjects));
    setProjects(data);
    setLoading(false);
  }, [router]);

  const save = (next: Project[]) => {
    setProjects(next);
    localStorage.setItem('ntp_projects', JSON.stringify(next));
  };

  const openProject = (id: number) => {
    localStorage.setItem('ntp_active_project', id);
    router.push('/editor');
  };

  const deleteProject = (id: number) => {
    if (!confirm('Delete this project?')) return;
    save(projects.filter(p => p.id !== id));
  };

  const createProject = () => {
    if (!newName.trim()) return;
    const p: Project = {
      id: Date.now(), name: newName.trim(), author: newAuthor.trim(),
      status: 'draft', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      chapters: [{ id: 1, name: 'Chapter 1', paragraphs: [] }]
    };
    save([p, ...projects]);
    setNewName(''); setNewAuthor(''); setShowNew(false);
    openProject(p.id);
  };

  if (loading) return null;

  return (
    <div className="min-h-screen bg-[var(--color-background)]">
      {/* Nav */}
      <nav className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent)] flex items-center justify-center text-white font-bold text-sm shadow-accent">SP</div>
            <span className="font-semibold text-[var(--color-text)]">Novel Translation</span>
          </div>
          <button
            onClick={() => { localStorage.removeItem('ntp_user'); router.replace('/login'); }}
            className="btn-ghost"
          >
            Logout
          </button>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[var(--color-text)] tracking-tight">My Projects</h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">Chinese → Burmese · Powered by Gemini AI</p>
          </div>
          <button onClick={() => setShowNew(true)} className="btn-primary !w-auto !px-5">
            <span className="text-lg leading-none">+</span> New Project
          </button>
        </div>

        {/* Project grid */}
        {projects.length === 0 ? (
          <div className="card p-12 text-center">
            <div className="text-4xl mb-4">📚</div>
            <p className="text-[var(--color-text-muted)]">No projects yet. Create one to start translating.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(p => {
              const progress = calcProgress(p);
              const isDone = progress === 100;
              return (
                <div key={p.id} className="card p-5 hover:border-[var(--color-accent)] transition-colors cursor-pointer group"
                     onClick={() => openProject(p.id)}>
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-[var(--color-text)] group-hover:text-[var(--color-accent)] transition-colors">{p.name}</h3>
                    <span className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full ${
                      isDone ? 'bg-emerald-500/15 text-emerald-400'
                      : progress > 0 ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent-light)]'
                      : 'bg-[var(--color-surface-2)] text-[var(--color-text-muted)]'
                    }`}>
                      {isDone ? 'Done' : progress > 0 ? 'Active' : 'Draft'}
                    </span>
                  </div>
                  {p.author && <p className="text-xs text-[var(--color-text-muted)] mb-4">✍️ {p.author}</p>}
                  <div className="h-1.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden mb-2">
                    <div
                      className="h-full bg-[var(--color-accent)] transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--color-text-muted)]">{progress}% complete</span>
                    <div className="flex gap-2">
                      <button
                        onClick={e => { e.stopPropagation(); openProject(p.id); }}
                        className="text-xs text-[var(--color-accent-light)] hover:text-[var(--color-accent)] font-medium"
                      >Edit</button>
                      <span className="text-[var(--color-border)]">·</span>
                      <button
                        onClick={e => { e.stopPropagation(); deleteProject(p.id); }}
                        className="text-xs text-[var(--color-text-dim)] hover:text-[var(--color-danger)] font-medium"
                      >Delete</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* New project modal */}
      {showNew && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowNew(false)}>
          <div className="card w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">New Translation Project</h2>
            <div className="space-y-4">
              <div>
                <label className="field-label">Novel Title</label>
                <input
                  className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] text-sm text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-none"
                  placeholder="e.g. 活着"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Author (optional)</label>
                <input
                  className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] text-sm text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-none"
                  placeholder="e.g. 余华"
                  value={newAuthor}
                  onChange={e => setNewAuthor(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowNew(false)} className="btn-ghost flex-1">Cancel</button>
              <button onClick={createProject} className="btn-primary flex-1">Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
