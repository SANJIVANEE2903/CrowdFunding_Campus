import { onAuthStateChanged } from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth, firebaseLogOut, signInWithGooglePopup } from '../lib/firebase.ts';
import { apiRequest, getMemorySessionToken, setMemorySessionToken } from '../services/api.ts';
import type { DonorProfile, StudentProfile, UserProfile } from '../types/index.ts';

interface AuthContextValue {
  profile: UserProfile | null;
  studentProfile: StudentProfile | null;
  donorProfile: DonorProfile | null;
  unreadNotifications: number;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (payload: Record<string, unknown>) => Promise<{
    profile: UserProfile;
    verificationToken?: string;
  }>;
  loginWithGoogle: (preferredRole?: 'student' | 'donor') => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [donorProfile, setDonorProfile] = useState<DonorProfile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const memToken = getMemorySessionToken();
      await auth.authStateReady();
      if (!memToken && !auth.currentUser) {
        setProfile(null);
        setStudentProfile(null);
        setDonorProfile(null);
        setUnreadNotifications(0);
        return;
      }

      const data = await apiRequest<{
        profile: UserProfile;
        studentProfile: StudentProfile | null;
        donorProfile: DonorProfile | null;
        unreadNotifications: number;
      }>('/auth/me', { requireAuth: true });

      setProfile(data.profile);
      setStudentProfile(data.studentProfile);
      setDonorProfile(data.donorProfile);
      setUnreadNotifications(data.unreadNotifications);
    } catch {
      if (!getMemorySessionToken() && !auth.currentUser) {
        setProfile(null);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          await apiRequest<{ profile: UserProfile }>('/auth/google', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${idToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ role: 'donor' }),
          });
          await refreshProfile();
        } catch {
          setProfile(null);
        }
      } else if (!getMemorySessionToken()) {
        setProfile(null);
        setStudentProfile(null);
        setDonorProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [refreshProfile]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<{ token: string; profile: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setMemorySessionToken(data.token);
      setProfile(data.profile);
      await refreshProfile();
      return data.profile;
    },
    [refreshProfile],
  );

  const registerWithEmail = useCallback(
    async (payload: Record<string, unknown>) => {
      const data = await apiRequest<{
        token: string;
        verificationToken?: string;
        profile: UserProfile;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMemorySessionToken(data.token);
      setProfile(data.profile);
      await refreshProfile();
      return { profile: data.profile, verificationToken: data.verificationToken };
    },
    [refreshProfile],
  );

  const loginWithGoogle = useCallback(
    async (preferredRole: 'student' | 'donor' = 'donor') => {
      setMemorySessionToken(null);
      const cred = await signInWithGooglePopup();
      const idToken = await cred.user.getIdToken();
      const data = await apiRequest<{ profile: UserProfile }>('/auth/google', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: preferredRole }),
      });
      setProfile(data.profile);
      await refreshProfile();
      return data.profile;
    },
    [refreshProfile],
  );

  const logout = useCallback(async () => {
    setMemorySessionToken(null);
    if (auth.currentUser) {
      await firebaseLogOut();
    }
    setProfile(null);
    setStudentProfile(null);
    setDonorProfile(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        studentProfile,
        donorProfile,
        unreadNotifications,
        loading,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
