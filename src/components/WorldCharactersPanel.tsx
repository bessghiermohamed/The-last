import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CloudRain,
  Compass,
  Film,
  Gift,
  Hand,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  Newspaper,
  RefreshCw,
  Sparkles,
  Sun,
  User,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import {
  CHAPTER_CUTSCENES,
  PUZZLE_CATALOG,
  WORLD_ATLAS_IMAGE,
  WORLD_TIME_LABELS,
  WORLD_WEATHER_META,
} from '../game/storyData';
import { formatWorldClock, getTimeOfDay } from '../game/engine';
import type {
  CharacterId,
  CharacterProfile,
  PuzzleId,
  WorldEventEntry,
  WorldRegion,
  WorldWeather,
} from '../game/types';

interface WorldCharactersPanelProps {
  regions: WorldRegion[];
  characters: CharacterProfile[];
  currentRegionId: string;
  worldHour: number;
  worldDay: number;
  worldWeather: WorldWeather;
  worldEvents: WorldEventEntry[];
  solvedPuzzles: PuzzleId[];
  currentChapter: number;
  playerLevel: number;
  onTravelRegion: (regionId: string) => void;
  onAdvancePulse: () => void;
  onClaimEvent: (eventId: number) => void;
  onQuickGreetNpc: (characterId: CharacterId) => void;
  onOpenNpcChat: (characterId: CharacterId) => void;
  onOpenPuzzle: (puzzleId: PuzzleId) => void;
  onReplayCutscene: (chapter: number) => void;
}

type WorldTab = 'map' | 'characters' | 'pulse' | 'puzzles';

function WeatherIcon({ weather }: { weather: WorldWeather }) {
  if (weather === 'blue_rain') return <CloudRain className="w-3.5 h-3.5 text-[#7AC1FF]" />;
  if (weather === 'charged_mist') return <Wind className="w-3.5 h-3.5 text-[#9AE8D4]" />;
  if (weather === 'shard_storm') return <Zap className="w-3.5 h-3.5 text-[#F0CB75]" />;
  return <Sun className="w-3.5 h-3.5 text-[#F2D180]" />;
}

function CharacterAvatar({
  character,
  size = 'md',
}: {
  character: CharacterProfile;
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);
  const dim = size === 'sm' ? 'w-10 h-10 rounded-sm' : 'w-14 h-[70px] rounded-sm';

  if (failed) {
    return (
      <div
        className={`${dim} border border-[#5CA8F8]/30 bg-[#0D1A33] flex items-center justify-center shrink-0 text-[#6FAEF2]`}
      >
        <User className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
      </div>
    );
  }

  return (
    <div
      className={`${dim} border border-[#5CA8F8]/38 bg-[#091429] overflow-hidden shrink-0`}
    >
      <img
        src={character.portrait}
        alt={character.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}

const FACTION_FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'here', label: 'في موقعك' },
  { id: 'نقابة السماء الرمادية', label: 'النقابة' },
  { id: 'السوق السفلي', label: 'السوق' },
  { id: 'الأكاديمية الشمالية', label: 'الأكاديمية' },
  { id: 'الحرّاس المستقلون', label: 'الحرّاس' },
];

const PIN_SHORT_LABELS: Record<string, string> = {
  metro_rift: 'محطة الصدع',
  crimson_market: 'سوق الشظايا',
  double_dungeon: 'معبد الصمت',
  guild_gate: 'ساحة البوابة',
  hunter_academy: 'أكاديمية الصيادين',
  frost_peaks: 'قمم الجليد',
  sunken_harbor: 'ميناء الأطلال',
  shadow_citadel: 'عرش الظل',
};

