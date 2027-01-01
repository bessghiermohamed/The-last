import { useState } from 'react';
import type { LogEntry } from '../game/types';

interface SystemLogPanelProps {
  log: LogEntry[];
}

const LOG_TABS: Array<{ key: 'all' | LogEntry['category']; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'story', label: 'القصة' },
  { key: 'quest', label: 'المهام' },
  { key: 'combat', label: 'القتال' },
  { key: 'system', label: 'النظام' },
];

export function SystemLogPanel({ log }: SystemLogPanelProps) {
  const [filter, setFilter] = useState<'all' | LogEntry['category']>('all');

  const items = filter === 'all' ? log : log.filter((entry) => entry.category === filter);

  return (
    <div className="p-4 space-y-3">
      <div className="flex flex-wrap gap-1 p-1 bg-[#060E1F] border border-[#5CA8F8]/20 rounded-sm">
        {LOG_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`px-2 py-1 text-[11px] rounded-[2px] transition-colors ${
              filter === t.key
                ? 'bg-[#1F4A84] text-white'
                : 'text-[#9AB2D1] hover:text-white hover:bg-[#10203C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {items.length === 0 ? (
          <li className="text-xs text-[#88A0BE] text-center py-6">لا توجد أحداث مسجلة بعد.</li>
        ) : (
          items.map((entry) => (
            <li
              key={entry.id}
              className="pb-2 border-b border-white/8 text-xs leading-relaxed flex items-start gap-2.5"
            >
              <span className="font-mono-num text-[10px] text-[#7089A8] shrink-0 pt-0.5">
                {entry.timestamp}
              </span>
              <span
                className={
                  entry.tone === 'gold'
                    ? 'text-[#F0CB75]'
                    : entry.tone === 'danger'
                    ? 'text-[#F58587]'
                    : entry.tone === 'success'
                    ? 'text-[#66DFB5]'
                    : 'text-[#CEDCED]'
                }
              >
                {entry.text}
              </span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
