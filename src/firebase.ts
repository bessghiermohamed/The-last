import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { GameState } from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await firebaseSignOut(auth);
}

export interface CloudSavePayload {
  ownerId: string;
  schemaVersion: number;
  playerName: string;
  level: number;
  xp: number;
  rank: GameState['player']['rank'];
  jobClass: string;
  hunterClassId: GameState['player']['hunterClassId'];
  gold: number;
  shards: number;
  currentNodeId: string;
  currentRegionId: string;
  worldHour: number;
  worldDay: number;
  worldWeather: GameState['worldWeather'];
  hp: number;
  mp: number;
  unspentPoints: number;
  stats: GameState['player']['stats'];
  factions: GameState['factions'];
  inventory: Array<{
    id: string;
    quantity: number;
    equipped: boolean;
    upgradeLevel: number;
  }>;
  unlockedSkills: string[];
  solvedPuzzles: string[];
  flags: string[];
  claimedLoyaltyIds: string[];
  defeatedBosses: string[];
  activeCompanionIds: string[];
  shadowIds: string[];
  unlockedTitleIds: string[];
  equippedTitleId: string;
  bountiesCompleted: number;
  affinities: Record<string, number>;
  questStatuses: Record<string, string>;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function buildCloudSavePayload(uid: string, state: GameState): CloudSavePayload {
  const affinities: Record<string, number> = {};
  for (const c of state.characters.slice(0, 20)) {
    affinities[c.id] = clampNum(c.affinity, 0, 100);
  }

  const questStatuses: Record<string, string> = {};
  for (const q of state.quests.slice(0, 30)) {
    questStatuses[q.id] = q.status;
  }

  return {
    ownerId: uid,
    schemaVersion: 3,
    playerName: (state.player.name.trim() || 'طارق').slice(0, 40),
    level: clampNum(state.player.level, 1, 99),
    xp: clampNum(state.player.xp, 0, 1000000),
    rank: state.player.rank,
    jobClass: (state.player.jobClass.trim() || 'غير مصنّف').slice(0, 60),
    hunterClassId: state.player.hunterClassId || 'none',
    gold: clampNum(state.player.gold, 0, 10000000),
    shards: clampNum(state.player.shards ?? 0, 0, 1000000),
    currentNodeId: (state.currentNodeId || 'n1_awake').slice(0, 64),
    currentRegionId: (state.currentRegionId || 'metro_rift').slice(0, 64),
    worldHour: clampNum(state.worldHour, 0, 23),
    worldDay: clampNum(state.worldDay, 1, 9999),
    worldWeather: state.worldWeather,
    hp: clampNum(state.player.hp, 0, 100000),
    mp: clampNum(state.player.mp, 0, 100000),
    unspentPoints: clampNum(state.player.unspentPoints, 0, 500),
    stats: {
      str: clampNum(state.player.stats.str, 1, 999),
      agi: clampNum(state.player.stats.agi, 1, 999),
      vit: clampNum(state.player.stats.vit, 1, 999),
      int: clampNum(state.player.stats.int, 1, 999),
      per: clampNum(state.player.stats.per, 1, 999),
      wil: clampNum(state.player.stats.wil, 1, 999),
    },
    factions: {
      guild: clampNum(state.factions.guild, 0, 100),
      market: clampNum(state.factions.market, 0, 100),
      academy: clampNum(state.factions.academy, 0, 100),
      wardens: clampNum(state.factions.wardens, 0, 100),
    },
    inventory: state.inventory.slice(0, 40).map((item) => ({
      id: item.id.slice(0, 64),
      quantity: clampNum(item.quantity, 0, 999),
      equipped: Boolean(item.equipped),
      upgradeLevel: clampNum(item.upgradeLevel ?? 0, 0, 10),
    })),
    unlockedSkills: state.skills
      .filter((s) => s.unlocked)
      .map((s) => s.id.slice(0, 80))
      .slice(0, 30),
    solvedPuzzles: state.solvedPuzzles.map((p) => p.slice(0, 80)).slice(0, 16),
    flags: state.player.flags.map((f) => f.slice(0, 80)).slice(0, 100),
    claimedLoyaltyIds: state.claimedLoyaltyIds.map((id) => id.slice(0, 80)).slice(0, 32),
    defeatedBosses: state.defeatedBosses.map((id) => id.slice(0, 80)).slice(0, 20),
    activeCompanionIds: state.activeCompanionIds.map((id) => id.slice(0, 40)).slice(0, 2),
    shadowIds: state.shadows.map((s) => s.id.slice(0, 64)).slice(0, 12),
    unlockedTitleIds: state.unlockedTitleIds.map((id) => id.slice(0, 64)).slice(0, 20),
    equippedTitleId: (state.equippedTitleId || 'candidate').slice(0, 64),
    bountiesCompleted: clampNum(state.bountiesCompleted ?? 0, 0, 10000),
    affinities,
    questStatuses,
  };
}

export async function loadCloudSave(uid: string): Promise<Partial<CloudSavePayload> | null> {
  const path = `playerSaves/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'playerSaves', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<CloudSavePayload>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGameToCloud(uid: string, state: GameState): Promise<void> {
  const path = `playerSaves/${uid}`;
  try {
    const ref = doc(db, 'playerSaves', uid);
    const existing = await getDoc(ref);
    const payload = buildCloudSavePayload(uid, state);
    if (existing.exists()) {
      const existingCreatedAt = existing.data()?.createdAt ?? serverTimestamp();
      await setDoc(ref, {
        ...payload,
        createdAt: existingCreatedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingIsError(error), path);
  }
}

function existingIsError(err: unknown): OperationType {
  const msg = err instanceof Error ? err.message : '';
  return msg.includes('permission') ? OperationType.WRITE : OperationType.UPDATE;
}
