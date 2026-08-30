import { useState } from 'react';
import { Eye, EyeOff, Github, Mail, UserPlus } from 'lucide-react';
import { createUserWithEmailAndPassword, GithubAuthProvider, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { getFirebase } from '@/lib/firebase';

export function AuthScreen({ roomId, onAuthenticated }: { roomId: string; onAuthenticated?: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { auth } = getFirebase();
      if (mode === 'login') await signInWithEmailAndPassword(auth, email, password);
      else await createUserWithEmailAndPassword(auth, email, password);
      onAuthenticated?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message.replace('Firebase: ', '') : 'Unable to authenticate.');
    } finally {
      setBusy(false);
    }
  };

  const social = async (provider: GoogleAuthProvider | GithubAuthProvider) => {
    setError('');
    try {
      await signInWithPopup(getFirebase().auth, provider);
      onAuthenticated?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message.replace('Firebase: ', '') : 'Unable to authenticate.');
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-5 text-white">
      <section className="w-full max-w-sm border border-neutral-800 p-6">
        <div className="mb-6 font-mono text-xs text-neutral-500">SYNOD / ROOM / {roomId}</div>
        <h1 className="font-mono text-lg">{mode === 'login' ? 'sign in to continue' : 'create your SYNOD account'}</h1>
        <p className="mt-2 font-mono text-xs leading-relaxed text-neutral-600">Accounts keep your profile, friends, notes, and session history private.</p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" className="w-full border border-neutral-800 bg-black px-3 py-2 font-mono text-sm text-white placeholder:text-neutral-700 focus:border-white focus:outline-none" />
          <div className="flex border border-neutral-800 focus-within:border-white"><input required minLength={6} type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password (6+ characters)" className="min-w-0 flex-1 bg-black px-3 py-2 font-mono text-sm text-white placeholder:text-neutral-700 focus:outline-none" /><button type="button" onClick={() => setShowPassword(!showPassword)} title={showPassword ? 'Hide password' : 'Show password'} className="px-3 text-neutral-500 hover:text-white">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
          <button disabled={busy} className="btn-bw w-full border border-white bg-white px-3 py-2 text-xs font-semibold text-black disabled:opacity-50">{busy ? 'working...' : mode === 'login' ? 'sign in' : 'create account'}</button>
        </form>
        <div className="my-4 flex items-center gap-3 font-mono text-[10px] text-neutral-700"><span className="h-px flex-1 bg-neutral-900" />or<span className="h-px flex-1 bg-neutral-900" /></div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => void social(new GoogleAuthProvider())} className="border border-neutral-800 px-3 py-2 font-mono text-xs text-neutral-400 hover:border-white hover:text-white">Google</button>
          <button onClick={() => void social(new GithubAuthProvider())} className="flex items-center justify-center gap-1 border border-neutral-800 px-3 py-2 font-mono text-xs text-neutral-400 hover:border-white hover:text-white"><Github className="h-3 w-3" /> GitHub</button>
        </div>
        {error && <p className="mt-4 border border-neutral-800 p-2 font-mono text-[10px] leading-relaxed text-neutral-400">{error}</p>}
        <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }} className="mt-5 flex items-center gap-1 font-mono text-xs text-neutral-500 hover:text-white"><UserPlus className="h-3 w-3" />{mode === 'login' ? 'need an account?' : 'already have an account?'}</button>
        <div className="mt-4 flex items-center gap-1 font-mono text-[10px] text-neutral-700"><Mail className="h-3 w-3" /> Email authentication is free to use.</div>
      </section>
    </main>
  );
}
