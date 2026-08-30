import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query, type Unsubscribe } from 'firebase/firestore';
import { getFirebase, hasFirebaseConfig } from '@/lib/firebase';
import type { UserProfile } from '@/lib/social';

export interface FriendRecord extends UserProfile {
  status?: 'online' | 'offline';
  room?: string;
  roomId?: string;
}

export function useFriends(uid: string | undefined) {
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(uid && hasFirebaseConfig()));

  useEffect(() => {
    if (!uid || !hasFirebaseConfig()) return;
    const { firestore } = getFirebase();
    const friendsQuery = query(collection(firestore, 'users', uid, 'friends'), orderBy('displayName'));
    const unsubscribe: Unsubscribe = onSnapshot(friendsQuery, (snapshot) => {
      setFriends(snapshot.docs.map((item) => item.data() as FriendRecord));
      setLoading(false);
    }, () => setLoading(false));
    return unsubscribe;
  }, [uid]);

  return { friends, loading };
}
