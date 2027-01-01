import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  FlaskConical,
  Ghost,
  KeyRound,
  Loader2,
  Lock,
  Send,
  Shield,
  Skull,
  Sparkles,
  Swords,
  User,
  Users,
  Zap,
} from 'lucide-react';
import {
  calculateStatCheckChance,
  getEffectiveStats,
} from '../game/engine';
import { BOSS_IMAGES, COMPANION_BY_ID, STATUS_META } from '../game/expansionData';
import { CHARACTER_IMAGES, STAT_META } from '../game/storyData';
import type {
  AiStoryTurn,
  CharacterId,
  CombatState,
  DerivedStats,
  InventoryItem,
  PendingShadowExtract,
  PlayerState,
  PuzzleId,
  ShadowSoldier,
  Skill,
  StoryChoice,
  StoryNode,
} from '../game/types';

interface StoryPanelProps {
  node: StoryNode;
  player: PlayerState;
  derived: DerivedStats;
  inventory: InventoryItem[];
  skills: Skill[];
  combat: CombatState | null;
  lastNodeResult: string | null;
  solvedPuzzles: PuzzleId[];
  activeAiTurn: AiStoryTurn | null;
  aiLoading: boolean;
  aiError: string | null;
  activeCompanionIds: CharacterId[];
  shadows: ShadowSoldier[];
  pendingShadowExtract: PendingShadowExtract | null;
  onChoose: (choice: StoryChoice) => void;
  onCombatAction: (action: { type: 'attack' } | { type: 'guard' } | { type: 'combo' } | { type: 'skill'; skillId: string }) => void;
  onUseItem: (itemId: string) => void;
  onExtractShadow: (bossId: string) => void;
  onDismissShadowExtract: () => void;
  onSubmitAiAction: (actionText: string) => void;
  onDismissAiTurn: () => void;
}

