import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { CinematicPlayer } from './CinematicPlayer';
import { buildShadowAriseCinematic } from '../game/cinematicData';

const SEQUENCE = buildShadowAriseCinematic({
  shadowName: 'ظل الحارس الصخري',
  shadowTitle: 'جندي دفاع الحطام',
  rank: 'E',
  accentHex: '#6EC0FF',
  bossId: 'stone_sentinel',
  bossName: 'حارس الممر الحجري',
  level: 1,
  powerBonus: 6,
  attackBonus: 7,
  breakBonus: 12,
  activeCount: 1,
  shardCost: 2,
});

const render = (muted = false) =>
  renderToStaticMarkup(
    <CinematicPlayer sequence={SEQUENCE} muted={muted} onFinish={() => {}} />
  );

test('cinematic player renders as a modal stage', () => {
  const markup = render();

  assert.match(markup, /role="dialog"/);
  assert.match(markup, /aria-modal="true"/);
  assert.ok(markup.includes(SEQUENCE.label));
  assert.ok(markup.includes(SEQUENCE.skipLabel ?? ''));
});

test('cinematic player mounts every backdrop so shots can cross-fade', () => {
  const markup = render();
  const imageCount = (markup.match(/<img /g) ?? []).length;
  const expected = SEQUENCE.shots.filter((shot) => Boolean(shot.image)).length;

  assert.ok(expected > 0);
  assert.equal(imageCount, expected);
  for (const shot of SEQUENCE.shots) {
    if (shot.image) assert.ok(markup.includes(shot.image), `missing backdrop ${shot.id}`);
  }
});

test('cinematic player shows the first beat, its copy and the timing chrome', () => {
  const markup = render();
  const first = SEQUENCE.shots[0];

  assert.ok(first);
  assert.ok(first.title ? markup.includes(first.title) : true);
  assert.ok(markup.includes('cine-progress'));
  assert.ok(markup.includes(`1 / ${SEQUENCE.shots.length}`));
  assert.ok(markup.includes('cine-cam-drift'), 'first shot should open on a drift camera');
});
