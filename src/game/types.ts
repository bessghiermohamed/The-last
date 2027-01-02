import type { SoundEffect } from './audio';

export type StatKey = 'str' | 'agi' | 'vit' | 'int' | 'per' | 'wil';

export type HunterRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export type QuestCategory = 'main' | 'daily' | 'side' | 'bounty' | 'hidden' | 'penalty';

export type QuestStatus = 'locked' | 'active' | 'completed' | 'claimed' | 'failed';

export type ItemCategory = 'consumable' | 'weapon' | 'armor' | 'relic';

export type FloatingWindowId = 'story' | 'world' | 'status' | 'quests' | 'skills' | 'log';

export type CharacterId =
  | 'lian'
  | 'warden'
  | 'karim'
  | 'oracle'
  | 'nadia'
  | 'zayd'
  | 'salma'
  | 'rashid'
  | 'layla'
  | 'faris'
  | 'youssef'
  | 'mira';

export type PuzzleId =
  | 'temple_seal'
  | 'system_cipher'
  | 'market_weights'
  | 'frost_constellation'
  | 'harbor_compass';

export type WorldTimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type WorldWeather = 'clear' | 'blue_rain' | 'charged_mist' | 'shard_storm';

export type FactionId = 'guild' | 'market' | 'academy' | 'wardens';

export type FactionReputation = Record<FactionId, number>;

export type HunterClassId = 'none' | 'shadow' | 'storm' | 'rune';

export type DesktopLayoutPreset = 'balanced' | 'world_focus' | 'combat_focus';

export interface ShopListing {
  id: string;
  station: 'karim_shop' | 'rashid_forge' | 'nadia_alchemy';
  itemId: string;
  name: string;
  description: string;
  goldCost: number;
  shardCost: number;
  factionId: FactionId;
  minReputation?: number;
  quantity?: number;
  tag: string;
}

export interface LoyaltyRewardDef {
  characterId: CharacterId;
  threshold: number;
  title: string;
  description: string;
  gold: number;
  shards: number;
  xp: number;
  factionId: FactionId;
  factionBonus: number;
  statBonus?: Partial<Stats>;
  itemId?: string;
}

export interface HunterClassDef {
  id: Exclude<HunterClassId, 'none'>;
  name: string;
  roleTag: string;
  description: string;
  requiredLevel: number;
  shardCost: number;
  statBonus: Partial<Stats>;
  activeSkillId: string;
  passiveSkillId: string;
  accentHex: string;
}

export interface RegionExplorationDef {
  regionId: string;
  bossId: string;
  bossName: string;
  bossRank: HunterRank;
  encounterEnemyIds: string[];
  factionId: FactionId;
  discoveryLines: string[];
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  role: string;
  faction: string;
  portrait: string;
  bio: string;
  affinity: number; // 0 to 100
  met: boolean;
  lastQuote: string;
  locationRegionId: string;
  activity: string;
  mood: string;
  specialty: string;
  greetingLines: string[];
  suggestedQuestions: string[];
  isRoaming?: boolean;
  schedule?: string[]; // regionIds mapped across [dawn, day, dusk, night]
}

export interface WorldRegion {
  id: string;
  name: string;
  districtLabel: string;
  rank: HunterRank;
  chapter: number;
  description: string;
  loreSnippet: string;
  ambientActivity: string;
  scene: SceneKey;
  mapX: number; // percentage 0..100
  mapY: number; // percentage 0..100
  unlocked: boolean;
  visited: boolean;
  unlockLevel?: number;
}

export interface WorldEventEntry {
  id: number;
  timeLabel: string;
  regionId: string;
  characterId?: CharacterId;
  category: 'movement' | 'rumor' | 'discovery' | 'weather' | 'trade';
  text: string;
  rewardGold?: number;
  rewardXp?: number;
  claimed?: boolean;
}

export interface NpcChatMessage {
  id: number;
  sender: 'player' | 'npc';
  text: string;
  mood?: string;
  timeLabel: string;
}

export type StatusEffectId = 'bleed' | 'burn' | 'frost' | 'stun' | 'break_vuln';

export interface ActiveStatusEffect {
  id: StatusEffectId;
  label: string;
  turns: number;
  potency: number;
}

