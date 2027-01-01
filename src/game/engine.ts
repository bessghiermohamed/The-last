import {
  COMBAT_ENEMIES,
  INITIAL_CHARACTERS,
  INITIAL_INVENTORY,
  INITIAL_QUESTS,
  INITIAL_SKILLS,
  INITIAL_WORLD_REGIONS,
  ITEM_CATALOG,
  PUZZLE_CATALOG,
  STAT_META,
  STORY_NODES,
  WORLD_WEATHER_META,
} from './storyData';
import {
  CLASS_SKILLS,
  CRAFTED_ITEMS,
  FACTION_META,
  HUNTER_CLASSES,
  LOYALTY_REWARDS,
  REGION_EXPLORATION,
  REGIONAL_ENEMIES,
  SHOP_LISTINGS,
  applyDiscount,
} from './economyData';
import type {
  AiStoryTurn,
  CharacterId,
  ChoiceEffect,
  CombatState,
  DerivedStats,
  FactionId,
  GameState,
  HunterClassId,
  HunterRank,
  InventoryItem,
  LogEntry,
  NpcChatMessage,
  NpcChatReply,
  PlayerState,
  PuzzleId,
  Quest,
  QuestCategory,
  RunSummary,
  Skill,
  StatKey,
  Stats,
  StoryChoice,
  WorldEventEntry,
  WorldTimeOfDay,
  WorldWeather,
} from './types';

export const SAVE_STORAGE_KEY = 'nizam_al_sahwa_save_v1';
export const GAME_VERSION = 1;

const RANK_ORDER: HunterRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export function computeRankForLevel(level: number): HunterRank {
  if (level >= 10) return 'S';
  if (level >= 8) return 'A';
  if (level >= 6) return 'B';
  if (level >= 4) return 'C';
  if (level >= 2) return 'D';
  return 'E';
}

export function getXpRequiredForLevel(level: number): number {
  return Math.round(90 + (level - 1) * 65);
}

export function calculateDerivedStats(
  stats: Stats,
  inventory: InventoryItem[]
): DerivedStats {
  const effective: Stats = { ...stats };
  let weaponBonus = 0;
  let armorBonus = 0;

  for (const item of inventory) {
    if (!item.equipped) continue;
    const upg = Math.max(0, item.upgradeLevel ?? 0);
    weaponBonus += (item.attackBonus ?? 0) + (item.attackBonus ? upg * 3 : 0);
    armorBonus += (item.defenseBonus ?? 0) + (item.defenseBonus ? upg * 2 : 0);
    if (item.category === 'relic' && upg > 0) {
      effective.int += upg;
    }
    if (item.statBonus) {
      for (const key of Object.keys(item.statBonus) as StatKey[]) {
        effective[key] += item.statBonus[key] ?? 0;
      }
    }
  }

  return {
    maxHp: 85 + effective.vit * 9 + effective.wil * 2,
    maxMp: 35 + effective.int * 7 + effective.wil * 2,
    attack: 8 + Math.round(effective.str * 1.9 + effective.agi * 0.5) + weaponBonus,
    defense: 2 + Math.round(effective.vit * 0.9 + effective.wil * 0.35) + armorBonus,
    critChance: Math.min(55, 6 + effective.per * 2 + Math.round(effective.agi * 0.6)),
    evasion: Math.min(40, 4 + effective.agi * 1.8),
  };
}

export function getEffectiveStats(stats: Stats, inventory: InventoryItem[]): Stats {
  const effective: Stats = { ...stats };
  for (const item of inventory) {
    if (!item.equipped || !item.statBonus) continue;
    for (const key of Object.keys(item.statBonus) as StatKey[]) {
      effective[key] += item.statBonus[key] ?? 0;
    }
  }
  return effective;
}

export function calculateStatCheckChance(
  effectiveStatValue: number,
  difficulty: number
): number {
  const raw = 55 + (effectiveStatValue - difficulty) * 14;
  return Math.max(15, Math.min(98, Math.round(raw)));
}

function formatNowTime(seedIndex: number): string {
  const mins = (seedIndex * 3) % 60;
  const hrs = 21 + Math.floor((seedIndex * 3) / 60) % 3;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function pushLog(
  state: GameState,
  category: LogEntry['category'],
  text: string,
  tone: LogEntry['tone'] = 'info'
): GameState {
  const id = state.nextId;
  const entry: LogEntry = {
    id,
    timestamp: formatNowTime(state.log.length + 1),
    category,
    text,
    tone,
  };
  return {
    ...state,
    nextId: id + 1,
    log: [entry, ...state.log].slice(0, 60),
  };
}

export function pushToast(
  state: GameState,
  title: string,
  message: string,
  tone: 'info' | 'gold' | 'danger' | 'success' = 'info'
): GameState {
  const id = state.nextId;
  return {
    ...state,
    nextId: id + 1,
    toasts: [...state.toasts.slice(-2), { id, title, message, tone }],
  };
}

export function dismissToast(state: GameState, toastId: number): GameState {
  return {
    ...state,
    toasts: state.toasts.filter((t) => t.id !== toastId),
  };
}

export function createInitialGameState(playerName = 'طارق'): GameState {
  const cleanName = playerName.trim() || 'طارق';
  const baseStats: Stats = {
    str: 10,
    agi: 10,
    vit: 10,
    int: 9,
    per: 11,
    wil: 10,
  };
  const inventory = INITIAL_INVENTORY.map((i) => ({ ...i }));
  const derived = calculateDerivedStats(baseStats, inventory);

  const player: PlayerState = {
    name: cleanName,
    level: 1,
    xp: 0,
    xpToNext: getXpRequiredForLevel(1),
    rank: 'E',
    jobClass: 'غير مصنّف',
    title: 'مرشح الصحوة',
    hp: derived.maxHp,
    ghostHp: derived.maxHp,
    mp: derived.maxMp,
    gold: 60,
    shards: 12,
    hunterClassId: 'none',
    unspentPoints: 3,
    stats: baseStats,
    dayCycle: 1,
    dailyPenaltyRisk: false,
    decisionsCount: 0,
    combatsWon: 0,
    totalDamageDealt: 0,
    questsClaimed: 0,
    hiddenQuestsFound: 0,
    flags: [],
    visitedNodes: ['prologue'],
  };

  return {
    version: GAME_VERSION,
    phase: 'title',
    player,
    currentNodeId: 'prologue',
    lastNodeResult: null,
    quests: INITIAL_QUESTS.map((q) => ({
      ...q,
      objectives: q.objectives.map((o) => ({ ...o })),
      reward: { ...q.reward },
    })),
    skills: [
      ...INITIAL_SKILLS.map((s) => ({ ...s, level: 1 })),
      ...CLASS_SKILLS.map((s) => ({ ...s, level: s.level ?? 1 })),
    ],
    inventory,
    characters: INITIAL_CHARACTERS.map((c) => ({ ...c })),
    regions: INITIAL_WORLD_REGIONS.map((r) => ({ ...r })),
    currentRegionId: 'metro_rift',
    exploreSceneOverride: null,
    worldHour: 20,
    worldDay: 1,
    worldWeather: 'blue_rain',
    worldEvents: [
      {
        id: 101,
        timeLabel: '20:00',
        regionId: 'crimson_market',
        characterId: 'karim',
        category: 'trade',
        text: 'أعلن كريم عن مزاد مسائي لشظايا الصدع في سوق الشظايا القرمزي.',
        rewardGold: 25,
        rewardXp: 15,
        claimed: false,
      },
      {
        id: 102,
        timeLabel: '20:10',
        regionId: 'hunter_academy',
        characterId: 'salma',
        category: 'rumor',
        text: 'تترجم سلمى نقشاً جديداً يربط بين معبد الصمت وقلاع الشمال.',
        rewardXp: 20,
        claimed: false,
      },
      {
        id: 103,
        timeLabel: '20:15',
        regionId: 'guild_gate',
        characterId: 'lian',
        category: 'movement',
        text: 'رفعت المشرفة ليان جاهزية ساحة البوابة الرمادية مع بدء المطر الأزرق.',
      },
      {
        id: 104,
        timeLabel: '20:20',
        regionId: 'frost_peaks',
        characterId: 'layla',
        category: 'discovery',
        text: 'رصدت ليلى وميضاً ياقوتياً على جسر قمم الجليد المتصدّعة.',
        rewardGold: 30,
        rewardXp: 25,
        claimed: false,
      },
    ],
    factions: { guild: 18, market: 18, academy: 15, wardens: 15 },
    claimedLoyaltyIds: [],
    defeatedBosses: [],
    npcChats: {},
    npcTalkedCount: 0,
    solvedPuzzles: [],
    seenCutscenes: [],
    activeAiTurn: null,
    aiHistory: [],
    combat: null,
    log: [
      {
        id: 1,
        timestamp: '21:00',
        category: 'system',
        text: `تم رصد المرشح «${cleanName}». تم فتح نوافذ النظام الأولية.`,
        tone: 'info',
      },
      {
        id: 2,
        timestamp: '21:01',
        category: 'quest',
        text: 'تفعيل المهمة الرئيسية: الهروب من محطة الصدع.',
        tone: 'gold',
      },
    ],
    toasts: [],
    nextId: 200,
    runSummary: null,
    muted: false,
    ambientOn: false,
    narrationOn: false,
  };
}

export function grantXpAndHandleLevelUp(state: GameState, amount: number): GameState {
  if (amount <= 0) return state;
  let { level, xp, xpToNext, unspentPoints, rank } = state.player;
  const oldRank = rank;
  xp += amount;
  let levelsGained = 0;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    levelsGained += 1;
    unspentPoints += 3;
    xpToNext = getXpRequiredForLevel(level);
  }

  rank = computeRankForLevel(level);
  const derived = calculateDerivedStats(state.player.stats, state.inventory);

  let nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      level,
      xp,
      xpToNext,
      unspentPoints,
      rank,
      hp: levelsGained > 0 ? derived.maxHp : state.player.hp,
      ghostHp: levelsGained > 0 ? derived.maxHp : state.player.ghostHp,
      mp: levelsGained > 0 ? derived.maxMp : state.player.mp,
    },
  };

  if (levelsGained > 0) {
    nextState = pushLog(
      nextState,
      'system',
      `ارتقيت إلى المستوى ${level}! حصلت على ${levelsGained * 3} نقاط إحصائيات واستعدت حيويتك.`,
      'gold'
    );
    nextState = pushToast(
      nextState,
      `ارتقاء مستوى · Lv.${level}`,
      `لديك +${levelsGained * 3} نقاط متاحة للتوزيع في نافذة الحالة.`,
      'gold'
    );
    nextState = syncUnlockedRegionsByLevel(nextState);
  }

  if (RANK_ORDER.indexOf(rank) > RANK_ORDER.indexOf(oldRank)) {
    nextState = pushLog(
      nextState,
      'system',
      `ترقية تصنيف الصياد: ${oldRank} ← ${rank}`,
      'gold'
    );
    nextState = pushToast(
      nextState,
      'ترقية الرتبة',
      `ارتفع تصنيفك الرسمي إلى الرتبة ${rank}!`,
      'gold'
    );
  }

  return nextState;
}

