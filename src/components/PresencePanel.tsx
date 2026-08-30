import { Eye, FileCode, Plus, StickyNote, Users, X } from 'lucide-react';
import { useState } from 'react';
import type { AwarenessState } from '@/lib/firebase-provider';

interface PresencePanelProps {
  states: Map<number, AwarenessState>;
  localClientId: number;
  user: { name: string; color: string };
  onAddFriend?: (state: AwarenessState) => void;
  friendIds?: Set<string>;
  onInviteFriend?: () => void;
  joinRequests?: { id: string; fromUid: string; fromName?: string }[];
  onResolveJoinRequest?: (requestId: string, status: 'accepted' | 'rejected') => void;
}

export function PresencePanel({ states, localClientId, onAddFriend, friendIds = new Set(), onInviteFriend, joinRequests = [], onResolveJoinRequest }: PresencePanelProps) {
  const [open, setOpen] = useState(false);
  const users = Array.from(states.values()).sort((a, b) => a.clientId - b.clientId);
  const panelIcon = (panel: AwarenessState['activePanel']) => {
    if (panel === 'preview') return <Eye className="h-3 w-3" />;
    return panel === 'editor' ? <FileCode className="h-3 w-3" /> : <StickyNote className="h-3 w-3" />;
  };

  return (
    <div className="relative flex items-center gap-2">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 border border-neutral-800 px-2.5 py-1.5 font-mono text-[10px] text-neutral-400 hover:border-neutral-600 hover:text-white" title="People in this session">
        <Users className="h-3 w-3" /> {users.length} in session
      </button>
      {open && <div className="absolute right-0 top-10 z-50 w-72 border border-neutral-800 bg-black shadow-2xl"><div className="flex items-center justify-between border-b border-neutral-900 px-4 py-3"><span className="font-mono text-xs text-neutral-300">people in session</span><button onClick={onInviteFriend} className="mr-3 font-mono text-[10px] text-neutral-500 hover:text-white">invite friend</button><button onClick={() => setOpen(false)} className="text-neutral-600 hover:text-white"><X className="h-3 w-3" /></button></div>{joinRequests.length > 0 && <div className="border-b border-neutral-900 p-3"><p className="mb-2 font-mono text-[9px] uppercase tracking-widest text-neutral-600">join requests</p>{joinRequests.map((request) => <div key={request.id} className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-mono text-[10px] text-neutral-300">{request.fromName || request.fromUid.slice(0, 8)}</span><button onClick={() => onResolveJoinRequest?.(request.id, 'accepted')} className="bg-white px-2 py-1 font-mono text-[9px] text-black">✓</button><button onClick={() => onResolveJoinRequest?.(request.id, 'rejected')} className="border border-red-500/60 px-2 py-1 font-mono text-[9px] text-red-300">×</button></div>)}</div>}{users.length === 0 ? <p className="p-4 font-mono text-xs text-neutral-600">Waiting for collaborators...</p> : users.map((person) => <div key={person.clientId} className="flex items-center gap-3 border-b border-neutral-900 px-4 py-3"><span className="flex h-7 w-7 items-center justify-center font-mono text-[10px] font-bold text-black" style={{ backgroundColor: person.color }}>{person.name.charAt(0)}</span><div className="min-w-0 flex-1"><p className="truncate font-mono text-xs text-neutral-200">{person.name}{person.clientId === localClientId && <span className="ml-1 text-neutral-600">(you)</span>}</p><p className="mt-0.5 flex items-center gap-1 font-mono text-[9px] text-neutral-600">{panelIcon(person.activePanel)} {person.activePanel}</p></div>{person.clientId !== localClientId && person.userId && (friendIds.has(person.userId) ? <span className="font-mono text-[9px] text-neutral-600">friend</span> : <button onClick={() => onAddFriend?.(person)} className="flex items-center gap-1 border border-neutral-800 px-2 py-1 font-mono text-[9px] text-neutral-500 hover:border-white hover:text-white"><Plus className="h-3 w-3" /> friend</button>)}</div>)}</div>}
    </div>
  );
}
