import { Award, Home, LayoutGrid, Play, RotateCcw, Skull } from 'lucide-react';
import type { RunSummary } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onResetLayout: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  onResume,
  onResetLayout,
  onRestart,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-[100] bg-[#030710]/78 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm system-window system-brackets p-6 rounded-sm space-y-5 animate-sys-in">
        <div className="text-center space-y-1">
          <h2 id="pause-modal-title" className="font-display text-xl font-bold text-[#F5F9FF]">
            إيقاف مؤقت
          </h2>
          <p className="text-xs text-[#90A9C9]">تقدّمك محفوظ تلقائياً على هذا الجهاز.</p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2B7AD4] hover:bg-[#3A8CE6] text-white font-display font-semibold text-sm rounded-sm transition-colors"
          >
            <Play className="w-4 h-4 fill-current rotate-180" />
            <span>متابعة اللعب</span>
          </button>

          <button
            type="button"
            onClick={onResetLayout}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0E1E3B] hover:bg-[#172F59] border border-[#5CA8F8]/32 text-[#DCE8F8] text-sm rounded-sm transition-colors"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>إعادة ترتيب النوافذ</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0E1E3B] hover:bg-[#172F59] border border-[#5CA8F8]/22 text-[#DCE8F8] text-sm rounded-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>بداية جديدة</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-transparent hover:bg-white/5 text-[#9BB4D3] hover:text-white text-sm rounded-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>العودة لشاشة البداية</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface OutcomeModalProps {
  summary: RunSummary;
  onReplay: () => void;
  onReturnTitle: () => void;
}

export function OutcomeModal({ summary, onReplay, onReturnTitle }: OutcomeModalProps) {
  const isVictory = summary.outcome === 'victory';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-modal-title"
      className="fixed inset-0 z-[100] bg-[#030710]/82 flex items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-md system-window ${
          isVictory
            ? 'system-brackets system-brackets-gold'
            : 'system-brackets system-brackets-danger'
        } p-6 rounded-sm space-y-5 animate-sys-in`}
      >
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-sm bg-[#0D1A33] border border-white/15">
            {isVictory ? (
              <Award className="w-6 h-6 text-[#E5B85C]" />
            ) : (
              <Skull className="w-6 h-6 text-[#EF5E61]" />
            )}
          </div>
          <p className={`text-xs ${isVictory ? 'text-[#E5B85C]' : 'text-[#FF9597]'}`}>
            {isVictory ? 'اكتمل السجل النهائي' : 'انتهت الرحلة'}
          </p>
          <h2 id="outcome-modal-title" className="font-display text-2xl font-bold text-[#F5F9FF]">
            {summary.endingTitle}
          </h2>
          <p className="text-sm text-[#B7CCE5] leading-relaxed">{summary.endingSubtitle}</p>
        </div>

        {/* Summary Metrics Grid */}
        <div className="grid grid-cols-3 gap-2.5 text-center border-y border-white/10 py-4">
          <div>
            <span className="block text-[11px] text-[#8DA4C2]">الرتبة / المستوى</span>
            <span className="font-mono-num text-base font-semibold text-[#F0CB75]">
              {summary.rank} · {summary.level}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[#8DA4C2]">المهام المنجزة</span>
            <span className="font-mono-num text-base font-semibold text-[#F4F8FD]">
              {summary.questsClaimed}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[#8DA4C2]">
              {isVictory ? 'المخفية' : 'الفصل'}
            </span>
            <span className="font-mono-num text-base font-semibold text-[#78BDFF]">
              {isVictory ? summary.hiddenQuestsFound : summary.chapterReached}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onReplay}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2B7AD4] hover:bg-[#3A8CE6] text-white font-display font-semibold text-sm rounded-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>العب مجدداً</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0E1E3B] hover:bg-[#172F59] border border-[#5CA8F8]/28 text-[#DCE8F8] text-sm rounded-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>شاشة البداية</span>
          </button>
        </div>
      </div>
    </div>
  );
}
