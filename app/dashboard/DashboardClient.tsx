'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SEED_PROJECTS, loadProjects, saveProjects, type Project } from '../../lib/seed';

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
    const data = loadProjects();
    setProjects(data);
    setLoading(false);
  }, [router]);

  const persistAll = (next: Project[]) => {
    setProjects(next);
    saveProjects(next);
  };

  const openProject = (id: number) => {
    localStorage.setItem('ntp_active_project', String(id));
    // Use window.location for reliable navigation (bypasses Next router quirks)
    window.location.href = '/editor';
  };

  const deleteProject = (id: number) => {
    if (!confirm('Delete this project?')) return;
    persistAll(projects.filter(p => p.id !== id));
  };

  const createProject = () => {
    if (!newName.trim()) return;
    const p: Project = {
      id: Date.now(), name: newName.trim(), author: newAuthor.trim(),
      status: 'draft', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      chapters: [{ id: 1, name: 'Chapter 1', paragraphs: [] }]
    };
    persistAll([p, ...projects]);
    setNewName(''); setNewAuthor(''); setShowNew(false);
    openProject(p.id);
  };

  if (loading) return (
    <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center">
      <div className="text-[var(--color-text-muted)] text-sm">Loading projects...</div>
    </div>
  );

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
                <div key={p.id} className="card p-5 hover:border-[var(--color-accent)] transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-[var(--color-text)]">{p.name}</h3>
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
                        onClick={() => openProject(p.id)}
                        className="text-xs text-[var(--color-accent-light)] hover:text-[var(--color-accent)] font-medium"
                      >Edit</button>
                      <span className="text-[var(--color-border)]">·</span>
                      <button
                        onClick={() => deleteProject(p.id)}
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