export interface CompanionDef {
  id: CharacterId;
  name: string;
  roleLabel: string;
  comboName: string;
  comboDescription: string;
  assistDamage: number;
  assistHeal: number;
  assistBreak: number;
  statusApplied?: StatusEffectId;
  affinityRequired: number;
  factionId: FactionId;
  accentHex: string;
}

export interface ShadowSoldier {
  id: string;
  bossId: string;
  name: string;
  rank: HunterRank;
  title: string;
  powerBonus: number;
  attackBonus: number;
  breakBonus: number;
  level: number;
  active: boolean;
  accentHex: string;
}

export interface TitleDef {
  id: string;
  name: string;
  description: string;
  rarity: HunterRank;
  statBonus: Partial<Stats>;
  attackBonus?: number;
  defenseBonus?: number;
  critBonus?: number;
  unlockHint: string;
}

export interface PendingShadowExtract {
  bossId: string;
  name: string;
  rank: HunterRank;
  shadowName: string;
  shadowTitle: string;
  accentHex: string;
}

export interface SpawnedQuestSpec {
  title: string;
  summary: string;
  rank: HunterRank;
  objectiveLabel: string;
  target: number;
  xp: number;
  gold: number;
  shards: number;
  factionId: FactionId;
}

export interface NpcChatReply {
  reply: string;
  mood: string;
  affinityDelta: number;
  xpDelta: number;
  goldDelta: number;
  shardsDelta?: number;
  factionId?: FactionId;
  factionDelta?: number;
  hint?: string;
  spawnQuest?: SpawnedQuestSpec;
  suggestions: string[];
}

export interface PuzzleReward {
  xp: number;
  gold: number;
  statPoints?: number;
  skillId?: string;
  itemId?: string;
  statBonus?: Partial<Stats>;
  title?: string;
}

export interface PuzzleMeta {
  id: PuzzleId;
  title: string;
  categoryLabel: string;
  description: string;
  hint: string;
  reward: PuzzleReward;
}

export interface CutsceneData {
  id: string;
  chapter: number;
  kicker: string;
  title: string;
  subtitle: string;
  scene: SceneKey;
  portraitId?: CharacterId;
}

/** Camera move applied to the backdrop of a cinematic shot. */
export type CinematicCamera =
  | 'push_in'
  | 'pull_out'
  | 'pan_left'
  | 'pan_right'
  | 'drift';

/** A single staged beat inside a cinematic sequence. */
export interface CinematicShot {
  id: string;
  /** Milliseconds the shot stays on screen before auto-advancing. */
  durationMs: number;
  /** Backdrop image (absolute asset path) or a SceneKey used for lookup. */
  image?: string;
  scene?: SceneKey;
  /** Character portrait shown in a gilded frame, if any. */
  portraitId?: CharacterId;
  /** Large centered impact word, e.g. «انهض». */
  bigWord?: string;
  kicker?: string;
  title?: string;
  /** Subtitle lines revealed one after another. */
  lines?: string[];
  /** Compact stat chips rendered under the text block. */
  badges?: Array<{ label: string; value: string }>;
  camera?: CinematicCamera;
  /** Accent colour for glows, rules and highlights. */
  accentHex?: string;
  /** White/amber impact flash on shot entry. */
  flash?: boolean;
  /** Camera shake on shot entry. */
  shake?: boolean;
  /** Extra darkening under the title block so text stays legible. */
  vignette?: 'soft' | 'strong';
  /** Sound effect fired when the shot becomes active. */
  sfx?: SoundEffect;
}

/** A fully staged, playable cinematic. */
export interface CinematicSequence {
  id: string;
  /** Short label for the sequence, shown in the top bar. */
  label: string;
  /** Chapter / episode line shown above the label. */
  kicker?: string;
  accentHex: string;
  shots: CinematicShot[];
  skipLabel?: string;
  endLabel?: string;
}

/** Runtime values needed to stage the shadow-extraction cinematic. */
export interface AriseCinematicContext {
  shadowName: string;
  shadowTitle: string;
  rank: HunterRank;
  accentHex?: string;
  bossId?: string;
  bossName?: string;
  level?: number;
  powerBonus?: number;
  attackBonus?: number;
  breakBonus?: number;
  /** Slots still free in the active shadow squad (0–3). */
  activeCount?: number;
  shardCost?: number;
}

