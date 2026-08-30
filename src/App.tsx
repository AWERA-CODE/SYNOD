import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { Dashboard } from '@/components/Dashboard';
import { Landing } from '@/components/Landing';
import { RoomView } from '@/components/RoomView';
import { AuthScreen } from '@/components/AuthScreen';
import { UsernameSetup } from '@/components/UsernameSetup';
import { useAuth } from '@/hooks/useAuth';
import { getFirebase } from '@/lib/firebase';

const LANDING_ANCHORS = new Set(['top', 'why', 'flow', 'security']);

function getRoomFromHash() {
  const hash = window.location.hash.slice(1);
  return hash && !LANDING_ANCHORS.has(hash) ? hash : null;
}

function App() {
  const [roomId, setRoomId] = useState<string | null>(null);
  const { user, profile, loading, configured } = useAuth();

  useEffect(() => {
    setRoomId(getRoomFromHash());
    const onHashChange = () => setRoomId(getRoomFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const joinRoom = (id: string) => {
    window.location.hash = id;
    setRoomId(id);
  };

  const exitRoom = () => {
    window.location.hash = '';
    setRoomId(null);
  };

  if (configured && user && profile && !profile.username) return <UsernameSetup user={user} onComplete={() => window.location.reload()} />;
  if (!roomId && (!configured || !user)) return <Landing onJoin={joinRoom} />;
  if (!roomId) return (
    <Dashboard
      onJoin={joinRoom}
      displayName={profile?.displayName || user?.displayName || 'A'}
      username={profile ? `@${profile.username}` : user?.email ? `@${user.email.split('@')[0]}` : '@a'}
      uid={user?.uid}
      profile={profile}
      configured={configured}
      onSignOut={configured && user ? () => void signOut(getFirebase().auth) : undefined}
    />
  );
  if (configured && loading) return <div className="flex min-h-screen items-center justify-center bg-black font-mono text-xs text-neutral-500">$ checking session...</div>;
  if (configured && !user) return <AuthScreen roomId={roomId} onAuthenticated={() => { window.location.hash = ''; setRoomId(null); }} />;
  return <RoomView roomId={roomId} onExit={exitRoom} />;
}

export default App;
