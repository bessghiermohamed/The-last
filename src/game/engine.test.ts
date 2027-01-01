import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustCharacterAffinity,
  advanceQuestObjective,
  advanceWorldPulse,
  allocateStatPoint,
  applyAiStoryTurn,
  applyNpcChatReply,
  awakenHunterClass,
  calculateDerivedStats,
  calculateStatCheckChance,
  challengeRegionalBoss,
  checkFrostConstellationSequence,
  checkHarborCompassSolution,
  checkMarketWeightsSolution,
  checkSystemCipherSequence,
  checkTempleSealSolution,
  chooseStoryOption,
  claimLoyaltyReward,
  claimPuzzleReward,
  claimQuestReward,
  claimWorldEvent,
  computeRankForLevel,
  createInitialGameState,
  equipItem,
  equipTitle,
  executeCombatTurn,
  exploreCurrentRegion,
  extractShadowFromBoss,
  filterQuestsByCategory,
  generateBountyContract,
  getGameDerivedStats,
  getTimeOfDay,
  grantXpAndHandleLevelUp,
  greetNpcQuick,
  hydrateStateFromCloudSave,
  parseGameState,
  purchaseShopListing,
  resetDailyQuests,
  sellInventoryItem,
  serializeGameState,
  startCombatEncounter,
  toggleRecruitCompanion,
  toggleShadowActive,
  travelToRegion,
  upgradeEquipment,
  upgradeShadowLevel,
  upgradeSkillLevel,
  useConsumableItem,
} from './engine';
import { applyDiscount, computeFactionDiscountPct } from './economyData';
import { STORY_NODES } from './storyData';
import type { GameState } from './types';

test('initial state creates valid player stats and active starter quests', () => {
  const state = createInitialGameState('زين');
  assert.equal(state.player.name, 'زين');
  assert.equal(state.player.level, 1);
  assert.equal(state.player.rank, 'E');
  assert.equal(state.phase, 'title');
  const activeMain = filterQuestsByCategory(state.quests, 'main').filter((q) => q.status === 'active');
  const activeDaily = filterQuestsByCategory(state.quests, 'daily').filter((q) => q.status === 'active');
  assert.ok(activeMain.length >= 1);
  assert.ok(activeDaily.length >= 2);
});

test('derived stats reflect equipped weapon and stat allocation', () => {
  const initial = createInitialGameState('طارق');
  const before = calculateDerivedStats(initial.player.stats, initial.inventory);
  const boosted = allocateStatPoint(initial, 'str');
  const after = calculateDerivedStats(boosted.player.stats, boosted.inventory);
  assert.equal(boosted.player.unspentPoints, initial.player.unspentPoints - 1);
  assert.ok(after.attack > before.attack);

  const unequipped = equipItem(boosted, 'cracked_dagger');
  const afterUnequip = calculateDerivedStats(unequipped.player.stats, unequipped.inventory);
  assert.ok(afterUnequip.attack < after.attack);
});

test('XP grants handle multi-level ups and rank promotion accurately', () => {
  const state = createInitialGameState('ليث');
  const leveled = grantXpAndHandleLevelUp(state, 320);
  assert.ok(leveled.player.level >= 3);
  assert.ok(leveled.player.unspentPoints > state.player.unspentPoints);
  assert.equal(leveled.player.rank, computeRankForLevel(leveled.player.level));
  assert.notEqual(leveled.player.rank, 'E');
});

test('stat check chance clamps cleanly between 15 and 98', () => {
  assert.equal(calculateStatCheckChance(1, 50), 15);
  assert.equal(calculateStatCheckChance(50, 1), 98);
  assert.equal(calculateStatCheckChance(12, 12), 55);
});

