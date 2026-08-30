import { useEffect, useState } from 'react';
import { ArrowRight, Check, Code2, Github, GitBranch, LockKeyhole, Menu, MessageSquare, Monitor, Sparkles, Users, X } from 'lucide-react';
import { PixelLogo } from '@/components/PixelLogo';

interface LandingProps { onJoin: (roomId: string) => void; }

const features = [
  { icon: Code2, number: '01', title: 'code together', description: 'A serious editor for serious work. Every change appears instantly for everyone in the room.' },
  { icon: MessageSquare, number: '02', title: 'leave context', description: 'Write down decisions, blockers, and next steps so no one loses the thread between sessions.' },
  { icon: Users, number: '03', title: 'bring your people', description: 'Find friends, invite collaborators, and join active sessions without sending another link.' },
];

const steps = [
  ['01', 'create a room', 'Start a private coding space in seconds.'],
  ['02', 'invite your crew', 'Share the room or invite friends directly.'],
  ['03', 'keep moving', 'Code, leave notes, and pick up where you stopped.'],
];

export function Landing({ onJoin }: LandingProps) {
  const [roomId, setRoomId] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const createRoom = () => onJoin(Math.random().toString(36).slice(2, 8));

  return (
    <div className="landing-page h-screen overflow-x-hidden overflow-y-auto bg-black text-white">
      <nav className={`fixed inset-x-0 top-0 z-50 border-b transition-colors ${scrolled ? 'border-neutral-800 bg-black/95 backdrop-blur' : 'border-transparent bg-transparent'}`}>
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">
          <a href="#top" className="flex items-center gap-3"><PixelLogo /><span className="font-mono text-sm font-bold tracking-[0.2em]">SYNOD</span></a>
          <div className="hidden items-center gap-9 font-mono text-[11px] uppercase tracking-widest text-neutral-500 md:flex"><a href="#why" className="transition-colors hover:text-white">why synod</a><a href="#flow" className="transition-colors hover:text-white">how it works</a><a href="#security" className="transition-colors hover:text-white">principles</a></div>
          <div className="hidden items-center gap-5 md:flex"><span className="flex items-center gap-2 font-mono text-[10px] text-neutral-500"><i className="h-1.5 w-1.5 rounded-full bg-white" /> free to start</span><button onClick={createRoom} className="btn-bw border border-white px-4 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-white hover:text-black">open workspace <ArrowRight className="ml-1 inline h-3 w-3" /></button></div>
          <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden">{menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
        {menuOpen && <div className="border-t border-neutral-900 bg-black px-6 py-5 md:hidden"><div className="flex flex-col gap-5 font-mono text-xs text-neutral-400"><a href="#why" onClick={() => setMenuOpen(false)}>why synod</a><a href="#flow" onClick={() => setMenuOpen(false)}>how it works</a><button onClick={createRoom} className="w-fit border border-white px-4 py-2 text-white">open workspace →</button></div></div>}
      </nav>

      <main id="top">
        <section className="relative border-b border-neutral-900 px-6 pb-24 pt-40 lg:px-10 lg:pb-36 lg:pt-52"><div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '64px 64px', maskImage: 'linear-gradient(to bottom, black, transparent 78%)' }} /><div className="relative mx-auto grid max-w-7xl gap-16 lg:grid-cols-[1.2fr_0.8fr] lg:items-end"><div><div className="mb-8 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-500"><span className="h-px w-8 bg-white" /> collaborative coding, without the noise</div><h1 className="max-w-4xl text-5xl font-light leading-[0.98] tracking-[-0.06em] sm:text-7xl lg:text-[96px]">Build better<br /><span className="font-mono font-normal text-neutral-500">together.</span></h1><p className="mt-9 max-w-lg text-base leading-7 text-neutral-400">SYNOD is the focused workspace for developers who want to code together, stay in context, and make every session count.</p><div className="mt-10 flex flex-col gap-3 sm:flex-row"><button onClick={createRoom} className="btn-bw flex items-center justify-center gap-3 bg-white px-6 py-3.5 text-xs font-bold text-black transition-colors hover:bg-neutral-200">start coding free <ArrowRight className="h-4 w-4" /></button><div className="flex items-center border border-neutral-800 px-3.5 py-2.5 focus-within:border-white"><span className="font-mono text-sm text-neutral-600">/</span><input value={roomId} onChange={(e) => setRoomId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && roomId && onJoin(roomId)} placeholder="join with room code" className="w-40 bg-transparent px-2 font-mono text-xs text-white placeholder:text-neutral-700 focus:outline-none" /><button disabled={!roomId} onClick={() => roomId && onJoin(roomId)} className="font-mono text-[10px] text-neutral-400 hover:text-white disabled:opacity-30">join</button></div></div><p className="mt-4 font-mono text-[10px] text-neutral-700">no credit card · no lock-in · just your work</p></div><div className="hidden lg:block"><div className="border border-neutral-800 bg-neutral-950 p-5 font-mono text-xs"><div className="mb-6 flex items-center justify-between border-b border-neutral-900 pb-4 text-[10px] text-neutral-600"><span>SYNOD / LIVE ROOM</span><span className="flex items-center gap-2 text-neutral-400"><i className="h-1.5 w-1.5 rounded-full bg-white" /> 3 online</span></div><div className="space-y-3 text-neutral-400"><p><span className="mr-4 text-neutral-700">01</span><span className="text-white">export</span> function <span className="text-neutral-300">build</span>() {'{'}</p><p><span className="mr-4 text-neutral-700">02</span>  <span className="text-neutral-500">// good work is shared work</span></p><p><span className="mr-4 text-neutral-700">03</span>  <span className="text-white">return</span> <span className="text-neutral-300">ship()</span></p><p><span className="mr-4 text-neutral-700">04</span>{'}'}</p></div><div className="mt-8 flex items-center gap-2 border-t border-neutral-900 pt-4 text-[10px] text-neutral-600"><span className="h-5 w-5 bg-white text-center leading-5 text-black">A</span><span className="h-5 w-5 bg-neutral-500 text-center leading-5 text-black">B</span><span className="h-5 w-5 bg-neutral-300 text-center leading-5 text-black">C</span><span className="ml-2">editing together</span></div></div></div></div></section>

        <section id="why" className="mx-auto max-w-7xl px-6 py-24 lg:px-10 lg:py-32"><div className="mb-14 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-600">01 / the workspace</p><h2 className="mt-4 max-w-xl text-3xl font-light tracking-tight sm:text-5xl">Everything you need.<br /><span className="text-neutral-600">Nothing you don’t.</span></h2></div><p className="max-w-xs font-mono text-xs leading-6 text-neutral-500">A calm place to turn a shared idea into working software.</p></div><div className="grid border border-neutral-900 md:grid-cols-3">{features.map(({ icon: Icon, number, title, description }) => <article key={number} className="border-b border-neutral-900 p-7 transition-colors hover:bg-neutral-950 md:border-b-0 md:border-r last:border-r-0"><div className="flex items-center justify-between"><Icon className="h-5 w-5 text-neutral-300" /><span className="font-mono text-[10px] text-neutral-700">{number}</span></div><h3 className="mt-16 font-mono text-sm">{title}</h3><p className="mt-4 text-sm leading-6 text-neutral-500">{description}</p></article>)}</div></section>

        <section id="flow" className="border-y border-neutral-900 bg-neutral-950 px-6 py-24 lg:px-10 lg:py-32"><div className="mx-auto max-w-7xl"><div className="grid gap-14 lg:grid-cols-[0.8fr_1.2fr]"><div><p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-600">02 / the flow</p><h2 className="mt-4 text-3xl font-light tracking-tight sm:text-5xl">From first line<br /><span className="text-neutral-600">to next session.</span></h2></div><div className="grid gap-0 border-t border-neutral-800">{steps.map(([number, title, description]) => <div key={number} className="grid grid-cols-[50px_1fr] gap-5 border-b border-neutral-800 py-6 sm:grid-cols-[80px_1fr]"><span className="font-mono text-xs text-neutral-600">{number}</span><div><h3 className="font-mono text-sm">{title}</h3><p className="mt-2 text-sm text-neutral-500">{description}</p></div></div>)}</div></div></div></section>

        <section id="security" className="mx-auto grid max-w-7xl gap-12 px-6 py-24 lg:grid-cols-2 lg:px-10 lg:py-32"><div><p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-600">03 / the principles</p><h2 className="mt-4 text-3xl font-light tracking-tight sm:text-5xl">Your code.<br /><span className="text-neutral-600">Your people.</span></h2></div><div className="space-y-6">{[[LockKeyhole, 'private by default', 'Your rooms belong to the people you invite.'], [GitBranch, 'built for momentum', 'Notes preserve the why, not just the what.'], [Monitor, 'works wherever you do', 'Use SYNOD in your browser or as a Windows app.']].map(([Icon, title, description]) => { const Component = Icon as typeof LockKeyhole; return <div key={title as string} className="flex gap-5 border-b border-neutral-900 pb-6"><Component className="mt-1 h-4 w-4 shrink-0 text-neutral-400" /><div><h3 className="font-mono text-sm">{title as string}</h3><p className="mt-2 text-sm text-neutral-500">{description as string}</p></div></div>; })}</div></section>

        <section className="border-t border-neutral-900 px-6 py-24 text-center lg:px-10 lg:py-32"><Sparkles className="mx-auto h-5 w-5 text-neutral-500" /><h2 className="mx-auto mt-6 max-w-2xl text-4xl font-light tracking-tight sm:text-6xl">Make the next session<br /><span className="font-mono text-neutral-500">the best one yet.</span></h2><button onClick={createRoom} className="btn-bw mt-10 bg-white px-6 py-3.5 text-xs font-bold text-black hover:bg-neutral-200">open SYNOD <ArrowRight className="ml-2 inline h-4 w-4" /></button></section>
      </main>
      <footer className="border-t border-neutral-900 px-6 py-7 lg:px-10"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 font-mono text-[10px] text-neutral-600 sm:flex-row"><span className="font-bold tracking-[0.2em] text-neutral-300">SYNOD</span><span>collaborative coding workspace / 2026</span><span className="flex items-center gap-4"><a href="#security" className="hover:text-white">privacy</a><a href="https://github.com/bigboi-alt/SYNOD" className="flex items-center gap-1 hover:text-white"><Github className="h-3 w-3" /> github</a><Check className="h-3 w-3 text-white" /></span></div></footer>
    </div>
  );
}
