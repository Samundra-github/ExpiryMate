import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteAllUserData,
  ensureUserProfile,
  updateUserPreferences,
  updateUserProfileName,
} from '../services/firestoreService';
import {
  clearAllGuestData,
  endGuestSession,
  isGuestSessionActive,
  loadGuestProfile,
  startGuestSession,
  updateGuestPreferences,
  updateGuestProfileName,
} from '../services/guestStorageService';
import { UserPreferences, UserProfile } from '../types';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  isGuest: boolean;
  profile: UserProfile | null;
  profileLoading: boolean;
  profileError: string | null;
  needsEmailVerification: boolean;
  hasPasswordProvider: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserSession: () => Promise<boolean>;
  continueAsGuest: (name: string) => void;
  logout: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  saveProfileName: (name: string) => Promise<void>;
  savePreferences: (prefs: UserPreferences) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapAuthErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email & Password sign-in is not yet enabled in your Firebase Console (Authentication → Sign-in method → Email/Password). You can use Google Sign-In immediately.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase Authentication.';
    case 'auth/requires-recent-login':
      return 'For security, please sign in again before deleting your account.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfileForUser = useCallback(async (user: User) => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const loaded = await ensureUserProfile(
        user.uid,
        user.displayName || user.email?.split('@')[0] || 'User',
        user.email || '',
      );
      setProfile(loaded);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not load your profile.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user && user.emailVerified) {
        setIsGuest(false);
        endGuestSession();
        void loadProfileForUser(user);
      } else if (!user && isGuestSessionActive()) {
        const guestProfile = loadGuestProfile();
        if (guestProfile) {
          setIsGuest(true);
          setProfile(guestProfile);
        } else {
          setIsGuest(false);
          setProfile(null);
        }
        setProfileLoading(false);
        setProfileError(null);
      } else {
        setIsGuest(false);
        setProfile(null);
        setProfileLoading(false);
        setProfileError(null);
      }
    });
    return unsubscribe;
  }, [loadProfileForUser]);

  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);
  const hasPasswordProvider = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === 'password'),
  );

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cleanName = name.trim();
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      await sendEmailVerification(cred.user);
      setFirebaseUser(cred.user);
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshUserSession = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    if (refreshed?.emailVerified) {
      await loadProfileForUser(refreshed);
      return true;
    }
    return false;
  }, [loadProfileForUser]);

  const continueAsGuest = useCallback((name: string) => {
    const guestProfile = startGuestSession(name);
    setIsGuest(true);
    setProfile(guestProfile);
    setProfileError(null);
  }, []);

  const logout = useCallback(async () => {
    if (isGuest) {
      endGuestSession();
      setIsGuest(false);
      setProfile(null);
      return;
    }
    await signOut(auth);
    setProfile(null);
  }, [isGuest]);

  const deleteAccount = useCallback(
    async (password?: string) => {
      if (isGuest) {
        clearAllGuestData();
        setIsGuest(false);
        setProfile(null);
        return;
      }

      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('No active user session found.');
      }

      const providers = currentUser.providerData.map((p) => p.providerId);
      const usesPassword = providers.includes('password');
      const usesGoogle = providers.includes('google.com');

      // Step 1: Re-authenticate FIRST so deleteUser cannot fail with auth/requires-recent-login after data cleanup
      if (usesPassword) {
        if (!password || !currentUser.email) {
          throw new Error('Please enter your current password to confirm account deletion.');
        }
        const credential = EmailAuthProvider.credential(currentUser.email, password);
        await reauthenticateWithCredential(currentUser, credential);
      } else if (usesGoogle) {
        await reauthenticateWithPopup(currentUser, googleProvider);
      }

      // Step 2: Purge all user-owned Firestore documents and profile
      await deleteAllUserData(currentUser.uid);

      // Step 3: Delete Firebase Authentication account
      await deleteUser(currentUser);
      setProfile(null);
      setFirebaseUser(null);
    },
    [isGuest],
  );

  const saveProfileName = useCallback(
    async (name: string) => {
      if (isGuest) {
        const updated = updateGuestProfileName(name);
        setProfile(updated);
        return;
      }
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      const trimmed = name.trim();
      await updateUserProfileName(currentUser.uid, trimmed);
      try {
        await updateProfile(currentUser, { displayName: trimmed });
      } catch {
        // Non-fatal if displayName update fails on Auth token
      }
      setProfile((prev) => (prev ? { ...prev, name: trimmed } : prev));
    },
    [isGuest],
  );

  const savePreferences = useCallback(
    async (prefs: UserPreferences) => {
      if (isGuest) {
        const updated = updateGuestPreferences(prefs);
        setProfile(updated);
        return;
      }
      if (!firebaseUser) return;
      await updateUserPreferences(firebaseUser.uid, prefs);
      setProfile((prev) => (prev ? { ...prev, preferences: prefs } : prev));
    },
    [isGuest, firebaseUser],
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        isGuest,
        profile,
        profileLoading,
        profileError,
        needsEmailVerification,
        hasPasswordProvider,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshUserSession,
        continueAsGuest,
        logout,
        deleteAccount,
        saveProfileName,
        savePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