test('daily quest progression, completion, reward claim idempotency, and cycle reset', () => {
  let state = createInitialGameState('أحمد');
  state = advanceQuestObjective(state, 'q_daily_body', 'd_push', 2);
  state = advanceQuestObjective(state, 'q_daily_body', 'd_sprint', 2);
  const completedQuest = state.quests.find((q) => q.id === 'q_daily_body');
  assert.equal(completedQuest?.status, 'completed');

  const goldBefore = state.player.gold;
  state = claimQuestReward(state, 'q_daily_body');
  assert.ok(state.player.gold > goldBefore);
  const goldAfterClaim = state.player.gold;

  // Claiming twice must be a no-op
  state = claimQuestReward(state, 'q_daily_body');
  assert.equal(state.player.gold, goldAfterClaim);

  // Reset daily quests for next day
  const reset = resetDailyQuests(state);
  assert.equal(reset.player.dayCycle, state.player.dayCycle + 1);
  assert.equal(reset.quests.find((q) => q.id === 'q_daily_body')?.status, 'active');
  assert.equal(reset.quests.find((q) => q.id === 'q_daily_body')?.objectives[0].current, 0);
});

test('consumable potion restores HP and removes quantity cleanly', () => {
  let state = createInitialGameState('عمر');
  state = {
    ...state,
    player: { ...state.player, hp: 40 },
  };
  state = useConsumableItem(state, 'healing_vial');
  assert.equal(state.player.hp, 85);
  const vial = state.inventory.find((i) => i.id === 'healing_vial');
  assert.equal(vial?.quantity, 1);
});

test('story choice advances node and stat check respects roll value', () => {
  let state = { ...createInitialGameState('طارق'), phase: 'playing' as const };
  const inspectChoice = STORY_NODES.prologue.choices.find((c) => c.id === 'c_inspect_border')!;
  const successState = chooseStoryOption(state, inspectChoice, 1);
  assert.equal(successState.currentNodeId, 'ch1_hidden_echo');
  assert.equal(successState.quests.find((q) => q.id === 'q_hidden_observer')?.status, 'active');

  const failState = chooseStoryOption(state, inspectChoice, 99);
  assert.equal(failState.currentNodeId, 'ch1_corridor');
});

test('combat turn resolves damage, guard mitigation, and victory progression', () => {
  let state: GameState = { ...createInitialGameState('سامي'), phase: 'playing' };
  state = startCombatEncounter(state, 'stone_sentinel');
  assert.ok(state.combat);
  const hpBefore = state.combat.hp;

  state = executeCombatTurn(state, { type: 'attack' }, 0.8);
  assert.ok(state.combat);
  assert.ok(state.combat.hp < hpBefore);

  // Lethal blow leads straight to victory node
  state = {
    ...state,
    combat: { ...state.combat, hp: 1 },
  };
  state = executeCombatTurn(state, { type: 'attack' }, 0.8);
  assert.equal(state.combat, null);
  assert.equal(state.currentNodeId, 'ch1_after_combat');
  assert.equal(state.player.combatsWon, 1);
});

test('save serialization round-trips safely and rejects corrupt data', () => {
  const state = createInitialGameState('نور');
  const raw = serializeGameState(state);
  const restored = parseGameState(raw);
  assert.ok(restored);
  assert.equal(restored.player.name, 'نور');
  assert.ok(restored.characters.length >= 4);
  assert.ok(restored.regions.length >= 4);
  assert.equal(parseGameState('{broken json'), null);
  assert.equal(parseGameState('{"version": 999}'), null);
});

test('puzzles validate exact alignment and grant rewards only once', () => {
  assert.equal(checkTempleSealSolution(['crown', 'sword', 'scale']), true);
  assert.equal(checkTempleSealSolution(['sword', 'crown', 'scale']), false);
  assert.equal(checkSystemCipherSequence(['dot', 'diamond']), 'progress');
  assert.equal(checkSystemCipherSequence(['dot', 'crown']), 'wrong');
  assert.equal(checkSystemCipherSequence(['dot', 'diamond', 'triangle', 'crown']), 'solved');

  let state = createInitialGameState('طارق');
  const goldBefore = state.player.gold;
  state = claimPuzzleReward(state, 'system_cipher');
  assert.ok(state.solvedPuzzles.includes('system_cipher'));
  assert.ok(state.player.gold > goldBefore);
  const goldAfter = state.player.gold;
  state = claimPuzzleReward(state, 'system_cipher');
  assert.equal(state.player.gold, goldAfter);
});

