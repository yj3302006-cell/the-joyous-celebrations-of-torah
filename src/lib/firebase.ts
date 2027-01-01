import { FirebaseError, initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import firebaseConfig from '../../firebase-applet-config.json';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const GOOGLE_REDIRECT_PENDING_KEY = 'googleSignInRedirectPending';
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId as string);
export const functions = getFunctions(app, 'europe-west1');
export const yemotAudioEndpoint =
  `https://europe-west1-${firebaseConfig.projectId}.cloudfunctions.net/streamYemotAudioFile`;
export const weddingAudioPreviewEndpoint =
  `https://europe-west1-${firebaseConfig.projectId}.cloudfunctions.net/previewWeddingRecording`;

// Validate Firestore connection on boot
(async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'config', 'general'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore is offline or unreachable:', error.message);
    }
  }
})();

export const PRIMARY_OWNER_EMAIL = 'yj330330@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Use redirect locally to avoid popup and COOP issues in embedded browsers.
 */
export async function signInWithGoogle(): Promise<User | null> {
  if (
    import.meta.env.DEV &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      if (
        !(error instanceof FirebaseError) ||
        !['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(
          error.code
        )
      ) {
        throw error;
      }

      sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, 'true');
      try {
        await signInWithRedirect(auth, googleProvider);
        return null;
      } catch (redirectError) {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
        throw redirectError;
      }
    }
  }

  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/**
 * Sign out current Firebase user
 */
export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export { onAuthStateChanged };
export { getRedirectResult };
export type { User };
