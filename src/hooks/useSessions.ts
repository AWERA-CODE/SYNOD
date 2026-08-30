import { useEffect, useState } from 'react';
import { hasFirebaseConfig } from '@/lib/firebase';
import { listenToSessions, type SessionRecord } from '@/lib/sessions';

export function useSessions(uid: string | undefined) {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(uid && hasFirebaseConfig()));
  useEffect(() => {
    if (!uid || !hasFirebaseConfig()) return;
    const stop = listenToSessions(uid, (next) => { setSessions(next); setLoading(false); }, () => setLoading(false));
    return stop;
  }, [uid]);
  return { sessions, loading };
}