test('character affinity clamps between 0 and 100 and marks character met', () => {
  let state = createInitialGameState('طارق');
  state = adjustCharacterAffinity(state, 'lian', 90);
  const lian = state.characters.find((c) => c.id === 'lian')!;
  assert.equal(lian.affinity, 100);
  assert.equal(lian.met, true);

  state = adjustCharacterAffinity(state, 'lian', -250);
  assert.equal(state.characters.find((c) => c.id === 'lian')?.affinity, 0);
});

test('AI story turn clamps reward deltas and records history cleanly', () => {
  let state: GameState = { ...createInitialGameState('طارق'), phase: 'playing' };
  const goldBefore = state.player.gold;
  state = applyAiStoryTurn(state, 'أتحدث مع ليان', {
    speaker: 'المشرفة ليان',
    characterId: 'lian',
    title: 'اتفاق هادئ',
    narrative: ['ابتسمت ليان بهدوء.'],
    xpDelta: 9999,
    goldDelta: 9999,
    hpDelta: 0,
    mpDelta: 0,
    affinityTargetId: 'lian',
    affinityDelta: 99,
    choices: ['أتابع'],
  });
  assert.equal(state.player.gold - goldBefore, 140);
  assert.ok(state.activeAiTurn);
  assert.equal(state.aiHistory.length, 1);
  assert.equal(state.characters.find((c) => c.id === 'lian')?.affinity, 62);
});

test('living world ships with 12 NPCs, 8 regions, and dynamic schedule movement', () => {
  const initial = createInitialGameState('طارق');
  assert.equal(initial.characters.length, 12);
  assert.equal(initial.regions.length, 8);
  assert.equal(getTimeOfDay(initial.worldHour), 'night');

  // Advance clock from 20:00 (night) to 06:00 (dawn) so roaming NPCs shift schedules
  const dawnState = advanceWorldPulse(initial, 10, () => 0.1);
  assert.equal(getTimeOfDay(dawnState.worldHour), 'dawn');
  assert.equal(dawnState.worldDay, 2);
  assert.ok(dawnState.worldEvents.length > initial.worldEvents.length);
  const oracleMoved =
    dawnState.characters.find((c) => c.id === 'oracle')?.locationRegionId !==
    initial.characters.find((c) => c.id === 'oracle')?.locationRegionId;
  const laylaMoved =
    dawnState.characters.find((c) => c.id === 'layla')?.locationRegionId !==
    initial.characters.find((c) => c.id === 'layla')?.locationRegionId;
  assert.ok(oracleMoved || laylaMoved);
});

test('traveling to a new unlocked region updates active backdrop, visits, and grants first-visit XP', () => {
  const initial = createInitialGameState('طارق');
  const xpBefore = initial.player.xp;
  const traveled = travelToRegion(initial, 'crimson_market', () => 0.9);
  assert.equal(traveled.currentRegionId, 'crimson_market');
  assert.equal(traveled.exploreSceneOverride, 'crimson_market');
  assert.equal(traveled.regions.find((r) => r.id === 'crimson_market')?.visited, true);
  assert.ok(traveled.player.xp > xpBefore);
  assert.equal(traveled.worldHour, 22);

  // Locked region refuses travel cleanly
  const blocked = travelToRegion(traveled, 'shadow_citadel', () => 0.9);
  assert.equal(blocked.currentRegionId, 'crimson_market');
});

