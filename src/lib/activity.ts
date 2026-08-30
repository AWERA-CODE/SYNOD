import { doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { getFirebase } from '@/lib/firebase';

export async function recordContribution(uid: string) {
  const { firestore } = getFirebase();
  const date = new Date().toISOString().slice(0, 10);
  await setDoc(doc(firestore, 'users', uid, 'activity', date), {
    date,
    edits: increment(1),
    lastActivityAt: serverTimestamp(),
  }, { merge: true });
}
