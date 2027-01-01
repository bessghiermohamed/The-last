import { useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { SCENE_IMAGES } from '../game/storyData';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedName?: string;
  savedLevel?: number;
  savedRank?: string;
  onStartNew: (playerName: string) => void;
  onContinue: () => void;
}

export function TitleScreen({
  hasSavedGame,
  savedName,
  savedLevel,
  savedRank,
  onStartNew,
  onContinue,
}: TitleScreenProps) {
  const [name, setName] = useState(savedName || 'طارق');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNew(name.trim() || 'طارق');
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex items-center bg-[#050912]">
      {/* Key-art backdrop */}
      <img
        src={SCENE_IMAGES.title}
        alt="بوابة الصدع في قاعة حجرية مظلمة"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
      />

      {/* Measured contrast scrim emphasizing calm negative space on the left */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-l from-[#040811]/25 via-[#050A15]/68 to-[#040811]/95"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#040811]/90 via-transparent to-[#040811]/38"
      />

      {/* Title Lockup in negative-space region */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-14 py-14 flex flex-col justify-between min-h-screen">
        <div className="flex-1 flex items-center">
          <div className="w-full max-w-lg ms-auto text-right">
            {/* Custom SVG rift crest emblem + Arabic display wordmark */}
            <div className="flex items-center gap-4 mb-5">
              <svg
                viewBox="0 0 64 64"
                className="w-14 h-14 shrink-0"
                aria-hidden="true"
              >
                <rect
                  x="8"
                  y="8"
                  width="48"
                  height="48"
                  transform="rotate(45 32 32)"
                  fill="rgba(9, 19, 38, 0.82)"
                  stroke="#5FB0FF"
                  strokeWidth="1.5"
                />
                <rect
                  x="15"
                  y="15"
                  width="34"
                  height="34"
                  transform="rotate(45 32 32)"
                  fill="none"
                  stroke="#E5B85C"
                  strokeWidth="1"
                  strokeOpacity="0.82"
                />
                <path
                  d="M32 14 L38 32 L32 50 L26 32 Z"
                  fill="#5FB0FF"
                  fillOpacity="0.85"
                />
                <path
                  d="M32 21 L35 32 L32 43 L29 32 Z"
                  fill="#F1F6FC"
                />
              </svg>
              <div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F4F8FD] leading-tight tracking-wide [text-wrap:balance] drop-shadow-[0_4px_20px_rgba(4,9,20,0.85)]">
                  نِظام الصّحوة
                </h1>
              </div>
            </div>

            <p className="text-base sm:text-lg text-[#C3D3E8] leading-relaxed mb-8 max-w-md">
              قصص متشعبة داخل بوابات مظلمة تُدار عبر شاشات عائمة لتقسيم المهام، تطوير الإحصائيات، وحسم مصيرك أمام النظام.
            </p>

            {/* Primary Start Panel (minimal floating frame) */}
            <form
              onSubmit={handleSubmit}
              className="system-window system-brackets p-5 rounded-sm space-y-4 max-w-md"
            >
              <div>
                <label
                  htmlFor="hunter-name-input"
                  className="block text-xs text-[#9BB4D3] mb-1.5"
                >
                  اسم الصياد
                </label>
                <input
                  id="hunter-name-input"
                  type="text"
                  maxLength={18}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="أدخل اسمك"
                  className="w-full px-3.5 py-2.5 bg-[#060E1E] border border-[#5CA8F8]/35 text-[#F1F6FC] text-sm rounded-sm focus:outline-none focus:border-[#6BB6FF] placeholder:text-[#5F7797]"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  data-start="true"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2B7AD4] hover:bg-[#3A8CE6] text-white font-display font-semibold text-sm rounded-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8AC4FF]"
                >
                  <Play className="w-4 h-4 fill-current rotate-180" />
                  <span>{hasSavedGame ? 'رحلة جديدة' : 'ابدأ الرحلة'}</span>
                </button>

                {hasSavedGame ? (
                  <button
                    type="button"
                    onClick={onContinue}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#10203B] hover:bg-[#193055] border border-[#E5B85C]/45 text-[#F3D792] font-display font-semibold text-sm rounded-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B85C]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>
                      متابعة ({savedRank ?? 'E'} · Lv.{savedLevel ?? 1})
                    </span>
                  </button>
                ) : null}
              </div>
            </form>
          </div>
        </div>

        {/* Quiet single-line control hint */}
        <footer className="text-xs text-[#8BA3C2] flex items-center justify-between gap-4 pt-6 border-t border-white/10">
          <p className="whitespace-nowrap">
            Enter للبدء · 1-5 تبديل النوافذ العائمة · P إيقاف مؤقت · M كتم الصوت
          </p>
          <span className="text-[#728AA8] hidden sm:inline">حفظ تلقائي محلي</span>
        </footer>
      </div>
    </main>
  );
}
