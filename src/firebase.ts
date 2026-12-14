import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "gen-lang-client-0174611961",
  appId: "1:723619918931:web:a012f95f428fb71f0582a6",
  apiKey: "AIzaSyAyhLtlcB2gZ_b9izJK4g69V1xGsfBGJCE",
  authDomain: "gen-lang-client-0174611961.firebaseapp.com"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const firestoreDb = getFirestore(app, 'ai-studio-brokerguardinsur-c9686444-a0e2-46c4-a1d2-81b3c08ab4bf');

// Set persistence to SESSION to ensure users are signed out when the tab is closed
setPersistence(auth, browserSessionPersistence).catch(err => {
  console.error("Firebase Auth persistence failed to set:", err);
});

const secondaryApp = initializeApp(firebaseConfig, "Secondary");
const secondaryAuth = getAuth(secondaryApp);

export const inviteUser = async (email: string) => {
  console.log(`[Firebase] Attempting to invite: ${email}`);
  try {
    const tempPassword = Math.random().toString(36).slice(-10) + "Aa1!";
    
    // Attempt to create the user account in Auth first
    try {
      await createUserWithEmailAndPassword(secondaryAuth, email, tempPassword);
      console.log(`[Firebase] Created auth account for ${email}`);
    } catch (authErr: any) {
      if (authErr.code === 'auth/email-already-in-use') {
        console.log(`[Firebase] User ${email} already exists in Auth, proceeding to send reset link.`);
      } else {
        console.error(`[Firebase] Failed to create auth account: ${authErr.message}`);
        throw authErr;
      }
    }

    // Send a password reset email which serves as an "invite" to set their password
    const actionCodeSettings = {
      url: window.location.origin,
      handleCodeInApp: false,
    };
    
    try {
      await sendPasswordResetEmail(secondaryAuth, email, actionCodeSettings);
      console.log(`[Firebase] Password reset/invite email triggered for ${email} with redirect.`);
    } catch (sendErr: any) {
      if (sendErr.code === 'auth/unauthorized-continue-uri' || sendErr.message?.includes('unauthorized-continue-uri')) {
        console.warn(`[Firebase] Domain ${window.location.origin} is not allowlisted for redirect. Retrying standard password reset email without redirect.`);
        await sendPasswordResetEmail(secondaryAuth, email);
        console.log(`[Firebase] Standard password reset/invite email triggered for ${email} without redirect.`);
      } else {
        throw sendErr;
      }
    }
    return { success: true };
  } catch (error: any) {
    console.error("[Firebase] Invite failure:", error);
    let errorMsg = error.message;
    if (error.code === 'auth/operation-not-allowed') {
      errorMsg = "Email/Password provider is not enabled in Firebase Console.";
    } else if (error.code === 'auth/invalid-email') {
      errorMsg = "The email address is invalid.";
    }
    throw new Error(errorMsg);
  }
};
