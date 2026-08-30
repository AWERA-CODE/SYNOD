import { useEffect, useMemo, useState } from 'react';
import { useFriends } from '@/hooks/useFriends';
import { useSocialRequests } from '@/hooks/useSocialRequests';
import { useSessions } from '@/hooks/useSessions';
import { clearUnsavedSessions, renameSession, setSessionSaved } from '@/lib/sessions';
import { AccountSettings } from '@/components/AccountSettings';
import { PixelLogo } from '@/components/PixelLogo';
import { NewSessionModal } from '@/components/NewSessionModal';
import { acceptFriendRequest, acceptSessionInvite, cancelSessionInvite, createSessionInvite, findUser, rejectSessionInvite, removeFriend, sendFriendRequest } from '@/lib/social';
import type { UserProfile } from '@/lib/social';
import { Bell, Bookmark, ChevronRight, Copy, GitBranch, Info, LogOut, Pencil, Plus, Search, Trash2, UserPlus, Users, X, Zap } from 'lucide-react';

interface DashboardProps {
  onJoin: (roomId: string) => void;
  displayName?: string;
  username?: string;
  onSignOut?: () => void;
  uid?: string;
  profile?: UserProfile | null;
  configured?: boolean;
}

type Friend = {
  id: string;
  uid?: string;
  name: string;
  handle: string;
  color: string;
  status: 'online' | 'offline';
  room?: string;
  roomId?: string;
  bio?: string;
};

const FALLBACK_FRIENDS: Friend[] = [
  { id: 'b', name: 'B', handle: '@b', color: '#b8f36b', status: 'online', room: 'API refactor', roomId: 'api-refactor' },
  { id: 'c', name: 'C', handle: '@c', color: '#38bdf8', status: 'online' },
  { id: 'd', name: 'D', handle: '@d', color: '#fb923c', status: 'offline' },
];

function createRoomId() {
  return Math.random().toString(36).slice(2, 8);
}

function formatDate(value: unknown) {
  const date = (value as { toDate?: () => Date } | undefined)?.toDate?.();
  return date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'recent';
}

