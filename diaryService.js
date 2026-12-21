import { db } from '../firebase';
import {
  collection,
  doc,
  query,
  orderBy,
  onSnapshot,
  writeBatch,
  addDoc,
  deleteDoc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';

// Mood presets that dynamically style diary cards
export const DIARY_MOODS = {
  hyped: { label: 'Hyped', emoji: '⚡', color: '#f59e0b', glow: 'rgba(245,158,11,0.35)' },
  chill: { label: 'Chill', emoji: '🌊', color: '#06b6d4', glow: 'rgba(6,182,212,0.35)' },
  happy: { label: 'Vibing', emoji: '✨', color: '#10b981', glow: 'rgba(16,185,129,0.35)' },
  chaotic: { label: 'Chaotic', emoji: '🔥', color: '#ec4899', glow: 'rgba(236,72,153,0.35)' },
  melancholy: { label: 'Deep', emoji: '🌙', color: '#8b5cf6', glow: 'rgba(139,92,246,0.35)' },
};

// Subscribe to user's Personal Diary tab
export function subscribePersonalDiary(uid, callback) {
  const q = query(
    collection(db, 'users', uid, 'diaryEntries'),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

// Subscribe to a Group's Shared Diary sub-tab
export function subscribeGroupDiary(groupId, callback) {
  const q = query(
    collection(db, 'groups', groupId, 'diaryEntries'),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

/**
 * Create or update a diary entry & atomically sync it to selected Groups.
 * Unchecking a group automatically removes it from that group's diary!
 */
export async function saveDiaryEntry({
  uid,
  authorName,
  authorAvatar = '',
  entryId = null,
  title,
  content,
  mood = 'chill',
  tags = [],
  mediaUrls = [],
  isLocked = false,
  sharedGroups = [],
  previousSharedGroups = [],
}) {
  const batch = writeBatch(db);
  const personalCol = collection(db, 'users', uid, 'diaryEntries');
  const personalRef = entryId ? doc(personalCol, entryId) : doc(personalCol);
  const id = personalRef.id;

  const moodMeta = DIARY_MOODS[mood] || DIARY_MOODS.chill;
  const now = serverTimestamp();

  const baseData = {
    title: title.trim() || 'Untitled Entry',
    content,
    mood,
    vibeColor: moodMeta.color,
    tags,
    mediaUrls,
    isLocked,
    sharedGroups,
    updatedAt: now,
    ...(entryId ? {} : { createdAt: now }),
  };

  // 1. Save to user's Personal Diary
  batch.set(personalRef, baseData, { merge: true });

  // 2. Mirror to every newly/currently selected Group
  for (const groupId of sharedGroups) {
    const groupEntryRef = doc(db, 'groups', groupId, 'diaryEntries', id);
    batch.set(
      groupEntryRef,
      {
        originalEntryId: id,
        authorId: uid,
        authorName,
        authorAvatar,
        title: baseData.title,
        content,
        mood,
        vibeColor: moodMeta.color,
        tags,
        mediaUrls,
        updatedAt: now,
        ...(entryId ? {} : { createdAt: now, reactions: {} }),
      },
      { merge: true }
    );
  }

  // 3. Remove from any Group the user unshared it from
  const removedGroups = previousSharedGroups.filter((g) => !sharedGroups.includes(g));
  for (const groupId of removedGroups) {
    batch.delete(doc(db, 'groups', groupId, 'diaryEntries', id));
  }

  await batch.commit();
  return id;
}

// Delete from Personal Diary + all shared Groups
export async function deleteDiaryEntry(uid, entryId, sharedGroups = []) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'diaryEntries', entryId));
  for (const groupId of sharedGroups) {
    batch.delete(doc(db, 'groups', groupId, 'diaryEntries', entryId));
  }
  await batch.commit();
}

// Toggle emoji reaction on a Group-shared diary entry
export async function toggleGroupDiaryReaction(groupId, entryId, emoji, uid) {
  const ref = doc(db, 'groups', groupId, 'diaryEntries', entryId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const reactions = snap.data().reactions || {};
    const users = new Set(reactions[emoji] || []);
    users.has(uid) ? users.delete(uid) : users.add(uid);
    tx.update(ref, { [`reactions.${emoji}`]: Array.from(users) });
  });
}

// Pin interactive Sticky Notes onto a Group-shared diary entry
export async function addStickyNote(groupId, entryId, { uid, authorName, text, color = '#fef08a' }) {
  return addDoc(collection(db, 'groups', groupId, 'diaryEntries', entryId, 'stickyNotes'), {
    authorId: uid,
    authorName,
    text,
    color,
    rotation: Math.floor(Math.random() * 9) - 4, // subtle tilted sticky-note angle (-4deg to +4deg)
    createdAt: serverTimestamp(),
  });
}

export function subscribeStickyNotes(groupId, entryId, callback) {
  const q = query(
    collection(db, 'groups', groupId, 'diaryEntries', entryId, 'stickyNotes'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function deleteStickyNote(groupId, entryId, noteId) {
  return deleteDoc(doc(db, 'groups', groupId, 'diaryEntries', entryId, 'stickyNotes', noteId));
}