export function allocateStatPoint(state: GameState, stat: StatKey): GameState {
  if (state.player.unspentPoints <= 0) return state;
  const oldDerived = calculateDerivedStats(state.player.stats, state.inventory);
  const newStats: Stats = {
    ...state.player.stats,
    [stat]: state.player.stats[stat] + 1,
  };
  const newDerived = calculateDerivedStats(newStats, state.inventory);
  const hpGain = Math.max(0, newDerived.maxHp - oldDerived.maxHp);
  const mpGain = Math.max(0, newDerived.maxMp - oldDerived.maxMp);

  const nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      unspentPoints: state.player.unspentPoints - 1,
      stats: newStats,
      hp: Math.min(newDerived.maxHp, state.player.hp + hpGain),
      ghostHp: Math.min(newDerived.maxHp, state.player.ghostHp + hpGain),
      mp: Math.min(newDerived.maxMp, state.player.mp + mpGain),
    },
  };

  return pushLog(
    nextState,
    'system',
    `رفع إحصائية ${STAT_META[stat].label} إلى ${newStats[stat]}.`,
    'info'
  );
}

export function addItemToInventory(state: GameState, itemId: string, count = 1): GameState {
  const template = ITEM_CATALOG[itemId] ?? CRAFTED_ITEMS[itemId];
  if (!template) return state;
  const existing = state.inventory.find((i) => i.id === itemId);
  let inventory: InventoryItem[];
  if (existing) {
    inventory = state.inventory.map((i) =>
      i.id === itemId ? { ...i, quantity: i.quantity + count } : i
    );
  } else {
    inventory = [...state.inventory, { ...template, quantity: count, equipped: false }];
  }
  return pushLog(
    { ...state, inventory },
    'system',
    `تم الحصول على عنصر: ${template.name}${count > 1 ? ` ×${count}` : ''}.`,
    'success'
  );
}

export function unlockSkill(state: GameState, skillId: string): GameState {
  const target = state.skills.find((s) => s.id === skillId);
  if (!target || target.unlocked) return state;
  const skills: Skill[] = state.skills.map((s) =>
    s.id === skillId ? { ...s, unlocked: true } : s
  );
  let nextState: GameState = { ...state, skills };
  nextState = pushLog(nextState, 'system', `تم فتح مهارة جديدة: ${target.name}.`, 'gold');
  nextState = pushToast(nextState, 'مهارة جديدة', `تعلّمت «${target.name}»!`, 'gold');
  return nextState;
}

export function equipItem(state: GameState, itemId: string): GameState {
  const target = state.inventory.find((i) => i.id === itemId);
  if (!target || (target.category !== 'weapon' && target.category !== 'armor' && target.category !== 'relic')) {
    return state;
  }

  const inventory = state.inventory.map((item) => {
    if (item.category !== target.category) return item;
    if (item.id === itemId) {
      return { ...item, equipped: !item.equipped };
    }
    return { ...item, equipped: false };
  });

  const derived = calculateDerivedStats(state.player.stats, inventory);
  const nowEquipped = inventory.find((i) => i.id === itemId)?.equipped;

  const nextState: GameState = {
    ...state,
    inventory,
    player: {
      ...state.player,
      hp: Math.min(derived.maxHp, state.player.hp),
      ghostHp: Math.min(derived.maxHp, state.player.ghostHp),
      mp: Math.min(derived.maxMp, state.player.mp),
    },
  };

  return pushLog(
    nextState,
    'system',
    `${nowEquipped ? 'تم تجهيز' : 'تم إلغاء تجهيز'}: ${target.name}.`,
    'info'
  );
}

export function useConsumableItem(state: GameState, itemId: string): GameState {
  const target = state.inventory.find((i) => i.id === itemId);
  if (!target || target.category !== 'consumable' || target.quantity <= 0) return state;

  const derived = calculateDerivedStats(state.player.stats, state.inventory);
  const newHp = Math.min(derived.maxHp, state.player.hp + (target.hpRestore ?? 0));
  const newMp = Math.min(derived.maxMp, state.player.mp + (target.mpRestore ?? 0));
  const hpHealed = newHp - state.player.hp;
  const mpHealed = newMp - state.player.mp;

  const inventory = state.inventory
    .map((item) =>
      item.id === itemId ? { ...item, quantity: item.quantity - 1 } : item
    )
    .filter((item) => item.quantity > 0);

  let nextState: GameState = {
    ...state,
    inventory,
    player: {
      ...state.player,
      hp: newHp,
      ghostHp: newHp,
      mp: newMp,
    },
  };

  const parts: string[] = [];
  if (hpHealed > 0) parts.push(`+${hpHealed} صحة`);
  if (mpHealed > 0) parts.push(`+${mpHealed} طاقة`);

  if (nextState.combat) {
    nextState = {
      ...nextState,
      combat: {
        ...nextState.combat,
        lastFeedback: `استخدمت ${target.name} (${parts.join(' · ') || 'طاقة كاملة'}).`,
        floatingPop: {
          id: nextState.nextId,
          text: parts[0] || 'مفعّل',
          tone: 'heal',
        },
      },
      nextId: nextState.nextId + 1,
    };
  }

  nextState = pushLog(
    nextState,
    'system',
    `استخدمت ${target.name}${parts.length ? ` (${parts.join(' · ')})` : ''}.`,
    'success'
  );

  return nextState;
}

export function filterQuestsByCategory(
  quests: Quest[],
  category: QuestCategory | 'all'
): Quest[] {
  const visible = quests.filter((q) => {
    if (q.category === 'hidden' && q.status === 'locked') return true; // shown as mystery entry
    if (q.category === 'penalty' && q.status === 'locked') return false;
    return true;
  });
  if (category === 'all') return visible;
  return visible.filter((q) => q.category === category);
}

export function unlockQuest(state: GameState, questId: string): GameState {
  const quest = state.quests.find((q) => q.id === questId);
  if (!quest || quest.status !== 'locked') return state;

  const isHidden = quest.category === 'hidden';
  const isPenalty = quest.category === 'penalty';

  const quests = state.quests.map((q) =>
    q.id === questId ? { ...q, status: 'active' as const } : q
  );

  let nextState: GameState = {
    ...state,
    quests,
    player: {
      ...state.player,
      hiddenQuestsFound: state.player.hiddenQuestsFound + (isHidden ? 1 : 0),
      dailyPenaltyRisk: isPenalty ? true : state.player.dailyPenaltyRisk,
    },
  };

  nextState = pushLog(
    nextState,
    'quest',
    `تم فتح مهمة ${isHidden ? 'مخفية' : isPenalty ? 'عقوبة' : 'جديدة'}: ${quest.title}.`,
    isPenalty ? 'danger' : isHidden ? 'gold' : 'info'
  );

  if (isHidden || isPenalty) {
    nextState = pushToast(
      nextState,
      isHidden ? 'مهمة مخفية!' : 'تحذير: مهمة عقوبة',
      quest.title,
      isPenalty ? 'danger' : 'gold'
    );
  }

  return nextState;
}

export function advanceQuestObjective(
  state: GameState,
  questId: string,
  objectiveId?: string,
  delta = 1
): GameState {
  const targetQuest = state.quests.find((q) => q.id === questId);
  if (!targetQuest || (targetQuest.status !== 'active' && targetQuest.status !== 'locked')) {
    return state;
  }

  let becameCompleted = false;
  const quests = state.quests.map((q) => {
    if (q.id !== questId) return q;
    const objectives = q.objectives.map((o, idx) => {
      const shouldUpdate = objectiveId ? o.id === objectiveId : idx === 0 && o.current < o.target;
      if (!shouldUpdate) return o;
      return { ...o, current: Math.min(o.target, o.current + delta) };
    });
    const allDone = objectives.every((o) => o.current >= o.target);
    if (allDone && q.status !== 'completed' && q.status !== 'claimed') {
      becameCompleted = true;
    }
    return {
      ...q,
      objectives,
      status: allDone ? ('completed' as const) : ('active' as const),
    };
  });

  let nextState: GameState = { ...state, quests };
  if (becameCompleted) {
    nextState = pushLog(
      nextState,
      'quest',
      `اكتملت المهمة «${targetQuest.title}» — جاهزة لاستلام المكافأة!`,
      'success'
    );
    nextState = pushToast(
      nextState,
      'مهمة مكتملة',
      `${targetQuest.title} · استلم المكافأة من نافذة المهام.`,
      'success'
    );
  }
  return nextState;
}

export function claimQuestReward(state: GameState, questId: string): GameState {
  const quest = state.quests.find((q) => q.id === questId);
  if (!quest || quest.status !== 'completed') return state;

  const isDaily = quest.category === 'daily';
  const isPenalty = quest.category === 'penalty';

  const quests = state.quests.map((q) => {
    if (q.id !== questId) return q;
    if (q.repeatable) {
      return {
        ...q,
        status: 'claimed' as const,
        timesCompleted: (q.timesCompleted ?? 0) + 1,
      };
    }
    return { ...q, status: 'claimed' as const };
  });

  let nextState: GameState = {
    ...state,
    quests,
    player: {
      ...state.player,
      gold: state.player.gold + quest.reward.gold,
      unspentPoints: state.player.unspentPoints + (quest.reward.statPoints ?? 0),
      questsClaimed: state.player.questsClaimed + 1,
      title: quest.reward.title ?? state.player.title,
      dailyPenaltyRisk: isPenalty ? false : state.player.dailyPenaltyRisk,
      stats: quest.reward.statBonus
        ? {
            str: state.player.stats.str + (quest.reward.statBonus.str ?? 0),
            agi: state.player.stats.agi + (quest.reward.statBonus.agi ?? 0),
            vit: state.player.stats.vit + (quest.reward.statBonus.vit ?? 0),
            int: state.player.stats.int + (quest.reward.statBonus.int ?? 0),
            per: state.player.stats.per + (quest.reward.statBonus.per ?? 0),
            wil: state.player.stats.wil + (quest.reward.statBonus.wil ?? 0),
          }
        : state.player.stats,
    },
  };

  if (quest.reward.itemId) {
    nextState = addItemToInventory(nextState, quest.reward.itemId, 1);
  }
  if (quest.reward.skillId) {
    nextState = unlockSkill(nextState, quest.reward.skillId);
  }
  nextState = grantXpAndHandleLevelUp(nextState, quest.reward.xp);

  const rewardBits = [`+${quest.reward.xp} خبرة`, `+${quest.reward.gold} ذهب`];
  if (quest.reward.statPoints) rewardBits.push(`+${quest.reward.statPoints} نقاط`);

  nextState = pushLog(
    nextState,
    'quest',
    `استلمت مكافأة «${quest.title}»: ${rewardBits.join(' · ')}.`,
    'gold'
  );
  nextState = pushToast(
    nextState,
    isDaily ? 'مكافأة يومية' : 'استلام مكافأة',
    `${quest.title} (${rewardBits.join(' · ')})`,
    'success'
  );
  return nextState;
}

