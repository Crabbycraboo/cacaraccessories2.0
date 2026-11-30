import { useState } from 'react';
import { Eye, EyeOff, Gauge, Lock } from 'lucide-react';
import { auth } from '../lib/api.js';
import { BRAND } from '../lib/config.js';
import { Spinner } from './ui.jsx';

export default function Login({ onSuccess }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError('');
    try {
      await auth.login(password);
      onSuccess();
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="panel w-full max-w-sm p-7 shadow-2xl shadow-black/50">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-beam-500/15 text-beam-400 ring-1 ring-beam-500/40">
            <Gauge size={24} />
          </span>
          <div>
            <h1 className="text-2xl font-semibold leading-none">{BRAND}</h1>
            <p className="mt-1 text-sm text-zinc-400">Enter the admin password to continue.</p>
          </div>
        </div>

        <label className="label" htmlFor="pw">Password</label>
        <div className="relative">
          <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            id="pw"
            type={show ? 'text' : 'password'}
            autoFocus
            autoComplete="current-password"
            className="input pl-9 pr-10"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-white" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}

        <button className="btn-primary mt-5 w-full py-2.5" disabled={!password || busy}>
          {busy ? <Spinner /> : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
