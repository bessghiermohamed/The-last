import type { WorldWeather } from './types';

export type SoundEffect =
  | 'click'
  | 'chime'
  | 'levelUp'
  | 'questComplete'
  | 'warning'
  | 'hit'
  | 'crit'
  | 'heal'
  | 'block'
  | 'victory'
  | 'defeat'
  | 'cutscene'
  | 'puzzleTick'
  | 'puzzleSolve'
  | 'aiPulse'
  | 'forge'
  | 'coin'
  | 'awaken'
  | 'arise'
  | 'break'
  | 'combo';

let audioCtx: AudioContext | null = null;
let ambientGain: GainNode | null = null;
let ambientOscA: OscillatorNode | null = null;
let ambientOscB: OscillatorNode | null = null;
let ambientFilter: BiquadFilterNode | null = null;

const REGION_AMBIENT_PROFILES: Record<string, { freqA: number; freqB: number; cutoff: number }> = {
  metro_rift: { freqA: 55, freqB: 82.41, cutoff: 210 },
  crimson_market: { freqA: 73.42, freqB: 110, cutoff: 340 },
  double_dungeon: { freqA: 49, freqB: 73.42, cutoff: 185 },
  guild_gate: { freqA: 65.41, freqB: 98, cutoff: 270 },
  hunter_academy: { freqA: 82.41, freqB: 123.47, cutoff: 390 },
  frost_peaks: { freqA: 92.5, freqB: 138.59, cutoff: 430 },
  sunken_harbor: { freqA: 58.27, freqB: 87.31, cutoff: 230 },
  shadow_citadel: { freqA: 43.65, freqB: 65.41, cutoff: 170 },
};

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0,
  endFreq?: number
) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

export function setAmbientSoundscape(
  enabled: boolean,
  muted: boolean,
  regionId = 'metro_rift',
  weather: WorldWeather = 'blue_rain'
): void {
  const shouldPlay = enabled && !muted;
  if (!shouldPlay) {
    if (ambientGain && audioCtx) {
      try {
        ambientGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25);
      } catch {
        // ignore
      }
    }
    return;
  }

  const ctx = getContext();
  if (!ctx) return;

  const profile = REGION_AMBIENT_PROFILES[regionId] ?? REGION_AMBIENT_PROFILES.metro_rift;
  const weatherCutShift =
    weather === 'shard_storm' ? 95 : weather === 'blue_rain' ? 35 : weather === 'charged_mist' ? -25 : 0;
  const targetCutoff = Math.max(120, profile.cutoff + weatherCutShift);

  try {
    if (!ambientGain || !ambientOscA || !ambientOscB || !ambientFilter) {
      ambientGain = ctx.createGain();
      ambientGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      ambientFilter = ctx.createBiquadFilter();
      ambientFilter.type = 'lowpass';
      ambientFilter.frequency.setValueAtTime(targetCutoff, ctx.currentTime);

      ambientOscA = ctx.createOscillator();
      ambientOscA.type = 'sine';
      ambientOscA.frequency.setValueAtTime(profile.freqA, ctx.currentTime);

      ambientOscB = ctx.createOscillator();
      ambientOscB.type = 'triangle';
      ambientOscB.frequency.setValueAtTime(profile.freqB, ctx.currentTime);

      ambientOscA.connect(ambientFilter);
      ambientOscB.connect(ambientFilter);
      ambientFilter.connect(ambientGain);
      ambientGain.connect(ctx.destination);

      ambientOscA.start();
      ambientOscB.start();
    } else {
      ambientOscA.frequency.setTargetAtTime(profile.freqA, ctx.currentTime, 0.9);
      ambientOscB.frequency.setTargetAtTime(profile.freqB, ctx.currentTime, 0.9);
      ambientFilter.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, 0.9);
    }

    ambientGain.gain.setTargetAtTime(weather === 'shard_storm' ? 0.028 : 0.022, ctx.currentTime, 0.6);
  } catch {
    // ignore autoplay restriction
  }
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakArabicText(text: string, enabled: boolean, muted: boolean): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (!enabled || muted) {
    stopSpeech();
    return;
  }
  const cleaned = text.replace(/\s+/g, ' ').trim().slice(0, 620);
  if (!cleaned) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'ar-SA';
    utterance.rate = 1.02;
    utterance.pitch = 0.96;
    utterance.volume = 0.9;
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis failures on restricted browsers
  }
}

