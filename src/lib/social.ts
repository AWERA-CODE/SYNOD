import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getFirebase } from '@/lib/firebase';

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarSeed: string;
  theme: 'dark' | 'white' | 'velocity' | 'indigo' | 'mocha' | 'macchiato' | 'frappe' | 'coffee';
  allowInvitesFromRandoms?: boolean;
  privateProfile?: boolean;
  hideNameInRooms?: boolean;
  activeRoomId?: string;
  activeRoomName?: string;
  createdAt?: unknown;
  lastActiveAt?: unknown;
}

function fallbackUsername(user: User) {
  const source = user.email?.split('@')[0] || user.uid.slice(0, 8);
  return source.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) || `user_${user.uid.slice(0, 6)}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const { firestore } = getFirebase();
  const profileRef = doc(firestore, 'users', user.uid);
  const existing = await getDoc(profileRef);
  const current = existing.exists() ? existing.data() as Partial<UserProfile> : {};
  const profile: UserProfile = {
    uid: user.uid,
    username: current.username || '',
    displayName: current.displayName || user.displayName || fallbackUsername(user),
    bio: current.bio || '',
    avatarSeed: current.avatarSeed || user.uid,
    theme: current.theme || 'dark',
    allowInvitesFromRandoms: current.allowInvitesFromRandoms ?? true,
    privateProfile: current.privateProfile ?? false,
    hideNameInRooms: current.hideNameInRooms ?? false,
    createdAt: current.createdAt || serverTimestamp(),
    lastActiveAt: serverTimestamp(),
  };
  await setDoc(profileRef, profile, { merge: true });
  return profile;
}

export async function updateUserProfile(uid: string, changes: Partial<Pick<UserProfile, 'username' | 'displayName' | 'bio' | 'theme' | 'avatarSeed' | 'allowInvitesFromRandoms' | 'privateProfile' | 'hideNameInRooms'>>) {
  const { firestore } = getFirebase();
  await setDoc(doc(firestore, 'users', uid), { ...changes, lastActiveAt: serverTimestamp() }, { merge: true });
}

export async function claimUsername(uid: string, username: string, displayName: string) {
  const normalized = username.trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9_]{3,20}$/.test(normalized)) throw new Error('Username must be 3–20 letters, numbers, or underscores.');
  const { firestore } = getFirebase();
  await runTransaction(firestore, async (transaction) => {
    const usernameRef = doc(firestore, 'usernames', normalized);
    const existing = await transaction.get(usernameRef);
    if (existing.exists() && existing.data().uid !== uid) throw new Error('That username is already taken.');
    transaction.set(usernameRef, { uid, username: normalized });
    transaction.set(doc(firestore, 'users', uid), { uid, username: normalized, displayName, lastActiveAt: serverTimestamp() }, { merge: true });
  });
  return normalized;
}

export async function setActiveSession(uid: string, roomId: string, roomName: string) {
  const { firestore } = getFirebase();
  await setDoc(doc(firestore, 'users', uid), { activeRoomId: roomId, activeRoomName: roomName, lastActiveAt: serverTimestamp() }, { merge: true });
}

export async function clearActiveSession(uid: string) {
  const { firestore } = getFirebase();
  await setDoc(doc(firestore, 'users', uid), { activeRoomId: null, activeRoomName: null, lastActiveAt: serverTimestamp() }, { merge: true });
}

export async function getUserProfile(uid: string) {
  const { firestore } = getFirebase();
  const result = await getDoc(doc(firestore, 'users', uid));
  return result.exists() ? result.data() as UserProfile : null;
}

export async function findUser(username: string, currentUid: string) {
  const { firestore } = getFirebase();
  const search = username.replace(/^@/, '').trim();
  const users = collection(firestore, 'users');
  const [byUsername, byDisplayName] = await Promise.all([
    getDocs(query(users, where('username', '==', search.toLowerCase()))),
    getDocs(query(users, where('displayName', '==', search))),
  ]);
  const match = [...byUsername.docs, ...byDisplayName.docs].find((item) => item.id !== currentUid);
  return match ? match.data() as UserProfile : null;
}

export async function sendFriendRequest(from: UserProfile, to: UserProfile) {
  const { firestore } = getFirebase();
  const existing = await getDocs(query(collection(firestore, 'users', to.uid, 'friendRequests'), where('fromUid', '==', from.uid)));
  const alreadyFriends = await getDoc(doc(firestore, 'users', from.uid, 'friends', to.uid));
  if (!existing.empty || alreadyFriends.exists()) throw new Error('This friend request already exists.');
  await addDoc(collection(firestore, 'users', to.uid, 'friendRequests'), {
    fromUid: from.uid,
    fromUsername: from.username,
    fromDisplayName: from.displayName,
    fromAvatarSeed: from.avatarSeed,
    createdAt: serverTimestamp(),
  });
}

export async function removeFriend(uid: string, friendUid: string) {
  const { firestore } = getFirebase();
  await Promise.all([
    deleteDoc(doc(firestore, 'users', uid, 'friends', friendUid)),
    deleteDoc(doc(firestore, 'users', friendUid, 'friends', uid)),
  ]);
}

export async function acceptFriendRequest(requestId: string, request: { fromUid: string; fromUsername: string; fromDisplayName: string; fromAvatarSeed: string }, current: UserProfile) {
  const { firestore } = getFirebase();
  const other = { uid: request.fromUid, username: request.fromUsername, displayName: request.fromDisplayName, avatarSeed: request.fromAvatarSeed, bio: '', theme: 'dark' as const };
  const batch = [
    setDoc(doc(firestore, 'users', current.uid, 'friends', other.uid), other),
    setDoc(doc(firestore, 'users', other.uid, 'friends', current.uid), current),
    deleteDoc(doc(firestore, 'users', current.uid, 'friendRequests', requestId)),
  ];
  await Promise.all(batch);
}

export async function rejectFriendRequest(uid: string, requestId: string) {
  const { firestore } = getFirebase();
  await deleteDoc(doc(firestore, 'users', uid, 'friendRequests', requestId));
}

export async function createSessionInvite(roomId: string, fromUid: string, toUid: string) {
  const { firestore } = getFirebase();
  const target = await getDoc(doc(firestore, 'users', toUid));
  const targetProfile = target.data() as Partial<UserProfile> | undefined;
  const friendship = await getDoc(doc(firestore, 'users', toUid, 'friends', fromUid));
  if (targetProfile?.allowInvitesFromRandoms === false && !friendship.exists()) throw new Error('This user only accepts invites from friends.');
  const result = await addDoc(collection(firestore, 'users', toUid, 'sessionInvites'), { roomId, fromUid, createdAt: serverTimestamp(), status: 'pending' });
  return result.id;
}

export async function cancelSessionInvite(toUid: string, inviteId: string) {
  const { firestore } = getFirebase();
  await deleteDoc(doc(firestore, 'users', toUid, 'sessionInvites', inviteId));
}

export async function requestSessionJoin(roomId: string, fromUid: string, ownerUid: string) {
  const { firestore } = getFirebase();
  const existing = await getDocs(query(collection(firestore, 'rooms', roomId, 'joinRequests'), where('fromUid', '==', fromUid), where('status', '==', 'pending')));
  if (existing.empty) await addDoc(collection(firestore, 'rooms', roomId, 'joinRequests'), { roomId, fromUid, ownerUid, createdAt: serverTimestamp(), status: 'pending' });
}

export async function hasRoomAccess(uid: string, roomId: string, ownerUid?: string) {
  const { firestore } = getFirebase();
  if (ownerUid === uid) return true;
  const member = await getDoc(doc(firestore, 'rooms', roomId, 'members', uid));
  if (member.exists()) return true;
  const invite = await getDocs(query(collection(firestore, 'users', uid, 'sessionInvites'), where('roomId', '==', roomId), where('status', '==', 'pending')));
  return !invite.empty;
}

export async function hasSessionInvite(uid: string, roomId: string) {
  return hasRoomAccess(uid, roomId);
}

export async function resolveJoinRequest(roomId: string, requestId: string, status: 'accepted' | 'rejected') {
  const { firestore } = getFirebase();
  await setDoc(doc(firestore, 'rooms', roomId, 'joinRequests', requestId), { status }, { merge: true });
}

export async function rejectSessionInvite(uid: string, inviteId: string) {
  const { firestore } = getFirebase();
  await deleteDoc(doc(firestore, 'users', uid, 'sessionInvites', inviteId));
}

export async function acceptSessionInvite(uid: string, inviteId: string, roomId: string) {
  const { firestore } = getFirebase();
  await Promise.all([
    setDoc(doc(firestore, 'rooms', roomId, 'members', uid), { uid, joinedAt: serverTimestamp(), role: 'member' }),
    deleteDoc(doc(firestore, 'users', uid, 'sessionInvites', inviteId)),
  ]);
}
