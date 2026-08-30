import { useCallback, useEffect, useState } from 'react';
import { useFriends } from '@/hooks/useFriends';
import { useJoinRequests } from '@/hooks/useJoinRequests';
import * as Y from 'yjs';
import { Loader2, AlertCircle, Wifi, WifiOff, ChevronLeft, Eye, EyeOff } from 'lucide-react';
import { useCollab } from '@/hooks/useCollab';
import { CodeEditor } from '@/components/CodeEditor';
import { LivePreview } from '@/components/LivePreview';
import { ProjectExplorer } from '@/components/ProjectExplorer';
import { Toolbar } from '@/components/Toolbar';
import { NotesPanel } from '@/components/NotesPanel';
import { PresencePanel } from '@/components/PresencePanel';
import { loadRoom, saveSnapshot } from '@/lib/snapshot';
import { getFirebase } from '@/lib/firebase';
import { createSessionInvite, ensureUserProfile, findUser, getUserProfile, resolveJoinRequest, sendFriendRequest } from '@/lib/social';
import type { AwarenessState } from '@/lib/firebase-provider';
import { detectLanguage, ensureProject, getNodePath, getProjectItems, textForFile, type ProjectFile, type ProjectItem } from '@/lib/project';

interface RoomViewProps {
  roomId: string;
  onExit: () => void;
}

const LANGUAGES = ['html', 'css', 'javascript', 'typescript', 'python', 'rust', 'go', 'json', 'markdown', 'java'];

