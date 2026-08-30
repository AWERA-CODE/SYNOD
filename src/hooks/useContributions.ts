import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { getFirebase, hasFirebaseConfig } from '@/lib/firebase';

export function useContributions(uid?: string) {
  const [days, setDays] = useState(0);
  useEffect(() => {
    if (!uid || !hasFirebaseConfig()) return;
    void getDocs(collection(getFirebase().firestore, 'users', uid, 'activity')).then((result) => setDays(result.size)).catch(() => setDays(0));
  }, [uid]);
  return days;
}