export function resetDailyQuests(state: GameState): GameState {
  const quests = state.quests.map((q) => {
    if (q.category !== 'daily') return q;
    return {
      ...q,
      status: 'active' as const,
      objectives: q.objectives.map((o) => ({ ...o, current: 0 })),
    };
  });
  return {
    ...state,
    quests,
    player: {
      ...state.player,
      dayCycle: state.player.dayCycle + 1,
    },
  };
}

export function applyEffect(state: GameState, effect?: ChoiceEffect): GameState {
  if (!effect) return state;
  let nextState = state;
  const derived = calculateDerivedStats(nextState.player.stats, nextState.inventory);

  if (effect.statBonus) {
    const updatedStats: Stats = {
      str: nextState.player.stats.str + (effect.statBonus.str ?? 0),
      agi: nextState.player.stats.agi + (effect.statBonus.agi ?? 0),
      vit: nextState.player.stats.vit + (effect.statBonus.vit ?? 0),
      int: nextState.player.stats.int + (effect.statBonus.int ?? 0),
      per: nextState.player.stats.per + (effect.statBonus.per ?? 0),
      wil: nextState.player.stats.wil + (effect.statBonus.wil ?? 0),
    };
    nextState = {
      ...nextState,
      player: { ...nextState.player, stats: updatedStats },
    };
  }

  if (effect.gold) {
    nextState = {
      ...nextState,
      player: {
        ...nextState.player,
        gold: Math.max(0, nextState.player.gold + effect.gold),
      },
    };
  }

  if (effect.statPoints) {
    nextState = {
      ...nextState,
      player: {
        ...nextState.player,
        unspentPoints: nextState.player.unspentPoints + effect.statPoints,
      },
    };
  }

  if (effect.hpDelta) {
    const updatedDerived = calculateDerivedStats(nextState.player.stats, nextState.inventory);
    const newHp = Math.max(0, Math.min(updatedDerived.maxHp, nextState.player.hp + effect.hpDelta));
    nextState = {
      ...nextState,
      player: {
        ...nextState.player,
        hp: newHp,
        ghostHp: effect.hpDelta > 0 ? newHp : nextState.player.hp,
      },
    };
  }

  if (effect.mpDelta) {
    const newMp = Math.max(0, Math.min(derived.maxMp, nextState.player.mp + effect.mpDelta));
    nextState = {
      ...nextState,
      player: { ...nextState.player, mp: newMp },
    };
  }

  if (effect.setTitle) {
    nextState = {
      ...nextState,
      player: { ...nextState.player, title: effect.setTitle },
    };
  }

  if (effect.setJobClass) {
    nextState = {
      ...nextState,
      player: { ...nextState.player, jobClass: effect.setJobClass },
    };
  }

  if (effect.setFlag && !nextState.player.flags.includes(effect.setFlag)) {
    nextState = {
      ...nextState,
      player: { ...nextState.player, flags: [...nextState.player.flags, effect.setFlag] },
    };
  }

  if (effect.addItemId) {
    nextState = addItemToInventory(nextState, effect.addItemId, 1);
  }

  if (effect.unlockSkillId) {
    nextState = unlockSkill(nextState, effect.unlockSkillId);
  }

  if (effect.unlockQuestId) {
    nextState = unlockQuest(nextState, effect.unlockQuestId);
  }

  if (effect.advanceQuestId) {
    nextState = advanceQuestObjective(
      nextState,
      effect.advanceQuestId,
      effect.advanceObjectiveId,
      1
    );
  }

  if (effect.triggerPenalty) {
    nextState = unlockQuest(nextState, 'q_penalty_survival');
  }

  if (effect.meetCharacterId) {
    nextState = markCharacterMet(nextState, effect.meetCharacterId);
  }

  if (effect.affinityTargetId && effect.affinityDelta) {
    nextState = adjustCharacterAffinity(
      nextState,
      effect.affinityTargetId,
      effect.affinityDelta
    );
  }

  if (effect.unlockRegionId) {
    nextState = unlockWorldRegion(nextState, effect.unlockRegionId);
  }

  if (effect.xp) {
    nextState = grantXpAndHandleLevelUp(nextState, effect.xp);
  }

  if (effect.toastMessage) {
    nextState = pushToast(
      nextState,
      effect.toastTone === 'danger'
        ? 'تحذير النظام'
        : effect.toastTone === 'gold'
        ? 'حدث خاص'
        : 'إشعار النظام',
      effect.toastMessage,
      effect.toastTone ?? 'info'
    );
  }

  return nextState;
}

export function buildRunSummary(
  state: GameState,
  outcome: 'victory' | 'gameover',
  endingTitle: string,
  endingSubtitle: string
): RunSummary {
  const currentNode = STORY_NODES[state.currentNodeId];
  return {
    outcome,
    endingTitle,
    endingSubtitle,
    playerName: state.player.name,
    level: state.player.level,
    rank: state.player.rank,
    jobClass: state.player.jobClass,
    questsClaimed: state.player.questsClaimed,
    hiddenQuestsFound: state.player.hiddenQuestsFound,
    combatsWon: state.player.combatsWon,
    decisionsCount: state.player.decisionsCount,
    dayCycle: state.player.dayCycle,
    chapterReached: currentNode?.chapter ?? 1,
  };
}

export function startCombatEncounter(
  state: GameState,
  combatId: string,
  returnToExplore = false
): GameState {
  const template = COMBAT_ENEMIES[combatId] ?? REGIONAL_ENEMIES[combatId];
  if (!template) return state;

  const combat: CombatState = {
    templateId: template.id,
    name: template.name,
    rank: template.rank,
    title: template.title,
    maxHp: template.maxHp,
    hp: template.maxHp,
    ghostHp: template.maxHp,
    attack: template.attack,
    defense: template.defense,
    turn: 1,
    intentIndex: 0,
    currentIntent: template.intents[0],
    guarding: false,
    inspected: false,
    victoryNodeId: returnToExplore ? 'RETURN_EXPLORE' : template.victoryNodeId,
    lastFeedback: `بدأت المواجهة ضد ${template.name}. اقرأ نوايا الخصم قبل كل خطوة.`,
  };

  let nextState: GameState = { ...state, combat };
  nextState = pushLog(nextState, 'combat', `بدء القتال ضد: ${template.name} (الرتبة ${template.rank}).`, 'danger');
  return nextState;
}

export function chooseStoryOption(
  state: GameState,
  choice: StoryChoice,
  rollValue?: number
): GameState {
  if (state.phase !== 'playing' || state.combat) return state;
  if (choice.requireMp && state.player.mp < choice.requireMp) return state;
  if (choice.requireGold && state.player.gold < choice.requireGold) return state;
  if (choice.requireFlag && !state.player.flags.includes(choice.requireFlag)) return state;
  if (choice.requireItemId && !state.inventory.some((i) => i.id === choice.requireItemId)) {
    return state;
  }

  let nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      decisionsCount: state.player.decisionsCount + 1,
      mp: choice.requireMp ? state.player.mp - choice.requireMp : state.player.mp,
      gold: choice.requireGold ? state.player.gold - choice.requireGold : state.player.gold,
    },
    lastNodeResult: null,
  };

  nextState = pushLog(nextState, 'story', `اخترت: «${choice.label}»`, 'info');

  let targetNodeId = choice.nextNodeId;
  let passed = true;

  if (choice.check) {
    const effective = getEffectiveStats(nextState.player.stats, nextState.inventory);
    const chance = calculateStatCheckChance(effective[choice.check.stat], choice.check.difficulty);
    const roll = rollValue !== undefined ? rollValue : Math.floor(Math.random() * 100);
    passed = roll < chance;

    if (passed) {
      if (choice.check.successNodeId) targetNodeId = choice.check.successNodeId;
      nextState = applyEffect(nextState, choice.effect);
      nextState = {
        ...nextState,
        lastNodeResult: `نجح اختبار ${STAT_META[choice.check.stat].label} (احتمال ${chance}%).`,
      };
      nextState = pushLog(
        nextState,
        'system',
        `نجح اختبار ${STAT_META[choice.check.stat].label} (${chance}%).`,
        'success'
      );
    } else {
      if (choice.check.failNodeId) targetNodeId = choice.check.failNodeId;
      nextState = applyEffect(nextState, choice.check.failEffect);
      nextState = {
        ...nextState,
        lastNodeResult:
          choice.check.failText ?? `فشل اختبار ${STAT_META[choice.check.stat].label} (احتمال ${chance}%).`,
      };
      nextState = pushLog(
        nextState,
        'system',
        `فشل اختبار ${STAT_META[choice.check.stat].label} (${chance}%).`,
        'danger'
      );
    }
  } else {
    nextState = applyEffect(nextState, choice.effect);
  }

  // Check HP defeat from story trap/hazard
  if (nextState.player.hp <= 0) {
    return {
      ...nextState,
      phase: 'gameover',
      combat: null,
      runSummary: buildRunSummary(
        nextState,
        'gameover',
        'سقوط الصياد',
        'انطفأت نقاط الحيوية داخل الصدع قبل بلوغ النهاية.'
      ),
    };
  }

  // Start tactical combat if triggered
  if (choice.startCombatId && passed) {
    return startCombatEncounter(nextState, choice.startCombatId);
  }
  if (choice.startCombatId && !passed && choice.check) {
    return startCombatEncounter(nextState, choice.startCombatId);
  }

  const nextNode = STORY_NODES[targetNodeId];
  if (!nextNode) return nextState;

  // Daily cycle advance when entering a new chapter
  const prevChapter = STORY_NODES[state.currentNodeId]?.chapter ?? 1;
  if (nextNode.chapter > prevChapter) {
    nextState = resetDailyQuests(nextState);
  }

  nextState = {
    ...nextState,
    currentNodeId: targetNodeId,
    player: {
      ...nextState.player,
      visitedNodes: nextState.player.visitedNodes.includes(targetNodeId)
        ? nextState.player.visitedNodes
        : [...nextState.player.visitedNodes, targetNodeId],
    },
  };

  if (nextNode.onEnterEffect) {
    nextState = applyEffect(nextState, nextNode.onEnterEffect);
  }

  if (nextNode.isEnding) {
    nextState = {
      ...nextState,
      phase: 'victory',
      runSummary: buildRunSummary(
        nextState,
        'victory',
        nextNode.title,
        nextNode.endingSubtitle ?? 'اكتملت رحلة الصحوة.'
      ),
    };
    nextState = pushLog(nextState, 'system', `وصلت إلى النهاية: ${nextNode.title}.`, 'gold');
  }

  return nextState;
}

export type PlayerCombatAction =
  | { type: 'attack' }
  | { type: 'guard' }
  | { type: 'skill'; skillId: string };

