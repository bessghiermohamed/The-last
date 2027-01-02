import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Globe,
  ScrollText,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CinematicPlayer } from './components/CinematicPlayer';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { FloatingWindow } from './components/FloatingWindow';
import { OutcomeModal, PauseModal } from './components/Modals';
import { NpcChatModal } from './components/NpcChatModal';
import { PuzzleModal } from './components/PuzzleModal';
import { QuestsPanel } from './components/QuestsPanel';
import { SkillsInventoryPanel } from './components/SkillsInventoryPanel';
import { StatusPanel } from './components/StatusPanel';
import { StoryPanel } from './components/StoryPanel';
import { SystemLogPanel } from './components/SystemLogPanel';
import { SystemToasts } from './components/SystemToasts';
import { TitleScreen } from './components/TitleScreen';
import { TopVitalsBar } from './components/TopVitalsBar';
import { WeatherOverlay } from './components/WeatherOverlay';
import { WorldCharactersPanel } from './components/WorldCharactersPanel';
import {
  auth,
  loadCloudSave,
  saveGameToCloud,
  signInWithGoogle,
  signOutAccount,
  testConnection,
  type CloudSavePayload,
} from './firebase';
import { playSfx, setAmbientSoundscape, speakArabicText, stopSpeech } from './game/audio';
import { buildShadowAriseCinematic } from './game/cinematicData';
import { LOYALTY_REWARDS, REGIONAL_ENEMIES } from './game/economyData';
import { SHADOW_TEMPLATES } from './game/expansionData';
import {
  SAVE_STORAGE_KEY,
  advanceQuestObjective,
  advanceWorldPulse,
  allocateStatPoint,
  applyAiStoryTurn,
  applyNpcChatReply,
  awakenHunterClass,
  challengeRegionalBoss,
  chooseStoryOption,
  claimLoyaltyReward,
  claimPuzzleReward,
  claimQuestReward,
  claimWorldEvent,
  createInitialGameState,
  dismissShadowExtractPrompt,
  dismissToast,
  equipItem,
  equipTitle,
  executeCombatTurn,
  exploreCurrentRegion,
  extractShadowFromBoss,
  formatWorldClock,
  generateBountyContract,
  getGameDerivedStats,
  getTimeOfDay,
  greetNpcQuick,
  hydrateStateFromCloudSave,
  parseGameState,
  purchaseShopListing,
  sellInventoryItem,
  serializeGameState,
  toggleRecruitCompanion,
  toggleShadowActive,
  travelToRegion,
  upgradeEquipment,
  upgradeShadowLevel,
  upgradeSkillLevel,
  useConsumableItem,
} from './game/engine';
import {
  CHAPTER_CUTSCENES,
  COMBAT_ENEMIES,
  SCENE_IMAGES,
  STORY_NODES,
  WORLD_TIME_LABELS,
  WORLD_WEATHER_META,
} from './game/storyData';
import type {
  AiStoryTurn,
  CharacterId,
  CinematicSequence,
  CutsceneData,
  DesktopLayoutPreset,
  FloatingWindowId,
  GameState,
  HunterClassId,
  NpcChatReply,
  PuzzleId,
  ShadowSoldier,
  StatKey,
  StoryChoice,
  WindowLayoutMap,
} from './game/types';

const RIFT_PARTICLES = [
  { left: '8%', bottom: '6%', size: 3, dur: '14s', delay: '0s' },
  { left: '19%', bottom: '18%', size: 2, dur: '18s', delay: '-4s' },
  { left: '34%', bottom: '10%', size: 4, dur: '16s', delay: '-7s' },
  { left: '47%', bottom: '4%', size: 2, dur: '13s', delay: '-2s' },
  { left: '61%', bottom: '14%', size: 3, dur: '19s', delay: '-9s' },
  { left: '74%', bottom: '8%', size: 2, dur: '15s', delay: '-5s' },
  { left: '86%', bottom: '20%', size: 3, dur: '17s', delay: '-11s' },
  { left: '92%', bottom: '5%', size: 2, dur: '12s', delay: '-3s' },
];

type WindowWidthMap = Record<FloatingWindowId, number>;

function computePresetLayout(
  preset: DesktopLayoutPreset,
  viewportWidth: number
): { layout: WindowLayoutMap; widths: WindowWidthMap } {
  const vw = Math.max(1280, viewportWidth);
  const dockSpace = 84;
  const sideMargin = 16;
  const gap = 16;
  const usable = vw - dockSpace - sideMargin;

  if (preset === 'world_focus') {
    const worldW = Math.min(492, Math.round(usable * 0.37));
    const statusW = Math.min(286, Math.round(usable * 0.215));
    const storyW = Math.max(460, usable - worldW - statusW - gap * 2);
    const worldX = sideMargin;
    const storyX = worldX + worldW + gap;
    const statusX = storyX + storyW + gap;
    return {
      layout: {
        world: { open: true, x: worldX, y: 72, z: 15 },
        story: { open: true, x: storyX, y: 72, z: 14 },
        status: { open: true, x: statusX, y: 72, z: 13 },
        quests: { open: false, x: worldX, y: 96, z: 12 },
        skills: { open: false, x: worldX + 12, y: 108, z: 11 },
        log: { open: false, x: statusX - 8, y: 120, z: 10 },
      },
      widths: {
        world: worldW,
        story: storyW,
        status: statusW,
        quests: 348,
        skills: 356,
        log: 324,
      },
    };
  }

  if (preset === 'combat_focus') {
    const skillsW = Math.min(364, Math.round(usable * 0.275));
    const statusW = Math.min(296, Math.round(usable * 0.22));
    const storyW = Math.max(520, usable - skillsW - statusW - gap * 2);
    const skillsX = sideMargin;
    const storyX = skillsX + skillsW + gap;
    const statusX = storyX + storyW + gap;
    return {
      layout: {
        skills: { open: true, x: skillsX, y: 72, z: 13 },
        story: { open: true, x: storyX, y: 72, z: 15 },
        status: { open: true, x: statusX, y: 72, z: 14 },
        quests: { open: false, x: skillsX, y: 96, z: 12 },
        world: { open: false, x: storyX + 16, y: 72, z: 11 },
        log: { open: false, x: statusX - 8, y: 120, z: 10 },
      },
      widths: {
        skills: skillsW,
        story: storyW,
        status: statusW,
        quests: 348,
        world: 492,
        log: 324,
      },
    };
  }

  const statusWidth = Math.min(304, Math.round(usable * 0.228));
  const questsWidth = Math.min(348, Math.round(usable * 0.26));
  const storyWidth = usable - statusWidth - questsWidth - gap * 2;
  const questsX = sideMargin;
  const storyX = questsX + questsWidth + gap;
  const statusX = storyX + storyWidth + gap;

  return {
    layout: {
      quests: { open: true, x: questsX, y: 72, z: 12 },
      story: { open: true, x: storyX, y: 72, z: 14 },
      status: { open: true, x: statusX, y: 72, z: 13 },
      world: { open: false, x: storyX + 18, y: 72, z: 19 },
      skills: { open: false, x: questsX, y: 108, z: 18 },
      log: { open: false, x: statusX - 8, y: 120, z: 17 },
    },
    widths: {
      quests: questsWidth,
      story: storyWidth,
      status: statusWidth,
      world: 492,
      skills: 356,
      log: 324,
    },
  };
}

function computePresetDesktopLayout(
  preset: DesktopLayoutPreset,
  viewportWidth: number
): WindowLayoutMap {
  return computePresetLayout(preset, viewportWidth).layout;
}

function computeDefaultDesktopLayout(viewportWidth: number): WindowLayoutMap {
  return computePresetDesktopLayout('balanced', viewportWidth);
}

const DOCK_ITEMS: Array<{
  id: FloatingWindowId;
  label: string;
  keyHint: string;
  icon: typeof BookOpen;
}> = [
  { id: 'story', label: 'القصة', keyHint: '1', icon: BookOpen },
  { id: 'status', label: 'الحالة', keyHint: '2', icon: UserCheck },
  { id: 'quests', label: 'المهام', keyHint: '3', icon: ScrollText },
  { id: 'skills', label: 'المهارات', keyHint: '4', icon: Sparkles },
  { id: 'log', label: 'السجل', keyHint: '5', icon: Activity },
  { id: 'world', label: 'العالم', keyHint: '6', icon: Globe },
];