export interface AiStoryTurn {
  speaker: string;
  characterId?: CharacterId;
  title: string;
  narrative: string[];
  systemNote?: string;
  xpDelta: number;
  goldDelta: number;
  shardsDelta?: number;
  hpDelta: number;
  mpDelta: number;
  statBonusKey?: StatKey;
  affinityTargetId?: CharacterId;
  affinityDelta?: number;
  factionId?: FactionId;
  factionDelta?: number;
  spawnQuest?: SpawnedQuestSpec;
  choices: string[];
  playerAction?: string;
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type SceneKey =
  | 'title'
  | 'subway'
  | 'double_dungeon'
  | 'guild_gate'
  | 'shadow_citadel'
  | 'crimson_market'
  | 'frost_peaks'
  | 'aurora_academy'
  | 'sunken_harbor';

export type Stats = Record<StatKey, number>;

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  critChance: number;
  evasion: number;
}

export interface QuestObjective {
  id: string;
  label: string;
  current: number;
  target: number;
  actionLabel?: string;
  mpCost?: number;
  hpCost?: number;
}

export interface QuestReward {
  xp: number;
  gold: number;
  shards?: number;
  factionId?: FactionId;
  factionRep?: number;
  statPoints?: number;
  title?: string;
  itemId?: string;
  skillId?: string;
  statBonus?: Partial<Stats>;
}

export interface Quest {
  id: string;
  category: QuestCategory;
  rank: HunterRank;
  title: string;
  summary: string;
  status: QuestStatus;
  objectives: QuestObjective[];
  reward: QuestReward;
  penaltyText?: string;
  chapterHint?: number;
  repeatable?: boolean;
  timesCompleted?: number;
  isAiGenerated?: boolean;
  regionId?: string;
  bossId?: string;
}

export interface Skill {
  id: string;
  name: string;
  kind: 'active' | 'passive';
  rank: HunterRank;
  mpCost: number;
  powerMultiplier: number;
  description: string;
  unlocked: boolean;
  level?: number;
  effectType?: 'damage' | 'pierce' | 'heal' | 'shield' | 'insight';
}

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  rank: HunterRank;
  quantity: number;
  description: string;
  equipped?: boolean;
  upgradeLevel?: number;
  hpRestore?: number;
  mpRestore?: number;
  statBonus?: Partial<Stats>;
  attackBonus?: number;
  defenseBonus?: number;
}

export interface ChoiceEffect {
  xp?: number;
  gold?: number;
  hpDelta?: number;
  mpDelta?: number;
  statPoints?: number;
  statBonus?: Partial<Stats>;
  addItemId?: string;
  unlockSkillId?: string;
  setFlag?: string;
  unlockQuestId?: string;
  advanceQuestId?: string;
  advanceObjectiveId?: string;
  completeQuestId?: string;
  setTitle?: string;
  setJobClass?: string;
  triggerPenalty?: boolean;
  meetCharacterId?: CharacterId;
  affinityTargetId?: CharacterId;
  affinityDelta?: number;
  unlockRegionId?: string;
  toastMessage?: string;
  toastTone?: 'info' | 'gold' | 'danger' | 'success';
}

export interface StatCheck {
  stat: StatKey;
  difficulty: number;
  successNodeId?: string;
  failNodeId?: string;
  failText?: string;
  failEffect?: ChoiceEffect;
}

export interface StoryChoice {
  id: string;
  label: string;
  sublabel?: string;
  nextNodeId: string;
  check?: StatCheck;
  requireMp?: number;
  requireGold?: number;
  requireItemId?: string;
  requireSkillId?: string;
  requireFlag?: string;
  effect?: ChoiceEffect;
  startCombatId?: string;
  openPuzzleId?: PuzzleId;
  tone?: 'default' | 'bold' | 'arcane' | 'danger';
}

export interface StoryNode {
  id: string;
  chapter: number;
  chapterTitle: string;
  title: string;
  speaker: string;
  characterId?: CharacterId;
  scene: SceneKey;
  body: string[];
  systemNote?: string;
  choices: StoryChoice[];
  isEnding?: boolean;
  endingKind?: 'sovereign' | 'guardian' | 'rebel' | 'fallen';
  endingSubtitle?: string;
  onEnterEffect?: ChoiceEffect;
}

export type EnemyIntentType = 'strike' | 'heavy' | 'drain' | 'guard';