export function executeCombatTurn(
  state: GameState,
  action: PlayerCombatAction,
  randomFactor = 0.5
): GameState {
  if (!state.combat || state.phase !== 'playing') return state;
  const combat = state.combat;
  const template = COMBAT_ENEMIES[combat.templateId] ?? REGIONAL_ENEMIES[combat.templateId];
  if (!template) return state;

  const derived = calculateDerivedStats(state.player.stats, state.inventory);
  const effectiveStats = getEffectiveStats(state.player.stats, state.inventory);
  const hasIronWill = state.skills.some((s) => s.id === 'iron_will' && s.unlocked);
  const hasBastion = state.skills.some((s) => s.id === 'iron_will_bastion' && s.unlocked);
  const hasAssassin = state.skills.some((s) => s.id === 'assassin_instinct' && s.unlocked);
  const hasManaRes = state.skills.some((s) => s.id === 'mana_resonance' && s.unlocked);

  let enemyHp = combat.hp;
  let enemyGhostHp = combat.hp;
  let playerHp = state.player.hp;
  let playerGhostHp = state.player.hp;
  let playerMp = state.player.mp;
  let guarding = false;
  let inspected = combat.inspected;
  let feedback = '';
  let popText = '';
  let popTone: 'damage' | 'crit' | 'heal' | 'block' = 'damage';
  let damageDealt = 0;
  let enemyFlash = combat.enemyFlash ?? 0;
  let playerHit = combat.playerHit ?? 0;

  const enemyDefNow = combat.currentIntent.type === 'guard' ? Math.round(combat.defense * 1.4) : combat.defense;

  if (action.type === 'attack') {
    const critThreshold = derived.critChance + (hasAssassin ? 12 : 0);
    const isCrit = randomFactor * 100 < critThreshold;
    const baseDmg = Math.max(6, derived.attack * (hasAssassin ? 1.1 : 1) - Math.round(enemyDefNow * 0.55));
    const bonus = inspected ? 1.25 : 1;
    damageDealt = Math.round(baseDmg * bonus * (isCrit ? 1.6 : 1));
    enemyHp = Math.max(0, enemyHp - damageDealt);
    playerMp = Math.min(derived.maxMp, playerMp + 6);
    enemyFlash += 1;
    popText = isCrit ? `حرجة! -${damageDealt}` : `-${damageDealt}`;
    popTone = isCrit ? 'crit' : 'damage';
    feedback = isCrit
      ? `ضربة حرجة متقنة ألحقت ${damageDealt} ضرراً واستعادت +6 طاقة.`
      : `ألحقت ${damageDealt} ضرراً بالخصم واستعدت +6 طاقة.`;
  } else if (action.type === 'guard') {
    guarding = true;
    playerMp = Math.min(derived.maxMp, playerMp + 12);
    popText = 'دفاع محكم';
    popTone = 'block';
    feedback = 'اتخذت وضعية دفاعية تخفّف الضربة القادمة بنسبة 55% وتستعيد +12 طاقة.';
  } else if (action.type === 'skill') {
    const skill = state.skills.find((s) => s.id === action.skillId && s.unlocked);
    const actualMpCost = skill ? (hasManaRes ? Math.max(4, Math.round(skill.mpCost * 0.8)) : skill.mpCost) : 0;
    if (!skill || playerMp < actualMpCost) {
      return state;
    }
    playerMp -= actualMpCost;
    const skillLvBoost = 1 + (Math.max(1, skill.level ?? 1) - 1) * 0.22;

    if (skill.effectType === 'heal') {
      const healAmount = Math.round((36 + effectiveStats.int * 2.2) * skillLvBoost * (hasManaRes ? 1.25 : 1));
      playerHp = Math.min(derived.maxHp, playerHp + healAmount);
      playerGhostHp = playerHp;
      guarding = true;
      popText = `+${healAmount} صحة`;
      popTone = 'heal';
      feedback = `استخدمت «${skill.name}»: استعدت ${healAmount} صحة ورفعت دفاعك.`;
    } else if (skill.effectType === 'insight') {
      inspected = true;
      popText = 'كشف نقطة الضعف';
      popTone = 'crit';
      feedback = `عين القارئ حللت الخصم: ${template.weaknessHint} (+25% ضرر قادم).`;
    } else {
      const pierceFactor = skill.effectType === 'pierce' ? 0.25 : 0.45;
      const baseDmg = Math.max(10, derived.attack * skill.powerMultiplier * skillLvBoost - enemyDefNow * pierceFactor);
      const isCrit = randomFactor * 100 < derived.critChance + 15 + (hasAssassin ? 12 : 0);
      damageDealt = Math.round(baseDmg * (inspected ? 1.25 : 1) * (isCrit ? 1.45 : 1));
      enemyHp = Math.max(0, enemyHp - damageDealt);
      enemyFlash += 1;
      popText = `-${damageDealt}`;
      popTone = isCrit ? 'crit' : 'damage';
      feedback = `أطلقت «${skill.name}» وألحقت ${damageDealt} ضرراً مركزاً!`;
    }
  }

  let nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      totalDamageDealt: state.player.totalDamageDealt + damageDealt,
    },
  };

  // Victory check!
  if (enemyHp <= 0) {
    const shardReward =
      template.rank === 'A'
        ? 12
        : template.rank === 'B'
        ? 8
        : template.rank === 'C'
        ? 6
        : template.rank === 'D'
        ? 4
        : 3;
    const isExploreVictory =
      combat.victoryNodeId === 'RETURN_EXPLORE' || template.victoryNodeId === 'RETURN_EXPLORE';
    const defeatedBosses = nextState.defeatedBosses.includes(template.id)
      ? nextState.defeatedBosses
      : [...nextState.defeatedBosses, template.id];

    nextState = {
      ...nextState,
      combat: null,
      defeatedBosses,
      player: {
        ...nextState.player,
        hp: playerHp,
        ghostHp: playerHp,
        mp: playerMp,
        gold: nextState.player.gold + template.goldReward,
        shards: (nextState.player.shards ?? 0) + shardReward,
        unspentPoints: nextState.player.unspentPoints + template.statPointReward,
        combatsWon: nextState.player.combatsWon + 1,
      },
    };
    nextState = pushLog(
      nextState,
      'combat',
      `انتصرت على ${template.name}! (+${template.xpReward} خبرة · +${template.goldReward} ذهب · +${shardReward} شظايا)`,
      'gold'
    );
    if (template.itemDropId) {
      nextState = addItemToInventory(nextState, template.itemDropId, 1);
    }
    if (template.skillUnlockId) {
      nextState = unlockSkill(nextState, template.skillUnlockId);
    }
    nextState = grantXpAndHandleLevelUp(nextState, template.xpReward);

    if (isExploreVictory) {
      const exploreMeta = REGION_EXPLORATION[nextState.currentRegionId];
      if (exploreMeta) {
        nextState = adjustFactionReputation(nextState, exploreMeta.factionId, 10);
      }
      nextState = pushToast(
        nextState,
        'سقوط زعيم المنطقة!',
        `أسقطت ${template.name} وحصلت على +${shardReward} شظايا و+10 سمعة فصيل.`,
        'gold'
      );
      return nextState;
    }

    nextState = pushToast(
      nextState,
      'انتصار قتالي!',
      `أسقطت ${template.name} وحصلت على +${template.statPointReward} نقاط و+${shardReward} شظايا.`,
      'gold'
    );

    // Move to victory story node
    const victoryNode = STORY_NODES[combat.victoryNodeId];
    if (victoryNode) {
      nextState = {
        ...nextState,
        currentNodeId: victoryNode.id,
        lastNodeResult: `انتصرت على ${template.name} وتقدمت في القصة.`,
        player: {
          ...nextState.player,
          visitedNodes: nextState.player.visitedNodes.includes(victoryNode.id)
            ? nextState.player.visitedNodes
            : [...nextState.player.visitedNodes, victoryNode.id],
        },
      };
      if (victoryNode.onEnterEffect) {
        nextState = applyEffect(nextState, victoryNode.onEnterEffect);
      }
    }
    return nextState;
  }

  // Boss Phase 2 hint
  let bossPhaseTwo = combat.bossPhaseTwo;
  if (template.id === 'throne_warden' && !bossPhaseTwo && enemyHp <= combat.maxHp * 0.5) {
    bossPhaseTwo = true;
    feedback += ' | المرحلة الثانية: اشتعلت نوافذ الوكيل الرمادي بغضب!';
  }

  // Enemy turn execution based on telegraphed intent
  const intent = combat.currentIntent;
  if (intent.type === 'guard') {
    feedback += ` | ${template.name} تحصّن ورفع دفاعه مؤقتاً.`;
  } else {
    const dodged = !guarding && randomFactor * 100 < derived.evasion * 0.55;
    if (dodged) {
      feedback += ` | راوغت «${intent.label}» بخفة!`;
    } else {
      const shardWeaken =
        template.id === 'throne_warden' && state.inventory.some((i) => i.id === 'crown_shard')
          ? 0.85
          : 1;
      const willReduce = (hasIronWill ? 0.86 : 1) * (hasBastion ? 0.85 : 1);
      const rawEnemy = intent.damage * (bossPhaseTwo ? 1.15 : 1) * shardWeaken * willReduce;
      const mitigated = Math.max(4, Math.round(rawEnemy - derived.defense * 0.55));
      const finalEnemyDmg = guarding ? Math.max(2, Math.round(mitigated * 0.45)) : mitigated;
      playerHp = Math.max(0, playerHp - finalEnemyDmg);
      playerHit += 1;
      feedback += ` | تلقيت ${finalEnemyDmg} ضرراً من «${intent.label}».`;

      if (intent.type === 'drain') {
        const enemyHeal = Math.round(finalEnemyDmg * 0.45);
        enemyHp = Math.min(combat.maxHp, enemyHp + enemyHeal);
        feedback += ` واستعاد الخصم ${enemyHeal} صحة.`;
      }
    }
  }

  if (playerHp <= 0) {
    const defeatedState: GameState = {
      ...nextState,
      phase: 'gameover',
      combat: null,
      player: {
        ...nextState.player,
        hp: 0,
        ghostHp: playerGhostHp,
        mp: playerMp,
      },
      runSummary: buildRunSummary(
        nextState,
        'gameover',
        'سقوط الصياد',
        `تغلب عليك ${template.name} داخل الصدع. طوّر إحصائياتك وجرّب استراتيجية أخرى.`
      ),
    };
    return pushLog(defeatedState, 'combat', `سقطت أمام ${template.name}. انتهت الرحلة.`, 'danger');
  }

  const nextIntentIndex = (combat.intentIndex + 1) % template.intents.length;
  const nextIntent = template.intents[nextIntentIndex];

  nextState = {
    ...nextState,
    player: {
      ...nextState.player,
      hp: playerHp,
      ghostHp: playerGhostHp,
      mp: playerMp,
    },
    combat: {
      ...combat,
      hp: enemyHp,
      ghostHp: enemyGhostHp,
      turn: combat.turn + 1,
      intentIndex: nextIntentIndex,
      currentIntent: nextIntent,
      guarding,
      inspected,
      lastFeedback: feedback,
      floatingPop: { id: nextState.nextId, text: popText, tone: popTone },
      enemyFlash,
      playerHit,
      bossPhaseTwo,
    },
    nextId: nextState.nextId + 1,
  };

  return pushLog(nextState, 'combat', `جولة ${combat.turn}: ${feedback}`, damageDealt > 0 ? 'info' : 'danger');
}

