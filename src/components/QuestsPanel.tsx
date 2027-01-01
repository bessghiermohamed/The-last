import { useState } from 'react';
import { Check, Lock, PlusCircle, Sparkles } from 'lucide-react';
import { FACTION_META } from '../game/economyData';
import { filterQuestsByCategory } from '../game/engine';
import { QUEST_CATEGORY_LABELS } from '../game/storyData';
import type { Quest, QuestCategory } from '../game/types';

interface QuestsPanelProps {
  quests: Quest[];
  onAdvanceObjective: (questId: string, objectiveId: string) => void;
  onClaimReward: (questId: string) => void;
  onGenerateBounty: () => void;
}

const FILTER_TABS: Array<QuestCategory | 'all'> = [
  'all',
  'main',
  'bounty',
  'daily',
  'side',
  'hidden',
  'penalty',
];

export function QuestsPanel({
  quests,
  onAdvanceObjective,
  onClaimReward,
  onGenerateBounty,
}: QuestsPanelProps) {
  const [filter, setFilter] = useState<QuestCategory | 'all'>('all');

  const visibleQuests = filterQuestsByCategory(quests, filter);
  const readyCount = quests.filter((q) => q.status === 'completed').length;
  const activeBountyCount = quests.filter((q) => q.category === 'bounty' && q.status === 'active').length;

  return (
    <div className="p-4 space-y-3.5">
      {/* Interactive Segmented Filter Tabs */}
      <div
        role="tablist"
        aria-label="تقسيم المهام حسب النوع"
        className="flex flex-wrap gap-1 p-1 bg-[#060E1F] border border-[#5CA8F8]/20 rounded-sm"
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab;
          const tabCount = filterQuestsByCategory(quests, tab).filter(
            (q) => q.status === 'active' || q.status === 'completed'
          ).length;

          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab)}
              className={`flex-1 min-w-[68px] px-2 py-1.5 text-[11px] font-medium rounded-[2px] transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                active
                  ? tab === 'penalty'
                    ? 'bg-[#6F2028] text-white'
                    : 'bg-[#1F4A84] text-white'
                  : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
              }`}
            >
              <span>{QUEST_CATEGORY_LABELS[tab]}</span>
              {tabCount > 0 ? (
                <span className="font-mono-num text-[10px] opacity-80">{tabCount}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {readyCount > 0 ? (
        <div className="text-xs text-[#F0CB75] px-3 py-2 bg-[#162034] border border-[#E5B85C]/35 rounded-sm flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>لديك {readyCount} مهمة مكتملة جاهزة لاستلام المكافأة.</span>
        </div>
      ) : null}

      {(filter === 'bounty' || filter === 'all') ? (
        <button
          type="button"
          onClick={onGenerateBounty}
          disabled={activeBountyCount >= 3}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-[#132E59] hover:bg-[#1D4480] disabled:opacity-45 disabled:cursor-not-allowed border border-[#67B5FF]/45 text-xs font-medium text-[#EAF4FF] rounded-sm transition-colors"
        >
          <PlusCircle className="w-3.5 h-3.5 text-[#E5B85C]" />
          <span>
            {activeBountyCount >= 3
              ? 'لديك الحد الأقصى من عقود الصيد النشطة (3)'
              : 'توليد عقد صيد جديد'}
          </span>
        </button>
      ) : null}

      {/* Quest Cards */}
      <div className="space-y-3">
        {visibleQuests.length === 0 ? (
          <p className="text-xs text-[#88A0BE] text-center py-8">
            لا توجد مهام نشطة ضمن هذا التصنيف حالياً.
          </p>
        ) : (
          visibleQuests.map((quest) => {
            const isHiddenMystery = quest.category === 'hidden' && quest.status === 'locked';
            const isPenalty = quest.category === 'penalty';
            const isMain = quest.category === 'main';
            const isCompleted = quest.status === 'completed';
            const isClaimed = quest.status === 'claimed';
            const isLocked = quest.status === 'locked' && !isHiddenMystery;

            const statusLabel = isHiddenMystery
              ? 'غير مكتشفة'
              : isClaimed
              ? 'مُستلمة'
              : isCompleted
              ? 'مكتملة'
              : isLocked
              ? 'مغلقة'
              : 'نشطة';

            const categoryTone = isPenalty
              ? 'text-[#F58587]'
              : quest.category === 'hidden'
              ? 'text-[#E5B85C]'
              : isMain
              ? 'text-[#78BDFF]'
              : quest.category === 'daily'
              ? 'text-[#3CD19F]'
              : 'text-[#B5C6DC]';

            return (
              <article
                key={quest.id}
                className={`p-3.5 border rounded-sm space-y-2.5 ${
                  isPenalty
                    ? 'bg-[#1D101B]/85 border-[#EF5E61]/42'
                    : isCompleted
                    ? 'bg-[#0F2138]/90 border-[#E5B85C]/45'
                    : isClaimed
                    ? 'bg-[#081020]/60 border-white/10 opacity-75'
                    : 'bg-[#0A162C]/85 border-[#5CA8F8]/22'
                }`}
              >
                {/* Unboxed metadata line */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={categoryTone}>
                    {QUEST_CATEGORY_LABELS[quest.category]} · الرتبة {quest.rank}
                    {quest.isAiGenerated ? ' · مولّدة من القصة' : ''}
                  </span>
                  <span
                    className={
                      isCompleted
                        ? 'text-[#F0CB75] font-medium'
                        : isClaimed
                        ? 'text-[#3CD19F]'
                        : isPenalty
                        ? 'text-[#FF9597]'
                        : 'text-[#8FA8C8]'
                    }
                  >
                    {statusLabel}
                  </span>
                </div>

                <h4 className="font-display text-sm font-semibold text-[#F4F8FD]">
                  {isHiddenMystery ? 'مهمة مخفية لم تُكتشف بعد' : quest.title}
                </h4>

                <p className="text-xs text-[#9BB4D3] leading-relaxed">
                  {isHiddenMystery
                    ? 'قد تظهر هذه المهمة عند تدقيق التفاصيل أو النجاح في اختبارات الإدراك.'
                    : isLocked
                    ? `تُفتح هذه المهمة عند الوصول إلى الفصل ${quest.chapterHint ?? 2}.`
                    : quest.summary}
                </p>

                {/* Objectives with interactive buttons for daily/side/penalty */}
                {!isHiddenMystery && !isLocked ? (
                  <div className="space-y-2 pt-1">
                    {quest.objectives.map((obj) => {
                      const pct = Math.min(100, (obj.current / Math.max(1, obj.target)) * 100);
                      const canAct =
                        Boolean(obj.actionLabel) &&
                        quest.status === 'active' &&
                        obj.current < obj.target;

                      return (
                        <div key={obj.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-[#D4E2F3]">{obj.label}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono-num text-[#B5CAE5]">
                                {obj.current}/{obj.target}
                              </span>
                              {canAct ? (
                                <button
                                  type="button"
                                  onClick={() => onAdvanceObjective(quest.id, obj.id)}
                                  className={`px-2 py-0.5 text-[10px] font-medium rounded-[2px] border transition-colors ${
                                    isPenalty
                                      ? 'bg-[#5A1D25] hover:bg-[#7A2732] border-[#EF5E61]/55 text-white'
                                      : 'bg-[#15315A] hover:bg-[#1E4782] border-[#66B4FF]/45 text-[#EAF4FF]'
                                  }`}
                                >
                                  {obj.actionLabel}
                                </button>
                              ) : obj.current >= obj.target ? (
                                <Check className="w-3.5 h-3.5 text-[#3CD19F]" />
                              ) : null}
                            </div>
                          </div>
                          <div className="h-1 bg-[#142038] overflow-hidden rounded-[2px]">
                            <div
                              className={`h-full transition-all duration-150 ${
                                isPenalty ? 'bg-[#EF5E61]' : 'bg-[#3CD19F]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {/* Reward Line */}
                {!isHiddenMystery ? (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
                    <span className="text-[#9AB2D1] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                      <span><span dir="ltr" className="font-mono-num">+{quest.reward.xp}</span> خبرة</span>
                      <span aria-hidden="true">·</span>
                      <span><span dir="ltr" className="font-mono-num">+{quest.reward.gold}</span> ذهب</span>
                      {quest.reward.shards ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span><span dir="ltr" className="font-mono-num">+{quest.reward.shards}</span> شظايا</span>
                        </>
                      ) : null}
                      {quest.reward.statPoints ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span><span dir="ltr" className="font-mono-num">+{quest.reward.statPoints}</span> نقاط</span>
                        </>
                      ) : null}
                      {quest.reward.factionId && quest.reward.factionRep ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#F0CB75]">
                            <span dir="ltr" className="font-mono-num">+{quest.reward.factionRep}%</span>{' '}
                            {FACTION_META[quest.reward.factionId].shortLabel}
                          </span>
                        </>
                      ) : null}
                    </span>

                    {isCompleted ? (
                      <button
                        type="button"
                        onClick={() => onClaimReward(quest.id)}
                        className="px-3 py-1 bg-[#C89B3C] hover:bg-[#DAA945] text-[#08101E] font-semibold rounded-[2px] transition-colors whitespace-nowrap"
                      >
                        استلام المكافأة
                      </button>
                    ) : isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-[#627793]" />
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
