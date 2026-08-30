import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { getFirebase, hasFirebaseConfig } from '@/lib/firebase';

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  fromAvatarSeed: string;
}

export function useSocialRequests(uid: string | undefined) {
  const [requests, setRequests] = useState<FriendRequestRecord[]>([]);
  const [invites, setInvites] = useState<{ id: string; roomId: string; fromUid: string }[]>([]);

  useEffect(() => {
    if (!uid || !hasFirebaseConfig()) return;
    const { firestore } = getFirebase();
    const requestsQuery = query(collection(firestore, 'users', uid, 'friendRequests'), orderBy('createdAt', 'desc'));
    const invitesQuery = query(collection(firestore, 'users', uid, 'sessionInvites'), orderBy('createdAt', 'desc'));
    const stopRequests = onSnapshot(requestsQuery, (snapshot) => setRequests(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as FriendRequestRecord))), () => setRequests([]));
    const stopInvites = onSnapshot(invitesQuery, (snapshot) => setInvites(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as { id: string; roomId: string; fromUid: string }))), () => setInvites([]));
    return () => { stopRequests(); stopInvites(); };
  }, [uid]);

  return { requests, invites };
}