export function Dashboard({ onJoin, displayName = 'A', username = '@a', onSignOut, uid, profile, configured = false }: DashboardProps) {
  const [roomCode, setRoomCode] = useState('');
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'profile' | 'settings' | null>(null);
  const [friendModal, setFriendModal] = useState(false);
  const [friendHandle, setFriendHandle] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const [sentInvites, setSentInvites] = useState<Record<string, string>>({});
  const [localRequests, setLocalRequests] = useState<string[]>(['e']);
  const { friends: remoteFriends } = useFriends(uid);
  const { requests: remoteRequests, invites } = useSocialRequests(uid);
  const { sessions } = useSessions(uid);
  const [sessionInfo, setSessionInfo] = useState<typeof sessions[number] | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('synod-theme');
    if (saved) document.documentElement.dataset.theme = saved;
  }, []);

  const friends: Friend[] = configured && uid
    ? remoteFriends.map((friend) => ({
      id: friend.uid,
      uid: friend.uid,
      name: friend.displayName,
      handle: `@${friend.username}`,
      color: '#b8f36b',
      status: friend.activeRoomId ? 'online' as const : 'offline' as const,
      room: friend.activeRoomName,
      roomId: friend.activeRoomId,
      bio: friend.bio,
    }))
    : FALLBACK_FRIENDS;

  const requests = configured && uid
    ? remoteRequests
    : localRequests.map((id) => ({ id, fromUid: id, fromUsername: id, fromDisplayName: id.toUpperCase(), fromAvatarSeed: id }));

  const recentRooms = useMemo(() => {
    const byRoom = new Map<string, typeof sessions[number]>();
    sessions.filter((session) => !session.saved).forEach((session) => {
      const existing = byRoom.get(session.roomId);
      if (!existing || session.saved || !existing.saved) byRoom.set(session.roomId, session);
    });
    return Array.from(byRoom.values()).slice(0, 6);
  }, [sessions]);

  const savedSessions = sessions.filter((session) => session.saved);
  const pendingCount = requests.length + invites.length;
  const activeFriends = friends.filter((friend) => friend.status === 'online').length;

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2200);
  };

  const startSession = () => setNewSessionOpen(true);
  const createSession = (visibility: 'public' | 'private') => {
    const roomId = createRoomId();
    localStorage.setItem(`synod-room-settings:${roomId}`, JSON.stringify({ visibility }));
    setNewSessionOpen(false);
    onJoin(roomId);
  };

  const addFriend = () => setFriendModal(true);

  const submitFriendRequest = async () => {
    if (!uid || !profile || !friendHandle.trim()) return;
    setFriendBusy(true);
    try {
      const found = await findUser(friendHandle, uid);
      if (!found) notify('No SYNOD user found');
      else { await sendFriendRequest(profile, found); notify(`Friend request sent to ${found.displayName}`); setFriendHandle(''); setFriendModal(false); }
    } catch { notify('Could not send request'); }
    finally { setFriendBusy(false); }
  };

  const inviteFriend = async (friend: Friend) => {
    const roomId = createRoomId();
    if (configured && uid && friend.uid) {
      try {
        const inviteId = await createSessionInvite(roomId, uid, friend.uid);
        setSentInvites((current) => ({ ...current, [friend.id]: inviteId }));
      } catch {
        notify('Could not send invite');
        return;
      }
    }
    setSent((current) => [...current, friend.id]);
    notify(`Invite sent to ${friend.name}`);
    onJoin(roomId);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <main className="mx-auto flex min-h-screen max-w-7xl flex-col px-5 py-5">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-900 pb-5">
          <div className="flex items-center gap-3">
            <PixelLogo />
            <div>
              <p className="font-mono text-sm font-bold tracking-[0.2em]">SYNOD</p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-neutral-600">collaborative workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setSavedOpen(true)} className="flex items-center gap-2 border border-neutral-800 px-3 py-2 font-mono text-[11px] text-neutral-300 hover:border-white"><Bookmark className="h-3.5 w-3.5" /> saved</button>
            <button onClick={() => setFriendsOpen(true)} className="relative flex items-center gap-2 border border-neutral-800 px-3 py-2 font-mono text-[11px] text-neutral-300 hover:border-white">
              <Users className="h-3.5 w-3.5" /> friends
              {pendingCount > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center bg-white px-1 text-[9px] font-bold text-black">{pendingCount}</span>}
            </button>
            <button onClick={() => setAccountOpen((current) => !current)} className="flex items-center gap-2 border border-neutral-800 px-3 py-2 text-left hover:border-white">
              <span className="flex h-7 w-7 items-center justify-center bg-white font-mono text-xs font-bold text-black">{displayName.charAt(0).toUpperCase()}</span>
              <span className="hidden sm:block">
                <span className="block font-mono text-xs">{displayName}</span>
                <span className="block font-mono text-[9px] text-neutral-600">{username}</span>
              </span>
            </button>
          </div>
        </header>

        <section className="grid flex-1 gap-6 py-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex min-w-0 flex-col gap-6">
            <section className="border border-neutral-900 bg-black p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-600">welcome back</p>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
                <div>
                  <h1 className="text-4xl font-light tracking-tight sm:text-5xl">{displayName}</h1>
                  <p className="mt-3 max-w-lg font-mono text-xs leading-6 text-neutral-500">Start a room, join by code, or pick up the last room without hunting through tabs.</p>
                </div>
                <button onClick={startSession} className="btn-bw flex items-center gap-2 bg-white px-5 py-3 text-xs font-bold text-black hover:bg-neutral-200">
                  <Plus className="h-4 w-4" /> new session
                </button>
              </div>
              <div className="mt-6 flex max-w-xl border border-neutral-800 focus-within:border-white">
                <Search className="ml-3 mt-3 h-4 w-4 text-neutral-600" />
                <input
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  onKeyDown={(event) => event.key === 'Enter' && roomCode && onJoin(roomCode)}
                  placeholder="join with room code"
                  className="min-w-0 flex-1 bg-transparent px-3 py-3 font-mono text-xs text-white placeholder:text-neutral-700 focus:outline-none"
                />
                <button onClick={() => roomCode && onJoin(roomCode)} disabled={!roomCode} className="border-l border-neutral-800 px-4 font-mono text-[10px] text-neutral-300 hover:text-white disabled:opacity-30">join</button>
              </div>
            </section>

            <section className="grid gap-px bg-neutral-900 sm:grid-cols-3">
              <Metric label="recent rooms" value={recentRooms.length} caption="deduped by room" />
              <Metric label="friends" value={friends.length} caption={`${activeFriends} online`} />
              <Metric label="inbox" value={pendingCount} caption="requests and invites" />
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-mono text-sm">invitations</h2>
                  <p className="mt-1 font-mono text-[10px] text-neutral-600">session invites and friend requests show here first</p>
                </div>
                <Bell className="h-4 w-4 text-neutral-600" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {invites.map((invite) => (
                  <article key={invite.id} className="border border-neutral-800 bg-black p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">session invite</p>
                    <h3 className="mt-3 font-mono text-sm">Room {invite.roomId}</h3>
                    <p className="mt-2 font-mono text-[10px] text-neutral-600">From {invite.fromUid.slice(0, 8)}</p>
                    <div className="mt-4 flex gap-2"><button onClick={async () => { if (uid) await acceptSessionInvite(uid, invite.id, invite.roomId).catch(() => undefined); onJoin(invite.roomId); }} className="flex items-center gap-2 bg-white px-3 py-2 font-mono text-[10px] font-bold text-black">accept <ChevronRight className="h-3 w-3" /></button><button onClick={() => { if (uid) void rejectSessionInvite(uid, invite.id); }} className="border border-red-500/60 px-3 py-2 font-mono text-[10px] text-red-300 hover:bg-red-500/10">decline</button></div>
                  </article>
                ))}
                {requests.map((request) => (
                  <article key={request.id} className="border border-neutral-800 bg-black p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">friend request</p>
                    <h3 className="mt-3 font-mono text-sm">{request.fromDisplayName}</h3>
                    <p className="mt-2 font-mono text-[10px] text-neutral-600">@{request.fromUsername}</p>
                    <button onClick={async () => { if (configured && uid && profile) { await acceptFriendRequest(request.id, request, profile).then(() => notify('Friend request accepted')).catch(() => notify('Could not accept request')); } else setLocalRequests((current) => current.filter((id) => id !== request.id)); }} className="mt-4 bg-white px-3 py-2 font-mono text-[10px] font-bold text-black">
                      accept
                    </button>
                  </article>
                ))}
                {!pendingCount && <div className="border border-neutral-900 bg-black p-5 font-mono text-xs text-neutral-600 md:col-span-2">No pending invitations. New session invites will appear here as cards.</div>}
              </div>
            </section>
          </div>

          <aside className="flex min-w-0 flex-col gap-6">
            <section className="border border-neutral-900 bg-black p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-mono text-sm">recent sessions</h2>
                  <p className="mt-1 font-mono text-[10px] text-neutral-600">one card per room</p>
                </div>
                <div className="flex items-center gap-3"><button disabled={!uid || !recentRooms.length} onClick={() => { if (uid) void clearUnsavedSessions(uid).then(() => notify('Recent sessions cleared')); }} className="flex items-center gap-1 font-mono text-[10px] text-neutral-600 hover:text-white disabled:opacity-30"><Trash2 className="h-3 w-3" /> clear</button><GitBranch className="h-4 w-4 text-neutral-600" /></div>
              </div>
              <div className="mt-5 space-y-2">
                {configured && uid ? recentRooms.length ? recentRooms.map((session) => (
                  <div key={session.roomId} className="flex items-center justify-between border border-neutral-900 px-4 py-3 hover:border-neutral-700"><button onClick={() => onJoin(session.roomId)} className="min-w-0 flex-1 text-left"><span className="block truncate font-mono text-xs text-neutral-200">{session.customName || session.roomName}</span><span className="mt-1 block font-mono text-[10px] text-neutral-600">{session.endedAt ? 'closed' : 'active'} · {formatDate(session.lastActivityAt)}</span></button><div className="ml-3 flex items-center gap-2"><button onClick={() => { if (uid) void setSessionSaved(uid, session.id, !session.saved); }} title={session.saved ? 'Unsave session' : 'Save session'} className={`p-1.5 ${session.saved ? 'text-white' : 'text-neutral-600 hover:text-white'}`}><Bookmark className="h-3.5 w-3.5" /></button><button onClick={() => onJoin(session.roomId)} title="Open session" className="text-neutral-600 hover:text-white"><ChevronRight className="h-4 w-4" /></button></div></div>
                )) : <p className="font-mono text-xs text-neutral-600">No sessions yet.</p> : <p className="font-mono text-xs text-neutral-600">Connect Firebase to record sessions.</p>}
              </div>
            </section>

            <section className="border border-neutral-900 bg-black p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-mono text-sm">squad</h2>
                  <p className="mt-1 font-mono text-[10px] text-neutral-600">quick invite list</p>
                </div>
                <button onClick={() => setFriendsOpen(true)} className="font-mono text-[10px] text-neutral-500 hover:text-white">open drawer</button>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2">
                {friends.slice(0, 4).map((friend) => (
                  <button key={friend.id} onClick={() => setSelectedFriend(friend)} className="border border-neutral-900 p-3 text-left hover:border-neutral-700">
                    <span className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center font-mono text-xs font-bold text-black" style={{ backgroundColor: friend.color }}>{friend.name.charAt(0)}</span>
                      <span className="min-w-0 truncate font-mono text-xs text-neutral-300">{friend.name}</span>
                    </span>
                    <span className="mt-2 block font-mono text-[10px] text-neutral-600">{sent.includes(friend.id) ? 'sent' : friend.status}</span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </section>

        {selectedFriend && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5" onClick={() => setSelectedFriend(null)}><section onClick={(event) => event.stopPropagation()} className="w-full max-w-sm border border-neutral-800 bg-black p-6"><div className="flex items-center gap-4"><span className="relative flex h-14 w-14 items-center justify-center font-mono text-lg font-bold text-black" style={{ backgroundColor: selectedFriend.color }}>{selectedFriend.name.charAt(0)}<span title={selectedFriend.status === 'online' ? 'online' : 'offline'} className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-black ${selectedFriend.status === 'online' ? 'bg-emerald-400' : 'bg-neutral-700 shadow-[0_0_5px_rgba(100,100,100,0.25)]'}`}>{selectedFriend.status === 'online' && <Zap className="h-2.5 w-2.5 text-black" />}</span></span><div><h2 className="font-mono text-lg text-white">{selectedFriend.name}</h2><p className="font-mono text-xs text-neutral-500">{selectedFriend.handle}</p></div></div><div className="mt-6 border-t border-neutral-900 pt-5"><p className="font-mono text-xs text-neutral-400">{selectedFriend.bio || 'No bio yet.'}</p><p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-neutral-600">{selectedFriend.room ? `in session · ${selectedFriend.room}` : selectedFriend.status}</p></div><div className="mt-6 border-t border-neutral-900 pt-5"><div className="flex items-center justify-between"><span className="font-mono text-xs">contribution days</span><span className="font-mono text-xs text-neutral-500">0 days</span></div><div className="mt-3 grid grid-cols-12 gap-1">{Array.from({ length: 48 }, (_, index) => <span key={index} className="h-2 bg-neutral-900" />)}</div></div><div className="mt-5 flex justify-end gap-2"><button onClick={() => setSelectedFriend(null)} className="border border-neutral-800 px-3 py-2 font-mono text-[10px] text-neutral-400 hover:border-white">close</button>{selectedFriend.uid && <button onClick={() => void inviteFriend(selectedFriend)} className="bg-white px-3 py-2 font-mono text-[10px] font-semibold text-black">invite to session</button>}</div></section></div>}
        {logoutConfirm && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 px-5" onClick={() => setLogoutConfirm(false)}><section onClick={(event) => event.stopPropagation()} className="w-full max-w-sm border border-neutral-800 bg-black p-6 shadow-2xl"><p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">SYNOD / account</p><h2 className="mt-3 text-xl font-light">Are you sure?</h2><p className="mt-3 font-mono text-xs leading-relaxed text-neutral-500">You will be signed out of this SYNOD account.</p><div className="mt-6 flex justify-end gap-2"><button onClick={() => setLogoutConfirm(false)} className="border border-neutral-800 px-4 py-2 font-mono text-[10px] text-neutral-400 hover:border-white hover:text-white">cancel</button><button onClick={() => { setLogoutConfirm(false); onSignOut?.(); }} className="border border-white bg-white px-4 py-2 font-mono text-[10px] font-bold text-black">log out</button></div></section></div>}
        {settingsTab && <AccountSettings initialTab={settingsTab} onClose={() => setSettingsTab(null)} uid={uid} profile={profile} displayName={displayName} username={username} />}

        {newSessionOpen && <NewSessionModal onCreate={createSession} onClose={() => setNewSessionOpen(false)} />}

        {accountOpen && <div className="fixed right-[max(1.25rem,calc((100vw-80rem)/2))] top-16 z-40 w-56 border border-neutral-800 bg-black p-2 shadow-2xl"><button onClick={() => { setAccountOpen(false); setSettingsTab('profile'); }} className="flex w-full items-center gap-2 px-3 py-2 text-left font-mono text-xs text-neutral-300 hover:bg-neutral-950">profile</button><button onClick={() => { setAccountOpen(false); setSettingsTab('settings'); }} className="flex w-full items-center gap-2 border-t border-neutral-900 px-3 py-2 text-left font-mono text-xs text-neutral-300 hover:bg-neutral-950">settings</button><button onClick={() => { setLogoutConfirm(true); setAccountOpen(false); }} className="flex w-full items-center gap-2 border-t border-neutral-900 px-3 py-2 text-left font-mono text-xs text-neutral-500 hover:text-white"><LogOut className="h-3 w-3" /> log out</button></div>}

        {sessionInfo && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5" onClick={() => setSessionInfo(null)}><section onClick={(event) => event.stopPropagation()} className="w-full max-w-md border border-neutral-800 bg-black p-6"><div className="flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">session info</p><h2 className="mt-3 text-xl font-light">{sessionInfo.customName || sessionInfo.roomName}</h2></div><button onClick={() => setSessionInfo(null)} className="font-mono text-xs text-neutral-600 hover:text-white">close</button></div><div className="mt-6 grid grid-cols-2 gap-px bg-neutral-900"><div className="bg-black p-4"><p className="font-mono text-[10px] text-neutral-600">room code</p><p className="mt-2 font-mono text-xs">{sessionInfo.roomId}</p></div><div className="bg-black p-4"><p className="font-mono text-[10px] text-neutral-600">collaborators</p><p className="mt-2 font-mono text-xs">{sessionInfo.participants.length}</p></div><div className="bg-black p-4"><p className="font-mono text-[10px] text-neutral-600">status</p><p className="mt-2 font-mono text-xs">{sessionInfo.endedAt ? 'closed' : 'active'}</p></div><div className="bg-black p-4"><p className="font-mono text-[10px] text-neutral-600">last activity</p><p className="mt-2 font-mono text-xs">{formatDate(sessionInfo.lastActivityAt)}</p></div></div></section></div>}
        {savedOpen && <div className="fixed inset-0 z-50 bg-black/60" onClick={() => setSavedOpen(false)}><aside onClick={(event) => event.stopPropagation()} className="mr-auto flex h-full w-full max-w-sm flex-col border-r border-neutral-800 bg-black shadow-2xl"><div className="flex items-center justify-between border-b border-neutral-900 px-5 py-4"><div><p className="font-mono text-sm">saved sessions</p><p className="mt-1 font-mono text-[10px] text-neutral-600">{savedSessions.length} saved</p></div><button onClick={() => setSavedOpen(false)} className="text-neutral-500 hover:text-white">close</button></div><div className="min-h-0 flex-1 overflow-y-auto p-3">{savedSessions.length ? savedSessions.map((session) => <div key={session.id} className="mb-2 flex items-center gap-3 border border-neutral-900 p-3"><button onClick={() => onJoin(session.roomId)} className="min-w-0 flex-1 text-left"><p className="truncate font-mono text-xs text-neutral-200">{session.customName || session.roomName}</p><p className="mt-1 font-mono text-[10px] text-neutral-600">{formatDate(session.lastActivityAt)}</p></button><button onClick={() => { if (!uid) return; const name = window.prompt('Name this session', session.customName || session.roomName); if (name) void renameSession(uid, session.id, name); }} title="Rename session" className="text-neutral-500 hover:text-white"><Pencil className="h-3.5 w-3.5" /></button><button onClick={() => setSessionInfo(session)} title="Session info" className="text-neutral-500 hover:text-white"><Info className="h-3.5 w-3.5" /></button><button onClick={() => { if (uid) void setSessionSaved(uid, session.id, false); }} title="Unsave session" className="text-neutral-400 hover:text-white"><Bookmark className="h-4 w-4" /></button></div>) : <p className="p-3 font-mono text-xs leading-relaxed text-neutral-600">Save a session from Recent Sessions and it will stay here.</p>}</div></aside></div>}
        {friendsOpen && <div className="fixed inset-0 z-50 bg-black/60" onClick={() => setFriendsOpen(false)}><aside onClick={(event) => event.stopPropagation()} className="ml-auto flex h-full w-full max-w-sm flex-col border-l border-neutral-800 bg-black shadow-2xl"><div className="flex items-center justify-between border-b border-neutral-900 px-5 py-4"><div><p className="font-mono text-sm">friends</p><p className="mt-1 font-mono text-[10px] text-neutral-600">{friends.length} collaborators</p></div><button onClick={() => setFriendsOpen(false)} className="text-neutral-500 hover:text-white"><X className="h-4 w-4" /></button></div><div className="border-b border-neutral-900 p-4">{friendModal ? <div className="flex border border-neutral-800 focus-within:border-white"><input autoFocus value={friendHandle} onChange={(event) => setFriendHandle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void submitFriendRequest(); }} placeholder="@username or name" className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-[10px] text-white placeholder:text-neutral-700 focus:outline-none" /><button disabled={friendBusy} onClick={() => void submitFriendRequest()} className="border-l border-neutral-800 px-3 font-mono text-[10px] text-neutral-300 disabled:opacity-50">{friendBusy ? '...' : 'send'}</button><button onClick={() => { setFriendModal(false); setFriendHandle(''); }} className="px-2 font-mono text-[10px] text-neutral-600 hover:text-white">×</button></div> : <button onClick={addFriend} className="flex w-full items-center justify-center gap-2 border border-neutral-700 px-3 py-2 font-mono text-[10px] text-neutral-300 hover:border-white hover:text-white"><UserPlus className="h-3.5 w-3.5" /> add friend</button>}</div><div className="min-h-0 flex-1 overflow-y-auto p-3">{friends.map((friend) => <div key={friend.id} className="mb-2 flex items-center gap-3 border border-neutral-900 p-3"><span className="flex h-9 w-9 items-center justify-center font-mono text-xs font-bold text-black" style={{ backgroundColor: friend.color }}>{friend.name.charAt(0)}</span><button onClick={() => setSelectedFriend(friend)} className="min-w-0 flex-1 text-left"><p className="truncate font-mono text-xs text-neutral-200">{friend.name}</p><p className="mt-1 font-mono text-[10px] text-neutral-600">{friend.handle} · {friend.room ? `in ${friend.room}` : friend.status}</p></button><button onClick={() => { if (uid && friend.uid) void removeFriend(uid, friend.uid).then(() => notify('Friend removed')); }} title="Unfriend" className="border border-neutral-800 p-2 text-neutral-500 hover:border-white hover:text-white"><X className="h-3.5 w-3.5" /></button>{sentInvites[friend.id] ? <button onClick={() => { if (friend.uid) void cancelSessionInvite(friend.uid, sentInvites[friend.id]).then(() => { setSentInvites((current) => { const next = { ...current }; delete next[friend.id]; return next; }); setSent((current) => current.filter((id) => id !== friend.id)); notify('Invitation cancelled'); }); }} title="Cancel invitation" className="border border-neutral-800 p-2 font-mono text-[9px] text-neutral-500 hover:border-white hover:text-white">cancel</button> : <button onClick={() => void inviteFriend(friend)} title="Quick invite" className="border border-neutral-800 p-2 text-neutral-500 hover:border-white hover:text-white"><ChevronRight className="h-3.5 w-3.5" /></button>}</div>)}</div></aside></div>}

        {notice && <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 border border-neutral-700 bg-black px-4 py-3 font-mono text-xs text-white"><Copy className="h-3 w-3" />{notice}</div>}
      </main>
    </div>
  );
}

function Metric({ label, value, caption }: { label: string; value: number; caption: string }) {
  return (
    <div className="bg-black p-5">
      <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">{label}</p>
      <p className="mt-3 text-3xl font-light">{value}</p>
      <p className="mt-1 font-mono text-[10px] text-neutral-600">{caption}</p>
    </div>
  );
}