export function markCharacterMet(state: GameState, characterId: CharacterId): GameState {
  const target = state.characters.find((c) => c.id === characterId);
  if (!target || target.met) return state;
  const characters = state.characters.map((c) =>
    c.id === characterId ? { ...c, met: true } : c
  );
  return pushLog(
    { ...state, characters },
    'story',
    `تعرّفت على شخصية جديدة: ${target.name} (${target.role}).`,
    'gold'
  );
}

export function adjustCharacterAffinity(
  state: GameState,
  characterId: CharacterId,
  delta: number
): GameState {
  if (delta === 0) return state;
  const target = state.characters.find((c) => c.id === characterId);
  if (!target) return state;
  const nextVal = Math.max(0, Math.min(100, target.affinity + delta));
  const characters = state.characters.map((c) =>
    c.id === characterId ? { ...c, met: true, affinity: nextVal } : c
  );
  return pushLog(
    { ...state, characters },
    'system',
    `${delta > 0 ? 'ارتفعت' : 'تراجعت'} ثقة ${target.name} (${delta > 0 ? `+${delta}` : delta} · ${nextVal}%).`,
    delta > 0 ? 'success' : 'danger'
  );
}

export function unlockWorldRegion(state: GameState, regionId: string): GameState {
  const target = state.regions.find((r) => r.id === regionId);
  if (!target) return state;
  const wasUnlocked = target.unlocked;
  const regions = state.regions.map((r) =>
    r.id === regionId ? { ...r, unlocked: true, visited: true } : r
  );
  if (wasUnlocked) return { ...state, regions };
  return pushLog(
    { ...state, regions },
    'system',
    `تم فتح منطقة جديدة في خريطة العالم: ${target.name}.`,
    'gold'
  );
}

export const TEMPLE_SEAL_SOLUTION = ['crown', 'sword', 'scale'] as const;
export const SYSTEM_CIPHER_SOLUTION = ['dot', 'diamond', 'triangle', 'crown'] as const;

export function checkTempleSealSolution(rings: readonly string[]): boolean {
  return (
    rings.length === 3 &&
    rings[0] === TEMPLE_SEAL_SOLUTION[0] &&
    rings[1] === TEMPLE_SEAL_SOLUTION[1] &&
    rings[2] === TEMPLE_SEAL_SOLUTION[2]
  );
}

export function checkSystemCipherSequence(entered: readonly string[]): 'progress' | 'solved' | 'wrong' {
  for (let i = 0; i < entered.length; i++) {
    if (entered[i] !== SYSTEM_CIPHER_SOLUTION[i]) {
      return 'wrong';
    }
  }
  return entered.length === SYSTEM_CIPHER_SOLUTION.length ? 'solved' : 'progress';
}

export function claimPuzzleReward(state: GameState, puzzleId: PuzzleId): GameState {
  if (state.solvedPuzzles.includes(puzzleId)) return state;
  const meta = PUZZLE_CATALOG[puzzleId];
  if (!meta) return state;

  let nextState: GameState = {
    ...state,
    solvedPuzzles: [...state.solvedPuzzles, puzzleId],
    player: {
      ...state.player,
      gold: state.player.gold + meta.reward.gold,
      unspentPoints: state.player.unspentPoints + (meta.reward.statPoints ?? 0),
      title: meta.reward.title ?? state.player.title,
      stats: meta.reward.statBonus
        ? {
            str: state.player.stats.str + (meta.reward.statBonus.str ?? 0),
            agi: state.player.stats.agi + (meta.reward.statBonus.agi ?? 0),
            vit: state.player.stats.vit + (meta.reward.statBonus.vit ?? 0),
            int: state.player.stats.int + (meta.reward.statBonus.int ?? 0),
            per: state.player.stats.per + (meta.reward.statBonus.per ?? 0),
            wil: state.player.stats.wil + (meta.reward.statBonus.wil ?? 0),
          }
        : state.player.stats,
    },
  };

  if (meta.reward.itemId) {
    nextState = addItemToInventory(nextState, meta.reward.itemId, 1);
  }
  if (meta.reward.skillId) {
    nextState = unlockSkill(nextState, meta.reward.skillId);
  }
  nextState = grantXpAndHandleLevelUp(nextState, meta.reward.xp);

  if (puzzleId === 'system_cipher') {
    nextState = unlockQuest(nextState, 'q_hidden_observer');
    nextState = advanceQuestObjective(nextState, 'q_hidden_observer', 'h_obs', 1);
  }
  if (puzzleId === 'temple_seal') {
    nextState = advanceQuestObjective(nextState, 'q_main_temple', 'obj_law', 1);
  }

  nextState = pushLog(
    nextState,
    'system',
    `حللت لغز «${meta.title}» (+${meta.reward.xp} خبرة · +${meta.reward.gold} ذهب).`,
    'gold'
  );
  nextState = pushToast(nextState, 'تم حل اللغز!', meta.title, 'gold');
  return nextState;
}

export function applyAiStoryTurn(
  state: GameState,
  playerAction: string,
  rawTurn: AiStoryTurn
): GameState {
  const safeTurn: AiStoryTurn = {
    ...rawTurn,
    playerAction,
    xpDelta: Math.max(0, Math.min(120, Math.round(rawTurn.xpDelta || 0))),
    goldDelta: Math.max(-40, Math.min(140, Math.round(rawTurn.goldDelta || 0))),
    hpDelta: Math.max(-28, Math.min(35, Math.round(rawTurn.hpDelta || 0))),
    mpDelta: Math.max(-20, Math.min(30, Math.round(rawTurn.mpDelta || 0))),
    affinityDelta: Math.max(-15, Math.min(20, Math.round(rawTurn.affinityDelta || 0))),
  };

  let nextState: GameState = {
    ...state,
    activeAiTurn: safeTurn,
    aiHistory: [safeTurn, ...state.aiHistory].slice(0, 12),
    player: {
      ...state.player,
      decisionsCount: state.player.decisionsCount + 1,
    },
  };

  const effect: ChoiceEffect = {
    xp: safeTurn.xpDelta,
    gold: safeTurn.goldDelta,
    hpDelta: safeTurn.hpDelta,
    mpDelta: safeTurn.mpDelta,
    statBonus: safeTurn.statBonusKey ? { [safeTurn.statBonusKey]: 1 } : undefined,
    meetCharacterId: safeTurn.characterId,
    affinityTargetId: safeTurn.affinityTargetId,
    affinityDelta: safeTurn.affinityDelta,
  };

  nextState = applyEffect(nextState, effect);
  nextState = pushLog(
    nextState,
    'story',
    `مشهد ذكي (${safeTurn.title}): اخترت «${playerAction}»`,
    'gold'
  );

  if (nextState.player.hp <= 0) {
    nextState = {
      ...nextState,
      phase: 'gameover',
      activeAiTurn: null,
      runSummary: buildRunSummary(
        nextState,
        'gameover',
        'سقوط الصياد',
        'انتهت حيويتك إثر مغامرة جريئة داخل الصدع.'
      ),
    };
  }

  return nextState;
}

