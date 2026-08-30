import { useState } from 'react';
import type { User } from 'firebase/auth';
import { claimUsername } from '@/lib/social';

export function UsernameSetup({ user, onComplete }: { user: User; onComplete: () => void }) {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await claimUsername(user.uid, username, user.displayName || username); onComplete(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not claim username.'); }
    finally { setBusy(false); }
  };
  return <main className="flex min-h-screen items-center justify-center bg-black px-5 text-white"><form onSubmit={submit} className="w-full max-w-md border border-neutral-800 p-7"><p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">SYNOD / one last thing</p><h1 className="mt-4 text-2xl font-light">Choose your username.</h1><p className="mt-3 font-mono text-xs leading-relaxed text-neutral-500">This is how friends will find you. We will never create one from your email.</p><div className="mt-7 flex border border-neutral-800 focus-within:border-white"><span className="px-3 py-2 font-mono text-sm text-neutral-600">@</span><input autoFocus required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" value={username} onChange={(event) => setUsername(event.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())} placeholder="yourname" className="min-w-0 flex-1 bg-transparent py-2 pr-3 font-mono text-sm text-white placeholder:text-neutral-700 focus:outline-none" /></div>{error && <p className="mt-3 font-mono text-xs text-red-300">{error}</p>}<button disabled={busy} className="mt-6 w-full border border-white bg-white px-4 py-3 font-mono text-xs font-bold text-black disabled:opacity-50">{busy ? 'checking...' : 'continue'}</button></form></main>;
}