export function RoomView({ roomId, onExit }: RoomViewProps) {
  const { doc, provider, connected, loading, error, awarenessStates, updateLocalAwareness, user } = useCollab(roomId);
  const [activeView, setActiveView] = useState<'editor' | 'preview' | 'notes'>('editor');
  const [language, setLanguage] = useState('javascript');
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [showRemoteNames, setShowRemoteNames] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [notice, setNotice] = useState('');
  const [projectItems, setProjectItems] = useState<ProjectItem[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);
  const [pathDraft, setPathDraft] = useState('');
  const currentUid = getFirebase().auth.currentUser?.uid;
  const { friends } = useFriends(currentUid);
  const [roomVisibility, setRoomVisibility] = useState<'public' | 'private'>('public');
  const [roomOwnerUid, setRoomOwnerUid] = useState<string | undefined>();
  useEffect(() => { void loadRoom(roomId).then((room) => { setRoomVisibility(room?.visibility || 'public'); setRoomOwnerUid(room?.ownerId); }); }, [roomId]);
  const joinRequests = useJoinRequests(roomId, currentUid === roomOwnerUid ? currentUid : undefined);

  const localClientId = doc?.clientID ?? 0;
  const selectedFile = projectItems.find((item): item is ProjectFile => item.type === 'file' && item.id === selectedFileId) ?? null;

  useEffect(() => {
    setPathDraft(selectedFile ? `/${getNodePath(selectedFile, projectItems)}` : '/');
  }, [selectedFile, projectItems]);

  const applyPath = () => {
    const path = pathDraft
      .replace(/^project\s*\/?/i, '')
      .replace(/\\/g, '/')
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean)
      .join('/');
    if (!path) { setTargetFolderId(null); setNotice('Project root selected'); return; }
    const normalizedPath = path.toLowerCase();
    let item = projectItems.find((candidate) => getNodePath(candidate, projectItems).toLowerCase() === normalizedPath);
    // Allow the workspace/project name as a virtual first path segment, like GitHub.
    if (!item) {
      const segments = path.split('/');
      const firstIsFolder = projectItems.some((candidate) => candidate.type === 'folder' && candidate.name.toLowerCase() === segments[0].toLowerCase());
      if (!firstIsFolder) {
        const withoutWorkspace = segments.slice(1).join('/').toLowerCase();
        item = projectItems.find((candidate) => getNodePath(candidate, projectItems).toLowerCase() === withoutWorkspace);
      }
    }
    if (!item) { setNotice(`Path not found: /${path}`); return; }
    if (item.type === 'file') setSelectedFileId(item.id);
    setTargetFolderId(item.type === 'folder' ? item.id : item.parentId);
    setNotice(`Opened /${getNodePath(item, projectItems)}`);
  };

  useEffect(() => {
    updateLocalAwareness({ activePanel: activeView, fileId: selectedFileId });
  }, [activeView, selectedFileId, updateLocalAwareness]);

  useEffect(() => {
    if (!doc) return;
    ensureProject(doc);
    const syncProject = () => {
      const nextItems = getProjectItems(doc);
      setProjectItems(nextItems);
      setSelectedFileId((current) => {
        if (current && nextItems.some((item) => item.type === 'file' && item.id === current)) return current;
        return nextItems.find((item) => item.type === 'file')?.id ?? null;
      });
    };
    syncProject();
    doc.on('update', syncProject);
    return () => doc.off('update', syncProject);
  }, [doc]);

  useEffect(() => {
    if (!doc || !selectedFile) return;
    const ytext = textForFile(doc, selectedFile);
    const syncLanguage = () => {
      const detected = detectLanguage(selectedFile.name, ytext.toString());
      if (detected !== 'plaintext') setLanguage(detected);
    };
    syncLanguage();
    ytext.observe(syncLanguage);
    return () => ytext.unobserve(syncLanguage);
  }, [doc, selectedFile]);

  const handleAddFriend = useCallback(async (person: AwarenessState) => {
    const current = getFirebase().auth.currentUser;
    if (!current || !person.userId) return;
    try {
      const profile = await ensureUserProfile(current);
      const target = await getUserProfile(person.userId);
      if (target) await sendFriendRequest(profile, target);
    } catch (reason) {
      console.error('Could not add session user as friend:', reason);
    }
  }, []);

  const handleInvite = useCallback(async (targetUid: string) => {
    const current = getFirebase().auth.currentUser;
    if (!current) return;
    try {
      await createSessionInvite(roomId, current.uid, targetUid);
      setInviteOpen(false);
      setInviteUsername('');
      setNotice('Invitation sent');
    } catch (reason) {
      console.error('Could not invite friend:', reason);
      setNotice('Could not send invite. Check Firebase rules.');
    }
  }, [roomId]);

  const handleInviteFriend = useCallback(() => setInviteOpen(true), []);

  const handleCursorChange = useCallback(
    (cursor: { lineNumber: number; column: number } | null, selection: unknown) => {
      updateLocalAwareness({
        cursor,
        selection: selection as AwarenessStateSelection,
        activePanel: 'editor',
        fileId: selectedFileId,
      });
    },
    [selectedFileId, updateLocalAwareness],
  );

  useEffect(() => {
    return () => {
      if (doc) {
        const update = Y.encodeStateAsUpdate(doc);
        saveSnapshot(roomId, update);
      }
    };
  }, [doc, roomId]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black text-white">
        <div className="font-mono text-sm text-neutral-500">
          <span className="text-white">$</span> connecting to room...
        </div>
        <div className="mt-3 flex items-center gap-2 font-mono text-xs text-neutral-700">
          <Loader2 className="h-3 w-3 animate-spin text-white" />
          {roomId}
          <span className="animate-blink">_</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black text-white">
        <AlertCircle className="h-8 w-8 text-white" />
        <p className="mt-4 font-mono text-sm text-neutral-400">{error}</p>
        <button
          onClick={onExit}
          className="btn-bw mt-4 border border-neutral-700 px-4 py-2 text-xs text-white transition-colors hover:border-white"
        >
          back to home
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-black text-white">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-neutral-900 bg-black px-3 py-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            className="flex items-center gap-1.5 font-mono text-xs text-neutral-400 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>back</span>
          </button>
          <div className="h-4 w-px bg-neutral-800" />
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold tracking-tight text-white">SYNOD</span>
            <span className="font-mono text-xs text-neutral-700">/</span>
            <span className="border border-neutral-800 px-2 py-0.5 font-mono text-xs text-neutral-400">{roomId}</span><span className="font-mono text-[9px] uppercase text-neutral-600">{roomVisibility}</span>
            {selectedFile && <span className="hidden max-w-[220px] truncate font-mono text-[10px] text-neutral-600 sm:inline">/ {selectedFile.name}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Language selector */}
          <div className="relative hidden sm:block">
            <button
              onClick={() => setShowLangMenu(!showLangMenu)}
              className="btn-bw flex items-center gap-1.5 border border-neutral-800 bg-black px-3 py-1.5 text-[11px] text-neutral-300 transition-colors hover:border-neutral-600"
            >
              {language}
              <span className="text-neutral-600">v</span>
            </button>
            {showLangMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowLangMenu(false)} />
                <div className="absolute right-0 top-9 z-50 max-h-64 w-32 overflow-auto border border-neutral-800 bg-black py-1 shadow-2xl">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setLanguage(lang);
                        setShowLangMenu(false);
                      }}
                      className={`block w-full px-3 py-1.5 text-left font-mono text-[11px] transition-colors ${
                        language === lang ? 'bg-white text-black' : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => setShowRemoteNames((current) => !current)}
            className={`btn-bw flex items-center gap-1.5 border px-3 py-1.5 text-[11px] transition-colors ${
              showRemoteNames ? 'border-white bg-white text-black' : 'border-neutral-800 bg-black text-neutral-300 hover:border-neutral-600'
            }`}
            title={showRemoteNames ? 'Hide collaborator names' : 'Show collaborator names'}
          >
            {showRemoteNames ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            names
          </button>

          {/* Connection status */}
          <div className="flex items-center gap-1.5 border border-neutral-800 bg-black px-2.5 py-1.5">
            {connected ? (
              <Wifi className="h-3 w-3 text-white" />
            ) : (
              <WifiOff className="h-3 w-3 text-neutral-600" />
            )}
            <span className="font-mono text-[10px] text-neutral-500">{connected ? 'LINK' : 'NO LINK'}</span>
          </div>


        </div>
      </header>

      {inviteOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 px-4" onClick={() => setInviteOpen(false)}><section onClick={(event) => event.stopPropagation()} className="w-full max-w-md border border-neutral-800 bg-black shadow-2xl"><div className="flex items-center justify-between border-b border-neutral-900 px-5 py-4"><div><h2 className="font-mono text-sm">invite to session</h2><p className="mt-1 font-mono text-[10px] text-neutral-600">choose a friend or find someone by username</p></div><button onClick={() => setInviteOpen(false)} className="font-mono text-xs text-neutral-600 hover:text-white">close</button></div><div className="p-5"><div className="flex border border-neutral-800 focus-within:border-white"><input value={inviteUsername} onChange={(event) => setInviteUsername(event.target.value)} onKeyDown={async (event) => { if (event.key !== 'Enter' || !inviteUsername || !currentUid) return; const target = await findUser(inviteUsername, currentUid); if (target) void handleInvite(target.uid); else setNotice('User not found.'); }} placeholder="search username" className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-xs text-white placeholder:text-neutral-700 focus:outline-none" /><button onClick={async () => { if (!inviteUsername || !currentUid) return; const target = await findUser(inviteUsername, currentUid); if (target) void handleInvite(target.uid); else setNotice('User not found.'); }} className="border-l border-neutral-800 px-3 font-mono text-[10px] text-neutral-400 hover:text-white">invite</button></div><p className="mb-3 mt-6 font-mono text-[10px] uppercase tracking-widest text-neutral-600">your friends</p><div className="max-h-52 overflow-y-auto border border-neutral-900">{friends.length ? friends.map((friend) => <div key={friend.uid} className="flex items-center gap-3 border-b border-neutral-900 px-3 py-3 last:border-0"><span className="flex h-7 w-7 items-center justify-center bg-neutral-300 font-mono text-xs font-bold text-black">{friend.displayName.charAt(0)}</span><span className="flex-1 font-mono text-xs text-neutral-300">{friend.displayName}<small className="ml-2 text-neutral-600">@{friend.username}</small></span><button onClick={() => void handleInvite(friend.uid)} className="border border-neutral-700 px-2 py-1 font-mono text-[10px] text-neutral-400 hover:border-white hover:text-white">invite</button></div>) : <p className="p-4 font-mono text-xs text-neutral-600">No friends yet. Search any SYNOD user above.</p>}</div></div></section></div>}

      {/* Toolbar */}
      <Toolbar
        activeView={activeView}
        onToggleView={setActiveView}
        people={<PresencePanel states={awarenessStates} localClientId={localClientId} user={user} friendIds={new Set(friends.map((friend) => friend.uid))} joinRequests={joinRequests} onResolveJoinRequest={(requestId, status) => void resolveJoinRequest(roomId, requestId, status)} onAddFriend={(person) => void handleAddFriend(person)} onInviteFriend={() => void handleInviteFriend()} />}
      />

      {notice && <div className="fixed bottom-5 right-5 z-[90] border border-neutral-700 bg-black px-4 py-3 font-mono text-xs text-white">{notice}</div>}

      {/* Main content */}
      <main className="relative flex-1 overflow-hidden bg-black">
        {activeView === 'editor' ? (
          <div className="flex h-full min-h-0 w-full flex-col animate-fade-in">
            <div className="flex h-8 shrink-0 items-center border-b border-neutral-900 bg-black px-3 font-mono text-[10px]">
              <span className="text-neutral-600">project</span><span className="mx-2 text-neutral-800">/</span><input value={pathDraft} onChange={(event) => setPathDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && applyPath()} aria-label="Project filepath" className="min-w-0 flex-1 bg-transparent text-neutral-300 outline-none" placeholder="/folder/file.js" />
            </div>
            <div className="codespace-editor-layout flex min-h-0 flex-1 w-full">
            <ProjectExplorer doc={doc} items={projectItems} selectedFileId={selectedFileId} onSelectFile={setSelectedFileId} targetFolderId={targetFolderId} onTargetFolderChange={setTargetFolderId} />
            <div className="editor-pane h-full min-w-0 flex-1">
            <CodeEditor
              doc={doc}
              provider={provider}
              file={selectedFile}
              language={language}
              showRemoteNames={showRemoteNames}
              onCursorChange={handleCursorChange}
              awarenessStates={awarenessStates}
              localClientId={localClientId}
            />
            </div>
            </div>
          </div>
        ) : activeView === 'preview' ? (
          <div className="h-full w-full animate-fade-in">
            <LivePreview doc={doc} language={language} selectedFileId={selectedFileId} />
          </div>
        ) : (
          <div className="h-full w-full animate-fade-in">
            <NotesPanel doc={doc} userName={user.name} />
          </div>
        )}
      </main>
    </div>
  );
}

type AwarenessStateSelection = {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};