export function getTimeOfDay(hour: number): WorldTimeOfDay {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 10) return 'dawn';
  if (h >= 10 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function formatWorldClock(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

const WEATHER_ORDER: WorldWeather[] = ['clear', 'blue_rain', 'charged_mist', 'shard_storm'];
const TIME_SLOT_INDEX: Record<WorldTimeOfDay, number> = {
  dawn: 0,
  day: 1,
  dusk: 2,
  night: 3,
};

const LIVING_RUMOR_POOL: Array<{
  regionId: string;
  characterId: CharacterId;
  category: WorldEventEntry['category'];
  text: string;
  rewardGold?: number;
  rewardXp?: number;
}> = [
  {
    regionId: 'crimson_market',
    characterId: 'rashid',
    category: 'trade',
    text: 'انهى راشد صقل دفعة نصال جديدة ويقدّم استشارة مجانية للصيادين الزائرين.',
    rewardXp: 25,
    rewardGold: 20,
  },
  {
    regionId: 'crimson_market',
    characterId: 'nadia',
    category: 'discovery',
    text: 'وزّعت ناديا عينات جرعات مصفاة من المطر الأزرق لرفع جاهزية السوق.',
    rewardXp: 20,
  },
  {
    regionId: 'hunter_academy',
    characterId: 'faris',
    category: 'rumor',
    text: 'افتتح فارس جولة تحدٍّ مفتوحة في ساحات الهولوغرام بالأكاديمية الشمالية.',
    rewardXp: 30,
  },
  {
    regionId: 'guild_gate',
    characterId: 'zayd',
    category: 'movement',
    text: 'عزز زيد الحاجز الأمامي عند البوابة الرمادية بعد رصد ارتعاشة خفيفة.',
    rewardGold: 25,
  },
  {
    regionId: 'frost_peaks',
    characterId: 'mira',
    category: 'discovery',
    text: 'سجّلت عدسة ميرا مساراً مختصراً آمناً نحو شظايا القمم المتصدعة.',
    rewardGold: 35,
    rewardXp: 25,
  },
  {
    regionId: 'sunken_harbor',
    characterId: 'youssef',
    category: 'rumor',
    text: 'أبلغ القبطان يوسف عن أضواء خافتة تحت مياه الميناء الغارقة عند منتصف الليل.',
    rewardXp: 30,
  },
  {
    regionId: 'double_dungeon',
    characterId: 'salma',
    category: 'discovery',
    text: 'عثرت سلمى على تعويذة متآكلة تكشف جزءاً من تاريخ المعبد المزدوج.',
    rewardXp: 35,
    rewardGold: 20,
  },
  {
    regionId: 'metro_rift',
    characterId: 'oracle',
    category: 'rumor',
    text: 'عاد طنين الزجاج إلى محطة الصدع السفلى وكأن النافذة تنتظر قارئاً جديداً.',
    rewardXp: 20,
  },
];

function syncUnlockedRegionsByLevel(state: GameState): GameState {
  let changed = false;
  const newlyUnlockedNames: string[] = [];
  const regions = state.regions.map((r) => {
    if (!r.unlocked && r.unlockLevel && state.player.level >= r.unlockLevel) {
      changed = true;
      newlyUnlockedNames.push(r.name);
      return { ...r, unlocked: true };
    }
    return r;
  });
  if (!changed) return state;
  let nextState: GameState = { ...state, regions };
  for (const name of newlyUnlockedNames) {
    nextState = pushLog(nextState, 'system', `تم فتح منطقة جديدة للاستكشاف: ${name}!`, 'gold');
    nextState = pushToast(nextState, 'منطقة جديدة مفتوحة', name, 'gold');
  }
  return nextState;
}

export function advanceWorldPulse(
  state: GameState,
  hoursToAdvance = 4,
  rng: () => number = Math.random
): GameState {
  const prevSlot = TIME_SLOT_INDEX[getTimeOfDay(state.worldHour)];
  const totalHours = state.worldHour + Math.max(1, Math.round(hoursToAdvance));
  const daysPassed = Math.floor(totalHours / 24);
  const nextHour = totalHours % 24;
  const nextDay = state.worldDay + daysPassed;
  const nextTimeOfDay = getTimeOfDay(nextHour);
  const nextSlot = TIME_SLOT_INDEX[nextTimeOfDay];
  const timeLabel = formatWorldClock(nextHour);

  // Rotate weather organically
  const nextWeather =
    rng() < 0.55
      ? WEATHER_ORDER[Math.floor(rng() * WEATHER_ORDER.length) % WEATHER_ORDER.length]
      : state.worldWeather;

  let nextId = state.nextId;
  const newEvents: WorldEventEntry[] = [];

  if (nextWeather !== state.worldWeather) {
    newEvents.push({
      id: nextId++,
      timeLabel,
      regionId: state.currentRegionId,
      category: 'weather',
      text: `تغيّر طقس العالم إلى «${WORLD_WEATHER_META[nextWeather].label}».`,
    });
  }

  // Move roaming NPCs according to their daily schedules when time slot changes
  const characters = state.characters.map((char) => {
    if (!char.isRoaming || !char.schedule || char.schedule.length < 4) return char;
    const nextRegionId = char.schedule[nextSlot];
    if (nextSlot !== prevSlot && nextRegionId && nextRegionId !== char.locationRegionId) {
      const regionName = state.regions.find((r) => r.id === nextRegionId)?.name ?? nextRegionId;
      if (newEvents.length < 3) {
        newEvents.push({
          id: nextId++,
          timeLabel,
          regionId: nextRegionId,
          characterId: char.id,
          category: 'movement',
          text: `انتقل ${char.name} إلى ${regionName}.`,
        });
      }
      return { ...char, locationRegionId: nextRegionId };
    }
    return char;
  });

  // Add one lively rumor / claimable discovery per pulse
  const pick = LIVING_RUMOR_POOL[Math.floor(rng() * LIVING_RUMOR_POOL.length) % LIVING_RUMOR_POOL.length];
  if (pick) {
    newEvents.unshift({
      id: nextId++,
      timeLabel,
      regionId: pick.regionId,
      characterId: pick.characterId,
      category: pick.category,
      text: pick.text,
      rewardGold: pick.rewardGold,
      rewardXp: pick.rewardXp,
      claimed: false,
    });
  }

  return {
    ...state,
    worldHour: nextHour,
    worldDay: nextDay,
    worldWeather: nextWeather,
    characters,
    worldEvents: [...newEvents, ...state.worldEvents].slice(0, 18),
    nextId,
  };
}

export function travelToRegion(
  state: GameState,
  regionId: string,
  rng: () => number = Math.random
): GameState {
  const target = state.regions.find((r) => r.id === regionId);
  if (!target || !target.unlocked) return state;

  const firstVisit = !target.visited;
  let nextState: GameState = {
    ...state,
    currentRegionId: target.id,
    exploreSceneOverride: target.scene,
    regions: state.regions.map((r) =>
      r.id === target.id ? { ...r, visited: true } : r
    ),
    characters: state.characters.map((c) =>
      c.locationRegionId === target.id ? { ...c, met: true } : c
    ),
  };

  nextState = advanceWorldPulse(nextState, 2, rng);

  if (firstVisit) {
    nextState = grantXpAndHandleLevelUp(nextState, 35);
    nextState = pushToast(
      nextState,
      `اكتشاف منطقة جديدة`,
      `${target.name} (+35 XP)`,
      'gold'
    );
    nextState = pushLog(
      nextState,
      'story',
      `وصلت لأول مرة إلى ${target.name} (${target.districtLabel}).`,
      'gold'
    );
  } else {
    nextState = pushLog(
      nextState,
      'story',
      `انتقلت إلى ${target.name}.`,
      'info'
    );
  }

  return nextState;
}

export function claimWorldEvent(state: GameState, eventId: number): GameState {
  const event = state.worldEvents.find((e) => e.id === eventId);
  if (!event || event.claimed || (!event.rewardGold && !event.rewardXp)) return state;

  let nextState: GameState = {
    ...state,
    worldEvents: state.worldEvents.map((e) =>
      e.id === eventId ? { ...e, claimed: true } : e
    ),
    player: {
      ...state.player,
      gold: state.player.gold + (event.rewardGold ?? 0),
    },
  };

  if (event.rewardXp) {
    nextState = grantXpAndHandleLevelUp(nextState, event.rewardXp);
  }

  const parts: string[] = [];
  if (event.rewardXp) parts.push(`+${event.rewardXp} XP`);
  if (event.rewardGold) parts.push(`+${event.rewardGold} G`);

  nextState = pushToast(
    nextState,
    'تحديث عالم حي',
    `استجبت للحدث (${parts.join(' · ')})`,
    'success'
  );
  return pushLog(nextState, 'system', `تابعت خبر العالم: «${event.text}» (${parts.join(' · ')})`, 'success');
}

export function greetNpcQuick(
  state: GameState,
  characterId: CharacterId,
  rng: () => number = Math.random
): GameState {
  const npc = state.characters.find((c) => c.id === characterId);
  if (!npc) return state;

  const line =
    npc.greetingLines[Math.floor(rng() * npc.greetingLines.length) % npc.greetingLines.length] ??
    npc.lastQuote;
  const timeLabel = formatWorldClock(state.worldHour);
  const existing = state.npcChats[characterId] ?? [];
  const nextId = state.nextId;

  const messages: NpcChatMessage[] = [
    ...existing,
    { id: nextId, sender: 'player' as const, text: `ألقيت التحية على ${npc.name}.`, timeLabel },
    { id: nextId + 1, sender: 'npc' as const, text: line, mood: npc.mood, timeLabel },
  ].slice(-24);

  const affinityGain = npc.met ? 3 : 6;
  const nextAffinity = Math.max(0, Math.min(100, npc.affinity + affinityGain));

  let nextState: GameState = {
    ...state,
    nextId: nextId + 2,
    npcTalkedCount: state.npcTalkedCount + 1,
    characters: state.characters.map((c) =>
      c.id === characterId
        ? { ...c, met: true, affinity: nextAffinity, lastQuote: line }
        : c
    ),
    npcChats: {
      ...state.npcChats,
      [characterId]: messages,
    },
  };

  nextState = grantXpAndHandleLevelUp(nextState, 12);
  nextState = pushLog(
    nextState,
    'story',
    `تحادثت مع ${npc.name}: «${line}» (+${affinityGain} مودة).`,
    'success'
  );
  return nextState;
}

export function applyNpcChatReply(
  state: GameState,
  characterId: CharacterId,
  playerMessage: string,
  rawReply: NpcChatReply
): GameState {
  const npc = state.characters.find((c) => c.id === characterId);
  if (!npc) return state;

  const safeAffinityDelta = Math.max(-10, Math.min(15, Math.round(rawReply.affinityDelta || 0)));
  const safeXp = Math.max(0, Math.min(35, Math.round(rawReply.xpDelta || 0)));
  const safeGold = Math.max(0, Math.min(40, Math.round(rawReply.goldDelta || 0)));
  const timeLabel = formatWorldClock(state.worldHour);
  const existing = state.npcChats[characterId] ?? [];
  const nextId = state.nextId;

  const messages: NpcChatMessage[] = [
    ...existing,
    { id: nextId, sender: 'player' as const, text: playerMessage, timeLabel },
    {
      id: nextId + 1,
      sender: 'npc' as const,
      text: rawReply.reply,
      mood: rawReply.mood || npc.mood,
      timeLabel,
    },
  ].slice(-24);

  let nextState: GameState = {
    ...state,
    nextId: nextId + 2,
    npcTalkedCount: state.npcTalkedCount + 1,
    characters: state.characters.map((c) =>
      c.id === characterId
        ? {
            ...c,
            met: true,
            mood: rawReply.mood || c.mood,
            lastQuote: rawReply.reply.slice(0, 120),
            affinity: Math.max(0, Math.min(100, c.affinity + safeAffinityDelta)),
          }
        : c
    ),
    npcChats: {
      ...state.npcChats,
      [characterId]: messages,
    },
    player: {
      ...state.player,
      gold: state.player.gold + safeGold,
    },
  };

  if (safeXp > 0) {
    nextState = grantXpAndHandleLevelUp(nextState, safeXp);
  }
  if (rawReply.hint) {
    nextState = {
      ...nextState,
      worldEvents: [
        {
          id: nextState.nextId,
          timeLabel,
          regionId: npc.locationRegionId,
          characterId,
          category: 'rumor' as const,
          text: `${npc.name}: ${rawReply.hint}`,
        },
        ...nextState.worldEvents,
      ].slice(0, 18),
      nextId: nextState.nextId + 1,
    };
  }

  return pushLog(
    nextState,
    'story',
    `حوار مباشر مع ${npc.name}${safeAffinityDelta !== 0 ? ` (${safeAffinityDelta > 0 ? `+${safeAffinityDelta}` : safeAffinityDelta} مودة)` : ''}.`,
    safeAffinityDelta >= 0 ? 'success' : 'danger'
  );
}

// === Living Economy, Factions, Loyalty, Exploration & Class Awakening ===

export interface CloudSaveSnapshot {
  playerName?: string;
  level?: number;
  xp?: number;
  rank?: HunterRank;
  jobClass?: string;
  hunterClassId?: HunterClassId;
  gold?: number;
  shards?: number;
  currentNodeId?: string;
  currentRegionId?: string;
  worldHour?: number;
  worldDay?: number;
  worldWeather?: WorldWeather;
  hp?: number;
  mp?: number;
  unspentPoints?: number;
  stats?: Partial<Stats>;
  factions?: Partial<Record<FactionId, number>>;
  inventory?: Array<{
    id: string;
    quantity: number;
    equipped?: boolean;
    upgradeLevel?: number;
  }>;
  unlockedSkills?: string[];
  solvedPuzzles?: string[];
  flags?: string[];
  claimedLoyaltyIds?: string[];
  defeatedBosses?: string[];
  affinities?: Record<string, number>;
  questStatuses?: Record<string, string>;
}

export function adjustFactionReputation(
  state: GameState,
  factionId: FactionId,
  delta: number
): GameState {
  if (delta === 0) return state;
  const current = state.factions[factionId] ?? 15;
  const nextVal = Math.max(0, Math.min(100, current + delta));
  const factions = { ...state.factions, [factionId]: nextVal };
  return pushLog(
    { ...state, factions },
    'system',
    `${delta > 0 ? 'ارتفعت' : 'تراجعت'} سمعة ${FACTION_META[factionId].shortLabel} (${delta > 0 ? `+${delta}` : delta} · ${nextVal}%).`,
    delta > 0 ? 'success' : 'danger'
  );
}

export function getItemSellPrice(item: InventoryItem): number {
  const rankBase: Record<HunterRank, number> = {
    E: 14,
    D: 24,
    C: 52,
    B: 95,
    A: 150,
    S: 230,
  };
  const upg = Math.max(0, item.upgradeLevel ?? 0);
  return rankBase[item.rank] + upg * 22;
}

export function getUpgradeCost(
  item: InventoryItem,
  wardensRep: number,
  academyRep: number
): { gold: number; shards: number } {
  const upg = Math.max(0, item.upgradeLevel ?? 0);
  const baseGold = 40 + upg * 32;
  const baseShards = 2 + upg * 2;
  return {
    gold: applyDiscount(baseGold, wardensRep),
    shards: applyDiscount(baseShards, academyRep),
  };
}

export function purchaseShopListing(state: GameState, listingId: string): GameState {
  const listing = SHOP_LISTINGS.find((l) => l.id === listingId);
  if (!listing) return state;

  const rep = state.factions[listing.factionId] ?? 0;
  if (listing.minReputation && rep < listing.minReputation) {
    return pushToast(
      state,
      'سمعة غير كافية',
      `يتطلب «${listing.name}» سمعة ${listing.minReputation}% لدى ${FACTION_META[listing.factionId].shortLabel}.`,
      'danger'
    );
  }

  const finalGold = applyDiscount(listing.goldCost, rep);
  const finalShards = listing.shardCost > 0 ? applyDiscount(listing.shardCost, state.factions.academy ?? 0) : 0;

  if (state.player.gold < finalGold || (state.player.shards ?? 0) < finalShards) {
    return pushToast(
      state,
      'موارد غير كافية',
      `تحتاج إلى ${finalGold} ذهب${finalShards > 0 ? ` و${finalShards} شظايا` : ''}.`,
      'danger'
    );
  }

  let nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      gold: state.player.gold - finalGold,
      shards: (state.player.shards ?? 0) - finalShards,
    },
  };

  nextState = addItemToInventory(nextState, listing.itemId, listing.quantity ?? 1);
  nextState = adjustFactionReputation(nextState, listing.factionId, listing.shardCost > 0 ? 4 : 2);
  nextState = pushToast(
    nextState,
    listing.station === 'rashid_forge'
      ? 'اكتملت الحدادة!'
      : listing.station === 'nadia_alchemy'
      ? 'تم تحضير الجرعة!'
      : 'تمت الصفقة بنجاح',
    `${listing.name} (-${finalGold} G${finalShards > 0 ? ` · -${finalShards} شظايا` : ''})`,
    'success'
  );
  return nextState;
}

