'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginClient() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('ntp_user')) {
      router.replace('/dashboard');
    }
  }, [router]);

  const canSubmit = username.trim() && password.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError('');

    // Demo auth (replace with real backend later)
    await new Promise(r => setTimeout(r, 400));

    const users = JSON.parse(localStorage.getItem('ntp_users') || 'null') || [
      { username: 'admin', password: '123456' }
    ];

    const match = users.find(
      (u: any) => u.username === username.trim() && u.password === password
    );

    if (match) {
      localStorage.setItem('ntp_user', JSON.stringify({ username: match.username }));
      router.push('/dashboard');
    } else {
      setError('Invalid username or password');
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--color-background)]">
      <div className="w-full max-w-sm">
        {/* Brand */}
        <div className="text-center mb-10">
          <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent)] flex items-center justify-center text-white font-bold text-xl mx-auto mb-5 shadow-accent">
            SP
          </div>
          <h1 className="text-2xl font-bold text-[var(--color-text)] tracking-tight">
            Novel Translation Portal
          </h1>
          <p className="text-sm mt-2 text-[var(--color-text-muted)]">
            Sign in to start translating
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          {/* Field card */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm overflow-hidden">
            <div className="px-5 pt-5 pb-3">
              <label className="field-label">Username</label>
              <input
                className="input"
                placeholder="Enter your username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
            <div className="border-t border-[var(--color-border)]"></div>
            <div className="px-5 pt-4 pb-5">
              <label className="field-label">Password</label>
              <input
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-[var(--color-danger)] bg-[var(--color-surface)] px-4 py-3 text-sm text-[var(--color-danger)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit || loading}
            className="btn-primary"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="text-center text-xs text-[var(--color-text-muted)] pt-2">
            Demo account: <span className="text-[var(--color-text)] font-mono">admin / 123456</span>
          </p>
        </form>
      </div>
    </main>
  );
}
