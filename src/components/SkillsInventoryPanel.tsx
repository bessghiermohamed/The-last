import { useState } from 'react';
import { Backpack, ShieldCheck, Sparkles } from 'lucide-react';
import type { InventoryItem, Skill } from '../game/types';

interface SkillsInventoryPanelProps {
  skills: Skill[];
  inventory: InventoryItem[];
  onUseItem: (itemId: string) => void;
  onEquipItem: (itemId: string) => void;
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
  onUseItem,
  onEquipItem,
}: SkillsInventoryPanelProps) {
  const [tab, setTab] = useState<'skills' | 'inventory'>('skills');

  return (
    <div className="p-4 space-y-3.5">
      <div
        role="tablist"
        aria-label="المهارات والمخزون"
        className="grid grid-cols-2 gap-1 p-1 bg-[#060E1F] border border-[#5CA8F8]/20 rounded-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'skills'}
          onClick={() => setTab('skills')}
          className={`py-1.5 px-3 text-xs font-medium rounded-[2px] inline-flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'skills'
              ? 'bg-[#1F4A84] text-white'
              : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>المهارات</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'inventory'}
          onClick={() => setTab('inventory')}
          className={`py-1.5 px-3 text-xs font-medium rounded-[2px] inline-flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'inventory'
              ? 'bg-[#1F4A84] text-white'
              : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
          }`}
        >
          <Backpack className="w-3.5 h-3.5" />
          <span>المخزون ({inventory.reduce((acc, i) => acc + i.quantity, 0)})</span>
        </button>
      </div>

      {tab === 'skills' ? (
        <div className="space-y-2.5">
          {skills.map((skill) => (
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
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {inventory.length === 0 ? (
            <p className="text-xs text-[#88A0BE] text-center py-8">المخزون فارغ حالياً.</p>
          ) : (
            inventory.map((item) => {
              const isEquipable =
                item.category === 'weapon' ||
                item.category === 'armor' ||
                item.category === 'relic';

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
                      {item.name}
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

                  <div className="flex items-center justify-end pt-1">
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
      )}
    </div>
  );
}
