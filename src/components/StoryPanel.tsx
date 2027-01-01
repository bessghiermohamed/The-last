import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  Send,
  Shield,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import {
  calculateStatCheckChance,
  getEffectiveStats,
} from '../game/engine';
import { CHARACTER_IMAGES, STAT_META } from '../game/storyData';
import type {
  AiStoryTurn,
  CharacterId,
  CombatState,
  DerivedStats,
  InventoryItem,
  PlayerState,
  PuzzleId,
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
  onChoose: (choice: StoryChoice) => void;
  onCombatAction: (action: { type: 'attack' } | { type: 'guard' } | { type: 'skill'; skillId: string }) => void;
  onUseItem: (itemId: string) => void;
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
  onChoose,
  onCombatAction,
  onUseItem,
  onSubmitAiAction,
  onDismissAiTurn,
}: StoryPanelProps) {
  const [customAction, setCustomAction] = useState('');
  const effectiveStats = getEffectiveStats(player.stats, inventory);
  const consumables = inventory.filter((i) => i.category === 'consumable' && i.quantity > 0);
  const activeSkills = skills.filter((s) => s.unlocked && s.kind === 'active');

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

    return (
      <div
        key={`combat-${combat.templateId}`}
        className={`p-5 space-y-5 ${combat.playerHit ? 'animate-sys-shake' : ''}`}
      >
        {/* Enemy Header & Intent Telegraph */}
        <div className="space-y-3 pb-4 border-b border-[#5CA8F8]/20">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#90A9C9]">
                مواجهة تكتيكية · الجولة{' '}
                <span className="font-mono-num text-[#EAF1FA]">{combat.turn}</span>
                {combat.bossPhaseTwo ? ' · المرحلة الثانية' : ''}
              </p>
              <h3 className="font-display text-xl font-bold text-[#F5F9FF] mt-0.5">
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

          {/* Enemy HP bar with trailing damage ghost */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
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

          {/* Telegraphed Enemy Intent */}
          <div className="bg-[#0B172F] border border-[#5CA8F8]/22 px-3.5 py-2.5 rounded-sm flex items-start gap-2.5">
            <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${intentColor}`} />
            <div className="text-xs leading-relaxed">
              <span className={`font-semibold ${intentColor}`}>
                النية القادمة: {combat.currentIntent.label}
                {combat.currentIntent.damage > 0
                  ? ` (تقدير الضرر ~${Math.max(4, Math.round(combat.currentIntent.damage - derived.defense * 0.55))})`
                  : ''}
              </span>
              <p className="text-[#9AB2D1] mt-0.5">{combat.currentIntent.description}</p>
            </div>
          </div>
        </div>

        {/* Combat Feedback */}
        <p className="text-sm text-[#D6E4F5] leading-relaxed bg-[#081226]/75 px-3.5 py-2.5 border border-white/10 rounded-sm">
          {combat.lastFeedback}
        </p>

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
              <span className="font-mono-num text-[11px] text-[#9CCBFF]">+6 طاقة</span>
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
              <span className="font-mono-num text-[11px] text-[#7BE2BE]">-55% · +12 طاقة</span>
            </button>
          </div>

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
                      <div className="shrink-0 text-left font-mono-num text-[11px] leading-tight">
                        <div
                          className={
                            chance >= 70
                              ? 'text-[#3CD19F]'
                              : chance >= 48
                              ? 'text-[#F0CB75]'
                              : 'text-[#F58183]'
                          }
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
