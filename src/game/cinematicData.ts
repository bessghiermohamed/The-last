import { BOSS_IMAGES } from './expansionData';
import { SCENE_IMAGES } from './storyData';
import type {
  AriseCinematicContext,
  CinematicSequence,
  CinematicShot,
} from './types';

/**
 * Cinematic data.
 *
 * Every sequence is a list of declarative shots; `CinematicPlayer` owns the
 * timing, camera work, letterboxing and audio cues. Keeping the staging here
 * (instead of inside the component) means new scenes are pure data and can be
 * validated by `cinematic.test.ts`.
 */

const GOLD = '#E5B85C';

const signed = (value: number): string => (value >= 0 ? `+${value}` : `${value}`);

/**
 * The shadow-extraction beat («انهض!»): the game's signature moment.
 * Values come from the freshly extracted `ShadowSoldier` so the sequence stays
 * accurate for every boss without new hand-written copy.
 */
export function buildShadowAriseCinematic(
  ctx: AriseCinematicContext
): CinematicSequence {
  const accent = ctx.accentHex ?? GOLD;
  const backdrop =
    (ctx.bossId ? BOSS_IMAGES[ctx.bossId] : undefined) ?? SCENE_IMAGES.subway;
  const fieldScene = SCENE_IMAGES.subway;
  const squad = Math.min(3, Math.max(0, ctx.activeCount ?? 1));
  const cost = ctx.shardCost ?? 2;
  const bossLine = ctx.bossName
    ? `بعد سقوط ${ctx.bossName}، بقي شيء واحد واقفاً.`
    : 'بعد سقوط الخصم، بقي شيء واحد واقفاً.';

  const shots: CinematicShot[] = [
    {
      id: 'arise_aftermath',
      durationMs: 2800,
      image: backdrop,
      camera: 'drift',
      accentHex: '#8FA6C4',
      vignette: 'strong',
      kicker: 'بعد المعركة',
      title: 'سقط الجسد…',
      lines: [bossLine, 'ظلّه لم يذهب معه؛ بقي معلّقاً في الهواء ينتظر أمراً واحداً.'],
      sfx: 'cutscene',
    },
    {
      id: 'arise_call',
      durationMs: 3200,
      image: backdrop,
      camera: 'push_in',
      accentHex: accent,
      vignette: 'strong',
      kicker: 'النظام — استخلاص الظل',
      title: 'الظلّ لا يُقتل، بل يُطوى',
      lines: [
        'كل استخلاص يستهلك شظايا صدع، وقد تُفلت المحاولة الأولى.',
        'لكن هذه المرة… الصدى ثابت في مكانه.',
      ],
      badges: [
        { label: 'التكلفة', value: `${cost} شظايا` },
        { label: 'الصدى', value: 'مستقر' },
      ],
      sfx: 'aiPulse',
    },
    {
      id: 'arise_command',
      durationMs: 2400,
      image: backdrop,
      camera: 'push_in',
      accentHex: accent,
      vignette: 'strong',
      bigWord: 'انهض',
      flash: true,
      shake: true,
      lines: ['لم يرتفع صوتك، لكن الأمر وصل.'],
      sfx: 'arise',
    },
    {
      id: 'arise_loyalty',
      durationMs: 3400,
      image: backdrop,
      camera: 'pan_left',
      accentHex: accent,
      vignette: 'strong',
      kicker: `الظل يستجيب — رتبة ${ctx.rank}`,
      title: ctx.shadowName,
      lines: [ctx.shadowTitle, 'انحنى مرة واحدة، ثم وقف إلى جانبك.'],
      badges: [
        { label: 'المستوى', value: `${ctx.level ?? 1}` },
        { label: 'القوة', value: signed(ctx.powerBonus ?? 0) },
        { label: 'الهجوم', value: signed(ctx.attackBonus ?? 0) },
        { label: 'الكسر', value: signed(ctx.breakBonus ?? 0) },
      ],
      sfx: 'chime',
    },
    {
      id: 'arise_host',
      durationMs: 3200,
      image: fieldScene,
      camera: 'pull_out',
      accentHex: accent,
      vignette: 'soft',
      kicker: 'جيش الظل',
      title: 'ظلّ جديد تحت إمرتك',
      lines: [
        squad >= 3
          ? 'الميدان مكتمل بثلاثة ظلال. بدّل بينهم من نافذة الظلال.'
          : `${squad} من 3 ظلال في الميدان الآن.`,
        'يمكنك تعزيزه أو تعيينه في القتال من نافذة الظلال.',
      ],
      badges: [{ label: 'الميدان', value: `${squad} / 3` }],
      sfx: 'levelUp',
    },
  ];

  return {
    id: `arise_${ctx.bossId ?? 'shadow'}`,
    label: 'انهض! (Arise)',
    kicker: 'مشهد سينمائي',
    accentHex: accent,
    shots,
    skipLabel: 'تخطّي المشهد',
    endLabel: 'متابعة',
  };
}
