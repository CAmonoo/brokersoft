
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "gen-lang-client-0174611961",
  appId: "1:723619918931:web:a012f95f428fb71f0582a6",
  apiKey: "AIzaSyAyhLtlcB2gZ_b9izJK4g69V1xGsfBGJCE",
  authDomain: "gen-lang-client-0174611961.firebaseapp.com"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, "ai-studio-brokerguardinsur-c9686444-a0e2-46c4-a1d2-81b3c08ab4bf");

const collectionsToClear = ['clients', 'policies', 'claims', 'users', 'prospects', 'reminders', 'notifications'];

async function clearData() {
  for (const colName of collectionsToClear) {
    console.log(`Clearing collection: ${colName}`);
    const snapshot = await getDocs(collection(db, colName));
    for (const d of snapshot.docs) {
      await deleteDoc(doc(db, colName, d.id));
    }
    console.log(`Cleared ${snapshot.size} documents from ${colName}`);
  }
  process.exit(0);
}

clearData().catch(err => {
  console.error(err);
  process.exit(1);
});
