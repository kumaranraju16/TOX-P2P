import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from "firebase/auth";
import { doc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "./firebase";

export const loginUser = async (email, password) => {
  return await signInWithEmailAndPassword(auth, email, password);
};

export const logoutUser = async () => {
  return await signOut(auth);
};

export const checkPhoneExists = async (phone) => {
  const usersRef = collection(db, "users");
  const q = query(usersRef, where("phone", "==", phone));
  const querySnapshot = await getDocs(q);
  return !querySnapshot.empty;
};

export const registerUser = async (email, password, displayName, dob, plan = "free", phone = "") => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  try {
    // Initialize profile in Firestore
    await setDoc(doc(db, "users", user.uid), {
      email,
      displayName,
      dob,
      phone,
      role: "NORMAL",
      activeTorrentCount: 0,
      activeDownloadCount: 0,
      deleteCount: 0,
      nextCreateAllowedAt: 0,
      downloadCooldown: 0,
      restrictedUntil: 0,
      fileCooldowns: {},
      plan
    });

    // Also initialize the governance ledger so the Node.js server knows their plan
    const today = new Date().toISOString().split('T')[0];
    await setDoc(doc(db, "tox_governance", user.uid), {
      date: today,
      bytesUsed: 0,
      downloadsCount: 0,
      cooldowns: [],
      retryFailures: 0,
      penaltyUntil: 0,
      plan: plan,
      planExpiry: 0
    });
  } catch (error) {
    console.error("FIRESTORE_WRITE_ERROR:", error);
    throw error;
  }

  return userCredential;
};
