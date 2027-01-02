import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOSS_IMAGES } from './expansionData';
import { buildShadowAriseCinematic } from './cinematicData';
import { SCENE_IMAGES } from './storyData';
import type { AriseCinematicContext, CinematicShot } from './types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../..');

/** Asset paths in this project are written as `/src/assets/...` for Vite. */
function resolveAsset(assetPath: string): string {
  return path.join(REPO_ROOT, assetPath.replace(/^\//, ''));
}

const CONTEXT: AriseCinematicContext = {
  shadowName: 'ظل الحارس الصخري',
  shadowTitle: 'جندي دفاع الحطام',
  rank: 'E',
  accentHex: '#6EC0FF',
  bossId: 'stone_sentinel',
  bossName: 'حارس الممر الحجري',
  level: 2,
  powerBonus: 6,
  attackBonus: 7,
  breakBonus: 12,
  activeCount: 1,
  shardCost: 2,
};

function shotBackdrop(shot: CinematicShot): string | undefined {
  if (shot.image) return shot.image;
  if (shot.scene) return SCENE_IMAGES[shot.scene];
  return undefined;
}

test('arise cinematic stages a complete multi-shot sequence', () => {
  const sequence = buildShadowAriseCinematic(CONTEXT);

  assert.ok(sequence.shots.length >= 4, 'expected at least four staged shots');
  assert.equal(sequence.accentHex, CONTEXT.accentHex);
  assert.ok(sequence.label.length > 0);
  assert.ok((sequence.skipLabel ?? '').length > 0);
  assert.ok((sequence.endLabel ?? '').length > 0);
});

test('arise cinematic shot ids are unique and durations are sane', () => {
  const sequence = buildShadowAriseCinematic(CONTEXT);
  const ids = new Set<string>();

  for (const shot of sequence.shots) {
    assert.ok(shot.id.length > 0, 'every shot needs an id');
    assert.equal(ids.has(shot.id), false, `duplicate shot id: ${shot.id}`);
    ids.add(shot.id);

    assert.ok(
      shot.durationMs >= 1200 && shot.durationMs <= 6000,
      `shot ${shot.id} duration ${shot.durationMs}ms is outside the readable range`
    );
    assert.ok(
      Boolean(shot.title) || Boolean(shot.bigWord),
      `shot ${shot.id} needs a title or a big word to read as a beat`
    );
  }

  const total = sequence.shots.reduce((sum, shot) => sum + shot.durationMs, 0);
  assert.ok(total <= 20000, `sequence runs ${total}ms, longer than a cutscene should`);
});

test('every cinematic backdrop resolves to a file that exists', () => {
  const sequence = buildShadowAriseCinematic(CONTEXT);

  for (const shot of sequence.shots) {
    const backdrop = shotBackdrop(shot);
    assert.ok(backdrop, `shot ${shot.id} has no backdrop`);
    assert.ok(
      existsSync(resolveAsset(backdrop)),
      `shot ${shot.id} points at a missing asset: ${backdrop}`
    );
  }
});

test('arise cinematic uses the defeated boss art and echoes its stats', () => {
  const sequence = buildShadowAriseCinematic(CONTEXT);
  const flat = JSON.stringify(sequence);

  assert.equal(sequence.shots[0]?.image, BOSS_IMAGES.stone_sentinel);
  assert.ok(flat.includes(CONTEXT.shadowName), 'shadow name missing from copy');
  assert.ok(flat.includes(CONTEXT.shadowTitle), 'shadow title missing from copy');
  assert.ok(flat.includes(CONTEXT.rank), 'shadow rank missing from copy');
  assert.ok(flat.includes('+12'), 'break bonus missing from badges');
  assert.ok(flat.includes('انهض'), 'the signature command beat is missing');
});

test('arise cinematic falls back to a scene when the boss has no art', () => {
  const sequence = buildShadowAriseCinematic({
    ...CONTEXT,
    bossId: 'unknown_boss',
    bossName: undefined,
    accentHex: undefined,
  });

  assert.equal(sequence.shots[0]?.image, SCENE_IMAGES.subway);
  assert.equal(sequence.accentHex, '#E5B85C', 'defaults to the gold accent');
  for (const shot of sequence.shots) {
    const backdrop = shotBackdrop(shot);
    assert.ok(backdrop && existsSync(resolveAsset(backdrop)));
  }
});

test('shadow squad badges clamp between zero and three', () => {
  const full = buildShadowAriseCinematic({ ...CONTEXT, activeCount: 9 });
  const over = buildShadowAriseCinematic({ ...CONTEXT, activeCount: -4 });

  assert.ok(JSON.stringify(full).includes('3 / 3'));
  assert.ok(JSON.stringify(over).includes('0 / 3'));
});

test('cinematic accent colours are valid hex values', () => {
  const sequence = buildShadowAriseCinematic(CONTEXT);
  const hex = /^#[0-9a-fA-F]{6}$/;

  assert.ok(hex.test(sequence.accentHex));
  for (const shot of sequence.shots) {
    if (shot.accentHex) {
      assert.ok(hex.test(shot.accentHex), `shot ${shot.id} has a bad accent colour`);
    }
  }
});
