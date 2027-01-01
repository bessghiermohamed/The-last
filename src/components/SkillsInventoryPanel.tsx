import { useState } from 'react';
import { Backpack, Crown, Ghost, ShieldCheck, Sparkles, TrendingUp, Users } from 'lucide-react';
import { HUNTER_CLASSES, applyDiscount } from '../game/economyData';
import { getItemSellPrice } from '../game/engine';
import { COMPANION_BY_ID } from '../game/expansionData';
import type {
  CharacterId,
  FactionReputation,
  HunterClassId,
  InventoryItem,
  PendingShadowExtract,
  ShadowSoldier,
  Skill,
} from '../game/types';

interface SkillsInventoryPanelProps {
  skills: Skill[];
  inventory: InventoryItem[];
  playerLevel: number;
  playerGold: number;
  playerShards: number;
  hunterClassId: HunterClassId;
  factions: FactionReputation;
  shadows: ShadowSoldier[];
  activeCompanionIds: CharacterId[];
  pendingShadowExtract: PendingShadowExtract | null;
  onUseItem: (itemId: string) => void;
  onEquipItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onAwakenClass: (classId: Exclude<HunterClassId, 'none'>) => void;
  onUpgradeSkill: (skillId: string) => void;
  onExtractShadow: (bossId: string) => void;
  onToggleShadowActive: (shadowId: string) => void;
  onUpgradeShadow: (shadowId: string) => void;
}

const ITEM_CATEGORY_LABELS: Record<string, string> = {
  consumable: 'مستهلك',
  weapon: 'سلاح',
  armor: 'درع',
  relic: 'أثر',
};