export function WorldCharactersPanel({
  regions,
  characters,
  currentRegionId,
  worldHour,
  worldDay,
  worldWeather,
  worldEvents,
  solvedPuzzles,
  currentChapter,
  playerLevel,
  onTravelRegion,
  onAdvancePulse,
  onClaimEvent,
  onQuickGreetNpc,
  onOpenNpcChat,
  onOpenPuzzle,
  onReplayCutscene,
}: WorldCharactersPanelProps) {
  const [tab, setTab] = useState<WorldTab>('map');
  const [selectedRegionId, setSelectedRegionId] = useState<string>(currentRegionId);
  const [factionFilter, setFactionFilter] = useState<string>('all');
  const [atlasFailed, setAtlasFailed] = useState(false);

  const selectedRegion =
    regions.find((r) => r.id === selectedRegionId) ??
    regions.find((r) => r.id === currentRegionId) ??
    regions[0];
  const puzzleEntries = Object.values(PUZZLE_CATALOG);
  const timeOfDay = getTimeOfDay(worldHour);
  const weatherMeta = WORLD_WEATHER_META[worldWeather];
  const claimableEventsCount = worldEvents.filter(
    (e) => !e.claimed && (e.rewardGold || e.rewardXp)
  ).length;

  const npcsAtSelectedRegion = selectedRegion
    ? characters.filter((c) => c.locationRegionId === selectedRegion.id)
    : [];

  const filteredCharacters = characters.filter((c) => {
    if (factionFilter === 'all') return true;
    if (factionFilter === 'here') return c.locationRegionId === currentRegionId;
    return c.faction === factionFilter;
  });

  const isSelectedHere = selectedRegion?.id === currentRegionId;

  return (
    <div className="p-3.5 sm:p-4 space-y-3.5">
      {/* Live World Clock & Weather Bar */}
      <div className="px-3 py-2 bg-[#071122]/92 border border-[#5CA8F8]/24 rounded-sm flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2.5 text-[#D8E7F8]">
          <span className="inline-flex items-center gap-1 text-[#F0CB75] font-medium">
            <Clock className="w-3.5 h-3.5" />
            <span>اليوم {worldDay}</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono-num">
              {formatWorldClock(worldHour)}
            </span>
            <span className="text-[#9AB2D1]">({WORLD_TIME_LABELS[timeOfDay]})</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#BFD7F4]">
            <WeatherIcon weather={worldWeather} />
            <span>{weatherMeta.label}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onAdvancePulse}
          title="تقديم زمن العالم وتحريك الشخصيات والطقس"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#112A4E] hover:bg-[#1B3F73] border border-[#65B3FF]/45 text-[#EAF3FE] rounded-[2px] transition-colors whitespace-nowrap"
        >
          <RefreshCw className="w-3 h-3 text-[#7DC2FF]" />
          <span>نبض العالم</span>
        </button>
      </div>

      {/* 4 Segmented Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-[#071021] p-1 rounded-sm border border-[#5CA8F8]/20">
        <button
          type="button"
          onClick={() => setTab('map')}
          className={`flex items-center justify-center gap-1 py-1.5 text-[11px] rounded-[2px] transition-colors whitespace-nowrap ${
            tab === 'map'
              ? 'bg-[#173665] text-white font-medium border border-[#69B7FF]/45'
              : 'text-[#90A9C9] hover:text-white border border-transparent'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>الأطلس</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('characters')}
          className={`flex items-center justify-center gap-1 py-1.5 text-[11px] rounded-[2px] transition-colors whitespace-nowrap ${
            tab === 'characters'
              ? 'bg-[#173665] text-white font-medium border border-[#69B7FF]/45'
              : 'text-[#90A9C9] hover:text-white border border-transparent'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>السكان</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('pulse')}
          className={`relative flex items-center justify-center gap-1 py-1.5 text-[11px] rounded-[2px] transition-colors whitespace-nowrap ${
            tab === 'pulse'
              ? 'bg-[#173665] text-white font-medium border border-[#69B7FF]/45'
              : 'text-[#90A9C9] hover:text-white border border-transparent'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>الأخبار</span>
          {claimableEventsCount > 0 ? (
            <span className="font-mono-num text-[9px] text-[#F0CB75] font-bold">
              {claimableEventsCount}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => setTab('puzzles')}
          className={`flex items-center justify-center gap-1 py-1.5 text-[11px] rounded-[2px] transition-colors whitespace-nowrap ${
            tab === 'puzzles'
              ? 'bg-[#173665] text-white font-medium border border-[#69B7FF]/45'
              : 'text-[#90A9C9] hover:text-white border border-transparent'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>الألغاز</span>
        </button>
      </div>

      {/* Tab 1: Expanded 8-Region Living Atlas */}
      {tab === 'map' ? (
        <div className="space-y-3">
          <div className="relative aspect-[16/10] w-full rounded-sm overflow-hidden border border-[#5CA8F8]/32 bg-[#081226]">
            {!atlasFailed ? (
              <img
                src={WORLD_ATLAS_IMAGE}
                alt="خريطة مناطق الصدع الثمانية"
                referrerPolicy="no-referrer"
                onError={() => setAtlasFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0A1833] via-[#071022] to-[#0D213F] flex items-center justify-center text-[#7FA6D4] text-xs">
                أطلس مناطق الصدع
              </div>
            )}

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(5,11,22,0.1)_30%,rgba(4,9,18,0.84)_100%)] pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#040914]/24 pointer-events-none"
            />

            {/* 8 Interactive Region Pins */}
            {regions.map((region) => {
              const selected = selectedRegion?.id === region.id;
              const isHere = region.id === currentRegionId;
              const residentCount = characters.filter(
                (c) => c.locationRegionId === region.id
              ).length;

              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => setSelectedRegionId(region.id)}
                  style={{ left: `${region.mapX}%`, top: `${region.mapY}%` }}
                  aria-label={region.name}
                  className="absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center gap-0.5 focus-visible:outline-none z-10"
                >
                  <span
                    className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center border transition-transform duration-150 ${
                      isHere
                        ? 'bg-[#1D4B8C] border-[#F0CB75] text-[#F5D687] shadow-[0_0_16px_rgba(229,184,92,0.55)] scale-110'
                        : selected
                        ? 'bg-[#173D73] border-[#79C1FF] text-white scale-105'
                        : region.unlocked
                        ? 'bg-[#0C2040]/92 border-[#6BB7FF]/65 text-[#8EC9FF] hover:scale-105'
                        : 'bg-[#0A1324]/92 border-white/25 text-[#6D819E]'
                    }`}
                  >
                    {region.unlocked ? (
                      <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    ) : (
                      <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    )}
                    {residentCount > 0 && region.unlocked ? (
                      <span
                        dir="ltr"
                        className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-[#E5B85C] text-[#07101F] font-mono-num text-[9px] font-bold flex items-center justify-center leading-none"
                      >
                        {residentCount}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`px-1 py-0.5 text-[8.5px] sm:text-[9.5px] whitespace-nowrap rounded-[2px] border leading-none max-w-[92px] truncate ${
                      selected || isHere
                        ? 'bg-[#071226]/95 border-[#E5B85C]/65 text-[#F6DF9F]'
                        : 'bg-[#061021]/92 border-[#5CA8F8]/32 text-[#D8E7F8]'
                    }`}
                  >
                    {PIN_SHORT_LABELS[region.id] ?? region.name.split(' ').slice(0, 2).join(' ')}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Region Detail & Travel Card */}
          {selectedRegion ? (
            <div className="p-3.5 bg-[#09152B]/92 border border-[#5CA8F8]/28 rounded-sm space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-display text-sm font-bold text-[#F3F8FE]">
                      {selectedRegion.name}
                    </h4>
                    {isSelectedHere ? (
                      <span className="text-[10px] text-[#7BE2BE]">موقعك الحالي</span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-[#8DA8C9] mt-0.5">
                    {selectedRegion.districtLabel} · رتبة الخطر{' '}
                    <span className="font-mono-num text-[#F0CB75]">
                      {selectedRegion.rank}
                    </span>
                  </p>
                </div>

                {selectedRegion.unlocked ? (
                  isSelectedHere ? (
                    <span className="text-[10px] px-2 py-1 rounded-[2px] border border-[#3CD19F]/40 bg-[#0D2824] text-[#7BE2BE] whitespace-nowrap">
                      أنت هنا
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTravelRegion(selectedRegion.id)}
                      className="px-3 py-1.5 text-[11px] font-semibold bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] rounded-[2px] transition-colors whitespace-nowrap"
                    >
                      الانتقال للمنطقة
                    </button>
                  )
                ) : (
                  <span className="text-[10px] px-2 py-1 rounded-[2px] border border-white/15 bg-[#0A1324] text-[#8599B3] whitespace-nowrap">
                    تفتح عند Lv.{selectedRegion.unlockLevel ?? 3} (الحالي {playerLevel})
                  </span>
                )}
              </div>

              <p className="text-xs text-[#D5E3F5] leading-relaxed">
                {selectedRegion.description}
              </p>

              <p className="text-[11px] text-[#A9CBEF] bg-[#061021]/80 border border-white/8 px-2.5 py-1.5 rounded-[2px] leading-relaxed">
                نبض المكان: {selectedRegion.ambientActivity}
              </p>

              {/* Residents Currently Here */}
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] text-[#94AED0]">
                  الشخصيات الموجودة هنا الآن ({npcsAtSelectedRegion.length})
                </p>
                {npcsAtSelectedRegion.length === 0 ? (
                  <p className="text-[11px] text-[#778CA8]">
                    المنطقة هادئة حالياً. جرّب «نبض العالم» لرؤية تحرك الشخصيات.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {npcsAtSelectedRegion.map((npc) => (
                      <button
                        key={npc.id}
                        type="button"
                        onClick={() => onOpenNpcChat(npc.id)}
                        className="inline-flex items-center gap-2 pl-2.5 pr-1 py-1 bg-[#0D1E3B] hover:bg-[#173564] border border-[#5CA8F8]/32 rounded-[2px] transition-colors text-right"
                      >
                        <CharacterAvatar character={npc} size="sm" />
                        <div className="leading-tight">
                          <div className="text-[11px] font-medium text-[#F2F7FE]">
                            {npc.name}
                          </div>
                          <div className="text-[9.5px] text-[#E5C982]">
                            {npc.mood} · تحدث
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {CHAPTER_CUTSCENES[selectedRegion.chapter] &&
              selectedRegion.chapter <= currentChapter ? (
                <button
                  type="button"
                  onClick={() => onReplayCutscene(selectedRegion.chapter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#102242] hover:bg-[#193563] border border-[#5CA8F8]/35 text-[11px] text-[#DCEAFF] rounded-[2px] transition-colors"
                >
                  <Film className="w-3.5 h-3.5 text-[#E5B85C]" />
                  <span>عرض الفصل {selectedRegion.chapter}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Tab 2: 12 Living NPCs Directory */}
      {tab === 'characters' ? (
        <div className="space-y-3">
          {/* Faction & Location Filter Strip */}
          <div className="flex flex-wrap gap-1.5">
            {FACTION_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFactionFilter(f.id)}
                className={`px-2.5 py-1 text-[10.5px] rounded-[2px] border transition-colors whitespace-nowrap ${
                  factionFilter === f.id
                    ? 'bg-[#173665] border-[#69B7FF]/55 text-white font-medium'
                    : 'bg-[#081326] border-white/12 text-[#93ABC9] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredCharacters.map((char) => {
              const region = regions.find((r) => r.id === char.locationRegionId);
              return (
                <div
                  key={char.id}
                  className="p-3 rounded-sm border bg-[#09152B]/90 border-[#5CA8F8]/26 space-y-2"
                >
                  <div className="flex items-start gap-3">
                    <CharacterAvatar character={char} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-display text-sm font-bold text-[#F3F8FE] truncate">
                            {char.name}
                          </h4>
                          <p className="text-[10.5px] text-[#90A9C9] truncate">
                            {char.role} · {char.faction}
                          </p>
                        </div>
                        <span className="text-[10px] text-[#E5C982] shrink-0">
                          {char.mood}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-[#BFD4EE]">
                        {region ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#70BCFF]" />
                            <span>{region.name}</span>
                          </span>
                        ) : null}
                        <span className="text-[#8CA8C8] truncate">{char.activity}</span>
                      </div>

                      {/* Affinity Bar */}
                      <div>
                        <div className="flex items-center justify-between text-[10px] mb-0.5">
                          <span className="text-[#9AB2D1]">المودة</span>
                          <span dir="ltr" className="font-mono-num text-[#F0CB75]">
                            {char.affinity}%
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#162238] overflow-hidden rounded-[2px]">
                          <div
                            className="h-full bg-gradient-to-l from-[#E5B85C] to-[#4EA8FF] transition-all duration-300"
                            style={{ width: `${Math.max(0, Math.min(100, char.affinity))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#C8D8EC] leading-relaxed">
                    «{char.lastQuote}»
                  </p>

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onQuickGreetNpc(char.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-[#0D1E3B] hover:bg-[#173564] border border-[#5CA8F8]/32 text-[#DCEBFF] rounded-[2px] transition-colors"
                    >
                      <Hand className="w-3 h-3 text-[#E5B85C]" />
                      <span>تحية</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenNpcChat(char.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-[#173A70] hover:bg-[#225096] border border-[#72BDFF]/55 text-white rounded-[2px] transition-colors"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>حوار مباشر</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Tab 3: Living World Pulse & Claimable Events */}
      {tab === 'pulse' ? (
        <div className="space-y-3">
          <div className="p-3 bg-[#081326]/90 border border-[#5CA8F8]/22 rounded-sm flex items-start justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-1.5 text-[#F0CB75] font-medium">
                <WeatherIcon weather={worldWeather} />
                <span>{weatherMeta.label}</span>
              </div>
              <p className="text-[11px] text-[#C2D4EB] leading-relaxed">
                {weatherMeta.effectNote}
              </p>
            </div>
            <button
              type="button"
              onClick={onAdvancePulse}
              className="px-2.5 py-1.5 text-[11px] bg-[#132E59] hover:bg-[#1D4480] border border-[#65B3FF]/45 text-white rounded-[2px] shrink-0 whitespace-nowrap"
            >
              تحديث +4 ساعات
            </button>
          </div>

          <div className="space-y-2">
            {worldEvents.map((ev) => {
              const region = regions.find((r) => r.id === ev.regionId);
              const hasReward = !ev.claimed && Boolean(ev.rewardGold || ev.rewardXp);
              return (
                <div
                  key={ev.id}
                  className={`p-3 rounded-sm border space-y-2 ${
                    hasReward
                      ? 'bg-[#0B1B35]/92 border-[#E5B85C]/35'
                      : 'bg-[#081326]/85 border-white/12'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#90A9C9]">
                    <span className="inline-flex items-center gap-1.5">
                      <span dir="ltr" className="font-mono-num text-[#7DC2FF]">
                        {ev.timeLabel}
                      </span>
                      {region ? <span>· {region.name}</span> : null}
                    </span>
                    <span className="text-[#E5C982]">
                      {ev.category === 'movement'
                        ? 'تحرك شخصية'
                        : ev.category === 'weather'
                        ? 'تغيّر طقس'
                        : ev.category === 'trade'
                        ? 'تجارة وسوق'
                        : ev.category === 'discovery'
                        ? 'اكتشاف'
                        : 'إشاعة'}
                    </span>
                  </div>

                  <p className="text-xs text-[#DCE7F6] leading-relaxed">{ev.text}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {ev.characterId ? (
                      <button
                        type="button"
                        onClick={() => onOpenNpcChat(ev.characterId!)}
                        className="text-[10.5px] text-[#8AC8FF] hover:text-white inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>التواصل مع الشخصية</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {hasReward ? (
                      <button
                        type="button"
                        onClick={() => onClaimEvent(ev.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10.5px] font-semibold bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] rounded-[2px] transition-colors"
                      >
                        <Gift className="w-3 h-3" />
                        <span dir="ltr" className="font-mono-num">
                          {ev.rewardXp ? `+${ev.rewardXp} XP` : ''}
                          {ev.rewardXp && ev.rewardGold ? ' · ' : ''}
                          {ev.rewardGold ? `+${ev.rewardGold} G` : ''}
                        </span>
                      </button>
                    ) : ev.claimed ? (
                      <span className="text-[10px] text-[#7BE2BE]">تمت المتابعة</span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Tab 4: Puzzles */}
      {tab === 'puzzles' ? (
        <div className="space-y-3">
          {puzzleEntries.map((puzzle) => {
            const solved = solvedPuzzles.includes(puzzle.id);
            return (
              <div
                key={puzzle.id}
                className={`p-3.5 rounded-sm border space-y-2.5 ${
                  solved
                    ? 'bg-[#0A1E26]/85 border-[#3CD19F]/35'
                    : 'bg-[#09152B]/92 border-[#E5B85C]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] text-[#E5B85C]">
                      {puzzle.categoryLabel}
                    </p>
                    <h4 className="font-display text-sm font-bold text-[#F5F9FF] mt-0.5">
                      {puzzle.title}
                    </h4>
                  </div>
                  {solved ? (
                    <CheckCircle2 className="w-4 h-4 text-[#3CD19F] shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#E5B85C] shrink-0 mt-0.5" />
                  )}
                </div>

                <p className="text-xs text-[#CBD9EC] leading-relaxed">
                  {puzzle.description}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span dir="ltr" className="font-mono-num text-[11px] text-[#EFC870]">
                    +{puzzle.reward.xp} XP · +{puzzle.reward.gold} G
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenPuzzle(puzzle.id)}
                    className={`px-3 py-1.5 text-xs rounded-[2px] border transition-colors whitespace-nowrap ${
                      solved
                        ? 'bg-[#0C2528] hover:bg-[#12363B] border-[#3CD19F]/40 text-[#8CE8C7]'
                        : 'bg-[#173665] hover:bg-[#224B8A] border-[#6EB9FF]/55 text-white font-medium'
                    }`}
                  >
                    {solved ? 'إعادة التجربة' : 'ابدأ اللغز'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
