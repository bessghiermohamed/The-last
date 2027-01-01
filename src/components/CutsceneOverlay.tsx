import { useState } from 'react';
import { FastForward, User } from 'lucide-react';
import { CHARACTER_IMAGES, SCENE_IMAGES } from '../game/storyData';
import type { CutsceneData } from '../game/types';

interface CutsceneOverlayProps {
  cutscene: CutsceneData;
  onDismiss: () => void;
}

export function CutsceneOverlay({ cutscene, onDismiss }: CutsceneOverlayProps) {
  const [portraitFailed, setPortraitFailed] = useState(false);
  const bgImage = SCENE_IMAGES[cutscene.scene];
  const portraitSrc = cutscene.portraitId
    ? CHARACTER_IMAGES[cutscene.portraitId]
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`عرض ${cutscene.kicker}`}
      className="fixed inset-0 z-[95] bg-[#02050B] flex flex-col justify-between overflow-hidden"
    >
      {/* Top Cinematic Letterbox Bar */}
      <div className="relative z-20 h-16 sm:h-20 bg-[#02050B] flex items-center justify-end px-5 sm:px-8 border-b border-white/8">
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#0D1E3B] hover:bg-[#193461] border border-[#5CA8F8]/35 text-xs text-[#DCEBFF] rounded-[2px] transition-colors"
        >
          <span>تخطي العرض</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Dramatic Viewport */}
      <div className="relative flex-1 flex items-end sm:items-center justify-center overflow-hidden">
        <img
          src={bgImage}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center animate-cutscene-bg"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#02050B] via-[#040914]/55 to-[#02050B]/65"
        />

        <div className="relative z-10 max-w-4xl w-full px-6 py-8 sm:py-12 flex flex-col sm:flex-row items-center gap-6 sm:gap-8 animate-cutscene-text">
          {portraitSrc ? (
            <div className="w-28 h-36 sm:w-36 sm:h-48 rounded-sm border border-[#E5B85C]/55 bg-[#081226] overflow-hidden shrink-0 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
              {!portraitFailed ? (
                <img
                  src={portraitSrc}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitFailed(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#7AB4F2]">
                  <User className="w-10 h-10" />
                </div>
              )}
            </div>
          ) : null}

          <div className="text-center sm:text-right space-y-3">
            <p className="text-xs sm:text-sm tracking-wide text-[#F0CB75] font-medium">
              {cutscene.kicker}
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#F6FAFF] leading-tight [text-wrap:balance]">
              {cutscene.title}
            </h2>
            <p className="text-sm sm:text-lg text-[#D5E4F7] leading-relaxed max-w-xl">
              {cutscene.subtitle}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onDismiss}
                className="px-6 py-2.5 bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] font-semibold text-sm rounded-[2px] transition-colors"
              >
                متابعة الفصل
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Cinematic Letterbox Bar */}
      <div className="relative z-20 h-12 sm:h-16 bg-[#02050B] border-t border-white/8" />
    </div>
  );
}
