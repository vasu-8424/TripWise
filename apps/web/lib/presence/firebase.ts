import type { MemberPresence } from '@tripwise/types';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getDatabase, ref, onValue, set, onDisconnect, type Database } from 'firebase/database';

let app: FirebaseApp | null = null;
let db: Database | null = null;

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDemoKeyTripWisePresence12345',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'tripwise-presence.firebaseapp.com',
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || 'https://tripwise-presence-default-rtdb.firebaseio.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'tripwise-presence',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'tripwise-presence.appspot.com',
  messagingSenderId: '123456789',
  appId: '1:123456789:web:abcdef123456',
};

function getFirebaseDb(): Database | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!app) {
      app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]!;
    }
    if (!db && app) {
      db = getDatabase(app);
    }
    return db;
  } catch {
    return null;
  }
}

// Fallback in-memory presence store for local simulation
const simulatedPresences: Record<string, Record<string, MemberPresence>> = {};
const listeners: Record<string, Set<(presences: MemberPresence[]) => void>> = {};

const MEMBER_COLORS = ['#EA580C', '#0EA5E9', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899'];

/**
 * Subscribes to live active member presences for a trip.
 */
export function subscribeToTripPresence(
  tripId: string,
  onUpdate: (presences: MemberPresence[]) => void,
): () => void {
  const database = getFirebaseDb();

  if (database && process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL) {
    const presenceRef = ref(database, `presence/${tripId}`);
    const unsubscribe = onValue(presenceRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        onUpdate([]);
        return;
      }
      const list: MemberPresence[] = Object.values(data);
      // Filter out stale presences (> 2 minutes old)
      const now = Date.now();
      const active = list.filter((p) => now - p.lastActive < 120000);
      onUpdate(active);
    });

    return () => unsubscribe();
  }

  // Simulated live presence engine for demo environments
  if (!listeners[tripId]) listeners[tripId] = new Set();
  listeners[tripId].add(onUpdate);

  // Initialize demo companion presence (e.g. Priya)
  if (!simulatedPresences[tripId]) {
    simulatedPresences[tripId] = {
      'user-priya': {
        userId: 'user-priya',
        userName: 'Priya Patel',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150&auto=format&fit=crop',
        activeDay: 2,
        lastActive: Date.now(),
        color: '#EA580C',
      },
    };
  }

  // Trigger initial update
  onUpdate(Object.values(simulatedPresences[tripId] || {}));

  return () => {
    listeners[tripId]?.delete(onUpdate);
  };
}

/**
 * Updates the current user's live active day and presence.
 */
export function updateUserPresence(
  tripId: string,
  user: { id: string; name?: string; email?: string; image?: string },
  activeDay: number,
  activeDayId?: string,
) {
  const database = getFirebaseDb();
  const userName = user.name || user.email?.split('@')[0] || 'Traveler';
  const color = MEMBER_COLORS[Math.abs(hashString(user.id)) % MEMBER_COLORS.length]!;

  const presenceData: MemberPresence = {
    userId: user.id,
    userName,
    userAvatar: user.image,
    activeDay,
    activeDayId,
    lastActive: Date.now(),
    color,
  };

  if (database && process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL) {
    try {
      const userRef = ref(database, `presence/${tripId}/${user.id}`);
      set(userRef, presenceData);
      onDisconnect(userRef).remove();
      return;
    } catch {
      // fallback to simulated below
    }
  }

  // Simulated presence store
  if (!simulatedPresences[tripId]) simulatedPresences[tripId] = {};
  simulatedPresences[tripId][user.id] = presenceData;

  const currentList = Object.values(simulatedPresences[tripId]);
  listeners[tripId]?.forEach((callback) => callback(currentList));
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
