import { Check, Code2, Eye, Share2, StickyNote } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface ToolbarProps {
  activeView: 'editor' | 'preview' | 'notes';
  onToggleView: (view: 'editor' | 'preview' | 'notes') => void;
  people?: ReactNode;
}

export function Toolbar({ activeView, onToggleView, people }: ToolbarProps) {
  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  const views = [
    { id: 'editor', label: 'editor', icon: Code2 },
    { id: 'preview', label: 'preview', icon: Eye },
    { id: 'notes', label: 'notes', icon: StickyNote },
  ] as const;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-900 bg-black px-3 py-2">
      <div className="flex items-center border border-neutral-800 bg-neutral-950">
        {views.map(({ id, label, icon: Icon }, index) => <span key={id} className="flex items-center">{index > 0 && <span className="h-5 w-px bg-neutral-800" />}<button onClick={() => onToggleView(id)} className={`btn-bw flex items-center gap-1.5 px-3 py-1.5 text-[11px] transition-colors ${activeView === id ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'}`} title={`Show ${label}`}><Icon className="h-3 w-3" />{label}</button></span>)}
      </div>
      <div className="flex items-center gap-2">
        {people}
        <button onClick={copyLink} className="btn-bw flex items-center gap-1.5 border border-neutral-800 px-3 py-1.5 text-[11px] text-neutral-300 transition-colors hover:border-white hover:text-white">{copied ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}{copied ? 'copied' : 'share'}</button>
      </div>
    </div>
  );
}