function SpeakerPortraitBadge({ characterId }: { characterId?: CharacterId }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [characterId]);

  if (!characterId) return null;
  const src = CHARACTER_IMAGES[characterId];
  if (!src) return null;

  return (
    <div className="w-12 h-14 rounded-sm border border-[#E5B85C]/45 bg-[#091429] overflow-hidden shrink-0">
      {!failed ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#78B4F2]">
          <User className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

function BossArtBanner({ templateId, name, rank, hitKey }: { templateId: string; name: string; rank: string; hitKey?: number }) {
  const [failed, setFailed] = useState(false);
  const src = BOSS_IMAGES[templateId];

  useEffect(() => {
    setFailed(false);
  }, [templateId]);

  return (
    <div
      key={hitKey ? `boss-${templateId}-${hitKey}` : `boss-${templateId}`}
      className={`relative h-36 sm:h-44 w-full rounded-sm overflow-hidden border border-[#E3565A]/45 bg-[#090F1E] ${hitKey ? 'animate-boss-hit' : ''}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <div className="w-full h-full bg-[radial-gradient(circle_at_50%_40%,rgba(227,86,90,0.34),rgba(9,15,30,0.96)_72%)] flex flex-col items-center justify-center gap-2 text-[#FF9EA0]">
          <svg viewBox="0 0 80 80" className="w-16 h-16 opacity-90" fill="none" aria-hidden="true">
            <polygon points="40,6 70,28 58,68 22,68 10,28" stroke="#E3565A" strokeWidth="2" opacity="0.7" />
            <polygon points="40,18 56,42 40,62 24,42" fill="#E3565A" opacity="0.22" stroke="#F0CB75" strokeWidth="1.4" />
            <circle cx="40" cy="40" r="6" fill="#F0CB75" />
          </svg>
          <span className="text-xs font-display font-semibold text-[#FFE2E3]">شعار خصم الرتبة {rank}</span>
        </div>
      )}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#060C18] via-[#060C18]/30 to-transparent" />
      <div className="absolute bottom-2.5 right-3 left-3 flex items-end justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FFD5D6]">
          <Skull className="w-3.5 h-3.5 text-[#FF7A7E]" />
          <span>{name}</span>
        </span>
        <span dir="ltr" className="font-mono-num text-[10.5px] px-2 py-0.5 rounded-[2px] bg-[#1E0F19]/90 border border-[#E3565A]/50 text-[#F4C96C]">
          Rank {rank}
        </span>
      </div>
    </div>
  );
}

export function StoryPanel({
  node,
  player,
  derived,
  inventory,
  skills,
  combat,
  lastNodeResult,
  solvedPuzzles,
  activeAiTurn,
  aiLoading,
  aiError,
  activeCompanionIds,
  shadows,
  pendingShadowExtract,
  onChoose,
  onCombatAction,
  onUseItem,
  onExtractShadow,
  onDismissShadowExtract,
  onSubmitAiAction,
  onDismissAiTurn,
}: StoryPanelProps) {
  const [customAction, setCustomAction] = useState('');
  const effectiveStats = getEffectiveStats(player.stats, inventory);
  const consumables = inventory.filter((i) => i.category === 'consumable' && i.quantity > 0);
  const activeSkills = skills.filter((s) => s.unlocked && s.kind === 'active');
  const activeShadows = shadows.filter((s) => s.active);
  const activeCompNames = activeCompanionIds
    .map((id) => COMPANION_BY_ID[id]?.name)
    .filter(Boolean) as string[];

  const handleAiFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customAction.trim();
    if (cleaned.length < 2 || aiLoading) return;
    setCustomAction('');
    onSubmitAiAction(cleaned);
  };

  if (combat) {
    const enemyHpPct = Math.max(0, Math.min(100, (combat.hp / Math.max(1, combat.maxHp)) * 100));
    const enemyGhostPct = Math.max(
      enemyHpPct,
      Math.min(100, (combat.ghostHp / Math.max(1, combat.maxHp)) * 100)
    );
    const intentColor =
      combat.currentIntent.type === 'heavy'
        ? 'text-[#FF8D8F]'
        : combat.currentIntent.type === 'drain'
        ? 'text-[#D6A6FF]'
        : combat.currentIntent.type === 'guard'
        ? 'text-[#9DCBFF]'
        : 'text-[#F0CB75]';

    const breakPct = Math.max(0, Math.min(100, (combat.breakCurrent / Math.max(1, combat.breakMax)) * 100));
    const comboReady = combat.comboCharge >= 100 && activeCompanionIds.length > 0;
    const isHitEnemy = combat.floatingPop && combat.floatingPop.tone !== 'heal' && combat.floatingPop.tone !== 'block';

    return (
      <div
        key={`combat-${combat.templateId}`}
        className={`p-4 sm:p-5 space-y-4 ${combat.playerHit ? 'animate-sys-shake' : ''}`}
      >
        {/* Boss Illustration Banner */}
        <BossArtBanner
          templateId={combat.templateId}
          name={combat.name}
          rank={combat.rank}
          hitKey={isHitEnemy ? combat.floatingPop?.id : undefined}
        />

        {/* Enemy Header & Intent Telegraph */}
        <div className="space-y-3 pb-3.5 border-b border-[#5CA8F8]/20">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#90A9C9]">
                مواجهة تكتيكية · الجولة{' '}
                <span dir="ltr" className="font-mono-num text-[#EAF1FA]">{combat.turn}</span>
                {combat.bossPhaseTwo ? ' · المرحلة الثانية' : ''}
              </p>
              <h3 className="font-display text-lg font-bold text-[#F5F9FF] mt-0.5">
                {combat.name}
              </h3>
              <p className="text-xs text-[#8DA5C4] mt-0.5">
                الرتبة {combat.rank} · {combat.title}
              </p>
            </div>

            {combat.floatingPop ? (
              <div
                key={combat.floatingPop.id}
                className={`font-display text-sm font-bold animate-float-pop ${
                  combat.floatingPop.tone === 'crit'
                    ? 'text-[#F4CB6E]'
                    : combat.floatingPop.tone === 'break'
                    ? 'text-[#9AD8FF]'
                    : combat.floatingPop.tone === 'heal'
                    ? 'text-[#4BE2B0]'
                    : combat.floatingPop.tone === 'block'
                    ? 'text-[#7CC0FF]'
                    : 'text-[#FF8386]'
                }`}
              >
                {combat.floatingPop.text}
              </div>
            ) : null}
          </div>

          {/* Enemy HP bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#C7D7EA]">صحة الخصم</span>
              <span dir="ltr" className="font-mono-num font-medium text-[#F5F9FF]">
                {Math.round(combat.hp)} / {combat.maxHp}
              </span>
            </div>
            <div className="relative h-3 bg-[#172136] overflow-hidden rounded-[2px]">
              <div
                className="absolute inset-y-0 right-0 bg-[#F4A7A8]/50 transition-all duration-500"
                style={{ width: `${enemyGhostPct}%` }}
              />
              <div
                className={`relative h-full transition-all duration-150 ${
                  combat.bossPhaseTwo ? 'bg-[#C7435B]' : 'bg-[#E3565A]'
                }`}
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>

          {/* Break / Stagger Gauge */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className={combat.brokenTurns > 0 ? 'text-[#7CC9FF] font-semibold' : 'text-[#E5C982]'}>
                {combat.brokenTurns > 0
                  ? `الخصم مكسور التوازن! (متبقٍ ${combat.brokenTurns} جولة · ضرر ×1.35)`
                  : 'شريط الكسر (Stagger)'}
              </span>
              <span dir="ltr" className="font-mono-num text-[#DCE8F8]">
                {Math.round(combat.breakCurrent)} / {combat.breakMax}
              </span>
            </div>
            <div className="h-2 bg-[#121D33] overflow-hidden rounded-[2px]">
              <div
                className={`h-full transition-all duration-200 ${
                  combat.brokenTurns > 0 ? 'bg-[#6CC4FF]' : 'bg-[#E5B85C]'
                }`}
                style={{ width: `${breakPct}%` }}
              />
            </div>
          </div>

          {/* Status Effect Indicators */}
          {combat.enemyStatuses.length > 0 ? (
            <div className="flex flex-wrap gap-2 text-[10.5px]">
              {combat.enemyStatuses.map((st) => {
                const sm = STATUS_META[st.id];
                return (
                  <span
                    key={st.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border bg-[#0A1529]"
                    style={{ borderColor: `${sm.colorHex}66`, color: sm.colorHex }}
                  >
                    <span>{sm.label}</span>
                    <span dir="ltr" className="font-mono-num opacity-90">{st.turns}T</span>
                  </span>
                );
              })}
            </div>
          ) : null}

          {/* Active Squad Summary (Companions + Shadows) */}
          {activeCompNames.length > 0 || activeShadows.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#BFD6F4] bg-[#081326]/80 px-3 py-1.5 rounded-sm border border-[#5CA8F8]/20">
              {activeCompNames.length > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#7DC2FF]" />
                  <span>الرفاق: {activeCompNames.join(' · ')}</span>
                </span>
              ) : null}
              {activeShadows.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-[#D4B6FF]">
                  <Ghost className="w-3.5 h-3.5" />
                  <span>الظلال النشطة: {activeShadows.map((s) => s.name).join(' · ')}</span>
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Telegraphed Enemy Intent */}
          <div className="bg-[#0B172F] border border-[#5CA8F8]/22 px-3.5 py-2 rounded-sm flex items-start gap-2.5">
            <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${intentColor}`} />
            <div className="text-xs leading-relaxed">
              <span className={`font-semibold ${intentColor}`}>
                {combat.brokenTurns > 0
                  ? 'العدو عاجز عن الهجوم هذه الجولة!'
                  : `النية القادمة: ${combat.currentIntent.label}${
                      combat.currentIntent.damage > 0
                        ? ` (تقدير الضرر ~${Math.max(4, Math.round(combat.currentIntent.damage - derived.defense * 0.55))})`
                        : ''
                    }`}
              </span>
              <p className="text-[#9AB2D1] mt-0.5">{combat.currentIntent.description}</p>
            </div>
          </div>
        </div>

        {/* Combat Feedback + Assist Notes */}
        <div className="space-y-1.5">
          <p className="text-sm text-[#D6E4F5] leading-relaxed bg-[#081226]/75 px-3.5 py-2.5 border border-white/10 rounded-sm">
            {combat.lastFeedback}
          </p>
          {combat.companionAssistNote ? (
            <p className="text-[11px] text-[#9ED1FF] bg-[#0B1E38]/85 px-3 py-1.5 border border-[#5CA8F8]/28 rounded-sm">
              {combat.companionAssistNote}
            </p>
          ) : null}
          {combat.shadowAssistNote ? (
            <p className="text-[11px] text-[#D7BAFF] bg-[#18122D]/85 px-3 py-1.5 border border-[#A57BFF]/30 rounded-sm animate-shadow-surge">
              {combat.shadowAssistNote}
            </p>
          ) : null}
        </div>

        {/* Core Actions */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onCombatAction({ type: 'attack' })}
              className="flex items-center justify-between gap-2 px-4 py-3 bg-[#152D54] hover:bg-[#1E3E72] border border-[#61B2FF]/45 text-[#F4F8FD] text-sm font-medium rounded-sm transition-colors text-right"
            >
              <span className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#70BCFF]" />
                هجوم أساسي
              </span>
              <span dir="ltr" className="font-mono-num text-[11px] text-[#9CCBFF]">+6 MP</span>
            </button>

            <button
              type="button"
              onClick={() => onCombatAction({ type: 'guard' })}
              className="flex items-center justify-between gap-2 px-4 py-3 bg-[#0E1E38] hover:bg-[#172E52] border border-[#5CA8F8]/28 text-[#EAF1FA] text-sm font-medium rounded-sm transition-colors text-right"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#3CD19F]" />
                دفاع واستعادة
              </span>
              <span dir="ltr" className="font-mono-num text-[11px] text-[#7BE2BE]">-55% · +12 MP</span>
            </button>
          </div>

          {/* Combo Attack Bar & Button */}
          {activeCompanionIds.length > 0 ? (
            <button
              type="button"
              disabled={!comboReady}
              onClick={() => onCombatAction({ type: 'combo' })}
              className={`w-full px-4 py-2.5 rounded-sm border text-right transition-colors space-y-1.5 ${
                comboReady
                  ? 'bg-[#2C2109] hover:bg-[#3F300D] border-[#E5B85C] text-[#FFF1C9]'
                  : 'bg-[#091426] border-white/12 text-[#8EA6C4] cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className={`w-4 h-4 ${comboReady ? 'text-[#F4CB6E]' : 'text-[#6E86A6]'}`} />
                  <span>{comboReady ? 'إطلاق الضربة المدمجة!' : 'مقياس الضربة المدمجة مع الرفاق'}</span>
                </span>
                <span dir="ltr" className="font-mono-num">{Math.round(combat.comboCharge)}%</span>
              </div>
              <div className="h-1.5 bg-[#152036] rounded-[2px] overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${comboReady ? 'bg-[#F4CB6E]' : 'bg-[#65B3FF]'}`}
                  style={{ width: `${Math.min(100, combat.comboCharge)}%` }}
                />
              </div>
            </button>
          ) : null}

          {/* Unlocked Active Skills */}
          {activeSkills.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#8FA8C8]">المهارات القتالية</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeSkills.map((skill) => {
                  const canAfford = player.mp >= skill.mpCost;
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onCombatAction({ type: 'skill', skillId: skill.id })}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border text-right rounded-sm transition-colors ${
                        canAfford
                          ? 'bg-[#0C1933] hover:bg-[#162C54] border-[#E5B85C]/35 text-[#F4F8FD]'
                          : 'bg-[#091224] border-white/10 text-[#60748E] cursor-not-allowed'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {skill.effectType === 'insight' ? (
                          <Eye className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
                        )}
                        <span className="text-xs font-medium truncate">{skill.name}</span>
                      </span>
                      <span className="font-mono-num text-[11px] text-[#7FC0FF] shrink-0">
                        {skill.mpCost} MP
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Quick Potions */}
          {consumables.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#8FA8C8]">استخدام سريع</p>
              <div className="flex flex-wrap gap-2">
                {consumables.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUseItem(item.id)}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-[#0C1C30] hover:bg-[#15314F] border border-[#3CD19F]/35 text-[#D8F6EA] text-xs rounded-sm transition-colors"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-[#3CD19F]" />
                    <span>{item.name}</span>
                    <span className="font-mono-num text-[#8BE8C5]">×{item.quantity}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (activeAiTurn) {
    const deltaParts: string[] = [];
    if (activeAiTurn.xpDelta > 0) deltaParts.push(`+${activeAiTurn.xpDelta} XP`);
    if (activeAiTurn.goldDelta !== 0) {
      deltaParts.push(`${activeAiTurn.goldDelta > 0 ? '+' : ''}${activeAiTurn.goldDelta} G`);
    }
    if (activeAiTurn.shardsDelta && activeAiTurn.shardsDelta > 0) {
      deltaParts.push(`+${activeAiTurn.shardsDelta} Shards`);
    }
    if (activeAiTurn.hpDelta !== 0) {
      deltaParts.push(`${activeAiTurn.hpDelta > 0 ? '+' : ''}${activeAiTurn.hpDelta} HP`);
    }
    if (activeAiTurn.mpDelta !== 0) {
      deltaParts.push(`${activeAiTurn.mpDelta > 0 ? '+' : ''}${activeAiTurn.mpDelta} MP`);
    }

    return (
      <div className="p-5 sm:p-6 space-y-5 animate-sys-in">
        <div className="pb-3.5 border-b border-[#E5B85C]/28 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <SpeakerPortraitBadge characterId={activeAiTurn.characterId} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5B85C]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>مشهد تفاعلي بالذكاء الاصطناعي</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#9ACAFF]">{activeAiTurn.speaker}</span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F5F9FF] mt-1 leading-snug">
                {activeAiTurn.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismissAiTurn}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] bg-[#0D1E38] hover:bg-[#18345E] border border-[#5CA8F8]/30 text-[#CDE3FF] rounded-[2px] shrink-0 transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للفصل</span>
          </button>
        </div>

        {activeAiTurn.playerAction ? (
          <p className="text-xs text-[#9AB2D1] bg-[#081326] border border-white/10 px-3 py-2 rounded-sm">
            قرارك: «{activeAiTurn.playerAction}»
          </p>
        ) : null}

        {activeAiTurn.systemNote ? (
          <div className="px-3.5 py-2.5 bg-[#0C1A34]/85 border border-[#5CA8F8]/32 text-xs sm:text-sm text-[#B7DCFF] leading-relaxed rounded-sm">
            {activeAiTurn.systemNote}
          </div>
        ) : null}

        <div className="space-y-3 text-[15px] sm:text-base text-[#DCE7F6] leading-[1.85] max-w-[68ch]">
          {activeAiTurn.narrative.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        {deltaParts.length > 0 ? (
          <div
            dir="ltr"
            className="inline-flex flex-wrap items-center gap-3 px-3 py-1.5 bg-[#0A1830] border border-[#E5B85C]/30 rounded-sm font-mono-num text-xs text-[#F0CB75]"
          >
            {deltaParts.map((part, idx) => (
              <span key={idx}>{part}</span>
            ))}
          </div>
        ) : null}

        {activeAiTurn.spawnQuest ? (
          <div className="px-3.5 py-2.5 bg-[#10203A] border border-[#E5B85C]/45 rounded-sm text-xs text-[#F6DF9F] flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#E5B85C]" />
            <div>
              <p className="font-semibold">أُضيفت مهمة جديدة من القصة: {activeAiTurn.spawnQuest.title}</p>
              <p className="text-[#C8D8EC] mt-0.5">{activeAiTurn.spawnQuest.objectiveLabel}</p>
            </div>
          </div>
        ) : null}

        {aiError ? (
          <div className="px-3.5 py-2.5 bg-[#26111A] border border-[#EF5E61]/45 text-xs text-[#FFC3C4] rounded-sm">
            {aiError}
          </div>
        ) : null}

        {/* Suggested AI Follow-up Choices */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <p className="text-xs text-[#8FA8C8]">تابع المشهد أو اكتب فعلك بحرية</p>
          <div className="space-y-2">
            {activeAiTurn.choices.map((label, idx) => (
              <button
                key={idx}
                type="button"
                disabled={aiLoading}
                onClick={() => onSubmitAiAction(label)}
                className="w-full text-right px-4 py-2.5 border border-[#5CA8F8]/30 bg-[#0B172E]/85 hover:bg-[#13264A] hover:border-[#E5B85C]/55 text-sm text-[#EAF1FA] rounded-sm transition-colors disabled:opacity-55"
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAiFormSubmit} className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={customAction}
              onChange={(e) => setCustomAction(e.target.value)}
              maxLength={240}
              disabled={aiLoading}
              placeholder="اكتب فعلاً أو حواراً حراً..."
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-[#060E1D] border border-[#5CA8F8]/30 focus:border-[#E5B85C]/70 focus:outline-none text-[#F2F7FE] placeholder:text-[#6B82A0] rounded-sm"
            />
            <button
              type="submit"
              disabled={aiLoading || customAction.trim().length < 2}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#173665] hover:bg-[#234E8F] disabled:opacity-50 border border-[#69B7FF]/55 text-white text-xs font-medium rounded-sm transition-colors shrink-0"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>إرسال</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div key={node.id} className="p-5 sm:p-6 space-y-5">
      {/* Chapter & Node Header with Character Portrait */}
      <div className="pb-3.5 border-b border-[#5CA8F8]/20 flex items-start gap-3.5">
        <SpeakerPortraitBadge characterId={node.characterId} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8DA8C9]">
            <span>{node.chapterTitle}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#E5B85C]">{node.speaker}</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F5F9FF] mt-1 leading-snug [text-wrap:balance]">
            {node.title}
          </h3>
        </div>
      </div>

      {/* System Notice if present */}
      {node.systemNote ? (
        <div className="px-3.5 py-2.5 bg-[#0C1A34]/85 border border-[#5CA8F8]/32 text-xs sm:text-sm text-[#B7DCFF] leading-relaxed rounded-sm">
          {node.systemNote}
        </div>
      ) : null}

      {/* Post-Victory Shadow Extraction Prompt (Arise!) */}
      {pendingShadowExtract ? (
        <div className="p-4 bg-[#17112E]/95 border border-[#B08BFF]/65 rounded-sm space-y-2.5 animate-shadow-surge">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-[11px] text-[#D7BAFF] inline-flex items-center gap-1.5 font-semibold">
                <Ghost className="w-4 h-4" />
                <span>فرصة استخلاص الظل!</span>
              </p>
              <h4 className="font-display text-base font-bold text-white">
                {pendingShadowExtract.shadowName}
              </h4>
              <p className="text-xs text-[#C7BEDD]">
                من الزعيم المهزوم «{pendingShadowExtract.name}» · الرتبة {pendingShadowExtract.rank} · التكلفة: 2 شظايا صدع
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={(player.shards ?? 0) < 2}
              onClick={() => onExtractShadow(pendingShadowExtract.bossId)}
              className="flex-1 min-w-[140px] py-2 px-3 bg-[#7A4CE0] hover:bg-[#8E62ED] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold rounded-[2px] transition-colors"
            >
              استخلص الظل الآن! (Arise)
            </button>
            <button
              type="button"
              onClick={onDismissShadowExtract}
              className="py-2 px-3 bg-[#0E182B] hover:bg-[#192845] border border-white/15 text-[#B5C6DC] text-xs rounded-[2px] transition-colors"
            >
              تجاهل
            </button>
          </div>
        </div>
      ) : null}

      {/* Previous Choice Outcome Notice */}
      {lastNodeResult ? (
        <div className="px-3.5 py-2 bg-[#101D33] border border-[#E5B85C]/35 text-xs text-[#F2D590] rounded-sm">
          {lastNodeResult}
        </div>
      ) : null}

      {/* Narrative Prose */}
      <div className="space-y-3.5 text-[15px] sm:text-base text-[#DCE7F6] leading-[1.85] max-w-[68ch]">
        {node.body.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>

      {/* Branching Choices */}
      {node.choices.length > 0 ? (
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <p className="text-xs text-[#8FA8C8]">اختر قرارك</p>
          <div className="space-y-2.5">
            {node.choices.map((choice) => {
              const missingMp = choice.requireMp ? player.mp < choice.requireMp : false;
              const missingGold = choice.requireGold ? player.gold < choice.requireGold : false;
              const missingItem = choice.requireItemId
                ? !inventory.some((i) => i.id === choice.requireItemId)
                : false;
              const missingFlag = choice.requireFlag
                ? !player.flags.includes(choice.requireFlag)
                : false;
              const locked = missingMp || missingGold || missingItem || missingFlag;
              const opensUnsolvedPuzzle =
                choice.openPuzzleId && !solvedPuzzles.includes(choice.openPuzzleId);

              const chance = choice.check
                ? calculateStatCheckChance(
                    effectiveStats[choice.check.stat],
                    choice.check.difficulty
                  )
                : null;

              const toneBorder =
                locked
                  ? 'border-white/10 bg-[#081020]/70 text-[#697E98]'
                  : choice.tone === 'danger'
                  ? 'border-[#EF5E61]/40 bg-[#1B1220]/80 hover:bg-[#2A1728]/90 hover:border-[#EF5E61]/70 text-[#FCECEE]'
                  : choice.tone === 'arcane'
                  ? 'border-[#E5B85C]/35 bg-[#101C33]/85 hover:bg-[#192A48]/95 hover:border-[#E5B85C]/65 text-[#F6F1E5]'
                  : choice.tone === 'bold'
                  ? 'border-[#5DB3FF]/45 bg-[#0E203E]/90 hover:bg-[#16305C] hover:border-[#7AC2FF]/75 text-[#F2F7FE]'
                  : 'border-[#5CA8F8]/26 bg-[#0B172E]/85 hover:bg-[#13264A] hover:border-[#6DB6FF]/55 text-[#EAF1FA]';

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={locked}
                  onClick={() => onChoose(choice)}
                  className={`w-full text-right px-4 py-3 border rounded-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#78BDFF] ${toneBorder} ${
                    locked ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-snug flex items-center gap-2">
                        {locked ? (
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                        ) : opensUnsolvedPuzzle ? (
                          <KeyRound className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
                        ) : null}
                        <span>{choice.label}</span>
                      </div>
                      {choice.sublabel ? (
                        <p className="text-xs text-[#9AB2D1] mt-1">
                          {choice.sublabel}
                        </p>
                      ) : null}
                      {locked && missingItem ? (
                        <p className="text-[11px] text-[#E5B85C] mt-1">
                          يتطلب عنصراً مخفياً غير متاح حالياً
                        </p>
                      ) : null}
                      {locked && missingFlag ? (
                        <p className="text-[11px] text-[#E5B85C] mt-1">
                          يتطلب اكتشاف المهمة المخفية المقابلة أولاً
                        </p>
                      ) : null}
                    </div>

                    {choice.check && chance !== null && !locked ? (
                      <div className="shrink-0 text-left text-[11px] leading-tight">
                        <div
                          dir="ltr"
                          className={`font-mono-num ${
                            chance >= 70
                              ? 'text-[#3CD19F]'
                              : chance >= 48
                              ? 'text-[#F0CB75]'
                              : 'text-[#F58183]'
                          }`}
                        >
                          {chance}%
                        </div>
                        <div className="text-[#8DA4C2]">
                          {STAT_META[choice.check.stat].short}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Flexible AI Story Action Input */}
      {!node.isEnding ? (
        <div className="pt-3.5 border-t border-[#E5B85C]/20 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[#E5B85C]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>مسار مرن بالذكاء الاصطناعي — اكتب أي فعل خارج الخيارات</span>
          </div>

          <form onSubmit={handleAiFormSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={customAction}
              onChange={(e) => setCustomAction(e.target.value)}
              maxLength={240}
              disabled={aiLoading}
              placeholder="مثال: أستجوب الظل عند حافة الشاشة أو أتفاوض مع ليان..."
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-[#060E1D] border border-[#5CA8F8]/30 focus:border-[#E5B85C]/70 focus:outline-none text-[#F2F7FE] placeholder:text-[#6B82A0] rounded-sm"
            />
            <button
              type="submit"
              disabled={aiLoading || customAction.trim().length < 2}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#173665] hover:bg-[#234E8F] disabled:opacity-50 border border-[#69B7FF]/55 text-white text-xs font-medium rounded-sm transition-colors shrink-0"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>تنفيذ</span>
            </button>
          </form>

          {aiError ? (
            <div className="px-3 py-2 bg-[#26111A] border border-[#EF5E61]/45 text-[11px] text-[#FFC3C4] rounded-sm">
              {aiError}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