test('world event rewards are idempotent and NPC quick greet + AI reply clamp deltas safely', () => {
  let state = createInitialGameState('طارق');
  const eventId = state.worldEvents.find((e) => !e.claimed && e.rewardGold)?.id!;
  const goldBefore = state.player.gold;
  state = claimWorldEvent(state, eventId);
  const goldAfter = state.player.gold;
  assert.ok(goldAfter > goldBefore);
  // Second claim is a no-op
  state = claimWorldEvent(state, eventId);
  assert.equal(state.player.gold, goldAfter);

  state = greetNpcQuick(state, 'nadia', () => 0);
  const nadiaAfterGreet = state.characters.find((c) => c.id === 'nadia')!;
  assert.equal(nadiaAfterGreet.met, true);
  assert.ok(nadiaAfterGreet.affinity > 40);
  assert.equal(state.npcChats.nadia?.length, 2);

  const goldBeforeChat = state.player.gold;
  state = applyNpcChatReply(state, 'nadia', 'شكراً على الجرعة', {
    reply: 'سعيدة بمساعدتك يا صياد.',
    mood: 'ممتنة',
    affinityDelta: 999,
    xpDelta: 999,
    goldDelta: 999,
    suggestions: ['أتابع'],
  });
  assert.equal(state.player.gold - goldBeforeChat, 40);
  assert.equal(state.characters.find((c) => c.id === 'nadia')?.mood, 'ممتنة');
  assert.equal(state.npcChats.nadia?.length, 4);
});

test('economy discounts, shop purchases, selling, and forging +1..+5 upgrades work cleanly', () => {
  assert.equal(computeFactionDiscountPct(0), 0);
  assert.equal(computeFactionDiscountPct(40), 10);
  assert.equal(computeFactionDiscountPct(100), 25);
  assert.equal(applyDiscount(100, 40), 90);

  let state: GameState = {
    ...createInitialGameState('طارق'),
    phase: 'playing',
  };
  state = {
    ...state,
    player: { ...state.player, gold: 400, shards: 30 },
  };
  const goldBefore = state.player.gold;
  state = purchaseShopListing(state, 'buy_healing_potion');
  assert.ok(state.player.gold < goldBefore);
  assert.equal(state.inventory.find((i) => i.id === 'healing_vial')?.quantity, 3);

  const goldBeforeSell = state.player.gold;
  state = sellInventoryItem(state, 'healing_vial');
  assert.ok(state.player.gold > goldBeforeSell);
  assert.equal(state.inventory.find((i) => i.id === 'healing_vial')?.quantity, 2);

  const atkBefore = calculateDerivedStats(state.player.stats, state.inventory).attack;
  state = upgradeEquipment(state, 'cracked_dagger');
  const upgradedDagger = state.inventory.find((i) => i.id === 'cracked_dagger')!;
  assert.equal(upgradedDagger.upgradeLevel, 1);
  const atkAfter = calculateDerivedStats(state.player.stats, state.inventory).attack;
  assert.ok(atkAfter >= atkBefore + 3);
});

test('NPC loyalty reward claims only once and grants gold, shards, and faction rep', () => {
  let state = createInitialGameState('طارق');
  state = adjustCharacterAffinity(state, 'rashid', 30);
  const shardsBefore = state.player.shards;
  const wardensBefore = state.factions.wardens;
  state = claimLoyaltyReward(state, 'rashid');
  assert.ok(state.claimedLoyaltyIds.includes('rashid'));
  assert.ok(state.player.shards > shardsBefore);
  assert.ok(state.factions.wardens > wardensBefore);

  const shardsAfter = state.player.shards;
  state = claimLoyaltyReward(state, 'rashid');
  assert.equal(state.player.shards, shardsAfter);
});

test('hunter class awakening unlocks active+passive skills and skill upgrade boosts level', () => {
  let state = createInitialGameState('طارق');
  // Level 1 cannot awaken
  const blocked = awakenHunterClass(state, 'shadow');
  assert.equal(blocked.player.hunterClassId, 'none');

  state = grantXpAndHandleLevelUp(state, 160);
  state = {
    ...state,
    player: { ...state.player, gold: 300, shards: 25 },
  };
  state = awakenHunterClass(state, 'shadow');
  assert.equal(state.player.hunterClassId, 'shadow');
  assert.equal(state.skills.find((s) => s.id === 'shadow_dance')?.unlocked, true);
  assert.equal(state.skills.find((s) => s.id === 'assassin_instinct')?.unlocked, true);

  state = upgradeSkillLevel(state, 'shadow_dance');
  assert.equal(state.skills.find((s) => s.id === 'shadow_dance')?.level, 2);
});

