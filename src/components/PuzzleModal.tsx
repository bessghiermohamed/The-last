import { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  checkSystemCipherSequence,
  checkTempleSealSolution,
} from '../game/engine';
import { PUZZLE_CATALOG } from '../game/storyData';
import type { PuzzleId } from '../game/types';

interface PuzzleModalProps {
  puzzleId: PuzzleId;
  alreadySolved: boolean;
  onTickSfx: () => void;
  onSolve: (puzzleId: PuzzleId) => void;
  onClose: () => void;
}

type CipherRune = 'dot' | 'diamond' | 'triangle' | 'crown';
type SealSymbol = 'crown' | 'sword' | 'scale';

const CIPHER_RUNES: Array<{ id: CipherRune; label: string }> = [
  { id: 'triangle', label: 'المثلث' },
  { id: 'crown', label: 'التاج' },
  { id: 'dot', label: 'النقطة' },
  { id: 'diamond', label: 'المعين' },
];

const SEAL_SYMBOLS: Array<{ id: SealSymbol; label: string }> = [
  { id: 'sword', label: 'السيف' },
  { id: 'scale', label: 'الميزان' },
  { id: 'crown', label: 'التاج' },
];

function RuneGlyph({ type }: { type: CipherRune | SealSymbol }) {
  switch (type) {
    case 'dot':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
          <circle cx="20" cy="20" r="14" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
          <circle cx="20" cy="20" r="5" fill="currentColor" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
          <polygon points="20,4 35,20 20,36 5,20" stroke="currentColor" strokeWidth="2" />
          <polygon points="20,12 27,20 20,28 13,20" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'triangle':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
          <polygon points="20,6 35,32 5,32" stroke="currentColor" strokeWidth="2" />
          <circle cx="20" cy="23" r="3" fill="currentColor" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
          <path
            d="M6 28L9 13L15 20L20 10L25 20L31 13L34 28H6Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="7" y1="32" x2="33" y2="32" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'sword':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
          <line x1="20" y1="5" x2="20" y2="35" stroke="currentColor" strokeWidth="2.2" />
          <line x1="12" y1="24" x2="28" y2="24" stroke="currentColor" strokeWidth="2.2" />
          <polygon points="20,4 23,11 17,11" fill="currentColor" />
        </svg>
      );
    case 'scale':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
          <line x1="20" y1="8" x2="20" y2="32" stroke="currentColor" strokeWidth="2" />
          <line x1="9" y1="14" x2="31" y2="14" stroke="currentColor" strokeWidth="2" />
          <path d="M9 14L6 23H12L9 14Z" stroke="currentColor" strokeWidth="1.6" />
          <path d="M31 14L28 23H34L31 14Z" stroke="currentColor" strokeWidth="1.6" />
          <line x1="13" y1="32" x2="27" y2="32" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
  }
}

