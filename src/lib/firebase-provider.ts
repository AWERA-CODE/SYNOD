import * as Y from 'yjs';
import { getFirebase } from '@/lib/firebase';
import {
  onChildAdded,
  onValue,
  onDisconnect,
  child,
  push,
  ref,
  set,
  type DatabaseReference,
} from 'firebase/database';

export type AwarenessState = Record<string, unknown> & {
  clientId: number;
  name: string;
  color: string;
  cursor: { lineNumber: number; column: number } | null;
  selection: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number } | null;
  activePanel: 'editor' | 'preview' | 'notes';
  userId?: string;
};

type AwarenessListener = (states: Map<number, AwarenessState>, changed: number[]) => void;

/** Yjs transport backed by Firebase Realtime Database. Durable data stays in Firestore. */
export class FirebaseRealtimeProvider {
  public doc: Y.Doc;
  private readonly roomId: string;
  private readonly updatesRef: DatabaseReference;
  private readonly requestsRef: DatabaseReference;
  private readonly presenceRef: DatabaseReference;
  private presenceKey = '';
  private connected = false;
  private localState: AwarenessState | null = null;
  private remoteStates = new Map<number, AwarenessState>();
  private awarenessListeners = new Set<AwarenessListener>();
  private pendingSend: ReturnType<typeof setTimeout> | null = null;
  private unsubscribePresence: (() => void) | null = null;

  constructor(roomId: string, doc: Y.Doc) {
    const { database } = getFirebase();
    this.roomId = roomId;
    this.doc = doc;
    this.updatesRef = ref(database, `collaboration/${roomId}/updates`);
    this.requestsRef = ref(database, `collaboration/${roomId}/syncRequests`);
    this.presenceRef = ref(database, `collaboration/${roomId}/presence`);

    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin === this || !this.connected) return;
      void set(push(this.updatesRef), { sender: doc.clientID, update: Array.from(update) });
    });

    onChildAdded(this.updatesRef, (snapshot) => {
      const value = snapshot.val() as { sender?: number; update?: number[] } | null;
      if (value?.sender !== doc.clientID && value?.update) {
        Y.applyUpdate(doc, new Uint8Array(value.update), this);
      }
    });

    onChildAdded(this.requestsRef, (snapshot) => {
      const value = snapshot.val() as { sender?: number } | null;
      if (value?.sender !== doc.clientID && this.connected) {
        void set(push(this.updatesRef), { sender: doc.clientID, update: Array.from(Y.encodeStateAsUpdate(doc)) });
      }
    });
  }

  private notifyListeners(changed: number[]) {
    if (!changed.length) return;
    const all = new Map(this.remoteStates);
    if (this.localState) all.set(this.doc.clientID, this.localState);
    for (const listener of this.awarenessListeners) listener(all, changed);
  }

  onAwarenessChange(listener: AwarenessListener) {
    this.awarenessListeners.add(listener);
    return () => this.awarenessListeners.delete(listener);
  }

  getAwarenessStates() {
    const all = new Map(this.remoteStates);
    if (this.localState) all.set(this.doc.clientID, this.localState);
    return all;
  }

  setLocalAwareness(state: AwarenessState) {
    this.localState = state;
    if (this.pendingSend) return;
    this.pendingSend = setTimeout(() => {
      this.pendingSend = null;
      if (this.localState && this.connected) void set(child(this.presenceRef, this.presenceKey || String(this.doc.clientID)), this.localState);
    }, 50);
  }

  async connect() {
    if (this.connected) return;
    this.connected = true;
    const { auth } = getFirebase();
    this.presenceKey = auth.currentUser?.uid || String(this.doc.clientID);
    const myPresence = child(this.presenceRef, this.presenceKey);
    await onDisconnect(myPresence).remove();
    if (this.localState) await set(myPresence, this.localState);
    this.unsubscribePresence = onValue(this.presenceRef, (snapshot) => {
      const next = new Map<number, AwarenessState>();
      const value = snapshot.val() as Record<string, AwarenessState> | null;
      Object.entries(value ?? {}).forEach(([id, state]) => {
        if (id !== this.presenceKey && state.userId !== this.presenceKey) next.set(Number(state.clientId), state);
      });
      const changed = [...new Set([...next.keys(), ...this.remoteStates.keys()])];
      this.remoteStates = next;
      this.notifyListeners(changed);
    });
    await set(push(this.requestsRef), { sender: this.doc.clientID });
  }

  async disconnect() {
    this.connected = false;
    if (this.pendingSend) clearTimeout(this.pendingSend);
    this.unsubscribePresence?.();
    this.unsubscribePresence = null;
    const { database } = getFirebase();
    await set(ref(database, `collaboration/${this.roomId}/presence/${this.presenceKey}`), null);
  }
}
