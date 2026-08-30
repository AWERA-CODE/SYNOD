import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebase, hasFirebaseConfig } from '@/lib/firebase';
import { ensureUserProfile, type UserProfile } from '@/lib/social';

export function useAuth() {
  const configured = hasFirebaseConfig();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(configured);

  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(getFirebase().auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }
      void ensureUserProfile(nextUser).then(setProfile).catch(() => setLoading(false));
      setLoading(false);
    });
  }, [configured]);

  return { user, profile, loading, configured };
}