test('region exploration and regional boss victory keep story node intact via RETURN_EXPLORE', () => {
  let state: GameState = { ...createInitialGameState('طارق'), phase: 'playing' };
  const startNode = state.currentNodeId;
  state = travelToRegion(state, 'crimson_market', () => 0.9);
  const shardsBeforeExplore = state.player.shards;
  state = exploreCurrentRegion(state, () => 0.8);
  assert.ok(state.player.shards > shardsBeforeExplore);
  assert.equal(state.combat, null);

  // Challenge crimson_market regional boss
  state = challengeRegionalBoss(state, 'crimson_market');
  assert.ok(state.combat);
  assert.equal(state.combat.templateId, 'market_raider');
  assert.equal(state.combat.victoryNodeId, 'RETURN_EXPLORE');

  state = { ...state, combat: { ...state.combat, hp: 1 } };
  state = executeCombatTurn(state, { type: 'attack' }, 0.9);
  assert.equal(state.combat, null);
  assert.equal(state.currentNodeId, startNode);
  assert.ok(state.defeatedBosses.includes('market_raider'));
});

test('hydrateStateFromCloudSave safely restores cloud progress and merges defaults', () => {
  const base = createInitialGameState('طارق');
  const hydrated = hydrateStateFromCloudSave(base, {
    playerName: 'سيف',
    level: 4,
    gold: 420,
    shards: 35,
    hunterClassId: 'rune',
    currentRegionId: 'crimson_market',
    factions: { guild: 50, market: 60, academy: 45, wardens: 30 },
    defeatedBosses: ['market_raider'],
  });
  assert.equal(hydrated.phase, 'playing');
  assert.equal(hydrated.player.name, 'سيف');
  assert.equal(hydrated.player.level, 4);
  assert.equal(hydrated.player.shards, 35);
  assert.equal(hydrated.player.hunterClassId, 'rune');
  assert.equal(hydrated.currentRegionId, 'crimson_market');
  assert.equal(hydrated.factions.market, 60);
  assert.ok(hydrated.defeatedBosses.includes('market_raider'));
});

test('companions recruit up to 2, assist in combat, and unleash charged combo attack', () => {
  let state: GameState = { ...createInitialGameState('طارق'), phase: 'playing' };
  state = adjustCharacterAffinity(state, 'lian', 40);
  state = adjustCharacterAffinity(state, 'zayd', 40);
  state = adjustCharacterAffinity(state, 'nadia', 40);
  state = toggleRecruitCompanion(state, 'lian');
  state = toggleRecruitCompanion(state, 'zayd');
  state = toggleRecruitCompanion(state, 'nadia');
  assert.equal(state.activeCompanionIds.length, 2);

  state = startCombatEncounter(state, 'stone_sentinel');
  assert.ok(state.combat);
  assert.equal(state.combat.comboCharge, 40);

  state = executeCombatTurn(state, { type: 'attack' }, 0.8);
  assert.ok(state.combat?.companionAssistNote);
  assert.ok((state.combat?.comboCharge ?? 0) > 40);

  // Ready combo attack deals heavy damage and breaks enemy
  state = { ...state, combat: { ...state.combat!, hp: 180, maxHp: 180, comboCharge: 100 } };
  const hpBeforeCombo = state.combat!.hp;
  state = executeCombatTurn(state, { type: 'combo' }, 0.8);
  assert.ok(state.combat);
  assert.ok(state.combat.hp < hpBeforeCombo - 20);
  assert.equal(state.combat.comboCharge, 0);
});