export function sellInventoryItem(state: GameState, itemId: string): GameState {
  const target = state.inventory.find((i) => i.id === itemId);
  if (!target || target.equipped || target.quantity <= 0) return state;

  const unitPrice = getItemSellPrice(target);
  const inventory = state.inventory
    .map((item) => (item.id === itemId ? { ...item, quantity: item.quantity - 1 } : item))
    .filter((item) => item.quantity > 0);

  let nextState: GameState = {
    ...state,
    inventory,
    player: {
      ...state.player,
      gold: state.player.gold + unitPrice,
    },
  };
  nextState = adjustFactionReputation(nextState, 'market', 1);
  nextState = pushLog(nextState, 'system', `بعت «${target.name}» مقابل +${unitPrice} ذهب.`, 'gold');
  nextState = pushToast(nextState, 'بيع في السوق', `${target.name} (+${unitPrice} G)`, 'gold');
  return nextState;
}

export function upgradeEquipment(state: GameState, itemId: string): GameState {
  const target = state.inventory.find((i) => i.id === itemId);
  if (
    !target ||
    (target.category !== 'weapon' && target.category !== 'armor' && target.category !== 'relic')
  ) {
    return state;
  }
  const currentUpg = target.upgradeLevel ?? 0;
  if (currentUpg >= 5) return state;

  const cost = getUpgradeCost(target, state.factions.wardens ?? 0, state.factions.academy ?? 0);
  if (state.player.gold < cost.gold || (state.player.shards ?? 0) < cost.shards) {
    return pushToast(
      state,
      'موارد غير كافية للتطوير',
      `تحتاج ${cost.gold} ذهب و${cost.shards} شظايا لصقل ${target.name}.`,
      'danger'
    );
  }

  const nextUpg = currentUpg + 1;
  const inventory = state.inventory.map((i) =>
    i.id === itemId ? { ...i, upgradeLevel: nextUpg } : i
  );
  let nextState: GameState = {
    ...state,
    inventory,
    player: {
      ...state.player,
      gold: state.player.gold - cost.gold,
      shards: (state.player.shards ?? 0) - cost.shards,
    },
  };
  nextState = adjustFactionReputation(nextState, 'wardens', 3);
  nextState = pushLog(nextState, 'system', `تم تطوير «${target.name}» إلى +${nextUpg} على سندان راشد.`, 'gold');
  nextState = pushToast(nextState, `نجحت الحدادة · +${nextUpg}`, `${target.name} أصبح أقوى!`, 'gold');
  return nextState;
}

export function claimLoyaltyReward(state: GameState, characterId: CharacterId): GameState {
  if (state.claimedLoyaltyIds.includes(characterId)) return state;
  const def = LOYALTY_REWARDS.find((r) => r.characterId === characterId);
  const npc = state.characters.find((c) => c.id === characterId);
  if (!def || !npc || npc.affinity < def.threshold) return state;

  let nextState: GameState = {
    ...state,
    claimedLoyaltyIds: [...state.claimedLoyaltyIds, characterId],
    player: {
      ...state.player,
      gold: state.player.gold + def.gold,
      shards: (state.player.shards ?? 0) + def.shards,
      stats: def.statBonus
        ? {
            str: state.player.stats.str + (def.statBonus.str ?? 0),
            agi: state.player.stats.agi + (def.statBonus.agi ?? 0),
            vit: state.player.stats.vit + (def.statBonus.vit ?? 0),
            int: state.player.stats.int + (def.statBonus.int ?? 0),
            per: state.player.stats.per + (def.statBonus.per ?? 0),
            wil: state.player.stats.wil + (def.statBonus.wil ?? 0),
          }
        : state.player.stats,
    },
  };
  if (def.itemId) {
    nextState = addItemToInventory(nextState, def.itemId, 1);
  }
  nextState = adjustFactionReputation(nextState, def.factionId, def.factionBonus);
  nextState = grantXpAndHandleLevelUp(nextState, def.xp);
  nextState = pushLog(nextState, 'story', `مكافأة ولاء ${npc.name}: ${def.title}.`, 'gold');
  nextState = pushToast(nextState, `مكافأة ولاء · ${npc.name}`, def.title, 'gold');
  return nextState;
}

export function awakenHunterClass(
  state: GameState,
  classId: Exclude<HunterClassId, 'none'>
): GameState {
  if (state.player.hunterClassId !== 'none') return state;
  const def = HUNTER_CLASSES.find((c) => c.id === classId);
  if (!def) return state;
  if (state.player.level < def.requiredLevel) {
    return pushToast(
      state,
      'المستوى غير كافٍ',
      `تُفتح الصحوة عند المستوى ${def.requiredLevel}.`,
      'danger'
    );
  }
  if ((state.player.shards ?? 0) < def.shardCost) {
    return pushToast(
      state,
      'شظايا غير كافية',
      `يتطلب المسار ${def.shardCost} شظايا صدع.`,
      'danger'
    );
  }

  const nextStats: Stats = {
    str: state.player.stats.str + (def.statBonus.str ?? 0),
    agi: state.player.stats.agi + (def.statBonus.agi ?? 0),
    vit: state.player.stats.vit + (def.statBonus.vit ?? 0),
    int: state.player.stats.int + (def.statBonus.int ?? 0),
    per: state.player.stats.per + (def.statBonus.per ?? 0),
    wil: state.player.stats.wil + (def.statBonus.wil ?? 0),
  };
  const nextDerived = calculateDerivedStats(nextStats, state.inventory);

  let nextState: GameState = {
    ...state,
    player: {
      ...state.player,
      hunterClassId: def.id,
      jobClass: def.name,
      shards: (state.player.shards ?? 0) - def.shardCost,
      stats: nextStats,
      hp: nextDerived.maxHp,
      ghostHp: nextDerived.maxHp,
      mp: nextDerived.maxMp,
    },
  };
  nextState = unlockSkill(nextState, def.activeSkillId);
  nextState = unlockSkill(nextState, def.passiveSkillId);
  nextState = pushLog(nextState, 'system', `تم تفعيل صحوة الفئة: ${def.name}!`, 'gold');
  nextState = pushToast(nextState, 'صحوة الصياد!', `تخصّصت رسمياً في «${def.name}».`, 'gold');
  return nextState;
}

export function upgradeSkillLevel(state: GameState, skillId: string): GameState {
  const skill = state.skills.find((s) => s.id === skillId);
  if (!skill || !skill.unlocked) return state;
  const currentLv = skill.level ?? 1;
  if (currentLv >= 5) return state;

  const baseShards = 2 + currentLv * 2;
  const baseGold = 35 + currentLv * 25;
  const shardCost = applyDiscount(baseShards, state.factions.academy ?? 0);
  const goldCost = applyDiscount(baseGold, state.factions.guild ?? 0);

  if (state.player.gold < goldCost || (state.player.shards ?? 0) < shardCost) {
    return pushToast(
      state,
      'موارد غير كافية',
      `يتطلب تطوير «${skill.name}» ${goldCost} ذهب و${shardCost} شظايا.`,
      'danger'
    );
  }

  const nextLv = currentLv + 1;
  let nextState: GameState = {
    ...state,
    skills: state.skills.map((s) => (s.id === skillId ? { ...s, level: nextLv } : s)),
    player: {
      ...state.player,
      gold: state.player.gold - goldCost,
      shards: (state.player.shards ?? 0) - shardCost,
    },
  };
  nextState = pushLog(nextState, 'system', `ارتقت مهارة «${skill.name}» إلى المستوى ${nextLv}!`, 'gold');
  nextState = pushToast(nextState, `تطوير مهارة · Lv.${nextLv}`, skill.name, 'gold');
  return nextState;
}

export function exploreCurrentRegion(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  if (state.combat) return state;
  const region = state.regions.find((r) => r.id === state.currentRegionId);
  const exploreDef = REGION_EXPLORATION[state.currentRegionId];
  if (!region || !exploreDef) return state;

  const roll = rng();
  const wardenBonus = Math.floor((state.factions.wardens ?? 0) / 35);
  const academyBonusXp = Math.floor((state.factions.academy ?? 0) / 5);

  let nextState = advanceWorldPulse(state, 1, rng);

  if (roll < 0.25) {
    const enemyId = exploreDef.encounterEnemyIds[0];
    if (enemyId && (COMBAT_ENEMIES[enemyId] || REGIONAL_ENEMIES[enemyId])) {
      nextState = pushToast(
        nextState,
        'كمين أثناء الاستكشاف!',
        `اعترضك ${exploreDef.bossName} في ${region.name}.`,
        'danger'
      );
      return startCombatEncounter(nextState, enemyId, true);
    }
  }

  const goldFound = Math.round(18 + rng() * 32 + (region.rank === 'A' ? 25 : region.rank === 'B' ? 18 : 10));
  const shardsFound = 1 + wardenBonus + (rng() < 0.5 ? 1 : 0);
  const xpFound = 22 + academyBonusXp + Math.round(rng() * 18);
  const line =
    exploreDef.discoveryLines[
      Math.floor(rng() * exploreDef.discoveryLines.length) % exploreDef.discoveryLines.length
    ] ?? `استكشفت ${region.name} وعثرت على شظايا صدع.`;

  nextState = {
    ...nextState,
    player: {
      ...nextState.player,
      gold: nextState.player.gold + goldFound,
      shards: (nextState.player.shards ?? 0) + shardsFound,
    },
  };
  nextState = adjustFactionReputation(nextState, exploreDef.factionId, 2);
  nextState = grantXpAndHandleLevelUp(nextState, xpFound);
  nextState = pushLog(
    nextState,
    'story',
    `استكشاف ${region.name}: ${line} (+${goldFound} ذهب · +${shardsFound} شظايا · +${xpFound} خبرة)`,
    'success'
  );
  nextState = pushToast(
    nextState,
    `استكشاف ${region.name}`,
    `+${shardsFound} شظايا · +${goldFound} G · +${xpFound} XP`,
    'success'
  );
  return nextState;
}