export interface EnemyIntent {
  type: EnemyIntentType;
  label: string;
  damage: number;
  description: string;
}

export interface CombatEnemyTemplate {
  id: string;
  name: string;
  rank: HunterRank;
  title: string;
  maxHp: number;
  attack: number;
  defense: number;
  xpReward: number;
  goldReward: number;
  statPointReward: number;
  itemDropId?: string;
  skillUnlockId?: string;
  victoryNodeId: string;
  scene: SceneKey;
  intents: EnemyIntent[];
  weaknessHint: string;
  weaknessStat: StatKey;
}

export interface CombatState {
  templateId: string;
  name: string;
  rank: HunterRank;
  title: string;
  maxHp: number;
  hp: number;
  ghostHp: number;
  attack: number;
  defense: number;
  turn: number;
  intentIndex: number;
  currentIntent: EnemyIntent;
  guarding: boolean;
  inspected: boolean;
  victoryNodeId: string;
  lastFeedback: string;
  breakMax: number;
  breakCurrent: number;
  brokenTurns: number;
  enemyStatuses: ActiveStatusEffect[];
  comboCharge: number;
  companionAssistNote?: string;
  shadowAssistNote?: string;
  floatingPop?: { id: number; text: string; tone: 'damage' | 'crit' | 'heal' | 'block' | 'break' };
  enemyFlash?: number;
  playerHit?: number;
  bossPhaseTwo?: boolean;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  category: 'story' | 'quest' | 'combat' | 'system';
  text: string;
  tone?: 'info' | 'gold' | 'danger' | 'success';
}

export interface SystemToast {
  id: number;
  title: string;
  message: string;
  tone: 'info' | 'gold' | 'danger' | 'success';
}

export interface PlayerState {
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  rank: HunterRank;
  jobClass: string;
  title: string;
  hp: number;
  ghostHp: number;
  mp: number;
  gold: number;
  shards: number;
  hunterClassId: HunterClassId;
  unspentPoints: number;
  stats: Stats;
  dayCycle: number;
  dailyPenaltyRisk: boolean;
  decisionsCount: number;
  combatsWon: number;
  totalDamageDealt: number;
  questsClaimed: number;
  hiddenQuestsFound: number;
  flags: string[];
  visitedNodes: string[];
}

export interface RunSummary {
  outcome: 'victory' | 'gameover';
  endingTitle: string;
  endingSubtitle: string;
  playerName: string;
  level: number;
  rank: HunterRank;
  jobClass: string;
  questsClaimed: number;
  hiddenQuestsFound: number;
  combatsWon: number;
  decisionsCount: number;
  dayCycle: number;
  chapterReached: number;
}

export interface GameState {
  version: number;
  phase: GamePhase;
  player: PlayerState;
  currentNodeId: string;
  lastNodeResult: string | null;
  quests: Quest[];
  skills: Skill[];
  inventory: InventoryItem[];
  characters: CharacterProfile[];
  regions: WorldRegion[];
  currentRegionId: string;
  exploreSceneOverride: SceneKey | null;
  worldHour: number; // 0..23
  worldDay: number;
  worldWeather: WorldWeather;
  worldEvents: WorldEventEntry[];
  factions: FactionReputation;
  claimedLoyaltyIds: string[];
  defeatedBosses: string[];
  activeCompanionIds: CharacterId[];
  shadows: ShadowSoldier[];
  pendingShadowExtract: PendingShadowExtract | null;
  unlockedTitleIds: string[];
  equippedTitleId: string;
  bountiesCompleted: number;
  npcChats: Partial<Record<CharacterId, NpcChatMessage[]>>;
  npcTalkedCount: number;
  solvedPuzzles: PuzzleId[];
  seenCutscenes: string[];
  activeAiTurn: AiStoryTurn | null;
  aiHistory: AiStoryTurn[];
  combat: CombatState | null;
  log: LogEntry[];
  toasts: SystemToast[];
  nextId: number;
  runSummary: RunSummary | null;
  muted: boolean;
  ambientOn: boolean;
  narrationOn: boolean;
}

export interface WindowLayoutItem {
  open: boolean;
  x: number;
  y: number;
  z: number;
}

export type WindowLayoutMap = Record<FloatingWindowId, WindowLayoutItem>;