test('boss victory sets pendingShadowExtract, shadow extraction/toggle/upgrade work, and titles boost derived stats', () => {
  let state: GameState = {
    ...createInitialGameState('طارق'),
    phase: 'playing',
  };
  state = {
    ...state,
    player: { ...state.player, gold: 400, shards: 30 },
  };
  state = startCombatEncounter(state, 'temple_knight');
  state = { ...state, combat: { ...state.combat!, hp: 1 } };
  state = executeCombatTurn(state, { type: 'attack' }, 0.8);
  assert.ok(state.pendingShadowExtract);
  assert.equal(state.pendingShadowExtract?.bossId, 'temple_knight');

  const atkBeforeExtract = getGameDerivedStats(state).attack;
  state = extractShadowFromBoss(state, 'temple_knight', () => 0.1);
  assert.equal(state.shadows.length, 1);
  assert.equal(state.shadows[0].active, true);
  assert.ok(state.unlockedTitleIds.includes('shadow_monarch'));
  assert.ok(getGameDerivedStats(state).attack > atkBeforeExtract);

  state = upgradeShadowLevel(state, state.shadows[0].id);
  assert.equal(state.shadows[0].level, 2);

  state = toggleShadowActive(state, state.shadows[0].id);
  assert.equal(state.shadows[0].active, false);

  state = equipTitle(state, 'shadow_monarch');
  assert.equal(state.equippedTitleId, 'shadow_monarch');
});

test('bounty contracts generate up to 3 active and AI story turn spawns real quest + shard rewards', () => {
  let state: GameState = { ...createInitialGameState('طارق'), phase: 'playing' };
  const shardsBefore = state.player.shards;
  state = generateBountyContract(state, () => 0.1);
  state = generateBountyContract(state, () => 0.4);
  state = generateBountyContract(state, () => 0.8);
  state = generateBountyContract(state, () => 0.2);
  const activeBounties = state.quests.filter((q) => q.category === 'bounty' && q.status === 'active');
  assert.equal(activeBounties.length, 3);

  state = applyAiStoryTurn(state, 'أستكشف الصدع', {
    speaker: 'النظام',
    title: 'عقد طارئ',
    narrative: ['ظهر بلاغ صيد جديد.'],
    xpDelta: 40,
    goldDelta: 30,
    shardsDelta: 3,
    hpDelta: 0,
    mpDelta: 0,
    factionId: 'guild',
    factionDelta: 5,
    spawnQuest: {
      title: 'مهمة الذكاء الاصطناعي',
      summary: 'تحقيق ميداني ظهر من قرارك.',
      rank: 'D',
      objectiveLabel: 'فحص إشارة الصدع',
      target: 1,
      xp: 90,
      gold: 80,
      shards: 2,
      factionId: 'guild',
    },
    choices: ['متابعة'],
  });
  assert.equal(state.player.shards, shardsBefore + 3);
  assert.ok(state.quests.some((q) => q.isAiGenerated && q.title === 'مهمة الذكاء الاصطناعي'));
});

test('3 new interactive puzzles validate solutions cleanly and reward shards', () => {
  assert.equal(checkMarketWeightsSolution([9, 6, 3]), true);
  assert.equal(checkMarketWeightsSolution([7, 7, 3]), false);
  assert.equal(checkFrostConstellationSequence(['crescent', 'spark']), 'progress');
  assert.equal(checkFrostConstellationSequence(['crescent', 'pole']), 'wrong');
  assert.equal(checkFrostConstellationSequence(['crescent', 'spark', 'meteor', 'pole']), 'solved');
  assert.equal(checkHarborCompassSolution(['north', 'east', 'west']), true);
  assert.equal(checkHarborCompassSolution(['south', 'east', 'west']), false);

  let state = createInitialGameState('طارق');
  const shardsBefore = state.player.shards;
  state = claimPuzzleReward(state, 'market_weights');
  assert.ok(state.solvedPuzzles.includes('market_weights'));
  assert.ok(state.player.shards > shardsBefore);
});
