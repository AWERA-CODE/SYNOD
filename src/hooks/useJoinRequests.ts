import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { getFirebase, hasFirebaseConfig } from '@/lib/firebase';

export interface JoinRequestRecord {
  id: string;
  fromUid: string;
  ownerUid: string;
  roomId: string;
  fromName?: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export function useJoinRequests(roomId: string, ownerUid?: string) {
  const [requests, setRequests] = useState<JoinRequestRecord[]>([]);
  useEffect(() => {
    if (!ownerUid || !hasFirebaseConfig()) return;
    const { firestore } = getFirebase();
    return onSnapshot(query(collection(firestore, 'rooms', roomId, 'joinRequests'), orderBy('createdAt', 'desc')), (snapshot) => {
      setRequests(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as JoinRequestRecord)).filter((request) => request.status === 'pending'));
    }, () => setRequests([]));
  }, [roomId, ownerUid]);
  return requests;
}
