import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { FirebaseRealtimeProvider, type AwarenessState } from '@/lib/firebase-provider';
import { SnapshotManager, loadLatestSnapshot, loadRoom, createRoom } from '@/lib/snapshot';
import { getFirebase } from '@/lib/firebase';
import { clearActiveSession, getUserProfile, hasRoomAccess, requestSessionJoin, setActiveSession } from '@/lib/social';
import { endSession, startSession, touchSession } from '@/lib/sessions';
import { recordContribution } from '@/lib/activity';

const USER_COLORS = [
  '#ffffff', '#cccccc', '#999999', '#777777',
  '#aaaaaa', '#dddddd', '#888888', '#555555',
  '#bbbbbb', '#666666',
];

const ADJ = ['Swift', 'Brave', 'Clever', 'Bright', 'Calm', 'Bold', 'Sharp', 'Quick'];
const NOUNS = ['Falcon', 'Otter', 'Lynx', 'Heron', 'Fox', 'Wolf', 'Hawk', 'Bear'];

function randomUser(): { name: string; color: string } {
  const name = `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUNS[Math.floor(Math.random() * NOUNS.length)]}`;
  const color = USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
  return { name, color };
}

export function useCollab(roomId: string) {
  const docRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<FirebaseRealtimeProvider | null>(null);
  const snapshotRef = useRef<SnapshotManager | null>(null);
  const sessionRef = useRef<{ uid: string; id: string } | null>(null);
  const lastTouchRef = useRef(0);
  const userRef = useRef(randomUser());

  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [awarenessStates, setAwarenessStates] = useState<Map<number, AwarenessState>>(new Map());

  const init = useCallback(async (isActive: () => boolean) => {
    setLoading(true);
    setError(null);

    let room = await loadRoom(roomId);
    if (!room) {
      const settings = JSON.parse(localStorage.getItem(`synod-room-settings:${roomId}`) || '{}') as { visibility?: 'public' | 'private' };
      room = await createRoom(roomId, `Room ${roomId}`, 'javascript', '// Start coding together\n', { visibility: settings.visibility || 'public', ownerId: getFirebase().auth.currentUser?.uid });
      localStorage.removeItem(`synod-room-settings:${roomId}`);
    }

    if (!isActive()) return;

    if (!room) {
      setError('Failed to load or create room');
      setLoading(false);
      return;
    }

    const doc = new Y.Doc();
    docRef.current = doc;
    const firebaseUser = getFirebase().auth.currentUser;
    const userProfile = firebaseUser ? await getUserProfile(firebaseUser.uid) : null;
    if (firebaseUser) {
      userRef.current = {
        name: userProfile?.hideNameInRooms ? 'Anonymous' : userProfile?.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || userRef.current.name,
        color: userRef.current.color,
      };
      if (room.visibility === 'private' && room.ownerId !== firebaseUser.uid && !(await hasRoomAccess(firebaseUser.uid, roomId, room.ownerId))) {
        await requestSessionJoin(roomId, firebaseUser.uid, room.ownerId || '');
        setError('This is a private room. Your request was sent to the creator.');
        setLoading(false);
        doc.destroy();
        docRef.current = null;
        return;
      }
    }

    const snapshot = await loadLatestSnapshot(roomId);
    if (snapshot) {
      Y.applyUpdate(doc, snapshot);
    } else if (room.code) {
      const ytext = doc.getText('code');
      if (ytext.toString() === '' && room.code) {
        ytext.insert(0, room.code);
      }
    }

    const provider = new FirebaseRealtimeProvider(roomId, doc);
    providerRef.current = provider;

    provider.onAwarenessChange((states) => {
      setAwarenessStates(new Map(states));
    });

    provider.setLocalAwareness({
      clientId: doc.clientID,
      name: userRef.current.name,
      color: userRef.current.color,
      cursor: null,
      selection: null,
      activePanel: 'editor',
      userId: getFirebase().auth.currentUser?.uid,
    });

    try {
      await provider.connect();
      if (!isActive()) {
        await provider.disconnect().catch(() => undefined);
        doc.destroy();
        return;
      }
      setConnected(true);
    } catch (reason) {
      if (!isActive()) return;
      console.error('Realtime collaboration unavailable:', reason);
      await provider.disconnect().catch(() => undefined);
      setError('Realtime collaboration is unavailable. Deploy the latest Realtime Database rules and try again.');
      setLoading(false);
      return;
    }

    const sessionId = crypto.randomUUID();
    const firebaseUid = getFirebase().auth.currentUser?.uid;
    if (firebaseUid) {
      sessionRef.current = { uid: firebaseUid, id: sessionId };
      void setActiveSession(firebaseUid, roomId, room.name);
      try {
        await startSession(firebaseUid, roomId, room.name, sessionId);
      } catch (reason) {
        console.error('Session history unavailable:', reason);
      }
      doc.on('update', () => {
        if (Date.now() - lastTouchRef.current < 30000) return;
        lastTouchRef.current = Date.now();
        void touchSession(firebaseUid, roomId, sessionId);
        void recordContribution(firebaseUid);
      });
    }

    const snap = new SnapshotManager(roomId, doc);
    snap.start();
    snapshotRef.current = snap;

    setLoading(false);
  }, [roomId]);

  useEffect(() => {
    let active = true;
    void init(() => active);
    return () => {
      active = false;
      snapshotRef.current?.stop();
      snapshotRef.current = null;
      if (sessionRef.current) {
        const session = sessionRef.current;
        void endSession(session.uid, roomId, session.id);
        void clearActiveSession(session.uid);
        sessionRef.current = null;
      }
      providerRef.current?.disconnect();
      providerRef.current = null;
      docRef.current?.destroy();
      docRef.current = null;
      setConnected(false);
    };
  }, [init, roomId]);

  const updateLocalAwareness = useCallback((partial: Partial<AwarenessState>) => {
    const provider = providerRef.current;
    if (!provider) return;
    const current = provider.getAwarenessStates().get(docRef.current!.clientID);
    provider.setLocalAwareness({
      ...(current as AwarenessState),
      ...partial,
      clientId: docRef.current!.clientID,
      name: userRef.current.name,
      color: userRef.current.color,
    });
  }, []);

  return {
    doc: docRef.current,
    provider: providerRef.current,
    connected,
    loading,
    error,
    awarenessStates,
    updateLocalAwareness,
    user: userRef.current,
  };
}
