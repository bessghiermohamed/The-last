import {
  Cloud,
  Gem,
  Headphones,
  LayoutGrid,
  LogIn,
  LogOut,
  Pause,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import type { DerivedStats, DesktopLayoutPreset, PlayerState } from '../game/types';

interface TopVitalsBarProps {
  player: PlayerState;
  derived: DerivedStats;
  worldDay?: number;
  muted: boolean;
  ambientOn: boolean;
  narrationOn: boolean;
  layoutPreset: DesktopLayoutPreset;
  cloudUserLabel: string | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  onToggleMute: () => void;
  onToggleAmbient: () => void;
  onToggleNarration: () => void;
  onApplyPreset: (preset: DesktopLayoutPreset) => void;
  onResetLayout: () => void;
  onAuthClick: () => void;
  onPause: () => void;
}

const PRESET_OPTIONS: Array<{ id: DesktopLayoutPreset; label: string }> = [
  { id: 'balanced', label: 'متوازن' },
  { id: 'world_focus', label: 'العالم' },
  { id: 'combat_focus', label: 'القتال' },
];

export function TopVitalsBar({
  player,
  derived,
  worldDay,
  muted,
  ambientOn,
  narrationOn,
  layoutPreset,
  cloudUserLabel,
  cloudSyncStatus,
  onToggleMute,
  onToggleAmbient,
  onToggleNarration,
  onApplyPreset,
  onResetLayout,
  onAuthClick,
  onPause,
}: TopVitalsBarProps) {
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, derived.maxHp)) * 100));
  const ghostHpPct = Math.max(
    hpPct,
    Math.min(100, (player.ghostHp / Math.max(1, derived.maxHp)) * 100)
  );
  const mpPct = Math.max(0, Math.min(100, (player.mp / Math.max(1, derived.maxMp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));

  return (
    <header className="fixed top-0 inset-x-0 z-50 h-14 px-3 sm:px-5 bg-[#060D1C]/92 border-b border-[#5CA8F8]/24 flex items-center justify-between gap-2.5 sm:gap-4">
      {/* Hunter Identity */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <div className="w-8 h-8 border border-[#E5B85C]/55 bg-[#0E1E3B] flex items-center justify-center shrink-0 rounded-sm">
          <span className="font-mono-num text-sm font-semibold text-[#F0CB75]">
            {player.rank}
          </span>
        </div>
        <div className="min-w-0 leading-tight">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-sm font-semibold text-[#F1F6FC] whitespace-nowrap truncate max-w-[100px] sm:max-w-[150px]">
              {player.name}
            </span>
            <span className="font-mono-num text-[11px] text-[#78BDFF] whitespace-nowrap">
              Lv.{player.level}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#8DA4C2] whitespace-nowrap">
            <span className="truncate max-w-[115px]">{player.jobClass}</span>
            <span aria-hidden="true">·</span>
            <span>اليوم {worldDay ?? player.dayCycle}</span>
          </div>
        </div>
      </div>

      {/* Live Vitals Bars */}
      <div className="flex-1 max-w-2xl hidden md:flex items-center gap-4 min-w-0">
        {/* HP with delayed trailing ghost bar */}
        <div className="flex-1 min-w-[105px]">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-[#C8D7EA]">الصحة</span>
            <span dir="ltr" className="font-mono-num text-[#F2F6FC]">
              {Math.round(player.hp)}/{derived.maxHp}
            </span>
          </div>
          <div className="relative h-2 bg-[#162238] overflow-hidden rounded-[2px]">
            <div
              className="absolute inset-y-0 right-0 bg-[#F4A7A8]/55 transition-all duration-500"
              style={{ width: `${ghostHpPct}%` }}
            />
            <div
              className="relative h-full bg-[#E3565A] transition-all duration-150"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        {/* MP */}
        <div className="flex-1 min-w-[90px]">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-[#C8D7EA]">الطاقة</span>
            <span dir="ltr" className="font-mono-num text-[#9ACAFF]">
              {Math.round(player.mp)}/{derived.maxMp}
            </span>
          </div>
          <div className="h-2 bg-[#162238] overflow-hidden rounded-[2px]">
            <div
              className="h-full bg-[#4EA8FF] transition-all duration-150"
              style={{ width: `${mpPct}%` }}
            />
          </div>
        </div>

        {/* XP */}
        <div className="w-24 shrink-0 hidden lg:block">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-[#C8D7EA]">الخبرة</span>
            <span className="font-mono-num text-[#E9C470]">{Math.round(xpPct)}%</span>
          </div>
          <div className="h-2 bg-[#162238] overflow-hidden rounded-[2px]">
            <div
              className="h-full bg-[#E5B85C] transition-all duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        {/* Gold & Shards */}
        <div className="shrink-0 hidden xl:flex items-center gap-3 text-left">
          <div>
            <span className="block text-[9.5px] text-[#8DA4C2]">الذهب</span>
            <span dir="ltr" className="font-mono-num text-xs font-medium text-[#F0CB75]">
              {player.gold}
            </span>
          </div>
          <div>
            <span className="flex items-center gap-0.5 text-[9.5px] text-[#8DA4C2]">
              <Gem className="w-2.5 h-2.5 text-[#7DC2FF]" />
              <span>شظايا</span>
            </span>
            <span dir="ltr" className="font-mono-num text-xs font-medium text-[#8AC9FF]">
              {player.shards ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Utility Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Desktop Layout Presets */}
        <div className="hidden xl:flex items-center gap-0.5 p-0.5 bg-[#0A1529] border border-[#5CA8F8]/24 rounded-sm">
          {PRESET_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onApplyPreset(p.id)}
              className={`px-2 py-1 text-[10.5px] rounded-[2px] transition-colors whitespace-nowrap ${
                layoutPreset === p.id
                  ? 'bg-[#173665] text-white font-medium'
                  : 'text-[#8FA8C6] hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Cloud Account Button */}
        <button
          type="button"
          onClick={onAuthClick}
          title={cloudUserLabel ? `متصل: ${cloudUserLabel} (اضغط للخروج)` : 'تسجيل الدخول وحفظ سحابي'}
          aria-label={cloudUserLabel ? 'إدارة الحساب السحابي' : 'تسجيل الدخول للمزامنة السحابية'}
          className={`h-9 px-2.5 inline-flex items-center gap-1.5 rounded-sm border text-[11px] transition-colors whitespace-nowrap ${
            cloudUserLabel
              ? cloudSyncStatus === 'error'
                ? 'bg-[#2B141B] border-[#EF5E61]/45 text-[#FFC0C2]'
                : 'bg-[#0F2A33] border-[#3CD19F]/45 text-[#9AE8CB]'
              : 'bg-[#0D1A33] hover:bg-[#172C52] border-[#5CA8F8]/28 text-[#CFE1F5]'
          }`}
        >
          {cloudUserLabel ? (
            <>
              <Cloud className={`w-3.5 h-3.5 ${cloudSyncStatus === 'syncing' ? 'animate-pulse' : ''}`} />
              <span className="hidden sm:inline max-w-[82px] truncate">{cloudUserLabel}</span>
              <LogOut className="w-3 h-3 hidden md:inline opacity-75" />
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5 text-[#7DC2FF]" />
              <span className="hidden sm:inline">مزامنة</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onResetLayout}
          tabIndex={-1}
          title="إعادة ترتيب النوافذ"
          aria-label="إعادة ترتيب النوافذ العائمة"
          className="hidden lg:inline-flex xl:hidden w-9 h-9 items-center justify-center rounded-sm bg-[#0D1A33] hover:bg-[#172C52] border border-[#5CA8F8]/25 text-[#B9CCE3] hover:text-white transition-colors"
        >
          <LayoutGrid className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleNarration}
          tabIndex={-1}
          title={narrationOn ? 'إيقاف الراوي الصوتي العربي' : 'تشغيل الراوي الصوتي العربي'}
          aria-label={narrationOn ? 'إيقاف الراوي الصوتي العربي' : 'تشغيل الراوي الصوتي العربي'}
          aria-pressed={narrationOn}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-sm border transition-colors ${
            narrationOn && !muted
              ? 'bg-[#173665] border-[#E5B85C]/60 text-[#F4D184]'
              : 'bg-[#0D1A33] hover:bg-[#172C52] border-[#5CA8F8]/25 text-[#B9CCE3] hover:text-white'
          }`}
        >
          <Headphones className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleAmbient}
          tabIndex={-1}
          title={ambientOn ? 'إيقاف صوت الأجواء' : 'تشغيل صوت الأجواء'}
          aria-label={ambientOn ? 'إيقاف صوت الأجواء' : 'تشغيل صوت الأجواء'}
          aria-pressed={ambientOn}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-sm border transition-colors ${
            ambientOn && !muted
              ? 'bg-[#173665] border-[#69B7FF]/55 text-[#9ACAFF]'
              : 'bg-[#0D1A33] hover:bg-[#172C52] border-[#5CA8F8]/25 text-[#B9CCE3] hover:text-white'
          }`}
        >
          <Waves className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          tabIndex={-1}
          title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          className="w-9 h-9 inline-flex items-center justify-center rounded-sm bg-[#0D1A33] hover:bg-[#172C52] border border-[#5CA8F8]/25 text-[#B9CCE3] hover:text-white transition-colors"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onPause}
          tabIndex={-1}
          title="القائمة وإيقاف مؤقت"
          aria-label="فتح قائمة الإيقاف المؤقت"
          className="w-9 h-9 inline-flex items-center justify-center rounded-sm bg-[#0D1A33] hover:bg-[#172C52] border border-[#5CA8F8]/25 text-[#B9CCE3] hover:text-white transition-colors"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
