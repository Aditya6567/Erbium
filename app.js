import {
  doc, getDoc, setDoc, deleteDoc, collection, query, where,
  getDocs, onSnapshot, writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// 1. Ensure every user has a unique, shareable UID on login
export async function ensureUserPublicUid(db, user) {
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists() || !snap.data().publicUid) {
    const publicUid = "ERB-" + Math.floor(100000 + Math.random() * 900000);
    await setDoc(userRef, {
      publicUid,
      displayName: user.displayName || "User",
      photoURL: user.photoURL || "",
      bio: "Hey there! I'm on Erbium."
    }, { merge: true });
    return publicUid;
  }
  return snap.data().publicUid;
}

// 2. Search a user by their public UID
export async function searchUserByUid(db, publicUidInput) {
  const cleanUid = publicUidInput.trim().toUpperCase();
  const q = query(collection(db, "users"), where("publicUid", "==", cleanUid));
  const snapshot = await getDocs(q);

  if (snapshot.empty) return null;
  const userDoc = snapshot.docs[0];
  return { authUid: userDoc.id, ...userDoc.data() };
}

// 3. Send a Friend Request
export async function sendFriendRequest(db, currentUser, targetAuthUid) {
  if (currentUser.uid === targetAuthUid) {
    throw new Error("You cannot add yourself.");
  }

  const mySnap = await getDoc(doc(db, "users", currentUser.uid));
  const myData = mySnap.data();

  const reqRef = doc(db, "users", targetAuthUid, "friendRequests", currentUser.uid);
  await setDoc(reqRef, {
    fromUid: currentUser.uid,
    fromPublicUid: myData.publicUid,
    fromName: myData.displayName || "User",
    fromPhoto: myData.photoURL || "",
    sentAt: serverTimestamp()
  });
}

// 4. Accept a Friend Request (adds to both users atomically)
export async function acceptFriendRequest(db, currentUid, senderUid) {
  const batch = writeBatch(db);

  // Add each other to friends subcollection
  batch.set(doc(db, "users", currentUid, "friends", senderUid), { addedAt: serverTimestamp() });
  batch.set(doc(db, "users", senderUid, "friends", currentUid), { addedAt: serverTimestamp() });

  // Delete the pending request
  batch.delete(doc(db, "users", currentUid, "friendRequests", senderUid));

  await batch.commit();
}

// 5. Decline a Friend Request
export async function declineFriendRequest(db, currentUid, senderUid) {
  await deleteDoc(doc(db, "users", currentUid, "friendRequests", senderUid));
}

// 6. Remove a Friend (removes from both users atomically)
export async function removeFriend(db, currentUid, friendUid) {
  const batch = writeBatch(db);
  batch.delete(doc(db, "users", currentUid, "friends", friendUid));
  batch.delete(doc(db, "users", friendUid, "friends", currentUid));
  await batch.commit();
}

// 7. Real-time listener for Friends & Requests
export function listenToFriendsAndRequests(db, currentUid, onFriendsUpdate, onRequestsUpdate) {
  // Listen to incoming requests
  const unsubReqs = onSnapshot(collection(db, "users", currentUid, "friendRequests"), (snap) => {
    const requests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    onRequestsUpdate(requests);
  });

  // Listen to friends list & fetch their latest profiles
  const unsubFriends = onSnapshot(collection(db, "users", currentUid, "friends"), async (snap) => {
    const friendProfiles = await Promise.all(
      snap.docs.map(async (fDoc) => {
        const uSnap = await getDoc(doc(db, "users", fDoc.id));
        return uSnap.exists() ? { authUid: uSnap.id, ...uSnap.data() } : null;
      })
    );
    onFriendsUpdate(friendProfiles.filter(Boolean));
  });

  return () => { unsubReqs(); unsubFriends(); };
}
