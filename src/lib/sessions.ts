import { collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebase } from '@/lib/firebase';

export interface SessionRecord {
  id: string;
  roomId: string;
  roomName: string;
  participants: string[];
  startedAt?: unknown;
  lastActivityAt?: unknown;
  endedAt?: unknown;
  saved?: boolean;
  customName?: string;
}

export async function startSession(uid: string, roomId: string, roomName: string, sessionId: string) {
  const { firestore } = getFirebase();
  const session = { id: sessionId, roomId, roomName, participants: [uid], startedAt: serverTimestamp(), lastActivityAt: serverTimestamp() };
  await Promise.all([
    setDoc(doc(firestore, 'users', uid, 'sessions', sessionId), session),
    setDoc(doc(firestore, 'rooms', roomId, 'sessions', sessionId), session),
  ]);
}

export async function renameSession(uid: string, sessionId: string, customName: string) {
  const { firestore } = getFirebase();
  await updateDoc(doc(firestore, 'users', uid, 'sessions', sessionId), { customName: customName.trim() });
}

export async function setSessionSaved(uid: string, sessionId: string, saved: boolean) {
  const { firestore } = getFirebase();
  await updateDoc(doc(firestore, 'users', uid, 'sessions', sessionId), { saved });
}

export async function clearUnsavedSessions(uid: string) {
  const { firestore } = getFirebase();
  const result = await getDocs(collection(firestore, 'users', uid, 'sessions'));
  await Promise.all(result.docs.filter((item) => !item.data().saved).map((item) => deleteDoc(item.ref)));
}

export async function touchSession(uid: string, roomId: string, sessionId: string) {
  const { firestore } = getFirebase();
  await Promise.all([
    updateDoc(doc(firestore, 'users', uid, 'sessions', sessionId), { lastActivityAt: serverTimestamp() }),
    updateDoc(doc(firestore, 'rooms', roomId, 'sessions', sessionId), { lastActivityAt: serverTimestamp() }),
  ]);
}

export async function endSession(uid: string, roomId: string, sessionId: string) {
  const { firestore } = getFirebase();
  await Promise.all([
    updateDoc(doc(firestore, 'users', uid, 'sessions', sessionId), { endedAt: serverTimestamp() }),
    updateDoc(doc(firestore, 'rooms', roomId, 'sessions', sessionId), { endedAt: serverTimestamp() }),
  ]);
}

export function listenToSessions(uid: string, onChange: (sessions: SessionRecord[]) => void, onError?: () => void) {
  const { firestore } = getFirebase();
  return onSnapshot(query(collection(firestore, 'users', uid, 'sessions'), orderBy('lastActivityAt', 'desc'), limit(12)), (snapshot) => {
    onChange(snapshot.docs.map((item) => item.data() as SessionRecord));
  }, () => onError?.());
}