export function SkillsInventoryPanel({
  skills,
  inventory,
  playerLevel,
  playerGold,
  playerShards,
  hunterClassId,
  factions,
  shadows,
  activeCompanionIds,
  pendingShadowExtract,
  onUseItem,
  onEquipItem,
  onSellItem,
  onAwakenClass,
  onUpgradeSkill,
  onExtractShadow,
  onToggleShadowActive,
  onUpgradeShadow,
}: SkillsInventoryPanelProps) {
  const [tab, setTab] = useState<'skills' | 'class' | 'shadows' | 'inventory'>('skills');

  const activeClassDef =
    hunterClassId !== 'none'
      ? HUNTER_CLASSES.find((c) => c.id === hunterClassId)
      : undefined;
  const activeShadowCount = shadows.filter((s) => s.active).length;

  return (
    <div className="p-4 space-y-3.5">
      <div
        role="tablist"
        aria-label="المهارات والصحوة والظلال والمخزون"
        className="grid grid-cols-4 gap-1 p-1 bg-[#060E1F] border border-[#5CA8F8]/20 rounded-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'skills'}
          onClick={() => setTab('skills')}
          className={`py-1.5 px-1.5 text-[11px] font-medium rounded-[2px] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
            tab === 'skills'
              ? 'bg-[#1F4A84] text-white'
              : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>المهارات</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'class'}
          onClick={() => setTab('class')}
          className={`py-1.5 px-1.5 text-[11px] font-medium rounded-[2px] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
            tab === 'class'
              ? 'bg-[#1F4A84] text-white'
              : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
          }`}
        >
          <Crown className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
          <span>الصحوة</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'shadows'}
          onClick={() => setTab('shadows')}
          className={`py-1.5 px-1.5 text-[11px] font-medium rounded-[2px] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
            tab === 'shadows'
              ? 'bg-[#3C286D] text-white'
              : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
          }`}
        >
          <Ghost className="w-3.5 h-3.5 text-[#C8A6FF] shrink-0" />
          <span>الظلال</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'inventory'}
          onClick={() => setTab('inventory')}
          className={`py-1.5 px-1.5 text-[11px] font-medium rounded-[2px] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
            tab === 'inventory'
              ? 'bg-[#1F4A84] text-white'
              : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
          }`}
        >
          <Backpack className="w-3.5 h-3.5 shrink-0" />
          <span>المخزون</span>
        </button>
      </div>

      {tab === 'skills' ? (
        <div className="space-y-2.5">
          {skills.map((skill) => {
            const lv = skill.level ?? 1;
            const maxed = lv >= 5;
            const goldCost = applyDiscount(35 + lv * 25, factions.guild ?? 0);
            const shardCost = applyDiscount(2 + lv * 2, factions.academy ?? 0);
            const canUpgrade = skill.unlocked && !maxed && playerGold >= goldCost && playerShards >= shardCost;
            return (
              <article
                key={skill.id}
                className={`p-3 border rounded-sm space-y-1.5 ${
                  skill.unlocked
                    ? 'bg-[#0B172E]/88 border-[#5CA8F8]/26'
                    : 'bg-[#070E1C]/65 border-white/10 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={skill.unlocked ? 'text-[#78BDFF]' : 'text-[#788EA9]'}>
                    {skill.kind === 'active' ? 'نشطة' : 'كامنة'} · الرتبة {skill.rank}
                    {skill.unlocked ? (
                      <span dir="ltr" className="font-mono-num text-[#F0CB75] mr-1.5">
                        Lv.{lv}/5
                      </span>
                    ) : null}
                  </span>
                  <span className="font-mono-num text-[#E5B85C]">
                    {skill.unlocked
                      ? skill.mpCost > 0
                        ? `${skill.mpCost} MP`
                        : 'دائمة'
                      : 'غير مفتوحة'}
                  </span>
                </div>
                <h4 className="font-display text-sm font-semibold text-[#F4F8FD]">
                  {skill.name}
                </h4>
                <p className="text-xs text-[#9BB4D3] leading-relaxed">
                  {skill.description}
                </p>
                {skill.unlocked ? (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/8 text-[10.5px]">
                    <span className="text-[#9AB2D1] inline-flex items-center gap-2">
                      {maxed ? (
                        <span>الحد الأقصى</span>
                      ) : (
                        <>
                          <span dir="ltr" className="font-mono-num">{goldCost} G</span>
                          <span className="inline-flex items-center gap-1">
                            <span dir="ltr" className="font-mono-num">{shardCost}</span>
                            <span>شظايا</span>
                          </span>
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={() => onUpgradeSkill(skill.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#15315A] hover:bg-[#1E4680] disabled:opacity-45 disabled:cursor-not-allowed border border-[#66B4FF]/45 text-[#EAF4FF] rounded-[2px] transition-colors"
                    >
                      <TrendingUp className="w-3 h-3" />
                      <span>{maxed ? 'مكتمل' : 'تطوير'}</span>
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}

      {tab === 'class' ? (
        <div className="space-y-3">
          {activeClassDef ? (
            <div
              className="p-3.5 rounded-sm border bg-[#0C1D38]/95 space-y-2"
              style={{ borderColor: `${activeClassDef.accentHex}80` }}
            >
              <div className="flex items-center gap-2 text-xs text-[#F0CB75]">
                <Crown className="w-4 h-4" />
                <span>فئتك الحالية</span>
              </div>
              <h4 className="font-display text-base font-bold text-white">
                {activeClassDef.name}
              </h4>
              <p className="text-[11px] text-[#B9CCE3]">{activeClassDef.roleTag}</p>
              <p className="text-xs text-[#DCE7F6] leading-relaxed">
                {activeClassDef.description}
              </p>
            </div>
          ) : (
            <div className="p-2.5 bg-[#081326] border border-[#E5B85C]/28 rounded-sm text-[11px] text-[#C8D8EC] leading-relaxed">
              اختر مسار صحوة الصياد عند بلوغ المستوى 2 (6 شظايا صدع). ستحصل على مكافأة إحصائيات دائمة ومهارة نشطة + كامنة.
            </div>
          )}

          {HUNTER_CLASSES.map((cls) => {
            const isSelected = hunterClassId === cls.id;
            const lockedByChoice = hunterClassId !== 'none' && !isSelected;
            const canUnlock =
              hunterClassId === 'none' &&
              playerLevel >= cls.requiredLevel &&
              playerShards >= cls.shardCost;
            return (
              <div
                key={cls.id}
                className={`p-3 rounded-sm border space-y-2 ${
                  isSelected
                    ? 'bg-[#102546] border-[#E5B85C]/65'
                    : lockedByChoice
                    ? 'bg-[#070E1C]/65 border-white/10 opacity-55'
                    : 'bg-[#09152B]/92 border-[#5CA8F8]/26'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className="font-display text-sm font-bold"
                    style={{ color: cls.accentHex }}
                  >
                    {cls.name}
                  </h4>
                  <span className="text-[10px] text-[#9AB2D1]">{cls.roleTag}</span>
                </div>
                <p className="text-xs text-[#C6D5E8] leading-relaxed">
                  {cls.description}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8 text-[10.5px]">
                  <span className="text-[#E9C470] inline-flex items-center gap-2">
                    <span dir="ltr" className="font-mono-num">Lv.{cls.requiredLevel}+</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <span dir="ltr" className="font-mono-num">{cls.shardCost}</span>
                      <span>شظايا</span>
                    </span>
                  </span>
                  {isSelected ? (
                    <span className="text-[#7BE2BE] font-medium">مفعّل</span>
                  ) : lockedByChoice ? (
                    <span className="text-[#788EA9]">تم اختيار مسار آخر</span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnlock}
                      onClick={() => onAwakenClass(cls.id)}
                      className="px-3 py-1 bg-[#E5B85C] hover:bg-[#F0C873] disabled:opacity-45 disabled:cursor-not-allowed text-[#07101F] font-semibold rounded-[2px] transition-colors"
                    >
                      تفعيل الصحوة
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {tab === 'shadows' ? (
        <div className="space-y-3">
          {/* Active Companions Summary */}
          <div className="p-3 bg-[#09152B] border border-[#5CA8F8]/26 rounded-sm space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#88C6FF] font-medium">
                <Users className="w-3.5 h-3.5" />
                <span>الرفاق النشطون ({activeCompanionIds.length}/2)</span>
              </span>
              <span className="text-[10px] text-[#8DA8C9]">جنّدهم من تبويب السكان</span>
            </div>
            {activeCompanionIds.length === 0 ? (
              <p className="text-[11px] text-[#7D94B0]">لم تُجنّد أي رفيق بعد.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {activeCompanionIds.map((cid) => {
                  const def = COMPANION_BY_ID[cid];
                  if (!def) return null;
                  return (
                    <span
                      key={cid}
                      className="text-[10.5px] px-2 py-0.5 rounded-[2px] bg-[#102446] border border-[#5CA8F8]/35 text-[#EAF4FF]"
                    >
                      {def.name} · {def.comboName}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Shadow Extraction Card */}
          {pendingShadowExtract ? (
            <div className="p-3 bg-[#1A1233] border border-[#B08BFF]/60 rounded-sm space-y-2 animate-shadow-surge">
              <div className="text-xs text-[#DFC8FF] font-semibold">
                جاهز للاستخلاص: {pendingShadowExtract.shadowName}
              </div>
              <p className="text-[11px] text-[#BEB4D6]">
                التكلفة: 2 شظايا صدع (متاح لديك {playerShards})
              </p>
              <button
                type="button"
                disabled={playerShards < 2}
                onClick={() => onExtractShadow(pendingShadowExtract.bossId)}
                className="w-full py-1.5 bg-[#7A4CE0] hover:bg-[#8E62ED] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-[2px] transition-colors"
              >
                استخلاص الظل! (Arise)
              </button>
            </div>
          ) : null}

          {/* Shadow Army Header */}
          <div className="flex items-center justify-between text-[11px] text-[#CBB8EC] px-1">
            <span>جيش الظلال ({shadows.length})</span>
            <span>النشط في القتال: {activeShadowCount}/3</span>
          </div>

          {shadows.length === 0 ? (
            <p className="text-xs text-[#88A0BE] text-center py-6 bg-[#071021]/60 border border-white/10 rounded-sm">
              اهزم أحد زعماء المناطق لاستخلاص ظله وضمه إلى جيشك.
            </p>
          ) : (
            <div className="space-y-2.5">
              {shadows.map((sh) => {
                const maxed = sh.level >= 5;
                const shardCost = 2 + sh.level * 2;
                const goldCost = 35 + sh.level * 25;
                const canUpgrade = !maxed && playerShards >= shardCost && playerGold >= goldCost;
                const scale = 1 + (sh.level - 1) * 0.25;
                return (
                  <article
                    key={sh.id}
                    className={`p-3 rounded-sm border space-y-2 ${
                      sh.active
                        ? 'bg-[#171230] border-[#B08BFF]/60'
                        : 'bg-[#091224] border-white/14'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-bold text-[#F5F2FF]" style={{ color: sh.accentHex }}>
                          {sh.name}{' '}
                          <span dir="ltr" className="font-mono-num text-[11px] text-[#F0CB75]">
                            Lv.{sh.level}/5
                          </span>
                        </h4>
                        <p className="text-[10.5px] text-[#A89FC4]">
                          {sh.title} · الرتبة {sh.rank}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleShadowActive(sh.id)}
                        className={`px-2.5 py-1 text-[10.5px] rounded-[2px] border transition-colors whitespace-nowrap ${
                          sh.active
                            ? 'bg-[#6E44CF] border-[#C5A8FF] text-white font-medium'
                            : 'bg-[#101C33] border-white/20 text-[#CBD9EC] hover:text-white'
                        }`}
                      >
                        {sh.active ? 'مُستدعى' : 'استدعاء'}
                      </button>
                    </div>
                    <div className="text-[10.5px] text-[#D2C6EC] flex flex-wrap gap-2">
                      <span>+{Math.round(sh.powerBonus * scale)} هجوم/دفاع</span>
                      <span>+{Math.round(sh.attackBonus * scale)} ضرر دوري</span>
                      <span>+{Math.round(sh.breakBonus * scale)} كسر</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/8 text-[10.5px]">
                      <span className="text-[#A89FC4]">
                        {maxed ? 'الحد الأقصى' : `${goldCost} G · ${shardCost} شظايا`}
                      </span>
                      <button
                        type="button"
                        disabled={maxed || !canUpgrade}
                        onClick={() => onUpgradeShadow(sh.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#291C4A] hover:bg-[#3A2869] disabled:opacity-45 disabled:cursor-not-allowed border border-[#A882FF]/50 text-[#EDE3FF] rounded-[2px] transition-colors"
                      >
                        <TrendingUp className="w-3 h-3" />
                        <span>{maxed ? 'مكتمل' : 'تعزيز'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'inventory' ? (
        <div className="space-y-2.5">
          {inventory.length === 0 ? (
            <p className="text-xs text-[#88A0BE] text-center py-8">المخزون فارغ حالياً.</p>
          ) : (
            inventory.map((item) => {
              const isEquipable =
                item.category === 'weapon' ||
                item.category === 'armor' ||
                item.category === 'relic';
              const upg = item.upgradeLevel ?? 0;
              const sellPrice = getItemSellPrice(item);

              return (
                <article
                  key={item.id}
                  className={`p-3 border rounded-sm space-y-2 ${
                    item.equipped
                      ? 'bg-[#10223E]/90 border-[#E5B85C]/45'
                      : 'bg-[#0A162C]/85 border-[#5CA8F8]/22'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#8DA8C9]">
                      {ITEM_CATEGORY_LABELS[item.category]} · الرتبة {item.rank}
                    </span>
                    <span className="font-mono-num text-[#E5B85C]">×{item.quantity}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-semibold text-[#F4F8FD]">
                      {item.name}{' '}
                      {upg > 0 ? (
                        <span dir="ltr" className="font-mono-num text-[#F0CB75] text-xs">
                          +{upg}
                        </span>
                      ) : null}
                    </h4>
                    {item.equipped ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#3CD19F]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        مجهّز
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-[#9BB4D3] leading-relaxed">
                    {item.description}
                  </p>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {!item.equipped ? (
                      <button
                        type="button"
                        onClick={() => onSellItem(item.id)}
                        className="px-2.5 py-1 bg-[#122640] hover:bg-[#1C3B63] border border-[#E5B85C]/35 text-[#F0CB75] text-[11px] font-mono-num rounded-[2px] transition-colors"
                      >
                        بيع +{sellPrice} G
                      </button>
                    ) : null}

                    {item.category === 'consumable' ? (
                      <button
                        type="button"
                        onClick={() => onUseItem(item.id)}
                        className="px-3 py-1 bg-[#1B4A4A] hover:bg-[#246666] border border-[#3CD19F]/45 text-[#E5FCF3] text-xs font-medium rounded-[2px] transition-colors"
                      >
                        استخدام
                      </button>
                    ) : isEquipable ? (
                      <button
                        type="button"
                        onClick={() => onEquipItem(item.id)}
                        className={`px-3 py-1 border text-xs font-medium rounded-[2px] transition-colors ${
                          item.equipped
                            ? 'bg-[#1D283E] hover:bg-[#2A3956] border-white/25 text-[#D8E3F2]'
                            : 'bg-[#15315A] hover:bg-[#1E4680] border-[#66B4FF]/45 text-[#EAF4FF]'
                        }`}
                      >
                        {item.equipped ? 'إلغاء التجهيز' : 'تجهيز'}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