export function challengeRegionalBoss(state: GameState, regionId?: string): GameState {
  if (state.combat) return state;
  const targetId = regionId ?? state.currentRegionId;
  const exploreDef = REGION_EXPLORATION[targetId];
  if (!exploreDef) return state;
  const enemyId = exploreDef.bossId;
  if (!COMBAT_ENEMIES[enemyId] && !REGIONAL_ENEMIES[enemyId]) return state;
  return startCombatEncounter(state, enemyId, true);
}

export function hydrateStateFromCloudSave(
  base: GameState,
  save: CloudSaveSnapshot
): GameState {
  const safeNode =
    save.currentNodeId && STORY_NODES[save.currentNodeId]
      ? save.currentNodeId
      : base.currentNodeId;
  const safeRegion =
    save.currentRegionId && base.regions.some((r) => r.id === save.currentRegionId)
      ? save.currentRegionId
      : base.currentRegionId;

  const stats: Stats = {
    str: typeof save.stats?.str === 'number' ? save.stats.str : base.player.stats.str,
    agi: typeof save.stats?.agi === 'number' ? save.stats.agi : base.player.stats.agi,
    vit: typeof save.stats?.vit === 'number' ? save.stats.vit : base.player.stats.vit,
    int: typeof save.stats?.int === 'number' ? save.stats.int : base.player.stats.int,
    per: typeof save.stats?.per === 'number' ? save.stats.per : base.player.stats.per,
    wil: typeof save.stats?.wil === 'number' ? save.stats.wil : base.player.stats.wil,
  };

  const inventory: InventoryItem[] = Array.isArray(save.inventory) && save.inventory.length > 0
    ? save.inventory
        .map((entry) => {
          const def = ITEM_CATALOG[entry.id] ?? CRAFTED_ITEMS[entry.id];
          if (!def) return null;
          return {
            ...def,
            quantity: Math.max(1, entry.quantity || 1),
            equipped: Boolean(entry.equipped),
            upgradeLevel: Math.max(0, Math.min(5, entry.upgradeLevel ?? 0)),
          } as InventoryItem;
        })
        .filter((x): x is InventoryItem => Boolean(x))
    : base.inventory;

  const derived = calculateDerivedStats(stats, inventory);
  const level = typeof save.level === 'number' ? Math.max(1, save.level) : base.player.level;

  const unlockedSet = new Set(Array.isArray(save.unlockedSkills) ? save.unlockedSkills : []);
  const skills = base.skills.map((s) =>
    unlockedSet.size > 0 ? { ...s, unlocked: unlockedSet.has(s.id) || s.unlocked } : s
  );

  const characters = base.characters.map((c) => {
    const aff = save.affinities?.[c.id];
    if (typeof aff !== 'number') return c;
    return { ...c, affinity: Math.max(0, Math.min(100, aff)), met: c.met || aff > 40 };
  });

  const quests = base.quests.map((q) => {
    const st = save.questStatuses?.[q.id];
    if (st === 'active' || st === 'completed' || st === 'claimed' || st === 'locked' || st === 'failed') {
      return { ...q, status: st };
    }
    return q;
  });

  const hydrated: GameState = {
    ...base,
    phase: 'playing',
    currentNodeId: safeNode,
    currentRegionId: safeRegion,
    worldHour: typeof save.worldHour === 'number' ? save.worldHour : base.worldHour,
    worldDay: typeof save.worldDay === 'number' ? save.worldDay : base.worldDay,
    worldWeather: save.worldWeather ?? base.worldWeather,
    factions: {
      guild: typeof save.factions?.guild === 'number' ? save.factions.guild : base.factions.guild,
      market: typeof save.factions?.market === 'number' ? save.factions.market : base.factions.market,
      academy: typeof save.factions?.academy === 'number' ? save.factions.academy : base.factions.academy,
      wardens: typeof save.factions?.wardens === 'number' ? save.factions.wardens : base.factions.wardens,
    },
    claimedLoyaltyIds: Array.isArray(save.claimedLoyaltyIds) ? save.claimedLoyaltyIds : base.claimedLoyaltyIds,
    defeatedBosses: Array.isArray(save.defeatedBosses) ? save.defeatedBosses : base.defeatedBosses,
    solvedPuzzles: Array.isArray(save.solvedPuzzles)
      ? (save.solvedPuzzles.filter((p): p is PuzzleId => p === 'temple_seal' || p === 'system_cipher'))
      : base.solvedPuzzles,
    characters,
    quests,
    skills,
    inventory,
    combat: null,
    toasts: [],
    player: {
      ...base.player,
      name: save.playerName?.trim() || base.player.name,
      level,
      xp: typeof save.xp === 'number' ? save.xp : base.player.xp,
      xpToNext: getXpRequiredForLevel(level),
      rank: save.rank ?? computeRankForLevel(level),
      jobClass: save.jobClass || base.player.jobClass,
      hunterClassId: save.hunterClassId ?? base.player.hunterClassId,
      gold: typeof save.gold === 'number' ? save.gold : base.player.gold,
      shards: typeof save.shards === 'number' ? save.shards : base.player.shards,
      unspentPoints: typeof save.unspentPoints === 'number' ? save.unspentPoints : base.player.unspentPoints,
      stats,
      hp: Math.min(derived.maxHp, Math.max(1, typeof save.hp === 'number' ? save.hp : derived.maxHp)),
      ghostHp: Math.min(derived.maxHp, Math.max(1, typeof save.hp === 'number' ? save.hp : derived.maxHp)),
      mp: Math.min(derived.maxMp, Math.max(0, typeof save.mp === 'number' ? save.mp : derived.maxMp)),
      flags: Array.isArray(save.flags) ? save.flags : base.player.flags,
    },
  };

  return syncUnlockedRegionsByLevel(hydrated);
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function parseGameState(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== GAME_VERSION ||
      !parsed.player ||
      !parsed.player.stats ||
      !Array.isArray(parsed.quests) ||
      !Array.isArray(parsed.skills) ||
      !Array.isArray(parsed.inventory) ||
      !parsed.currentNodeId ||
      !STORY_NODES[parsed.currentNodeId]
    ) {
      return null;
    }

    // Merge newly added NPCs cleanly into saved rosters
    const savedChars = Array.isArray(parsed.characters) ? parsed.characters : [];
    const mergedCharacters = INITIAL_CHARACTERS.map((def) => {
      const prev = savedChars.find((c) => c.id === def.id);
      if (!prev) return { ...def };
      return {
        ...def,
        affinity: typeof prev.affinity === 'number' ? prev.affinity : def.affinity,
        met: Boolean(prev.met),
        lastQuote: prev.lastQuote || def.lastQuote,
        mood: prev.mood || def.mood,
        locationRegionId: prev.locationRegionId || def.locationRegionId,
      };
    });

    // Merge newly added regions cleanly into saved world maps
    const savedRegions = Array.isArray(parsed.regions) ? parsed.regions : [];
    const mergedRegions = INITIAL_WORLD_REGIONS.map((def) => {
      const prev = savedRegions.find((r) => r.id === def.id);
      if (!prev) return { ...def };
      return {
        ...def,
        unlocked: Boolean(prev.unlocked || def.unlocked),
        visited: Boolean(prev.visited || def.visited),
      };
    });

    // Merge newly added class skills cleanly
    const allSkillDefs = [
      ...INITIAL_SKILLS,
      ...CLASS_SKILLS,
    ];
    const mergedSkills = allSkillDefs.map((def) => {
      const prev = parsed.skills!.find((s) => s.id === def.id);
      if (!prev) return { ...def, level: def.level ?? 1 };
      return {
        ...def,
        unlocked: Boolean(prev.unlocked || def.unlocked),
        level: typeof prev.level === 'number' ? Math.max(1, Math.min(5, prev.level)) : 1,
      };
    });

    return {
      ...(parsed as GameState),
      player: {
        ...parsed.player,
        shards: typeof parsed.player.shards === 'number' ? parsed.player.shards : 12,
        hunterClassId: parsed.player.hunterClassId ?? 'none',
      },
      skills: mergedSkills,
      characters: mergedCharacters,
      regions: mergedRegions,
      currentRegionId:
        typeof parsed.currentRegionId === 'string' &&
        mergedRegions.some((r) => r.id === parsed.currentRegionId)
          ? parsed.currentRegionId
          : 'metro_rift',
      exploreSceneOverride: parsed.exploreSceneOverride ?? null,
      worldHour: typeof parsed.worldHour === 'number' ? parsed.worldHour : 20,
      worldDay: typeof parsed.worldDay === 'number' ? parsed.worldDay : 1,
      worldWeather: parsed.worldWeather ?? 'blue_rain',
      worldEvents: Array.isArray(parsed.worldEvents) ? parsed.worldEvents : [],
      factions:
        parsed.factions && typeof parsed.factions === 'object'
          ? {
              guild: typeof parsed.factions.guild === 'number' ? parsed.factions.guild : 18,
              market: typeof parsed.factions.market === 'number' ? parsed.factions.market : 18,
              academy: typeof parsed.factions.academy === 'number' ? parsed.factions.academy : 15,
              wardens: typeof parsed.factions.wardens === 'number' ? parsed.factions.wardens : 15,
            }
          : { guild: 18, market: 18, academy: 15, wardens: 15 },
      claimedLoyaltyIds: Array.isArray(parsed.claimedLoyaltyIds) ? parsed.claimedLoyaltyIds : [],
      defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
      npcChats: parsed.npcChats && typeof parsed.npcChats === 'object' ? parsed.npcChats : {},
      npcTalkedCount: typeof parsed.npcTalkedCount === 'number' ? parsed.npcTalkedCount : 0,
      solvedPuzzles: Array.isArray(parsed.solvedPuzzles) ? parsed.solvedPuzzles : [],
      seenCutscenes: Array.isArray(parsed.seenCutscenes) ? parsed.seenCutscenes : [],
      activeAiTurn: parsed.activeAiTurn ?? null,
      aiHistory: Array.isArray(parsed.aiHistory) ? parsed.aiHistory : [],
      ambientOn: Boolean(parsed.ambientOn),
      narrationOn: Boolean(parsed.narrationOn),
      toasts: [],
    };
  } catch {
    return null;
  }
}
