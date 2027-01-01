import { useState } from 'react';
import { Award, Check, Lock, Plus } from 'lucide-react';
import { getEffectiveStats } from '../game/engine';
import { TITLE_CATALOG } from '../game/expansionData';
import { STAT_META } from '../game/storyData';
import type { DerivedStats, InventoryItem, PlayerState, StatKey } from '../game/types';
import { StatRadarChart } from './StatRadarChart';

interface StatusPanelProps {
  player: PlayerState;
  derived: DerivedStats;
  inventory: InventoryItem[];
  unlockedTitleIds: string[];
  equippedTitleId: string;
  onAllocateStat: (stat: StatKey) => void;
  onEquipTitle: (titleId: string) => void;
}

const STAT_KEYS: StatKey[] = ['str', 'agi', 'vit', 'int', 'per', 'wil'];

export function StatusPanel({
  player,
  derived,
  inventory,
  unlockedTitleIds,
  equippedTitleId,
  onAllocateStat,
  onEquipTitle,
}: StatusPanelProps) {
  const [view, setView] = useState<'stats' | 'titles'>('stats');
  const effective = getEffectiveStats(player.stats, inventory);
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));
  const activeTitleDef = TITLE_CATALOG.find((t) => t.id === equippedTitleId);

  return (
    <div className="p-4 space-y-4">
      {/* Hunter Identity Summary */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#5CA8F8]/20">
        <div>
          <div className="flex items-baseline gap-2">
            <h3 className="font-display text-lg font-bold text-[#F5F9FF]">
              {player.name}
            </h3>
            <span className="font-mono-num text-xs text-[#F0CB75]">
              الرتبة {player.rank}
            </span>
          </div>
          <p className="text-xs text-[#95ADC9] mt-0.5">
            {player.jobClass} · {activeTitleDef ? activeTitleDef.name : player.title}
          </p>
        </div>

        <div className="text-left shrink-0">
          <span className="block text-[10px] text-[#8DA4C2]">المستوى</span>
          <span className="font-mono-num text-xl font-semibold text-[#78BDFF]">
            {player.level}
          </span>
        </div>
      </div>

      {/* Segmented Switch: Stats vs Titles */}
      <div
        role="tablist"
        aria-label="الإحصائيات والألقاب"
        className="grid grid-cols-2 gap-1 p-1 bg-[#060E1F] border border-[#5CA8F8]/20 rounded-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === 'stats'}
          onClick={() => setView('stats')}
          className={`py-1.5 px-2 text-xs font-medium rounded-[2px] transition-colors ${
            view === 'stats' ? 'bg-[#1F4A84] text-white' : 'text-[#9AB2D1] hover:text-white'
          }`}
        >
          الإحصائيات
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'titles'}
          onClick={() => setView('titles')}
          className={`py-1.5 px-2 text-xs font-medium rounded-[2px] inline-flex items-center justify-center gap-1 transition-colors ${
            view === 'titles' ? 'bg-[#1F4A84] text-white' : 'text-[#9AB2D1] hover:text-white'
          }`}
        >
          <Award className="w-3.5 h-3.5 text-[#E5B85C]" />
          <span>الألقاب ({unlockedTitleIds.length}/{TITLE_CATALOG.length})</span>
        </button>
      </div>

      {view === 'titles' ? (
        <div className="space-y-2.5">
          {TITLE_CATALOG.map((title) => {
            const unlocked = unlockedTitleIds.includes(title.id);
            const equipped = equippedTitleId === title.id;
            const bonusParts: string[] = [];
            for (const [k, v] of Object.entries(title.statBonus)) {
              if (v) bonusParts.push(`+${v} ${STAT_META[k as StatKey].short}`);
            }
            if (title.attackBonus) bonusParts.push(`+${title.attackBonus} هجوم`);
            if (title.defenseBonus) bonusParts.push(`+${title.defenseBonus} دفاع`);
            if (title.critBonus) bonusParts.push(`+${title.critBonus}% حرجة`);

            return (
              <div
                key={title.id}
                className={`p-3 rounded-sm border space-y-1.5 ${
                  equipped
                    ? 'bg-[#112545] border-[#E5B85C]/65'
                    : unlocked
                    ? 'bg-[#0A1730] border-[#5CA8F8]/28'
                    : 'bg-[#070E1C]/65 border-white/10 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-display font-bold text-[#F5F9FF]">{title.name}</span>
                  <span className="font-mono-num text-[#E5B85C]">الرتبة {title.rarity}</span>
                </div>
                <p className="text-[11px] text-[#9BB4D3] leading-relaxed">{title.description}</p>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8 text-[10.5px]">
                  <span className={unlocked ? 'text-[#7BE2BE]' : 'text-[#8499B5]'}>
                    {unlocked ? bonusParts.join(' · ') : title.unlockHint}
                  </span>
                  {equipped ? (
                    <span className="inline-flex items-center gap-1 text-[#F0CB75] font-medium shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>مجهّز</span>
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipTitle(title.id)}
                      className="px-2.5 py-1 bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] font-semibold rounded-[2px] transition-colors shrink-0"
                    >
                      تجهيز
                    </button>
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-[#5D728F] shrink-0" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
      {/* XP Progress */}
      <div>
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="text-[#9AB2D1]">التقدم إلى المستوى التالي</span>
          <span dir="ltr" className="font-mono-num text-[#E9C470]">
            {player.xp} / {player.xpToNext}
          </span>
        </div>
        <div className="h-1.5 bg-[#152239] overflow-hidden rounded-[2px]">
          <div
            className="h-full bg-[#E5B85C] transition-all duration-200"
            style={{ width: `${xpPct}%` }}
          />
        </div>
      </div>

      {/* Radar Chart */}
      <div className="py-1 border-b border-white/10">
        <StatRadarChart stats={effective} />
      </div>

      {/* Unspent Stat Points Callout */}
      <div className="flex items-center justify-between text-xs px-3 py-2 bg-[#0C1B36] border border-[#5CA8F8]/22 rounded-sm">
        <span className="text-[#BBD2EE]">النقاط المتاحة للتوزيع</span>
        <span
          className={`font-mono-num text-sm font-semibold ${
            player.unspentPoints > 0 ? 'text-[#F0CB75]' : 'text-[#768DA9]'
          }`}
        >
          {player.unspentPoints}
        </span>
      </div>

      {/* Core Stats List */}
      <div className="space-y-2.5">
        {STAT_KEYS.map((key) => {
          const base = player.stats[key];
          const eff = effective[key];
          const bonus = eff - base;
          const barPct = Math.min(100, (eff / 28) * 100);

          return (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-[#EBF2FB]">
                    {STAT_META[key].label}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span dir="ltr" className="font-mono-num text-[#F5F9FF] font-medium inline-flex items-center gap-1">
                    <span>{base}</span>
                    {bonus > 0 ? (
                      <span className="text-[#3CD19F]">+{bonus}</span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    disabled={player.unspentPoints <= 0}
                    onClick={() => onAllocateStat(key)}
                    aria-label={`زيادة إحصائية ${STAT_META[key].label}`}
                    title={STAT_META[key].description}
                    className={`w-6 h-6 inline-flex items-center justify-center rounded-sm border transition-colors ${
                      player.unspentPoints > 0
                        ? 'bg-[#17335E] hover:bg-[#234C87] border-[#66B4FF]/55 text-[#EAF4FF]'
                        : 'bg-[#091224] border-white/10 text-[#4F637D] cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="h-1 bg-[#142038] overflow-hidden rounded-[2px]">
                <div
                  className="h-full bg-[#4EA8FF] transition-all duration-150"
                  style={{ width: `${barPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Derived Combat Metrics */}
      <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#8EA7C6]">الهجوم</span>
          <span className="font-mono-num text-[#F1F6FC] font-medium">{derived.attack}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#8EA7C6]">الدفاع</span>
          <span className="font-mono-num text-[#F1F6FC] font-medium">{derived.defense}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#8EA7C6]">الحرجة</span>
          <span className="font-mono-num text-[#F0CB75] font-medium">{derived.critChance}%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#8EA7C6]">المراوغة</span>
          <span className="font-mono-num text-[#3CD19F] font-medium">{Math.round(derived.evasion)}%</span>
        </div>
        <div className="flex items-center justify-between col-span-2 pt-1.5 border-t border-white/5">
          <span className="text-[#8EA7C6]">الرصيد الذهبي</span>
          <span className="font-mono-num text-[#F0CB75] font-semibold">{player.gold}</span>
        </div>
        <div className="flex items-center justify-between col-span-2">
          <span className="text-[#8EA7C6]">شظايا الصدع</span>
          <span className="font-mono-num text-[#8AC9FF] font-semibold">{player.shards ?? 0}</span>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