export function playSfx(effect: SoundEffect, muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    switch (effect) {
      case 'click':
        playTone(ctx, 520, 0.06, 'sine', 0.042, 0, 680);
        break;
      case 'chime':
        playTone(ctx, 587.33, 0.16, 'sine', 0.06, 0);
        playTone(ctx, 880, 0.24, 'triangle', 0.05, 0.08);
        break;
      case 'coin':
        playTone(ctx, 987.77, 0.09, 'triangle', 0.055, 0);
        playTone(ctx, 1318.51, 0.22, 'sine', 0.055, 0.07);
        break;
      case 'forge':
        playTone(ctx, 210, 0.09, 'square', 0.065, 0, 95);
        playTone(ctx, 1180, 0.26, 'triangle', 0.05, 0.04, 620);
        playTone(ctx, 1480, 0.18, 'sine', 0.035, 0.08);
        break;
      case 'awaken':
        playTone(ctx, 146.83, 0.5, 'triangle', 0.07, 0, 220);
        playTone(ctx, 440, 0.22, 'sine', 0.06, 0.1);
        playTone(ctx, 659.25, 0.26, 'sine', 0.065, 0.2);
        playTone(ctx, 880, 0.45, 'triangle', 0.075, 0.32);
        playTone(ctx, 1174.66, 0.52, 'sine', 0.07, 0.44);
        break;
      case 'arise':
        playTone(ctx, 98, 0.72, 'sawtooth', 0.055, 0, 146.83);
        playTone(ctx, 196, 0.65, 'triangle', 0.065, 0.08, 293.66);
        playTone(ctx, 392, 0.42, 'sine', 0.06, 0.2, 587.33);
        playTone(ctx, 783.99, 0.5, 'sine', 0.055, 0.34);
        break;
      case 'break':
        playTone(ctx, 680, 0.14, 'square', 0.06, 0, 110);
        playTone(ctx, 1120, 0.18, 'triangle', 0.055, 0.05, 340);
        playTone(ctx, 220, 0.28, 'sawtooth', 0.05, 0.08, 70);
        break;
      case 'combo':
        playTone(ctx, 261.63, 0.12, 'triangle', 0.065, 0, 392);
        playTone(ctx, 523.25, 0.18, 'sawtooth', 0.05, 0.07, 783.99);
        playTone(ctx, 1046.5, 0.36, 'sine', 0.075, 0.14);
        break;
      case 'cutscene':
        playTone(ctx, 110, 0.65, 'triangle', 0.06, 0, 73.42);
        playTone(ctx, 440, 0.45, 'sine', 0.04, 0.18, 659.25);
        playTone(ctx, 880, 0.55, 'sine', 0.035, 0.34);
        break;
      case 'puzzleTick':
        playTone(ctx, 392, 0.08, 'triangle', 0.05, 0, 466);
        break;
      case 'puzzleSolve':
        playTone(ctx, 523.25, 0.14, 'triangle', 0.06, 0);
        playTone(ctx, 659.25, 0.14, 'triangle', 0.06, 0.09);
        playTone(ctx, 783.99, 0.18, 'sine', 0.06, 0.18);
        playTone(ctx, 1046.5, 0.4, 'sine', 0.07, 0.28);
        break;
      case 'aiPulse':
        playTone(ctx, 329.63, 0.18, 'sine', 0.045, 0, 493.88);
        playTone(ctx, 659.25, 0.28, 'sine', 0.04, 0.12, 783.99);
        break;
      case 'questComplete':
        playTone(ctx, 523.25, 0.14, 'triangle', 0.065, 0);
        playTone(ctx, 659.25, 0.14, 'triangle', 0.065, 0.09);
        playTone(ctx, 1046.5, 0.36, 'sine', 0.07, 0.18);
        break;
      case 'levelUp':
        playTone(ctx, 440, 0.12, 'triangle', 0.07, 0);
        playTone(ctx, 554.37, 0.12, 'triangle', 0.07, 0.08);
        playTone(ctx, 659.25, 0.12, 'triangle', 0.07, 0.16);
        playTone(ctx, 880, 0.42, 'sine', 0.085, 0.24);
        break;
      case 'warning':
        playTone(ctx, 220, 0.18, 'sawtooth', 0.045, 0, 175);
        playTone(ctx, 196, 0.26, 'sawtooth', 0.045, 0.2, 145);
        break;
      case 'hit':
        playTone(ctx, 150, 0.12, 'sawtooth', 0.07, 0, 58);
        break;
      case 'crit':
        playTone(ctx, 240, 0.1, 'square', 0.06, 0, 90);
        playTone(ctx, 740, 0.18, 'triangle', 0.06, 0.04, 420);
        break;
      case 'block':
        playTone(ctx, 320, 0.12, 'triangle', 0.055, 0, 210);
        break;
      case 'heal':
        playTone(ctx, 480, 0.16, 'sine', 0.05, 0, 620);
        playTone(ctx, 660, 0.26, 'sine', 0.05, 0.09, 880);
        break;
      case 'victory':
        playTone(ctx, 523.25, 0.18, 'triangle', 0.07, 0);
        playTone(ctx, 659.25, 0.18, 'triangle', 0.07, 0.11);
        playTone(ctx, 783.99, 0.2, 'triangle', 0.07, 0.22);
        playTone(ctx, 1046.5, 0.52, 'sine', 0.08, 0.34);
        break;
      case 'defeat':
        playTone(ctx, 311.13, 0.24, 'sawtooth', 0.045, 0, 260);
        playTone(ctx, 233.08, 0.32, 'sawtooth', 0.045, 0.2, 140);
        break;
    }
  } catch {
    // Ignore audio context autoplay errors
  }
}
