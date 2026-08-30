import * as Y from 'yjs';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { Room } from '@/types/collab';
import { getFirebase } from '@/lib/firebase';

const SNAP_INTERVAL = 30000;
const SNAP_MIN_UPDATES = 5;

export async function loadRoom(roomId: string): Promise<Room | null> {
  const { firestore } = getFirebase();
  const result = await getDoc(doc(firestore, 'rooms', roomId));
  return result.exists() ? (result.data() as Room) : null;
}

export async function createRoom(roomId: string, name: string, language: string, code: string, options: Pick<Room, 'visibility' | 'ownerId'> = {}): Promise<Room | null> {
  const { firestore } = getFirebase();
  const room: Room = { id: roomId, name, language, code, created_at: new Date().toISOString(), visibility: options.visibility || 'public', ownerId: options.ownerId };
  await setDoc(doc(firestore, 'rooms', roomId), room, { merge: true });
  return room;
}

export async function loadLatestSnapshot(roomId: string): Promise<Uint8Array | null> {
  const { firestore } = getFirebase();
  const snapshots = query(
    collection(firestore, 'rooms', roomId, 'snapshots'),
    orderBy('createdAt', 'desc'),
    limit(1),
  );
  const result = await getDocs(snapshots);
  if (result.empty) return null;
  const raw = result.docs[0].data().update;
  return Array.isArray(raw) ? new Uint8Array(raw as number[]) : null;
}

export async function saveSnapshot(roomId: string, update: Uint8Array) {
  const { firestore } = getFirebase();
  await addDoc(collection(firestore, 'rooms', roomId, 'snapshots'), {
    update: Array.from(update),
    createdAt: serverTimestamp(),
  });
}

export class SnapshotManager {
  private timer: ReturnType<typeof setInterval> | null = null;
  private updateCount = 0;

  constructor(private roomId: string, private doc: Y.Doc) {
    this.doc.on('update', () => this.updateCount++);
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.updateCount >= SNAP_MIN_UPDATES) void this.save();
    }, SNAP_INTERVAL);
  }

  async save() {
    const update = Y.encodeStateAsUpdate(this.doc);
    await saveSnapshot(this.roomId, update);
    this.updateCount = 0;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.updateCount > 0) void this.save();
  }
}
