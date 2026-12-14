const fs = require('fs');
let code = fs.readFileSync('src/firebase.ts', 'utf8');

code = `import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, writeBatch, doc, setDoc } from 'firebase/firestore';
import * as mockData from './mockData';

const firebaseConfig = {
  projectId: "gen-lang-client-0174611961",
  appId: "1:723619918931:web:a012f95f428fb71f0582a6",
  apiKey: "AIzaSyAyhLtlcB2gZ_b9izJK4g69V1xGsfBGJCE",
  authDomain: "gen-lang-client-0174611961.firebaseapp.com"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, "ai-studio-brokerguardinsur-c9686444-a0e2-46c4-a1d2-81b3c08ab4bf");
export const auth = getAuth(app);

const secondaryApp = initializeApp(firebaseConfig, "Secondary");
const secondaryAuth = getAuth(secondaryApp);

export const inviteUser = async (email: string) => {
  try {
    const tempPassword = Math.random().toString(36).slice(-8) + "Aa1!";
    await createUserWithEmailAndPassword(secondaryAuth, email, tempPassword);
    await sendPasswordResetEmail(auth, email);
  } catch (error: any) {
    if (error.code === 'auth/email-already-in-use') {
       await sendPasswordResetEmail(auth, email);
    } else {
       throw error;
    }
  }
};

export const seedDatabase = async () => {
  try {
    const snapshot = await getDocs(collection(db, 'clients'));
    if (!snapshot.empty) return; // Already seeded
    
    console.log("Seeding database with trial data...");
    const batch = writeBatch(db);

    mockData.INITIAL_CLIENTS.forEach(item => batch.set(doc(db, 'clients', item.id), item));
    mockData.INITIAL_POLICIES.forEach(item => batch.set(doc(db, 'policies', item.id), item));
    mockData.INITIAL_CLAIMS.forEach(item => batch.set(doc(db, 'claims', item.id), item));
    mockData.INITIAL_USERS.forEach(item => batch.set(doc(db, 'users', item.id), item));
    
    await batch.commit();
    console.log("Database seeded successfully.");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
};

export const saveToDb = async (collectionName: string, id: string, data: any) => {
  try {
    await setDoc(doc(db, collectionName, id), data, { merge: true });
  } catch (err) {
    console.error("Error saving to db:", err);
  }
};
`;

fs.writeFileSync('src/firebase.ts', code);
console.log("Success");
