import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Pause, Play, SkipForward, User } from 'lucide-react';
import { playSfx } from '../game/audio';
import { CHARACTER_IMAGES, SCENE_IMAGES } from '../game/storyData';
import type { CinematicCamera, CinematicSequence, CinematicShot } from '../game/types';

interface CinematicPlayerProps {
  sequence: CinematicSequence;
  muted: boolean;
  onFinish: () => void;
}

const CAMERA_CLASS: Record<CinematicCamera, string> = {
  push_in: 'cine-cam-push',
  pull_out: 'cine-cam-pull',
  pan_left: 'cine-cam-pan-left',
  pan_right: 'cine-cam-pan-right',
  drift: 'cine-cam-drift',
};

function shotImage(shot: CinematicShot): string | undefined {
  if (shot.image) return shot.image;
  if (shot.scene) return SCENE_IMAGES[shot.scene];
  return undefined;
}

export function CinematicPlayer({ sequence, muted, onFinish }: CinematicPlayerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState<Record<string, boolean>>({});
  const timerRef = useRef<number | null>(null);
  /** Milliseconds already spent on the current shot (kept across pauses). */
  const elapsedRef = useRef(0);
  /** Timestamp at which the current running segment started. */
  const startedAtRef = useRef(0);

  const shots = sequence.shots;
  const shot = shots[Math.min(index, shots.length - 1)];
  const isLast = index >= shots.length - 1;
  const accent = shot?.accentHex ?? sequence.accentHex;

  const finish = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    onFinish();
  }, [onFinish]);

  const next = useCallback(() => {
    setIndex((prev) => {
      if (prev >= shots.length - 1) return prev;
      return prev + 1;
    });
  }, [shots.length]);

  const prev = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  const advance = useCallback(() => {
    if (isLast) {
      finish();
      return;
    }
    next();
  }, [finish, isLast, next]);

  // Reset the shot clock whenever the displayed shot changes.
  useEffect(() => {
    elapsedRef.current = 0;
    startedAtRef.current = Date.now();
  }, [index]);

  // Auto-advance the current shot, preserving the remaining time across pauses
  // so the progress bar and the timer stay in sync.
  useEffect(() => {
    if (!shot) return;
    const clear = () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = null;
    };

    if (paused) {
      clear();
      const elapsed = Math.min(
        shot.durationMs,
        elapsedRef.current + (Date.now() - startedAtRef.current)
      );
      elapsedRef.current = elapsed;
      return clear;
    }

    const remaining = Math.max(0, shot.durationMs - elapsedRef.current);
    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      elapsedRef.current = shot.durationMs;
      if (isLast) {
        finish();
      } else {
        setIndex((prevIndex) => Math.min(shots.length - 1, prevIndex + 1));
      }
    }, remaining);

    return clear;
  }, [finish, isLast, paused, shot, shots.length]);

  // Fire the shot's audio cue on entry.
  useEffect(() => {
    if (!shot?.sfx) return;
    playSfx(shot.sfx, muted);
  }, [muted, shot]);

  // Keyboard control: advance, rewind, pause, skip.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key;
      if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish();
        return;
      }
      if (key === ' ' || key === 'Enter' || key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        advance();
        return;
      }
      if (key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        prev();
        return;
      }
      if (key.toLowerCase() === 'p') {
        event.preventDefault();
        event.stopPropagation();
        setPaused((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [advance, finish, prev]);

  const activeProgressDuration = useMemo(
    () => `${shot?.durationMs ?? 0}ms`,
    [shot?.durationMs]
  );

  if (!shot) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${sequence.label} — مشهد سينمائي`}
      className="fixed inset-0 z-[97] bg-[#01040A] overflow-hidden select-none"
      onClick={advance}
    >
      {/* Backdrops: all shots stay mounted so transitions cross-fade instead of flashing. */}
      {shots.map((candidate, candidateIndex) => {
        const source = shotImage(candidate);
        const active = candidateIndex === index;
        const camera = candidate.camera ? CAMERA_CLASS[candidate.camera] : '';
        return (
          <div
            key={candidate.id}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              active ? 'opacity-100' : 'opacity-0'
            } ${active && candidate.shake ? 'cine-shake' : ''}`}
            style={{
              animationDuration: `${candidate.durationMs}ms`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          >
            {source ? (
              <img
                src={source}
                alt=""
                referrerPolicy="no-referrer"
                className={`absolute inset-0 w-full h-full object-cover object-center ${
                  active ? camera : ''
                }`}
                style={{
                  animationDuration: `${candidate.durationMs}ms`,
                  animationPlayState: paused ? 'paused' : 'running',
                }}
              />
            ) : (
              <div
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 50% 45%, ${candidate.accentHex ?? sequence.accentHex}33 0%, #01040A 72%)`,
                }}
              />
            )}
            {/* Colour grade + legibility scrim */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, #01040A 4%, ${candidate.accentHex ?? sequence.accentHex}14 45%, #01040A 96%)`,
              }}
            />
            {candidate.vignette ? (
              <div
                aria-hidden="true"
                className={
                  candidate.vignette === 'strong'
                    ? 'absolute inset-0 shadow-[inset_0_0_180px_60px_rgba(1,4,10,0.95)]'
                    : 'absolute inset-0 shadow-[inset_0_0_120px_30px_rgba(1,4,10,0.8)]'
                }
              />
            ) : null}
          </div>
        );
      })}

      {/* Film grain + scanlines, purely decorative */}
      <div aria-hidden="true" className="cine-grain absolute inset-0 pointer-events-none" />
      <div aria-hidden="true" className="cine-scanlines absolute inset-0 pointer-events-none" />

      {/* Impact flash on hard cuts */}
      {shot.flash ? (
        <div
          key={`flash-${shot.id}`}
          aria-hidden="true"
          className="cine-flash absolute inset-0 pointer-events-none"
          style={{ backgroundColor: accent }}
        />
      ) : null}

      {/* Top letterbox with skip controls */}
      <div className="cine-bar-top absolute top-0 inset-x-0 z-30 bg-[#01040A] border-b border-white/10 flex items-center justify-between gap-3 px-4 sm:px-8 h-14 sm:h-16">
        <div className="min-w-0 flex items-center gap-3">
          <span
            className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
          />
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#9DB4D2] truncate">
              {sequence.kicker ?? 'مشهد سينمائي'}
            </p>
            <p className="font-display text-xs sm:text-sm font-bold text-[#F3F8FF] truncate">
              {sequence.label}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setPaused((value) => !value);
            }}
            aria-label={paused ? 'استئناف المشهد' : 'إيقاف مؤقت'}
            className="w-8 h-8 rounded-[2px] bg-[#0C1B33] hover:bg-[#15294A] border border-[#5CA8F8]/30 text-[#D7E6F8] flex items-center justify-center transition-colors"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              advance();
            }}
            aria-label="المشهد التالي"
            className="w-8 h-8 rounded-[2px] bg-[#0C1B33] hover:bg-[#15294A] border border-[#5CA8F8]/30 text-[#D7E6F8] flex items-center justify-center transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              finish();
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#0D1E3B] hover:bg-[#193461] border border-[#E5B85C]/45 text-[11px] sm:text-xs text-[#F2E3C2] rounded-[2px] transition-colors"
          >
            <span>{sequence.skipLabel ?? 'تخطّي المشهد'}</span>
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main stage */}
      <div className="absolute inset-0 flex items-center justify-center px-5 sm:px-10 py-20 sm:py-24">
        {shot.bigWord ? (
          <div key={`word-${shot.id}`} className="cine-bigword text-center">
            <p
              className="font-display font-black text-[22vw] sm:text-[15vw] leading-none tracking-tight"
              style={{
                color: '#FDF6E6',
                textShadow: `0 0 40px ${accent}, 0 0 120px ${accent}88`,
              }}
            >
              {shot.bigWord}
            </p>
          </div>
        ) : null}

        <div
          key={`text-${shot.id}`}
          className="cine-text-block absolute bottom-[min(22vh,180px)] sm:bottom-[min(18vh,160px)] inset-x-0 mx-auto max-w-3xl px-6 sm:px-8 text-center sm:text-right"
        >
          {shot.kicker ? (
            <p
              className="text-[11px] sm:text-xs tracking-[0.18em] font-medium mb-2 cine-line"
              style={{ color: accent, animationDelay: '80ms' }}
            >
              {shot.kicker}
            </p>
          ) : null}

          {shot.title ? (
            <h2
              className="font-display text-2xl sm:text-4xl font-bold text-[#F7FBFF] leading-tight cine-line [text-wrap:balance]"
              style={{ animationDelay: '200ms' }}
            >
              {shot.title}
            </h2>
          ) : null}

          {shot.lines?.length ? (
            <div aria-live="polite" className="mt-3 space-y-1.5">
              {shot.lines.map((line, lineIndex) => (
                <p
                  key={line}
                  className="cine-line text-sm sm:text-base text-[#D6E4F5] leading-relaxed"
                  style={{ animationDelay: `${380 + lineIndex * 320}ms` }}
                >
                  {line}
                </p>
              ))}
            </div>
          ) : null}

          {shot.badges?.length ? (
            <div
              className="cine-line mt-4 flex flex-wrap items-center justify-center sm:justify-end gap-2"
              style={{ animationDelay: `${380 + (shot.lines?.length ?? 0) * 320}ms` }}
            >
              {shot.badges.map((badge) => (
                <span
                  key={`${badge.label}-${badge.value}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#04101F]/85 border rounded-[2px] text-[11px] sm:text-xs"
                  style={{ borderColor: `${accent}66` }}
                >
                  <span className="text-[#93AAC8]">{badge.label}</span>
                  <span className="font-mono-num font-semibold" style={{ color: accent }}>
                    {badge.value}
                  </span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom letterbox: portrait frame, shot dots and progress */}
      <div className="cine-bar-bottom absolute bottom-0 inset-x-0 z-30 bg-[#01040A] border-t border-white/10 px-4 sm:px-8 pt-3 pb-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {shot.portraitId ? (
              <div className="w-11 h-14 rounded-sm border border-[#E5B85C]/55 bg-[#081226] overflow-hidden shrink-0">
                {!portraitFailed[shot.id] ? (
                  <img
                    src={CHARACTER_IMAGES[shot.portraitId]}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setPortraitFailed((prev) => ({ ...prev, [shot.id]: true }))
                    }
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#7AB4F2]">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ) : null}
            <div className="flex items-center gap-1.5">
              {shots.map((candidate, candidateIndex) => (
                <button
                  key={candidate.id}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setIndex(candidateIndex);
                  }}
                  aria-label={`الانتقال إلى المشهد ${candidateIndex + 1}`}
                  aria-current={candidateIndex === index}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: candidateIndex === index ? 26 : 10,
                    backgroundColor:
                      candidateIndex <= index ? accent : 'rgba(140,164,192,0.32)',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono-num text-[11px] text-[#8FA6C4]">
              {index + 1} / {shots.length}
            </span>
            {isLast ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  finish();
                }}
                className="px-4 py-1.5 bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] font-semibold text-xs rounded-[2px] transition-colors"
              >
                {sequence.endLabel ?? 'متابعة'}
              </button>
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  advance();
                }}
                className="px-4 py-1.5 bg-[#10233F] hover:bg-[#193562] border border-[#5CA8F8]/40 text-[#E4F1FF] text-xs rounded-[2px] transition-colors"
              >
                التالي
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 h-[2px] w-full bg-white/10 overflow-hidden">
          <div
            key={`progress-${shot.id}`}
            className="h-full cine-progress"
            style={{
              backgroundColor: accent,
              animationDuration: activeProgressDuration,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          />
        </div>
      </div>
    </div>
  );
}