export function PuzzleModal({
  puzzleId,
  alreadySolved,
  onTickSfx,
  onSolve,
  onClose,
}: PuzzleModalProps) {
  const meta = PUZZLE_CATALOG[puzzleId];
  const [entered, setEntered] = useState<CipherRune[]>([]);
  const [rings, setRings] = useState<[SealSymbol, SealSymbol, SealSymbol]>([
    'sword',
    'scale',
    'crown',
  ]);
  const [feedback, setFeedback] = useState<string>(
    alreadySolved ? 'تم فتح هذا اللغز سابقاً، ويمكنك حله مجدداً للتجربة.' : 'اقرأ التلميح بعناية ثم طبّق الترتيب الصحيح.'
  );
  const [shaking, setShaking] = useState(false);
  const [solvedNow, setSolvedNow] = useState(false);

  const triggerError = (msg: string) => {
    setFeedback(msg);
    setShaking(true);
    window.setTimeout(() => setShaking(false), 260);
  };

  const handleCipherTap = (rune: CipherRune) => {
    if (solvedNow) return;
    onTickSfx();
    const nextSeq = [...entered, rune];
    const result = checkSystemCipherSequence(nextSeq);
    if (result === 'wrong') {
      setEntered([]);
      triggerError('ترتيب غير مطابق! عاد القفل إلى نقطة الصفر.');
      return;
    }
    setEntered(nextSeq);
    if (result === 'solved') {
      setSolvedNow(true);
      setFeedback('انكسرت الشيفرة! ظهرت الرسالة المخفية ووصلت المكافأة.');
      onSolve(puzzleId);
    } else {
      setFeedback(`رمز صحيح (${nextSeq.length}/4). تابع التسلسل الصاعد.`);
    }
  };

  const handleCycleRing = (index: 0 | 1 | 2) => {
    if (solvedNow) return;
    onTickSfx();
    const order: SealSymbol[] = ['crown', 'sword', 'scale'];
    const currentIdx = order.indexOf(rings[index]);
    const nextRings = [...rings] as [SealSymbol, SealSymbol, SealSymbol];
    nextRings[index] = order[(currentIdx + 1) % order.length];
    setRings(nextRings);
    setFeedback('أُدير الختم الحجري. اضغط «تحقق من المحاذاة» بعد ضبط الحلقات الثلاث.');
  };

  const handleVerifySeal = () => {
    if (solvedNow) return;
    if (checkTempleSealSolution(rings)) {
      setSolvedNow(true);
      setFeedback('استقام المعبد! تفتّحت الأختام الثلاثة وتلاشت الوصية المضللة.');
      onSolve(puzzleId);
    } else {
      triggerError('المحاذاة غير صحيحة. تذكّر: التاج أولاً، ثم السيف، ثم الميزان.');
    }
  };

  const ringLabels = ['القمة (١)', 'الوسط (٢)', 'القاعدة (٣)'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="puzzle-modal-title"
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#030710]/82 backdrop-blur-sm"
    >
      <div
        className={`relative w-full max-w-lg system-window system-brackets system-brackets-gold rounded-sm p-5 sm:p-6 space-y-5 animate-sys-in ${
          shaking ? 'animate-sys-shake' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#5CA8F8]/22">
          <div>
            <p className="text-[11px] text-[#E5B85C] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{meta.categoryLabel}</span>
            </p>
            <h2
              id="puzzle-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#F5F9FF] mt-1"
            >
              {meta.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق اللغز"
            className="w-8 h-8 rounded-sm bg-[#0E1E38] hover:bg-[#1A335C] border border-[#5CA8F8]/25 text-[#B9CCE3] hover:text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#D6E4F5] leading-relaxed">
          {meta.description}
        </p>

        {/* Puzzle Hint */}
        <div className="px-3.5 py-2.5 bg-[#0A1730] border border-[#E5B85C]/30 rounded-sm text-xs text-[#F2D590] leading-relaxed">
          تلميح: {meta.hint}
        </div>

        {/* Puzzle Body */}
        {puzzleId === 'system_cipher' ? (
          <div className="space-y-4">
            {/* Progress slots */}
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((slot) => {
                const filled = entered[slot];
                return (
                  <div
                    key={slot}
                    className={`h-14 rounded-sm border flex flex-col items-center justify-center gap-1 ${
                      filled
                        ? 'bg-[#112A4E] border-[#66B7FF]/60 text-[#86C9FF]'
                        : 'bg-[#071021] border-white/15 text-[#586D88]'
                    }`}
                  >
                    {filled ? (
                      <RuneGlyph type={filled} />
                    ) : (
                      <span className="font-mono-num text-xs">{slot + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Interactive Rune Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CIPHER_RUNES.map((rune) => (
                <button
                  key={rune.id}
                  type="button"
                  disabled={solvedNow}
                  onClick={() => handleCipherTap(rune.id)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-sm bg-[#0D1F3D] hover:bg-[#18386B] border border-[#5CA8F8]/35 hover:border-[#E5B85C]/65 text-[#EAF3FE] transition-colors disabled:opacity-55"
                >
                  <RuneGlyph type={rune.id} />
                  <span className="text-xs font-medium">{rune.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {([0, 1, 2] as const).map((idx) => {
                const currentSymbol = rings[idx];
                const metaSymbol = SEAL_SYMBOLS.find((s) => s.id === currentSymbol)!;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={solvedNow}
                    onClick={() => handleCycleRing(idx)}
                    className="py-4 px-2 rounded-sm bg-[#0D1F3D] hover:bg-[#18386B] border border-[#5CA8F8]/35 hover:border-[#E5B85C]/65 flex flex-col items-center justify-center gap-2 text-[#F3F8FE] transition-colors disabled:opacity-60"
                  >
                    <span className="text-[10px] text-[#94AED0]">{ringLabels[idx]}</span>
                    <span className="text-[#F0CB75]">
                      <RuneGlyph type={currentSymbol} />
                    </span>
                    <span className="text-xs font-semibold">{metaSymbol.label}</span>
                  </button>
                );
              })}
            </div>

            {!solvedNow ? (
              <button
                type="button"
                onClick={handleVerifySeal}
                className="w-full py-2.5 bg-[#1B427A] hover:bg-[#25579E] border border-[#72BCFF]/60 text-white text-sm font-semibold rounded-sm transition-colors"
              >
                تحقق من محاذاة الأختام
              </button>
            ) : null}
          </div>
        )}

        {/* Feedback */}
        <div
          className={`px-3.5 py-2.5 rounded-sm border text-xs flex items-center gap-2 ${
            solvedNow
              ? 'bg-[#0C2622] border-[#3CD19F]/45 text-[#88ECC8]'
              : 'bg-[#081326] border-white/12 text-[#C8D8EC]'
          }`}
        >
          {solvedNow ? (
            <CheckCircle2 className="w-4 h-4 text-[#3CD19F] shrink-0" />
          ) : null}
          <span>{feedback}</span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          {!solvedNow && puzzleId === 'system_cipher' ? (
            <button
              type="button"
              onClick={() => {
                setEntered([]);
                setFeedback('أُعيد تعيين التسلسل.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#0E1E38] hover:bg-[#172F54] border border-white/15 text-[#B9CCE3] rounded-[2px] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير</span>
            </button>
          ) : (
            <span dir="ltr" className="font-mono-num text-[11px] text-[#EFC870]">
              +{meta.reward.xp} XP · +{meta.reward.gold} G
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded-[2px] bg-[#E5B85C] hover:bg-[#F0C873] text-[#08111F] transition-colors"
          >
            {solvedNow ? 'متابعة الرحلة' : 'إغلاق'}
          </button>
        </div>
      </div>
    </div>
  );
}
