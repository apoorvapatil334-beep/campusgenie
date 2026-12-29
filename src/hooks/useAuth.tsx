import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { auth } from '../config/firebase.ts';
import {
  clearActiveMongoSession,
  getActiveMongoToken,
  loginWithMongoApi,
} from '../services/mongoService.ts';
import {
  createOrUpdateUserAccount,
  getUserPrivateInfo,
  getUserProfile,
  updateUserPreferences,
} from '../services/firestoreService.ts';
import type {
  SupportedLanguage,
  ThemeMode,
  TonePreference,
  TtsVoiceName,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../types/index.ts';

interface PendingOnboarding {
  displayName: string;
  institution: string;
  department: string;
  role: UserRole;
  campusId: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  authReady: boolean;
  authProvider: 'firebase' | 'mongodb' | null;
  isEmailVerified: boolean;
  isBootstrappedAdmin: boolean;
  registerWithEmail: (details: {
    displayName: string;
    email: string;
    password: string;
    institution: string;
    department: string;
    role: UserRole;
    campusId: string;
  }) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithMongo: (email: string, password: string, role?: UserRole) => Promise<UserRole>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  signInWithGoogle: (registrationDetails?: {
    role: UserRole;
    institution?: string;
    department: string;
    campusId: string;
    displayName?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  savePreferences: (updates: {
    displayName?: string;
    institution?: string;
    department?: string;
    photoUrl?: string;
    preferredTone?: TonePreference;
    voiceName?: TtsVoiceName;
    theme?: ThemeMode;
    preferredLanguage?: SupportedLanguage;
    campusId?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const BOOTSTRAPPED_ADMIN_EMAIL = 'apoorvapatil334@gmail.com';

function pendingStorageKey(uid: string): string {
  return `campusgenie_pending_${uid}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authProvider, setAuthProvider] = useState<'firebase' | 'mongodb' | null>(null);

  const isEmailVerified = Boolean(user?.emailVerified);
  const isBootstrappedAdmin = Boolean(
    (authProvider === 'mongodb' && profile?.role === 'admin') ||
      (user?.email && user.emailVerified && user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL),
  );

  const loadAccountData = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setPrivateInfo(null);
      return;
    }

    const existingProfile = await getUserProfile(firebaseUser.uid);
    if (existingProfile) {
      setProfile(existingProfile);
      const priv = await getUserPrivateInfo(firebaseUser.uid);
      setPrivateInfo(priv);
      localStorage.removeItem(pendingStorageKey(firebaseUser.uid));
      return;
    }

    const adminFlag = Boolean(
      firebaseUser.email &&
        firebaseUser.emailVerified &&
        firebaseUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL,
    );

    let pending: PendingOnboarding | null = null;
    try {
      const raw = localStorage.getItem(pendingStorageKey(firebaseUser.uid));
      if (raw) pending = JSON.parse(raw) as PendingOnboarding;
    } catch {
      pending = null;
    }

    const created = await createOrUpdateUserAccount({
      uid: firebaseUser.uid,
      displayName:
        pending?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Campus Member',
      role: adminFlag ? 'admin' : pending?.role === 'faculty' ? 'faculty' : 'student',
      institution: pending?.institution || 'CampusGenie University',
      department: pending?.department || 'Computer Science & Engineering',
      photoUrl: firebaseUser.photoURL || '',
      email: firebaseUser.email || '',
      campusId: pending?.campusId || `CG-${firebaseUser.uid.slice(0, 6).toUpperCase()}`,
      isBootstrappedAdmin: adminFlag,
    });
    localStorage.removeItem(pendingStorageKey(firebaseUser.uid));
    setProfile(created);
    const priv = await getUserPrivateInfo(firebaseUser.uid);
    setPrivateInfo(priv);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        clearActiveMongoSession();
        setAuthProvider('firebase');
        setUser(firebaseUser);
        try {
          await loadAccountData(firebaseUser);
        } catch (err) {
          console.error('Failed to load user account profile:', err);
        }
      } else if (!getActiveMongoToken()) {
        setAuthProvider(null);
        setUser(null);
        setProfile(null);
        setPrivateInfo(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadAccountData]);

  const registerWithEmail = useCallback(
    async (details: {
      displayName: string;
      email: string;
      password: string;
      institution: string;
      department: string;
      role: UserRole;
      campusId: string;
    }) => {
      const credential = await createUserWithEmailAndPassword(auth, details.email.trim(), details.password);
      const firebaseUser = credential.user;

      await updateProfile(firebaseUser, {
        displayName: details.displayName.trim(),
      });

      const pending: PendingOnboarding = {
        displayName: details.displayName.trim(),
        institution: details.institution.trim() || 'CampusGenie University',
        department: details.department.trim() || 'General Studies',
        role: details.role === 'faculty' ? 'faculty' : 'student',
        campusId: details.campusId.trim() || `CG-${firebaseUser.uid.slice(0, 6).toUpperCase()}`,
      };
      localStorage.setItem(pendingStorageKey(firebaseUser.uid), JSON.stringify(pending));

      await sendEmailVerification(firebaseUser);
      setUser(firebaseUser);
    },
    [],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      clearActiveMongoSession();
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      setAuthProvider('firebase');
      setUser(credential.user);
      if (credential.user.emailVerified) {
        await loadAccountData(credential.user);
      }
    },
    [loadAccountData],
  );

  const loginWithMongo = useCallback(
    async (email: string, password: string, role?: UserRole): Promise<UserRole> => {
      const { token, user: sessionUser } = await loginWithMongoApi({
        email: email.trim(),
        password,
        role,
      });

      const mongoUserShim = {
        uid: sessionUser.uid,
        email: sessionUser.email,
        displayName: sessionUser.displayName,
        emailVerified: true,
        photoURL: null,
        getIdToken: async () => token,
      } as unknown as User;

      setAuthProvider('mongodb');
      setUser(mongoUserShim);
      setProfile({
        uid: sessionUser.uid,
        displayName: sessionUser.displayName,
        role: sessionUser.role,
        institution: sessionUser.institution,
        department: sessionUser.department,
        photoUrl: '',
        preferredTone: 'academic',
        voiceName: 'Kore',
        theme: 'light',
        preferredLanguage: 'en',
      });
      setPrivateInfo({
        uid: sessionUser.uid,
        email: sessionUser.email,
        campusId: sessionUser.campusId,
      });
      setAuthReady(true);
      return sessionUser.role;
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('No active user session found.');
    }
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    // Force a fresh token with updated email_verified claim
    await refreshed.getIdToken(true);
    setUser({ ...refreshed } as User);
    if (refreshed.emailVerified) {
      await loadAccountData(refreshed);
      return true;
    }
    return false;
  }, [loadAccountData]);

  const signInWithGoogle = useCallback(
    async (registrationDetails?: {
      role: UserRole;
      institution?: string;
      department: string;
      campusId: string;
      displayName?: string;
    }) => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(auth, provider);
      const firebaseUser = credential.user;
      const adminFlag = Boolean(
        firebaseUser.email &&
          firebaseUser.emailVerified &&
          firebaseUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL,
      );

      if (registrationDetails) {
        const updated = await createOrUpdateUserAccount({
          uid: firebaseUser.uid,
          displayName:
            registrationDetails.displayName?.trim() ||
            firebaseUser.displayName ||
            firebaseUser.email?.split('@')[0] ||
            'Campus Member',
          role: adminFlag && registrationDetails.role === 'admin' ? 'admin' : registrationDetails.role,
          institution: registrationDetails.institution || 'CampusGenie University',
          department: registrationDetails.department || 'General Studies',
          photoUrl: firebaseUser.photoURL || '',
          email: firebaseUser.email || '',
          campusId: registrationDetails.campusId || `CG-${firebaseUser.uid.slice(0, 6).toUpperCase()}`,
          isBootstrappedAdmin: adminFlag,
        });
        setProfile(updated);
        const priv = await getUserPrivateInfo(firebaseUser.uid);
        setPrivateInfo(priv);
      } else {
        await loadAccountData(firebaseUser);
      }
    },
    [loadAccountData],
  );

  const logout = useCallback(async () => {
    clearActiveMongoSession();
    setAuthProvider(null);
    await signOut(auth).catch(() => undefined);
    setUser(null);
    setProfile(null);
    setPrivateInfo(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (authProvider === 'mongodb') return;
    if (!auth.currentUser) return;
    await loadAccountData(auth.currentUser);
  }, [authProvider, loadAccountData]);

  const savePreferences = useCallback(
    async (updates: {
      displayName?: string;
      institution?: string;
      department?: string;
      photoUrl?: string;
      preferredTone?: TonePreference;
      voiceName?: TtsVoiceName;
      theme?: ThemeMode;
      preferredLanguage?: SupportedLanguage;
      campusId?: string;
    }) => {
      if (authProvider === 'mongodb') {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: updates.displayName ?? prev.displayName,
                institution: updates.institution ?? prev.institution,
                department: updates.department ?? prev.department,
                photoUrl: updates.photoUrl ?? prev.photoUrl,
                preferredTone: updates.preferredTone ?? prev.preferredTone,
                voiceName: updates.voiceName ?? prev.voiceName,
                theme: updates.theme ?? prev.theme,
                preferredLanguage: updates.preferredLanguage ?? prev.preferredLanguage,
              }
            : prev,
        );
        return;
      }
      if (!auth.currentUser) return;
      const currentUid = auth.currentUser.uid;
      await updateUserPreferences(currentUid, {
        displayName: updates.displayName,
        institution: updates.institution,
        department: updates.department,
        photoUrl: updates.photoUrl,
        preferredTone: updates.preferredTone,
        voiceName: updates.voiceName,
        theme: updates.theme,
        preferredLanguage: updates.preferredLanguage,
      });
      if (updates.campusId !== undefined && profile) {
        await createOrUpdateUserAccount({
          uid: currentUid,
          displayName: updates.displayName ?? profile.displayName,
          role: profile.role,
          institution: updates.institution ?? profile.institution,
          department: updates.department ?? profile.department,
          photoUrl: updates.photoUrl ?? profile.photoUrl,
          email: auth.currentUser.email || privateInfo?.email || '',
          campusId: updates.campusId,
          isBootstrappedAdmin,
          preferredTone: updates.preferredTone ?? profile.preferredTone,
          voiceName: updates.voiceName ?? profile.voiceName,
          theme: updates.theme ?? profile.theme,
          preferredLanguage: updates.preferredLanguage ?? profile.preferredLanguage,
        });
      }
      await loadAccountData(auth.currentUser);
    },
    [isBootstrappedAdmin, profile, privateInfo, loadAccountData],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      privateInfo,
      authReady,
      authProvider,
      isEmailVerified,
      isBootstrappedAdmin,
      registerWithEmail,
      loginWithEmail,
      loginWithMongo,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      signInWithGoogle,
      logout,
      refreshProfile,
      savePreferences,
    }),
    [
      user,
      profile,
      privateInfo,
      authReady,
      authProvider,
      isEmailVerified,
      isBootstrappedAdmin,
      registerWithEmail,
      loginWithEmail,
      loginWithMongo,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      signInWithGoogle,
      logout,
      refreshProfile,
      savePreferences,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
