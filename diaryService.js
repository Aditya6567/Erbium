import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  writeBatch,
  addDoc,
  deleteDoc,
  runTransaction,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

let cachedDb = null;

function getDb() {
  if (cachedDb) return cachedDb;
  if (!firebaseConfig || Object.values(firebaseConfig).some((v) => !v || String(v).includes("PASTE"))) {
    throw new Error("Firebase config is missing or contains placeholders.");
  }
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  cachedDb = getFirestore(app);
  return cachedDb;
}

export const DIARY_MOODS = {
  hyped: { label: "Hyped", emoji: "⚡", color: "#f59e0b", glow: "rgba(245,158,11,0.35)" },
  chill: { label: "Chill", emoji: "🌊", color: "#06b6d4", glow: "rgba(6,182,212,0.35)" },
  happy: { label: "Vibing", emoji: "✨", color: "#10b981", glow: "rgba(16,185,129,0.35)" },
  chaotic: { label: "Chaotic", emoji: "🔥", color: "#ec4899", glow: "rgba(236,72,153,0.35)" },
  melancholy: { label: "Deep", emoji: "🌙", color: "#8b5cf6", glow: "rgba(139,92,246,0.35)" },
};

const getEntryTimeMs = (entry) => {
  const ts = entry.updatedAt || entry.createdAt;
  if (!ts) return 0;
  return typeof ts.toMillis === "function" ? ts.toMillis() : Number(ts) || 0;
};

// Subscribe to the logged-in user's Personal Diary tab
export function subscribePersonalDiary(uid, callback) {
  const colRef = collection(getDb(), "users", uid, "diary");
  return onSnapshot(colRef, (snap) => {
    const entries = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => getEntryTimeMs(b) - getEntryTimeMs(a));
    callback(entries);
  });
}

// Subscribe to a Group's Shared Diary wall
export function subscribeGroupDiary(groupId, callback) {
  const colRef = collection(getDb(), "groups", groupId, "diary");
  return onSnapshot(colRef, (snap) => {
    const entries = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => getEntryTimeMs(b) - getEntryTimeMs(a));
    callback(entries);
  });
}

/**
 * Create or update a diary entry and atomically mirror it to selected groups.
 * Pass `previousSharedGroups` when editing so unchecked groups get cleaned up.
 */
export async function saveDiaryEntry({
  uid,
  authorName = "Anonymous",
  authorAvatar = "",
  entryId = null,
  title = "",
  text,
  mood = "chill",
  tags = [],
  mediaUrls = [],
  imageData = "",
  isLocked = false,
  sharedGroups = [],
  previousSharedGroups = [],
}) {
  const cleanText = String(text || "").trim().slice(0, 3000);
  if (!cleanText) {
    throw new Error("Diary entry text cannot be empty.");
  }

  const cleanTitle = (String(title || "").trim() || "Untitled Entry").slice(0, 100);
  const safeMood = DIARY_MOODS[mood] ? mood : "chill";
  const moodMeta = DIARY_MOODS[safeMood];
  const cleanTags = tags.slice(0, 10);
  const cleanMediaUrls = mediaUrls.slice(0, 5);
  const cleanSharedGroups = Array.from(new Set(sharedGroups)).slice(0, 20);
  const validImageData =
    typeof imageData === "string" && imageData.length > 0 && imageData.length <= 450000
      ? imageData
      : null;

  const db = getDb();
  const batch = writeBatch(db);
  const personalCol = collection(db, "users", uid, "diary");
  const personalRef = entryId ? doc(personalCol, entryId) : doc(personalCol);
  const id = personalRef.id;
  const now = serverTimestamp();

  const personalData = {
    title: cleanTitle,
    text: cleanText,
    mood: safeMood,
    vibeColor: moodMeta.color,
    tags: cleanTags,
    mediaUrls: cleanMediaUrls,
    isLocked: Boolean(isLocked),
    sharedGroups: cleanSharedGroups,
    updatedAt: now,
    ...(validImageData ? { imageData: validImageData } : {}),
    ...(entryId ? {} : { createdAt: now }),
  };

  // 1. Save to user's private diary
  batch.set(personalRef, personalData, { merge: true });

  // 2. Mirror to every selected group's shared diary wall
  for (const groupId of cleanSharedGroups) {
    const isNewlyShared = !entryId || !previousSharedGroups.includes(groupId);
    const groupEntryRef = doc(db, "groups", groupId, "diary", id);
    batch.set(
      groupEntryRef,
      {
        originalEntryId: id,
        uid,
        authorName,
        authorAvatar,
        title: cleanTitle,
        text: cleanText,
        mood: safeMood,
        vibeColor: moodMeta.color,
        tags: cleanTags,
        mediaUrls: cleanMediaUrls,
        updatedAt: now,
        ...(validImageData ? { imageData: validImageData } : {}),
        ...(isNewlyShared ? { createdAt: now, reactions: {} } : {}),
      },
      { merge: true }
    );
  }

  // 3. Remove from groups the user unchecked
  const removedGroups = previousSharedGroups.filter((g) => !cleanSharedGroups.includes(g));
  for (const groupId of removedGroups) {
    batch.delete(doc(db, "groups", groupId, "diary", id));
  }

  await batch.commit();
  return id;
}

// Delete entry from Personal Diary and all mirrored Group Diaries
export async function deleteDiaryEntry(uid, entryId, sharedGroups = []) {
  const db = getDb();
  const batch = writeBatch(db);
  batch.delete(doc(db, "users", uid, "diary", entryId));
  for (const groupId of sharedGroups) {
    batch.delete(doc(db, "groups", groupId, "diary", entryId));
  }
  await batch.commit();
}

// Toggle an emoji reaction on a group-shared diary entry
export async function toggleGroupDiaryReaction(groupId, entryId, emoji, uid) {
  const db = getDb();
  const ref = doc(db, "groups", groupId, "diary", entryId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const reactions = { ...(snap.data().reactions || {}) };
    const users = new Set(reactions[emoji] || []);

    if (users.has(uid)) {
      users.delete(uid);
    } else {
      users.add(uid);
    }

    if (users.size > 0) {
      reactions[emoji] = Array.from(users);
    } else {
      delete reactions[emoji];
    }

    tx.update(ref, { reactions });
  });
}

// Pin a sticky note onto a shared group diary entry
export async function addStickyNote(groupId, entryId, { uid, authorName = "Anonymous", text, color = "#fef08a" }) {
  const cleanText = String(text || "").trim().slice(0, 300);
  if (!cleanText) {
    throw new Error("Sticky note text cannot be empty.");
  }

  return addDoc(collection(getDb(), "groups", groupId, "diary", entryId, "stickyNotes"), {
    uid,
    authorName,
    text: cleanText,
    color: String(color).slice(0, 20),
    rotation: Math.floor(Math.random() * 9) - 4,
    createdAt: serverTimestamp(),
  });
}

// Subscribe to sticky notes on a shared group diary entry
export function subscribeStickyNotes(groupId, entryId, callback) {
  const colRef = collection(getDb(), "groups", groupId, "diary", entryId, "stickyNotes");
  return onSnapshot(colRef, (snap) => {
    const notes = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => getEntryTimeMs(a) - getEntryTimeMs(b));
    callback(notes);
  });
}

// Delete a sticky note (allowed for the note author or a group admin)
export async function deleteStickyNote(groupId, entryId, noteId) {
  return deleteDoc(doc(getDb(), "groups", groupId, "diary", entryId, "stickyNotes", noteId));
}