export default function App() {
  const [savedState] = useState<GameState | null>(() => {
    try {
      return parseGameState(window.localStorage.getItem(SAVE_STORAGE_KEY));
    } catch {
      return null;
    }
  });

  const [game, setGame] = useState<GameState>(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart =
      params.get('autostart') === '1' || params.get('cinematic') === 'arise';
    if (autostart) {
      const fresh = createInitialGameState('طارق');
      return { ...fresh, phase: 'playing' };
    }
    return savedState ? { ...savedState, phase: 'title', toasts: [] } : createInitialGameState('طارق');
  });

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const isDesktopFloating = viewportWidth >= 1280;
  const [activeMobileTab, setActiveMobileTab] = useState<FloatingWindowId>('story');
  const [windows, setWindows] = useState<WindowLayoutMap>(() =>
    computeDefaultDesktopLayout(typeof window !== 'undefined' ? window.innerWidth : 1440)
  );
  const [focusedWindow, setFocusedWindow] = useState<FloatingWindowId>('story');
  const [activePuzzleId, setActivePuzzleId] = useState<PuzzleId | null>(null);
  const [pendingChoiceAfterPuzzle, setPendingChoiceAfterPuzzle] = useState<StoryChoice | null>(null);
  const [activeCutscene, setActiveCutscene] = useState<CutsceneData | null>(null);
  const [activeCinematic, setActiveCinematic] = useState<CinematicSequence | null>(() => {
    // Dev/QA entry point: open the game straight into the ARISE cinematic.
    // e.g. http://localhost:3000/?cinematic=arise
    const requested = new URLSearchParams(window.location.search).get('cinematic');
    if (requested !== 'arise') return null;
    const demo = SHADOW_TEMPLATES.stone_sentinel;
    return buildShadowAriseCinematic({
      shadowName: demo.name,
      shadowTitle: demo.title,
      rank: demo.rank,
      accentHex: demo.accentHex,
      bossId: demo.bossId,
      bossName: COMBAT_ENEMIES[demo.bossId]?.name,
      level: 1,
      powerBonus: demo.powerBonus,
      attackBonus: demo.attackBonus,
      breakBonus: demo.breakBonus,
      activeCount: 1,
      shardCost: 2,
    });
  });
  const [activeNpcChatId, setActiveNpcChatId] = useState<CharacterId | null>(null);
  const [npcChatSuggestions, setNpcChatSuggestions] = useState<Partial<Record<CharacterId, string[]>>>({});
  const [npcChatLoading, setNpcChatLoading] = useState(false);
  const [npcChatError, setNpcChatError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [layoutPreset, setLayoutPreset] = useState<DesktopLayoutPreset>('balanced');
  const [fxPulse, setFxPulse] = useState<{ id: number; label: string; sub: string } | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [pendingCloudSave, setPendingCloudSave] = useState<Partial<CloudSavePayload> | null>(null);
  const hasDraggedRef = useRef(false);
  const zCounterRef = useRef(20);
  const toastTimerRef = useRef<Record<number, number>>({});
  const cloudSyncTimerRef = useRef<number | null>(null);
  const fxTimerRef = useRef<number | null>(null);
  const lastNarratedKeyRef = useRef<string>('');
  /**
   * Set when an extraction actually succeeds, then consumed by the effect
   * below so the «انهض» cinematic never fires on hydration or cloud restore.
   */
  const pendingAriseRef = useRef<ShadowSoldier | null>(null);

  const triggerFxPulse = useCallback((label: string, sub: string) => {
    setFxPulse({ id: Date.now(), label, sub });
    if (fxTimerRef.current) window.clearTimeout(fxTimerRef.current);
    fxTimerRef.current = window.setTimeout(() => setFxPulse(null), 2500);
  }, []);

  // Verify Firestore connection and subscribe to Firebase Auth
  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCloudUser(user);
      if (!user) {
        setCloudSyncStatus('idle');
        setPendingCloudSave(null);
        return;
      }
      try {
        const remote = await loadCloudSave(user.uid);
        if (remote) {
          setPendingCloudSave(remote);
          setCloudSyncStatus('synced');
        } else {
          setCloudSyncStatus('idle');
        }
      } catch {
        setCloudSyncStatus('error');
      }
    });
    return () => unsub();
  }, []);

  // Sync region- & weather-adaptive ambient soundscape
  useEffect(() => {
    setAmbientSoundscape(
      game.phase === 'playing' && game.ambientOn,
      game.muted,
      game.currentRegionId,
      game.worldWeather
    );
  }, [game.phase, game.ambientOn, game.muted, game.currentRegionId, game.worldWeather]);

  // Arabic Web Speech Narration for active story / AI turn
  useEffect(() => {
    if (
      game.phase !== 'playing' ||
      !game.narrationOn ||
      game.muted ||
      game.combat ||
      activeCinematic
    ) {
      stopSpeech();
      return;
    }
    const key = game.activeAiTurn
      ? `ai:${game.activeAiTurn.title}:${game.aiHistory.length}`
      : `node:${game.currentNodeId}`;
    if (lastNarratedKeyRef.current === key) return;
    lastNarratedKeyRef.current = key;
    if (game.activeAiTurn) {
      speakArabicText(game.activeAiTurn.narrative.join(' '), true, false);
    } else {
      const node = STORY_NODES[game.currentNodeId];
      if (node) {
        speakArabicText(`${node.title}. ${node.body.slice(0, 2).join(' ')}`, true, false);
      }
    }
  }, [
    activeCinematic,
    game.activeAiTurn,
    game.aiHistory.length,
    game.combat,
    game.currentNodeId,
    game.muted,
    game.narrationOn,
    game.phase,
  ]);

  // Responsive breakpoint listener & auto-balance default floating layout before manual drags
  useEffect(() => {
    const onResize = () => {
      const nextW = window.innerWidth;
      setViewportWidth(nextW);
      if (nextW >= 1280 && !hasDraggedRef.current) {
        setWindows((prev) => {
          const fresh = computeDefaultDesktopLayout(nextW);
          return {
            quests: { ...fresh.quests, open: prev.quests.open, z: prev.quests.z },
            story: { ...fresh.story, open: prev.story.open, z: prev.story.z },
            status: { ...fresh.status, open: prev.status.open, z: prev.status.z },
            world: { ...fresh.world, open: prev.world.open, z: prev.world.z },
            skills: { ...fresh.skills, open: prev.skills.open, z: prev.skills.z },
            log: { ...fresh.log, open: prev.log.open, z: prev.log.z },
          };
        });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    const datasetState =
      game.phase === 'victory' ? 'gameover' : game.phase;
    document.body.dataset.state = datasetState;
  }, [game.phase]);

  // Persist save state in localStorage
  useEffect(() => {
    if (game.phase === 'title') return;
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, serializeGameState(game));
    } catch {
      // Ignore storage quota errors
    }
  }, [game]);

  // Debounced Firestore Cloud Save when signed in
  const cloudSaveSignature = useMemo(
    () =>
      JSON.stringify({
        l: game.player.level,
        x: game.player.xp,
        g: game.player.gold,
        sh: game.player.shards,
        hc: game.player.hunterClassId,
        n: game.currentNodeId,
        r: game.currentRegionId,
        u: game.player.unspentPoints,
        st: game.player.stats,
        f: game.factions,
        inv: game.inventory.map((i) => `${i.id}:${i.quantity}:${i.equipped ? 1 : 0}:${i.upgradeLevel ?? 0}`),
        sk: game.skills.filter((s) => s.unlocked).map((s) => `${s.id}:${s.level ?? 1}`),
        ly: game.claimedLoyaltyIds,
        bs: game.defeatedBosses,
        ac: game.activeCompanionIds,
        sd: game.shadows.map((s) => `${s.id}:${s.level}:${s.active ? 1 : 0}`),
        ut: game.unlockedTitleIds,
        et: game.equippedTitleId,
        bc: game.bountiesCompleted,
        pz: game.solvedPuzzles,
        wd: game.worldDay,
        wh: game.worldHour,
      }),
    [game]
  );

  useEffect(() => {
    if (!cloudUser || game.phase === 'title' || pendingCloudSave) return;
    if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = window.setTimeout(async () => {
      setCloudSyncStatus('syncing');
      try {
        await saveGameToCloud(cloudUser.uid, game);
        setCloudSyncStatus('synced');
      } catch {
        setCloudSyncStatus('error');
      }
    }, 2000);
    return () => {
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, [cloudSaveSignature, cloudUser, game, pendingCloudSave]);

  // Auto-dismiss System toasts
  useEffect(() => {
    for (const toast of game.toasts) {
      if (!toastTimerRef.current[toast.id]) {
        toastTimerRef.current[toast.id] = window.setTimeout(() => {
          setGame((prev) => dismissToast(prev, toast.id));
          delete toastTimerRef.current[toast.id];
        }, 4200);
      }
    }
  }, [game.toasts]);

  // Settle delayed ghost HP bar smoothly
  useEffect(() => {
    if (game.player.ghostHp <= game.player.hp && (!game.combat || game.combat.ghostHp <= game.combat.hp)) {
      return;
    }
    const timer = window.setTimeout(() => {
      setGame((prev) => ({
        ...prev,
        player: { ...prev.player, ghostHp: prev.player.hp },
        combat: prev.combat ? { ...prev.combat, ghostHp: prev.combat.hp } : null,
      }));
    }, 360);
    return () => window.clearTimeout(timer);
  }, [game.player.hp, game.player.ghostHp, game.combat]);

  const bringToFront = useCallback((id: FloatingWindowId) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setFocusedWindow(id);
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], z: nextZ },
    }));
  }, []);

  const toggleWindow = useCallback(
    (id: FloatingWindowId) => {
      playSfx('click', game.muted);
      if (!isDesktopFloating) {
        setActiveMobileTab(id);
        return;
      }
      zCounterRef.current += 1;
      const nextZ = zCounterRef.current;
      setWindows((prev) => {
        const isOpen = prev[id].open;
        if (isOpen && focusedWindow === id && id !== 'story') {
          return { ...prev, [id]: { ...prev[id], open: false } };
        }
        return { ...prev, [id]: { ...prev[id], open: true, z: nextZ } };
      });
      setFocusedWindow(id);
    },
    [focusedWindow, game.muted, isDesktopFloating]
  );

  const handleMoveWindow = useCallback((id: FloatingWindowId, x: number, y: number) => {
    hasDraggedRef.current = true;
    setWindows((prev) => ({
      ...prev,
      [id]: { ...prev[id], x, y },
    }));
  }, []);

  const handleCloseWindow = useCallback(
    (id: FloatingWindowId) => {
      playSfx('click', game.muted);
      setWindows((prev) => ({
        ...prev,
        [id]: { ...prev[id], open: false },
      }));
    },
    [game.muted]
  );

  const handleApplyPreset = useCallback(
    (preset: DesktopLayoutPreset) => {
      playSfx('click', game.muted);
      hasDraggedRef.current = false;
      setLayoutPreset(preset);
      setWindows(computePresetDesktopLayout(preset, window.innerWidth));
      setFocusedWindow(preset === 'world_focus' ? 'world' : 'story');
    },
    [game.muted]
  );

  const handleResetLayout = useCallback(() => {
    playSfx('chime', game.muted);
    hasDraggedRef.current = false;
    setLayoutPreset('balanced');
    setWindows(computePresetDesktopLayout('balanced', window.innerWidth));
    setFocusedWindow('story');
    setGame((prev) => (prev.phase === 'paused' ? { ...prev, phase: 'playing' } : prev));
  }, [game.muted]);

  const handleStartNew = useCallback((playerName: string) => {
    const fresh = createInitialGameState(playerName);
    playSfx('chime', fresh.muted);
    setWindows(computeDefaultDesktopLayout(window.innerWidth));
    setActiveMobileTab('story');
    setFocusedWindow('story');
    setGame({ ...fresh, phase: 'playing' });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const handleContinue = useCallback(() => {
    playSfx('chime', game.muted);
    setGame((prev) => ({ ...prev, phase: 'playing' }));
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [game.muted]);

  const applyStoryChoiceImmediate = useCallback(
    (choice: StoryChoice) => {
      setAiError(null);
      const base = {
        ...game,
        activeAiTurn: null,
        exploreSceneOverride: null,
      };
      const next = chooseStoryOption(base, choice);
      const nextNode = STORY_NODES[next.currentNodeId];
      const cutsceneCandidate =
        nextNode && nextNode.chapter >= 2 ? CHAPTER_CUTSCENES[nextNode.chapter] : undefined;

      if (cutsceneCandidate && !next.seenCutscenes.includes(cutsceneCandidate.id)) {
        setActiveCutscene(cutsceneCandidate);
        playSfx('cutscene', game.muted);
        setGame({
          ...next,
          seenCutscenes: [...next.seenCutscenes, cutsceneCandidate.id],
        });
        return;
      }

      if (next.phase === 'victory') {
        playSfx('victory', game.muted);
      } else if (next.phase === 'gameover') {
        playSfx('defeat', game.muted);
      } else if (next.player.level > game.player.level) {
        playSfx('levelUp', game.muted);
      } else if (next.combat && !game.combat) {
        playSfx('warning', game.muted);
      } else {
        playSfx('chime', game.muted);
      }
      setGame(next);
    },
    [game]
  );

  const handleChooseStory = useCallback(
    (choice: StoryChoice) => {
      if (choice.openPuzzleId && !game.solvedPuzzles.includes(choice.openPuzzleId)) {
        playSfx('click', game.muted);
        setPendingChoiceAfterPuzzle(choice);
        setActivePuzzleId(choice.openPuzzleId);
        return;
      }
      applyStoryChoiceImmediate(choice);
    },
    [applyStoryChoiceImmediate, game.muted, game.solvedPuzzles]
  );

  const handleSolvePuzzle = useCallback(
    (puzzleId: PuzzleId) => {
      setGame((prev) => {
        const next = claimPuzzleReward(prev, puzzleId);
        playSfx('puzzleSolve', prev.muted);
        return next;
      });
    },
    []
  );

  const handleClosePuzzle = useCallback(() => {
    const solved = activePuzzleId ? game.solvedPuzzles.includes(activePuzzleId) : false;
    const pending = pendingChoiceAfterPuzzle;
    setActivePuzzleId(null);
    setPendingChoiceAfterPuzzle(null);
    if (solved && pending && pending.openPuzzleId === activePuzzleId) {
      applyStoryChoiceImmediate(pending);
    }
  }, [activePuzzleId, applyStoryChoiceImmediate, game.solvedPuzzles, pendingChoiceAfterPuzzle]);

  const handleReplayCutscene = useCallback(
    (chapter: number) => {
      const cs = CHAPTER_CUTSCENES[chapter];
      if (!cs) return;
      playSfx('cutscene', game.muted);
      setActiveCutscene(cs);
    },
    [game.muted]
  );

  const handleSubmitAiAction = useCallback(
    async (actionText: string) => {
      const cleaned = actionText.trim();
      if (cleaned.length < 2 || aiLoading) return;
      setAiLoading(true);
      setAiError(null);

      try {
        const current = STORY_NODES[game.currentNodeId] ?? STORY_NODES.prologue;
        const response = await fetch('/api/story/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerAction: cleaned,
            playerName: game.player.name,
            chapterTitle: current.chapterTitle,
            sceneTitle: current.title,
            contextSummary: (
              game.activeAiTurn
                ? game.activeAiTurn.narrative.join(' ')
                : current.body.slice(0, 2).join(' ')
            ).slice(0, 600),
            rank: game.player.rank,
            level: game.player.level,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as Partial<AiStoryTurn> & {
          error?: string;
        };

        if (!response.ok || !Array.isArray(data.narrative) || data.narrative.length === 0) {
          setAiError(
            data.error ?? 'تعذر الاتصال بالراوي الذكي حالياً. يمكنك متابعة خيارات الفصل.'
          );
          return;
        }

        const aiTurn: AiStoryTurn = {
          speaker: typeof data.speaker === 'string' ? data.speaker : 'إشعار النظام',
          characterId: data.characterId,
          title: typeof data.title === 'string' ? data.title : 'منعطف جديد في الصدع',
          narrative: data.narrative,
          systemNote: data.systemNote,
          xpDelta: typeof data.xpDelta === 'number' ? data.xpDelta : 0,
          goldDelta: typeof data.goldDelta === 'number' ? data.goldDelta : 0,
          shardsDelta: typeof data.shardsDelta === 'number' ? data.shardsDelta : 0,
          hpDelta: typeof data.hpDelta === 'number' ? data.hpDelta : 0,
          mpDelta: typeof data.mpDelta === 'number' ? data.mpDelta : 0,
          factionId: data.factionId,
          factionDelta: typeof data.factionDelta === 'number' ? data.factionDelta : 0,
          statBonusKey: data.statBonusKey,
          affinityTargetId: data.affinityTargetId,
          affinityDelta: data.affinityDelta,
          spawnQuest: data.spawnQuest,
          choices: Array.isArray(data.choices) ? data.choices : [],
        };
        setGame((prev) => {
          const next = applyAiStoryTurn(prev, cleaned, aiTurn);
          if (next.phase === 'gameover') {
            playSfx('defeat', prev.muted);
          } else {
            playSfx('aiPulse', prev.muted);
            if (aiTurn.spawnQuest) {
              triggerFxPulse('مهمة جديدة من القصة!', aiTurn.spawnQuest.title);
            }
          }
          return next;
        });
      } catch {
        setAiError('انقطع الاتصال بالخادم المحلي. تحقّق من التشغيل وحاول مجدداً.');
      } finally {
        setAiLoading(false);
      }
    },
    [aiLoading, game]
  );

  const handleTravelRegion = useCallback((regionId: string) => {
    setGame((prev) => {
      const next = travelToRegion(prev, regionId);
      if (next !== prev) playSfx('chime', prev.muted);
      return next;
    });
  }, []);

  const handleAdvanceWorldPulse = useCallback(() => {
    setGame((prev) => {
      const next = advanceWorldPulse(prev, 4);
      playSfx('aiPulse', prev.muted);
      return next;
    });
  }, []);

  const handleClaimWorldEvent = useCallback((eventId: number) => {
    setGame((prev) => {
      const next = claimWorldEvent(prev, eventId);
      if (next !== prev) playSfx('questComplete', prev.muted);
      return next;
    });
  }, []);

  const handleQuickGreetNpc = useCallback((characterId: CharacterId) => {
    setGame((prev) => {
      const next = greetNpcQuick(prev, characterId);
      if (next !== prev) playSfx('click', prev.muted);
      return next;
    });
  }, []);

  const handleOpenNpcChat = useCallback(
    (characterId: CharacterId) => {
      playSfx('click', game.muted);
      setNpcChatError(null);
      setActiveNpcChatId(characterId);
    },
    [game.muted]
  );

  const handleSendNpcChatMessage = useCallback(
    async (message: string) => {
      if (!activeNpcChatId || npcChatLoading) return;
      const npc = game.characters.find((c) => c.id === activeNpcChatId);
      if (!npc) return;

      const cleaned = message.trim();
      if (!cleaned) return;
      setNpcChatLoading(true);
      setNpcChatError(null);

      try {
        const region = game.regions.find((r) => r.id === npc.locationRegionId);
        const timeOfDay = getTimeOfDay(game.worldHour);
        const response = await fetch('/api/npc/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            npcId: npc.id,
            npcName: npc.name,
            npcRole: npc.role,
            npcFaction: npc.faction,
            npcBio: npc.bio,
            regionName: region?.name ?? 'داخل الصدع',
            activity: npc.activity,
            weatherLabel: WORLD_WEATHER_META[game.worldWeather].label,
            timeLabel: `${WORLD_TIME_LABELS[timeOfDay]} ${formatWorldClock(game.worldHour)}`,
            affinity: npc.affinity,
            playerName: game.player.name,
            playerRank: game.player.rank,
            history: (game.npcChats[npc.id] ?? []).slice(-6).map((m) => ({
              sender: m.sender,
              text: m.text,
            })),
            message: cleaned,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as Partial<NpcChatReply> & {
          error?: string;
        };

        if (!response.ok || typeof data.reply !== 'string' || !data.reply.trim()) {
          setNpcChatError(
            data.error ?? 'تعذّر وصول رد الشخصية حالياً. يمكنك استخدام التحية السريعة.'
          );
          return;
        }

        const safeReply: NpcChatReply = {
          reply: data.reply.trim(),
          mood: typeof data.mood === 'string' ? data.mood : npc.mood,
          affinityDelta: typeof data.affinityDelta === 'number' ? data.affinityDelta : 2,
          xpDelta: typeof data.xpDelta === 'number' ? data.xpDelta : 10,
          goldDelta: typeof data.goldDelta === 'number' ? data.goldDelta : 0,
          shardsDelta: typeof data.shardsDelta === 'number' ? data.shardsDelta : 0,
          factionId: data.factionId,
          factionDelta: typeof data.factionDelta === 'number' ? data.factionDelta : 0,
          hint: typeof data.hint === 'string' ? data.hint : undefined,
          spawnQuest: data.spawnQuest,
          suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
        };

        if (safeReply.suggestions.length > 0) {
          setNpcChatSuggestions((prev) => ({ ...prev, [npc.id]: safeReply.suggestions }));
        }

        setGame((prev) => {
          const next = applyNpcChatReply(prev, npc.id, cleaned, safeReply);
          playSfx('aiPulse', prev.muted);
          if (safeReply.spawnQuest) {
            triggerFxPulse('عقد صيد من الحوار!', safeReply.spawnQuest.title);
          }
          return next;
        });
      } catch {
        setNpcChatError('انقطع الاتصال بالخادم المحلي. حاول مجدداً أو استخدم التحية السريعة.');
      } finally {
        setNpcChatLoading(false);
      }
    },
    [activeNpcChatId, game, npcChatLoading]
  );

  const handleCombatAction = useCallback(
    (action: { type: 'attack' } | { type: 'guard' } | { type: 'combo' } | { type: 'skill'; skillId: string }) => {
      setGame((prev) => {
        const wasBroken = (prev.combat?.brokenTurns ?? 0) > 0;
        const hadPending = Boolean(prev.pendingShadowExtract);
        const next = executeCombatTurn(prev, action, Math.random());
        const nowBroken = (next.combat?.brokenTurns ?? 0) > 0;

        if (next.phase === 'gameover') {
          playSfx('defeat', prev.muted);
        } else if (!next.combat && prev.combat) {
          if (next.pendingShadowExtract && !hadPending) {
            playSfx('arise', prev.muted);
            triggerFxPulse('فرصة استخلاص الظل!', next.pendingShadowExtract.shadowName);
          } else {
            playSfx('victory', prev.muted);
          }
        } else if (action.type === 'combo') {
          playSfx('combo', prev.muted);
          triggerFxPulse('ضربة مدمجة!', 'هجوم مشترك مع رفاقك');
        } else if (nowBroken && !wasBroken) {
          playSfx('break', prev.muted);
        } else if (action.type === 'guard') {
          playSfx('block', prev.muted);
        } else if (next.combat?.floatingPop?.tone === 'heal') {
          playSfx('heal', prev.muted);
        } else if (next.combat?.floatingPop?.tone === 'crit') {
          playSfx('crit', prev.muted);
        } else {
          playSfx('hit', prev.muted);
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  const handleToggleCompanion = useCallback(
    (characterId: CharacterId) => {
      setGame((prev) => {
        const wasActive = prev.activeCompanionIds.includes(characterId);
        const next = toggleRecruitCompanion(prev, characterId);
        if (next !== prev) {
          playSfx(wasActive ? 'click' : 'awaken', prev.muted);
          if (!wasActive) {
            const npc = next.characters.find((c) => c.id === characterId);
            if (npc) triggerFxPulse('انضم رفيق جديد!', npc.name);
          }
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  const handleExtractShadow = useCallback(
    (bossId: string) => {
      setGame((prev) => {
        const prevCount = prev.shadows.length;
        const next = extractShadowFromBoss(prev, bossId, Math.random);
        if (next.shadows.length > prevCount) {
          const added = next.shadows[next.shadows.length - 1];
          pendingAriseRef.current = added;
          playSfx('arise', prev.muted);
          triggerFxPulse('انهض! (Arise)', `انضم «${added.name}» إلى جيش ظلالك`);
        } else if (next !== prev) {
          playSfx('warning', prev.muted);
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  // Stage the cinematic «انهض» sequence right after a successful extraction.
  useEffect(() => {
    const added = pendingAriseRef.current;
    if (!added) return;
    pendingAriseRef.current = null;
    const boss = COMBAT_ENEMIES[added.bossId];
    setActiveCinematic(
      buildShadowAriseCinematic({
        shadowName: added.name,
        shadowTitle: added.title,
        rank: added.rank,
        accentHex: added.accentHex,
        bossId: added.bossId,
        bossName: boss?.name,
        level: added.level,
        powerBonus: added.powerBonus,
        attackBonus: added.attackBonus,
        breakBonus: added.breakBonus,
        activeCount: game.shadows.filter((s) => s.active).length,
      })
    );
    // `game.shadows` is the commit point for the extraction that queued the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.shadows]);

  const handleDismissShadowExtract = useCallback(() => {
    setGame((prev) => dismissShadowExtractPrompt(prev));
  }, []);

  const handleToggleShadowActive = useCallback((shadowId: string) => {
    setGame((prev) => {
      const next = toggleShadowActive(prev, shadowId);
      if (next !== prev) playSfx('click', prev.muted);
      return next;
    });
  }, []);

  const handleUpgradeShadow = useCallback(
    (shadowId: string) => {
      setGame((prev) => {
        const next = upgradeShadowLevel(prev, shadowId);
        if (next !== prev && next.player.gold < prev.player.gold) {
          playSfx('levelUp', prev.muted);
          const sh = next.shadows.find((s) => s.id === shadowId);
          if (sh) triggerFxPulse('تعزيز ظل!', `${sh.name} Lv.${sh.level}`);
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  const handleEquipTitle = useCallback(
    (titleId: string) => {
      setGame((prev) => {
        const next = equipTitle(prev, titleId);
        if (next !== prev) {
          playSfx('awaken', prev.muted);
          triggerFxPulse('تم تجهيز اللقب!', next.player.title);
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  const handleGenerateBounty = useCallback(() => {
    setGame((prev) => {
      const next = generateBountyContract(prev, Math.random);
      if (next.quests.length > prev.quests.length) {
        playSfx('chime', prev.muted);
      }
      return next;
    });
  }, []);

  const handleAllocateStat = useCallback((stat: StatKey) => {
    setGame((prev) => {
      const next = allocateStatPoint(prev, stat);
      if (next !== prev) playSfx('click', prev.muted);
      return next;
    });
  }, []);

  const handleAdvanceQuestObjective = useCallback((questId: string, objectiveId: string) => {
    setGame((prev) => {
      const prevStatus = prev.quests.find((q) => q.id === questId)?.status;
      const next = advanceQuestObjective(prev, questId, objectiveId, 1);
      const nextStatus = next.quests.find((q) => q.id === questId)?.status;
      if (nextStatus === 'completed' && prevStatus !== 'completed') {
        playSfx('questComplete', prev.muted);
      } else {
        playSfx('click', prev.muted);
      }
      return next;
    });
  }, []);

  const handleClaimQuest = useCallback((questId: string) => {
    setGame((prev) => {
      const prevLevel = prev.player.level;
      const next = claimQuestReward(prev, questId);
      if (next.player.level > prevLevel) {
        playSfx('levelUp', prev.muted);
      } else {
        playSfx('questComplete', prev.muted);
      }
      return next;
    });
  }, []);

  const handleUseItem = useCallback((itemId: string) => {
    setGame((prev) => {
      const next = useConsumableItem(prev, itemId);
      if (next !== prev) playSfx('heal', prev.muted);
      return next;
    });
  }, []);

  const handleEquipItem = useCallback((itemId: string) => {
    setGame((prev) => {
      const next = equipItem(prev, itemId);
      if (next !== prev) playSfx('click', prev.muted);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setGame((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleToggleAmbient = useCallback(() => {
    setGame((prev) => ({ ...prev, ambientOn: !prev.ambientOn }));
  }, []);

  const handleToggleNarration = useCallback(() => {
    setGame((prev) => {
      const nextOn = !prev.narrationOn;
      if (!nextOn) stopSpeech();
      else lastNarratedKeyRef.current = '';
      return { ...prev, narrationOn: nextOn };
    });
  }, []);

  const handlePurchaseListing = useCallback((listingId: string) => {
    setGame((prev) => {
      const next = purchaseShopListing(prev, listingId);
      if (next !== prev && next.player.gold < prev.player.gold) {
        playSfx(listingId.startsWith('forge_') ? 'forge' : 'coin', prev.muted);
      }
      return next;
    });
  }, []);

  const handleSellItem = useCallback((itemId: string) => {
    setGame((prev) => {
      const next = sellInventoryItem(prev, itemId);
      if (next !== prev) playSfx('coin', prev.muted);
      return next;
    });
  }, []);

  const handleUpgradeEquipment = useCallback((itemId: string) => {
    setGame((prev) => {
      const next = upgradeEquipment(prev, itemId);
      if (next !== prev && next.player.gold < prev.player.gold) {
        playSfx('forge', prev.muted);
      }
      return next;
    });
  }, []);

  const handleClaimLoyalty = useCallback(
    (characterId: CharacterId) => {
      setGame((prev) => {
        const prevLv = prev.player.level;
        const next = claimLoyaltyReward(prev, characterId);
        if (next !== prev) {
          playSfx(next.player.level > prevLv ? 'levelUp' : 'questComplete', prev.muted);
          triggerFxPulse('مكافأة ولاء!', 'ارتفعت سمعتك وثروتك من الشظايا');
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  const handleAwakenClass = useCallback(
    (classId: Exclude<HunterClassId, 'none'>) => {
      setGame((prev) => {
        const next = awakenHunterClass(prev, classId);
        if (next.player.hunterClassId !== prev.player.hunterClassId) {
          playSfx('awaken', prev.muted);
          triggerFxPulse('صحوة الصياد!', next.player.jobClass);
        }
        return next;
      });
    },
    [triggerFxPulse]
  );

  const handleUpgradeSkill = useCallback((skillId: string) => {
    setGame((prev) => {
      const next = upgradeSkillLevel(prev, skillId);
      if (next !== prev && next.player.gold < prev.player.gold) {
        playSfx('levelUp', prev.muted);
      }
      return next;
    });
  }, []);

  const handleExploreRegion = useCallback(() => {
    setGame((prev) => {
      const next = exploreCurrentRegion(prev);
      if (next.combat && !prev.combat) {
        playSfx('warning', prev.muted);
      } else {
        playSfx('chime', prev.muted);
      }
      return next;
    });
  }, []);

  const handleChallengeBoss = useCallback((regionId: string) => {
    setGame((prev) => {
      const next = challengeRegionalBoss(prev, regionId);
      if (next.combat && !prev.combat) {
        playSfx('warning', prev.muted);
      }
      return next;
    });
  }, []);

  const handleAuthClick = useCallback(async () => {
    if (cloudUser) {
      await signOutAccount().catch(() => {});
      setCloudUser(null);
      setPendingCloudSave(null);
      setCloudSyncStatus('idle');
      return;
    }
    try {
      await signInWithGoogle();
      playSfx('chime', game.muted);
    } catch {
      setCloudSyncStatus('error');
    }
  }, [cloudUser, game.muted]);

  const handleAcceptCloudSave = useCallback(() => {
    if (!pendingCloudSave) return;
    playSfx('awaken', game.muted);
    setGame((prev) => hydrateStateFromCloudSave(prev, pendingCloudSave));
    setPendingCloudSave(null);
    triggerFxPulse('تمت المزامنة السحابية', 'استعدت تقدمك من حسابك');
  }, [game.muted, pendingCloudSave, triggerFxPulse]);

  const handleOverwriteCloudWithLocal = useCallback(async () => {
    if (!cloudUser) return;
    setPendingCloudSave(null);
    setCloudSyncStatus('syncing');
    try {
      await saveGameToCloud(cloudUser.uid, game);
      setCloudSyncStatus('synced');
      playSfx('chime', game.muted);
    } catch {
      setCloudSyncStatus('error');
    }
  }, [cloudUser, game]);

  const handleTogglePause = useCallback(() => {
    setGame((prev) => {
      if (prev.phase === 'playing') return { ...prev, phase: 'paused' };
      if (prev.phase === 'paused') return { ...prev, phase: 'playing' };
      return prev;
    });
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (game.phase === 'title') {
        if (!inInput && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleStartNew(game.player.name || 'طارق');
        }
        return;
      }

      if (inInput) return;

      // The cinematic player owns every key while it is on screen.
      if (activeCinematic) return;

      if (e.key === 'Escape') {
        if (activeCutscene) {
          setActiveCutscene(null);
          return;
        }
        if (activeNpcChatId) {
          setActiveNpcChatId(null);
          return;
        }
        if (activePuzzleId) {
          handleClosePuzzle();
          return;
        }
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (game.phase === 'playing' || game.phase === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
        return;
      }

      if (game.phase === 'playing') {
        if (e.key === '1') toggleWindow('story');
        if (e.key === '2') toggleWindow('status');
        if (e.key === '3') toggleWindow('quests');
        if (e.key === '4') toggleWindow('skills');
        if (e.key === '5') toggleWindow('log');
        if (e.key === '6') toggleWindow('world');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeCinematic,
    activeCutscene,
    activePuzzleId,
    game.phase,
    game.player.name,
    handleClosePuzzle,
    handleStartNew,
    handleToggleMute,
    handleTogglePause,
    toggleWindow,
  ]);

  const derived = useMemo(
    () => getGameDerivedStats(game),
    [game]
  );

  const { widths: desktopWidths } = useMemo(
    () => computePresetLayout(layoutPreset, viewportWidth),
    [layoutPreset, viewportWidth]
  );

  const currentNode = STORY_NODES[game.currentNodeId] ?? STORY_NODES.prologue;
  const activeCombatTemplate = game.combat
    ? COMBAT_ENEMIES[game.combat.templateId] ?? REGIONAL_ENEMIES[game.combat.templateId]
    : undefined;
  const activeSceneKey = activeCombatTemplate?.scene ?? game.exploreSceneOverride ?? currentNode.scene;
  const activeSceneImg = SCENE_IMAGES[activeSceneKey];

  const readyQuestCount = game.quests.filter((q) => q.status === 'completed').length;
  const claimableWorldCount = game.worldEvents.filter(
    (e) => !e.claimed && (e.rewardGold || e.rewardXp)
  ).length;
  const hasActivePenalty = game.quests.some(
    (q) => q.category === 'penalty' && q.status === 'active'
  );
  const activeChatNpc = activeNpcChatId
    ? game.characters.find((c) => c.id === activeNpcChatId) ?? null
    : null;
  const activeChatLoyaltyDef = activeChatNpc
    ? LOYALTY_REWARDS.find((r) => r.characterId === activeChatNpc.id)
    : undefined;
  const activeChatLoyaltyReady = Boolean(
    activeChatNpc &&
      activeChatLoyaltyDef &&
      activeChatNpc.affinity >= activeChatLoyaltyDef.threshold &&
      !game.claimedLoyaltyIds.includes(activeChatNpc.id)
  );

  if (game.phase === 'title') {
    const canContinue = Boolean(savedState && savedState.phase !== 'title' && savedState.player.decisionsCount > 0);
    return (
      <TitleScreen
        hasSavedGame={canContinue}
        savedName={savedState?.player.name}
        savedLevel={savedState?.player.level}
        savedRank={savedState?.player.rank}
        onStartNew={handleStartNew}
        onContinue={() => {
          if (savedState) {
            setGame({ ...savedState, phase: 'playing', toasts: [] });
          } else {
            handleContinue();
          }
        }}
      />
    );
  }

  const desktopWidthStatus = desktopWidths.status;
  const desktopWidthQuests = desktopWidths.quests;
  const desktopWidthStory = desktopWidths.story;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050912]">
      {/* Illustrated Scene Backdrop with smooth scrim and ambient rift particles */}
      <div aria-hidden="true" className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <img
          src={activeSceneImg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-[#040812]/58" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040812]/72 via-transparent to-[#040812]/80" />
        {RIFT_PARTICLES.map((pt, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-[#7EC4FF]/70 animate-rift-particle"
            style={
              {
                left: pt.left,
                bottom: pt.bottom,
                width: `${pt.size}px`,
                height: `${pt.size}px`,
                '--dur': pt.dur,
                '--delay': pt.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Live Compositor Weather Overlay */}
      <WeatherOverlay weather={game.worldWeather} />

      {/* Level-up / Awakening / Loyalty FX Banner */}
      {fxPulse ? (
        <div
          key={fxPulse.id}
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[80] pointer-events-none px-5 py-2.5 bg-[#0A1830]/95 border border-[#E5B85C]/75 rounded-sm shadow-[0_12px_32px_rgba(2,6,16,0.7)] text-center animate-fx-banner"
        >
          <p className="font-display text-sm font-bold text-[#F6D480]">{fxPulse.label}</p>
          <p className="text-[11px] text-[#DCE8F8]">{fxPulse.sub}</p>
        </div>
      ) : null}

      {/* Cloud Save Conflict Prompt Banner */}
      {pendingCloudSave && cloudUser ? (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[85] w-[min(92vw,460px)] px-4 py-3 system-window system-brackets system-brackets-gold rounded-sm flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="min-w-0">
            <p className="font-display font-bold text-[#F0CB75]">تم العثور على حفظ سحابي</p>
            <p className="text-[11px] text-[#C8D7EA]">
              {pendingCloudSave.playerName ?? 'طارق'} · Lv.{pendingCloudSave.level ?? 1} ·{' '}
              {pendingCloudSave.gold ?? 0} ذهب
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAcceptCloudSave}
              className="px-2.5 py-1 bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] font-semibold rounded-[2px]"
            >
              استعادة
            </button>
            <button
              type="button"
              onClick={handleOverwriteCloudWithLocal}
              className="px-2.5 py-1 bg-[#142D54] hover:bg-[#1E437A] border border-[#65B3FF]/40 text-[#DCEBFF] rounded-[2px]"
            >
              اعتماد المحلي
            </button>
          </div>
        </div>
      ) : null}

      {/* Compact Top Perimeter Vitals Bar */}
      <TopVitalsBar
        player={game.player}
        derived={derived}
        worldDay={game.worldDay}
        muted={game.muted}
        ambientOn={game.ambientOn}
        narrationOn={game.narrationOn}
        layoutPreset={layoutPreset}
        cloudUserLabel={cloudUser?.displayName?.split(' ')[0] ?? (cloudUser ? 'حسابي' : null)}
        cloudSyncStatus={cloudSyncStatus}
        onToggleMute={handleToggleMute}
        onToggleAmbient={handleToggleAmbient}
        onToggleNarration={handleToggleNarration}
        onApplyPreset={handleApplyPreset}
        onResetLayout={handleResetLayout}
        onAuthClick={handleAuthClick}
        onPause={handleTogglePause}
      />

      {/* System Floating Alert Toasts */}
      <SystemToasts
        toasts={game.toasts}
        onDismiss={(id) => setGame((prev) => dismissToast(prev, id))}
      />

      {/* Desktop Right-Edge Floating Window Dock */}
      {isDesktopFloating ? (
        <nav
          aria-label="أزرار النوافذ العائمة"
          className="fixed right-3 top-1/2 -translate-y-1/2 z-[60] flex flex-col gap-2 p-1.5 system-window rounded-sm"
        >
          {DOCK_ITEMS.map(({ id, label, keyHint, icon: Icon }) => {
            const isOpen = windows[id].open;
            const showAlertDot =
              (id === 'quests' && (readyQuestCount > 0 || hasActivePenalty)) ||
              (id === 'status' && game.player.unspentPoints > 0) ||
              (id === 'world' && claimableWorldCount > 0);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleWindow(id)}
                title={`${label} (${keyHint})`}
                aria-label={`نافذة ${label}`}
                aria-pressed={isOpen}
                className={`relative w-12 py-2 flex flex-col items-center justify-center gap-1 rounded-[2px] border text-[10px] transition-colors ${
                  isOpen
                    ? 'bg-[#173665] border-[#69B7FF]/55 text-white'
                    : 'bg-[#081226]/70 border-transparent text-[#8DA5C4] hover:text-white hover:bg-[#102342]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="whitespace-nowrap">{label}</span>
                {showAlertDot ? (
                  <span
                    className={`font-mono-num text-[9px] leading-none font-bold ${
                      id === 'quests' && hasActivePenalty
                        ? 'text-[#FF8D8F]'
                        : 'text-[#F0CB75]'
                    }`}
                  >
                    {id === 'status'
                      ? `+${game.player.unspentPoints}`
                      : id === 'world'
                      ? claimableWorldCount
                      : hasActivePenalty
                      ? '!'
                      : readyQuestCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      ) : null}

      {/* Floating Desktop Windows (>= 1280px) */}
      {isDesktopFloating ? (
        <main className="relative z-10 min-h-screen w-full pt-14">
          {windows.quests.open ? (
            <FloatingWindow
              id="quests"
              title="المهام"
              subtitle={hasActivePenalty ? 'عقوبة نشطة' : 'التصنيف اليومي والرئيسي'}
              icon={<ScrollText className="w-4 h-4" />}
              accent={hasActivePenalty ? 'danger' : 'blue'}
              x={windows.quests.x}
              y={windows.quests.y}
              z={windows.quests.z}
              widthClass=""
              widthPx={desktopWidthQuests}
              focused={focusedWindow === 'quests'}
              onFocus={bringToFront}
              onMove={handleMoveWindow}
              onClose={handleCloseWindow}
            >
              <QuestsPanel
                quests={game.quests}
                onAdvanceObjective={handleAdvanceQuestObjective}
                onClaimReward={handleClaimQuest}
                onGenerateBounty={handleGenerateBounty}
              />
            </FloatingWindow>
          ) : null}

          {windows.story.open ? (
            <FloatingWindow
              id="story"
              title={game.combat ? 'ساحة القتال' : 'سجل القصة'}
              subtitle={currentNode.chapterTitle}
              icon={<BookOpen className="w-4 h-4" />}
              accent={game.combat ? 'danger' : 'gold'}
              x={windows.story.x}
              y={windows.story.y}
              z={windows.story.z}
              widthClass=""
              widthPx={desktopWidthStory}
              focused={focusedWindow === 'story'}
              onFocus={bringToFront}
              onMove={handleMoveWindow}
              onClose={handleCloseWindow}
            >
              <StoryPanel
                node={currentNode}
                player={game.player}
                derived={derived}
                inventory={game.inventory}
                skills={game.skills}
                combat={game.combat}
                lastNodeResult={game.lastNodeResult}
                solvedPuzzles={game.solvedPuzzles}
                activeAiTurn={game.activeAiTurn}
                aiLoading={aiLoading}
                aiError={aiError}
                activeCompanionIds={game.activeCompanionIds}
                shadows={game.shadows}
                pendingShadowExtract={game.pendingShadowExtract}
                onChoose={handleChooseStory}
                onCombatAction={handleCombatAction}
                onUseItem={handleUseItem}
                onExtractShadow={handleExtractShadow}
                onDismissShadowExtract={handleDismissShadowExtract}
                onSubmitAiAction={handleSubmitAiAction}
                onDismissAiTurn={() => {
                  setAiError(null);
                  setGame((prev) => ({ ...prev, activeAiTurn: null }));
                }}
              />
            </FloatingWindow>
          ) : null}

          {windows.status.open ? (
            <FloatingWindow
              id="status"
              title="الحالة والإحصائيات"
              subtitle={`المستوى ${game.player.level}`}
              icon={<UserCheck className="w-4 h-4" />}
              accent={game.player.unspentPoints > 0 ? 'gold' : 'blue'}
              x={windows.status.x}
              y={windows.status.y}
              z={windows.status.z}
              widthClass=""
              widthPx={desktopWidthStatus}
              focused={focusedWindow === 'status'}
              onFocus={bringToFront}
              onMove={handleMoveWindow}
              onClose={handleCloseWindow}
            >
              <StatusPanel
                player={game.player}
                derived={derived}
                inventory={game.inventory}
                unlockedTitleIds={game.unlockedTitleIds}
                equippedTitleId={game.equippedTitleId}
                onAllocateStat={handleAllocateStat}
                onEquipTitle={handleEquipTitle}
              />
            </FloatingWindow>
          ) : null}

          {windows.skills.open ? (
            <FloatingWindow
              id="skills"
              title="المهارات والمخزون"
              icon={<Sparkles className="w-4 h-4" />}
              accent="blue"
              x={windows.skills.x}
              y={windows.skills.y}
              z={windows.skills.z}
              widthClass=""
              widthPx={desktopWidths.skills}
              focused={focusedWindow === 'skills'}
              onFocus={bringToFront}
              onMove={handleMoveWindow}
              onClose={handleCloseWindow}
            >
              <SkillsInventoryPanel
                skills={game.skills}
                inventory={game.inventory}
                playerLevel={game.player.level}
                playerGold={game.player.gold}
                playerShards={game.player.shards ?? 0}
                hunterClassId={game.player.hunterClassId}
                factions={game.factions}
                shadows={game.shadows}
                activeCompanionIds={game.activeCompanionIds}
                pendingShadowExtract={game.pendingShadowExtract}
                onUseItem={handleUseItem}
                onEquipItem={handleEquipItem}
                onSellItem={handleSellItem}
                onAwakenClass={handleAwakenClass}
                onUpgradeSkill={handleUpgradeSkill}
                onExtractShadow={handleExtractShadow}
                onToggleShadowActive={handleToggleShadowActive}
                onUpgradeShadow={handleUpgradeShadow}
              />
            </FloatingWindow>
          ) : null}

          {windows.log.open ? (
            <FloatingWindow
              id="log"
              title="سجل النظام"
              icon={<Activity className="w-4 h-4" />}
              accent="blue"
              x={windows.log.x}
              y={windows.log.y}
              z={windows.log.z}
              widthClass=""
              widthPx={324}
              focused={focusedWindow === 'log'}
              onFocus={bringToFront}
              onMove={handleMoveWindow}
              onClose={handleCloseWindow}
            >
              <SystemLogPanel log={game.log} />
            </FloatingWindow>
          ) : null}

          {windows.world.open ? (
            <FloatingWindow
              id="world"
              title="العالم والشخصيات"
              subtitle="8 مناطق · 12 شخصية · نبض حي"
              icon={<Globe className="w-4 h-4" />}
              accent="gold"
              x={windows.world.x}
              y={windows.world.y}
              z={windows.world.z}
              widthClass=""
              widthPx={desktopWidths.world}
              maxHeightClass="max-h-[calc(100vh-90px)]"
              focused={focusedWindow === 'world'}
              onFocus={bringToFront}
              onMove={handleMoveWindow}
              onClose={handleCloseWindow}
            >
              <WorldCharactersPanel
                regions={game.regions}
                characters={game.characters}
                currentRegionId={game.currentRegionId}
                worldHour={game.worldHour}
                worldDay={game.worldDay}
                worldWeather={game.worldWeather}
                worldEvents={game.worldEvents}
                solvedPuzzles={game.solvedPuzzles}
                currentChapter={currentNode.chapter}
                playerLevel={game.player.level}
                playerGold={game.player.gold}
                playerShards={game.player.shards ?? 0}
                factions={game.factions}
                inventory={game.inventory}
                claimedLoyaltyIds={game.claimedLoyaltyIds}
                defeatedBosses={game.defeatedBosses}
                activeCompanionIds={game.activeCompanionIds}
                onTravelRegion={handleTravelRegion}
                onExploreRegion={handleExploreRegion}
                onChallengeBoss={handleChallengeBoss}
                onAdvancePulse={handleAdvanceWorldPulse}
                onClaimEvent={handleClaimWorldEvent}
                onQuickGreetNpc={handleQuickGreetNpc}
                onOpenNpcChat={handleOpenNpcChat}
                onToggleCompanion={handleToggleCompanion}
                onClaimLoyalty={handleClaimLoyalty}
                onPurchaseListing={handlePurchaseListing}
                onUpgradeEquipment={handleUpgradeEquipment}
                onSellItem={handleSellItem}
                onOpenPuzzle={(id) => {
                  playSfx('click', game.muted);
                  setPendingChoiceAfterPuzzle(null);
                  setActivePuzzleId(id);
                }}
                onReplayCutscene={handleReplayCutscene}
              />
            </FloatingWindow>
          ) : null}
        </main>
      ) : (
        /* Responsive Tablet / Mobile Docked Experience (< 1280px) */
        <>
          <main className="relative z-10 min-h-screen w-full pt-16 pb-20 px-3 sm:px-5 max-w-3xl mx-auto space-y-3">
            {/* Compact mobile HP/MP strip */}
            <div className="md:hidden grid grid-cols-2 gap-3 px-3.5 py-2.5 system-window rounded-sm text-[11px]">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#C8D7EA]">الصحة</span>
                  <span dir="ltr" className="font-mono-num text-white">
                    {Math.round(game.player.hp)}/{derived.maxHp}
                  </span>
                </div>
                <div className="h-1.5 bg-[#162238] overflow-hidden rounded-[2px]">
                  <div
                    className="h-full bg-[#E3565A]"
                    style={{
                      width: `${Math.max(0, Math.min(100, (game.player.hp / Math.max(1, derived.maxHp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#C8D7EA]">الطاقة</span>
                  <span dir="ltr" className="font-mono-num text-[#9ACAFF]">
                    {Math.round(game.player.mp)}/{derived.maxMp}
                  </span>
                </div>
                <div className="h-1.5 bg-[#162238] overflow-hidden rounded-[2px]">
                  <div
                    className="h-full bg-[#4EA8FF]"
                    style={{
                      width: `${Math.max(0, Math.min(100, (game.player.mp / Math.max(1, derived.maxMp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {activeMobileTab === 'story' ? (
              <FloatingWindow
                id="story"
                title={game.combat ? 'ساحة القتال' : 'سجل القصة'}
                subtitle={currentNode.chapterTitle}
                icon={<BookOpen className="w-4 h-4" />}
                accent={game.combat ? 'danger' : 'gold'}
                x={0}
                y={0}
                z={10}
                widthClass="w-full"
                maxHeightClass="max-h-none"
                focused
                draggable={false}
                onFocus={() => {}}
                onMove={() => {}}
              >
                <StoryPanel
                  node={currentNode}
                  player={game.player}
                  derived={derived}
                  inventory={game.inventory}
                  skills={game.skills}
                  combat={game.combat}
                  lastNodeResult={game.lastNodeResult}
                  solvedPuzzles={game.solvedPuzzles}
                  activeAiTurn={game.activeAiTurn}
                  aiLoading={aiLoading}
                  aiError={aiError}
                  activeCompanionIds={game.activeCompanionIds}
                  shadows={game.shadows}
                  pendingShadowExtract={game.pendingShadowExtract}
                  onChoose={handleChooseStory}
                  onCombatAction={handleCombatAction}
                  onUseItem={handleUseItem}
                  onExtractShadow={handleExtractShadow}
                  onDismissShadowExtract={handleDismissShadowExtract}
                  onSubmitAiAction={handleSubmitAiAction}
                  onDismissAiTurn={() => {
                    setAiError(null);
                    setGame((prev) => ({ ...prev, activeAiTurn: null }));
                  }}
                />
              </FloatingWindow>
            ) : null}

            {activeMobileTab === 'status' ? (
              <FloatingWindow
                id="status"
                title="الحالة والإحصائيات"
                icon={<UserCheck className="w-4 h-4" />}
                x={0}
                y={0}
                z={10}
                widthClass="w-full"
                maxHeightClass="max-h-none"
                focused
                draggable={false}
                onFocus={() => {}}
                onMove={() => {}}
              >
                <StatusPanel
                  player={game.player}
                  derived={derived}
                  inventory={game.inventory}
                  unlockedTitleIds={game.unlockedTitleIds}
                  equippedTitleId={game.equippedTitleId}
                  onAllocateStat={handleAllocateStat}
                  onEquipTitle={handleEquipTitle}
                />
              </FloatingWindow>
            ) : null}

            {activeMobileTab === 'quests' ? (
              <FloatingWindow
                id="quests"
                title="المهام"
                icon={<ScrollText className="w-4 h-4" />}
                accent={hasActivePenalty ? 'danger' : 'blue'}
                x={0}
                y={0}
                z={10}
                widthClass="w-full"
                maxHeightClass="max-h-none"
                focused
                draggable={false}
                onFocus={() => {}}
                onMove={() => {}}
              >
                <QuestsPanel
                  quests={game.quests}
                  onAdvanceObjective={handleAdvanceQuestObjective}
                  onClaimReward={handleClaimQuest}
                  onGenerateBounty={handleGenerateBounty}
                />
              </FloatingWindow>
            ) : null}

            {activeMobileTab === 'skills' ? (
              <FloatingWindow
                id="skills"
                title="المهارات والمخزون"
                icon={<Sparkles className="w-4 h-4" />}
                x={0}
                y={0}
                z={10}
                widthClass="w-full"
                maxHeightClass="max-h-none"
                focused
                draggable={false}
                onFocus={() => {}}
                onMove={() => {}}
              >
                <SkillsInventoryPanel
                  skills={game.skills}
                  inventory={game.inventory}
                  playerLevel={game.player.level}
                  playerGold={game.player.gold}
                  playerShards={game.player.shards ?? 0}
                  hunterClassId={game.player.hunterClassId}
                  factions={game.factions}
                  shadows={game.shadows}
                  activeCompanionIds={game.activeCompanionIds}
                  pendingShadowExtract={game.pendingShadowExtract}
                  onUseItem={handleUseItem}
                  onEquipItem={handleEquipItem}
                  onSellItem={handleSellItem}
                  onAwakenClass={handleAwakenClass}
                  onUpgradeSkill={handleUpgradeSkill}
                  onExtractShadow={handleExtractShadow}
                  onToggleShadowActive={handleToggleShadowActive}
                  onUpgradeShadow={handleUpgradeShadow}
                />
              </FloatingWindow>
            ) : null}

            {activeMobileTab === 'log' ? (
              <FloatingWindow
                id="log"
                title="سجل النظام"
                icon={<Activity className="w-4 h-4" />}
                x={0}
                y={0}
                z={10}
                widthClass="w-full"
                maxHeightClass="max-h-none"
                focused
                draggable={false}
                onFocus={() => {}}
                onMove={() => {}}
              >
                <SystemLogPanel log={game.log} />
              </FloatingWindow>
            ) : null}

            {activeMobileTab === 'world' ? (
              <FloatingWindow
                id="world"
                title="العالم والشخصيات"
                icon={<Globe className="w-4 h-4" />}
                accent="gold"
                x={0}
                y={0}
                z={10}
                widthClass="w-full"
                maxHeightClass="max-h-none"
                focused
                draggable={false}
                onFocus={() => {}}
                onMove={() => {}}
              >
                <WorldCharactersPanel
                  regions={game.regions}
                  characters={game.characters}
                  currentRegionId={game.currentRegionId}
                  worldHour={game.worldHour}
                  worldDay={game.worldDay}
                  worldWeather={game.worldWeather}
                  worldEvents={game.worldEvents}
                  solvedPuzzles={game.solvedPuzzles}
                  currentChapter={currentNode.chapter}
                  playerLevel={game.player.level}
                  playerGold={game.player.gold}
                  playerShards={game.player.shards ?? 0}
                  factions={game.factions}
                  inventory={game.inventory}
                  claimedLoyaltyIds={game.claimedLoyaltyIds}
                  defeatedBosses={game.defeatedBosses}
                  activeCompanionIds={game.activeCompanionIds}
                  onTravelRegion={handleTravelRegion}
                  onExploreRegion={handleExploreRegion}
                  onChallengeBoss={handleChallengeBoss}
                  onAdvancePulse={handleAdvanceWorldPulse}
                  onClaimEvent={handleClaimWorldEvent}
                  onQuickGreetNpc={handleQuickGreetNpc}
                  onOpenNpcChat={handleOpenNpcChat}
                  onToggleCompanion={handleToggleCompanion}
                  onClaimLoyalty={handleClaimLoyalty}
                  onPurchaseListing={handlePurchaseListing}
                  onUpgradeEquipment={handleUpgradeEquipment}
                  onSellItem={handleSellItem}
                  onOpenPuzzle={(id) => {
                    playSfx('click', game.muted);
                    setPendingChoiceAfterPuzzle(null);
                    setActivePuzzleId(id);
                  }}
                  onReplayCutscene={handleReplayCutscene}
                />
              </FloatingWindow>
            ) : null}
          </main>

          {/* Fixed Bottom Mobile Dock (keeps combined sticky height <= 15%) */}
          <nav
            aria-label="التنقل بين الشاشات"
            className="fixed bottom-0 inset-x-0 z-50 h-14 bg-[#060D1C]/96 border-t border-[#5CA8F8]/26 grid grid-cols-6"
          >
            {DOCK_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeMobileTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playSfx('click', game.muted);
                    setActiveMobileTab(id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
                    active ? 'text-[#7CC0FF] bg-[#102342]/80' : 'text-[#8DA5C4]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {/* Interactive Puzzle Modal */}
      {activePuzzleId ? (
        <PuzzleModal
          puzzleId={activePuzzleId}
          alreadySolved={game.solvedPuzzles.includes(activePuzzleId)}
          onTickSfx={() => playSfx('puzzleTick', game.muted)}
          onSolve={handleSolvePuzzle}
          onClose={handleClosePuzzle}
        />
      ) : null}

      {/* Live NPC Conversation Modal */}
      {activeChatNpc ? (
        <NpcChatModal
          character={activeChatNpc}
          region={game.regions.find((r) => r.id === activeChatNpc.locationRegionId)}
          messages={game.npcChats[activeChatNpc.id] ?? []}
          suggestions={npcChatSuggestions[activeChatNpc.id] ?? []}
          loading={npcChatLoading}
          error={npcChatError}
          loyaltyReady={activeChatLoyaltyReady}
          onClaimLoyalty={() => handleClaimLoyalty(activeChatNpc.id)}
          onQuickGreet={() => handleQuickGreetNpc(activeChatNpc.id)}
          onSendMessage={handleSendNpcChatMessage}
          onClose={() => {
            setNpcChatError(null);
            setActiveNpcChatId(null);
          }}
        />
      ) : null}

      {/* Chapter Cutscene Overlay */}
      {activeCutscene ? (
        <CutsceneOverlay
          cutscene={activeCutscene}
          onDismiss={() => setActiveCutscene(null)}
        />
      ) : null}

      {/* Cinematic Sequence Player */}
      {activeCinematic ? (
        <CinematicPlayer
          sequence={activeCinematic}
          muted={game.muted}
          onFinish={() => setActiveCinematic(null)}
        />
      ) : null}

      {/* Pause Modal */}
      {game.phase === 'paused' ? (
        <PauseModal
          onResume={() => setGame((prev) => ({ ...prev, phase: 'playing' }))}
          onResetLayout={handleResetLayout}
          onRestart={() => handleStartNew(game.player.name)}
          onReturnTitle={() => setGame((prev) => ({ ...prev, phase: 'title' }))}
        />
      ) : null}

      {/* Victory / Game Over Modal */}
      {(game.phase === 'victory' || game.phase === 'gameover') && game.runSummary ? (
        <OutcomeModal
          summary={game.runSummary}
          onReplay={() => handleStartNew(game.player.name)}
          onReturnTitle={() => setGame((prev) => ({ ...prev, phase: 'title' }))}
        />
      ) : null}
    </div>
  );
}
