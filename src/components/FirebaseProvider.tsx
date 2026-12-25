import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser, testConnection } from '../utils/firebase';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'offline';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  setSyncStatus: (status: SyncStatus) => void;
  setLastSyncedAt: (ts: number | null) => void;
  signIn: () => Promise<User | null>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  syncStatus: 'idle',
  lastSyncedAt: null,
  setSyncStatus: () => {},
  setLastSyncedAt: () => {},
  signIn: async () => null,
  signOut: async () => {},
});

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSyncStatus('idle');
      }
    });
    return () => unsub();
  }, []);

  const signIn = useCallback(async () => {
    try {
      const signed = await signInWithGoogle();
      setUser(signed);
      return signed;
    } catch {
      return null;
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setSyncStatus('idle');
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        syncStatus,
        lastSyncedAt,
        setSyncStatus,
        setLastSyncedAt,
        signIn,
        signOut,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  return useContext(FirebaseContext);
}
