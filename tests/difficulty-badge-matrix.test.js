import assert from 'node:assert/strict';
import test from 'node:test';
// eslint-disable-next-line import/extensions -- Node's test runner requires the ESM file extension.
import { buildDifficultyBadgeMatrix } from '../src/pages/account/BadgeSectionPage/difficultyBadgeMatrix.js';
// eslint-disable-next-line import/extensions -- Node's test runner requires the ESM file extension.
import { getDifficultyBadgeArt } from '../src/utils/difficultyBadgeArt.js';

const badge = (slug, earned = false) => ({ slug, earned, id: slug });

function cellsOf(matrix) {
  return new Map(matrix.rows.flatMap(row => row.cells.map(cell => [cell.key, cell])));
}

test('the always-visible difficulties have a stable numeric order', () => {
  const { rows } = buildDifficultyBadgeMatrix({});
  assert.deepEqual(rows.map(row => row.key), ['P', 'G', 'U', 'GQ', 'UQ', 'special']);
  assert.deepEqual(rows.map(row => row.cells.length), [20, 20, 20, 5, 5, 3]);
  assert.deepEqual(rows[0].cells.slice(8, 11).map(cell => cell.key), ['P9', 'P10', 'P11']);
  assert.equal(rows[1].cells[0].key, 'G1');
  assert.equal(rows[2].cells.at(-1).key, 'U20');
  assert.deepEqual(rows[5].cells.map(cell => cell.key), ['P0', 'Censored', 'Qq']);
  assert.ok(rows.every(row => row.cells.every(cell => cell.state === 'locked' && !cell.badges.length)));
});

test('Impossible follows Qq only for clear or earned related badge evidence', () => {
  const difficulties = [{ id: 42, name: 'Impossible' }];
  const result = (badges, count) => buildDifficultyBadgeMatrix({ badges, difficulties, clearCounts: { 42: count } });
  const locked = ['wf-impossible', 'wfpp-impossible', 'pp-impossible', 'im-possible'].map(slug => badge(slug));
  assert.equal(cellsOf(result(locked, 0)).has('Impossible'), false);
  assert.equal(cellsOf(result(locked, 1)).get('Impossible').state, 'clear');
  for (const [slug, state] of [['im-possible','clear'], ['wfpp-impossible','clear'], ['wf-impossible','wf'], ['pp-impossible','pp']]) {
    const earned = badge(slug, true);
    const matrix = result([earned], 0);
    assert.deepEqual(matrix.rows.at(-1).cells.map(cell => cell.key), ['P0', 'Censored', 'Qq', 'Impossible']);
    assert.equal(cellsOf(matrix).get('Impossible').state, state);
    if (slug === 'im-possible') assert.deepEqual(matrix.otherBadges, [earned]);
  }
});

test('clear and independent earned WF / PP determine every icon state', () => {
  for (const count of [0, 5]) {
    for (const [wf, pp, expected] of [
      [false, false, count ? 'clear' : 'locked'],
      [true, false, 'wf'],
      [false, true, 'pp'],
      [true, true, 'wfpp'],
    ]) {
      const badges = [
        { ...badge('wf-p12', wf), confirm: [{ passId: 13 }] },
        { ...badge('pp-p12', pp), confirm: [{ passId: 97 }] },
      ];
      const matrix = buildDifficultyBadgeMatrix({
        badges, difficulties: [{ id: 8, name: 'P12' }], clearCounts: { 8: count },
      });
      const cell = cellsOf(matrix).get('P12');
      assert.equal(cell.state, expected);
      assert.equal(cell.clearCount, count);
      assert.deepEqual(cell.badges, badges);
      assert.deepEqual(matrix.otherBadges, []);
    }
  }
});

test('named exceptions and all quantum tiers match the catalog and existing badge records', () => {
  const names = [
    'P0', 'G20', 'U1', 'GQ0', 'GQ1', 'GQ2', 'GQ3', 'GQ4',
    'UQ0', 'UQ1', 'UQ2', 'UQ3', 'UQ4', 'Impossible', 'Censored', 'Qq',
  ];
  const badges = names.map(name => badge('pp-' + name.toLowerCase(), true));
  const labels = { GQ1: 'GQ1 (G5~G8)', UQ4: 'UQ4 (U17~U20)', Qq: 'QQ' };
  const difficulties = names.map((name, i) => ({ id: i + 10, name: labels[name] ?? name }));
  const clearCounts = Object.fromEntries(difficulties.map(diff => [diff.id, 3]));
  const matrix = buildDifficultyBadgeMatrix({ badges, difficulties, clearCounts });
  const cells = cellsOf(matrix);
  assert.deepEqual(matrix.otherBadges, []);
  names.forEach((key, i) => {
    assert.equal(cells.get(key).difficulty, difficulties[i]);
    assert.equal(cells.get(key).clearCount, 3);
    assert.equal(cells.get(key).state, 'pp');
    assert.equal(cells.get(key).badges[0], badges[i]);
  });
});

test('GQ and UQ light their regular icon for a WF and use only PP art after earning PP', () => {
  const tiers = ['GQ', 'UQ'].flatMap(family => Array.from({ length: 5 }, (_, i) => family + i));
  const difficulties = tiers.map((name, i) => ({ id: i + 1, name }));
  for (const [count, wf, pp, expected] of [
    [0, false, false, 'locked'],
    [1, false, false, 'clear'], // A WF from the profile rollup, without a WF badge.
    [0, true, false, 'clear'],
    [0, false, true, 'pp'],
    [1, false, true, 'pp'],
    [0, true, true, 'pp'],
  ]) {
    const clearCounts = Object.fromEntries(difficulties.map(({ id }) => [id, count]));
    const badges = tiers.flatMap(tier => [
      badge('wf-' + tier.toLowerCase(), wf),
      badge('pp-' + tier.toLowerCase(), pp),
    ]);
    const cells = cellsOf(buildDifficultyBadgeMatrix({ badges, difficulties, clearCounts }));
    for (const key of tiers) {
      const { state } = cells.get(key);
      assert.equal(state, expected, key);
      const variant = pp ? 'pp' : 'regular';
      assert.equal(getDifficultyBadgeArt(key, state), `/badge-art/${variant}/${key.toLowerCase()}.webp`);
    }
  }
});

test('show only returned badges and retain unrelated cards, including historical Im Possible', () => {
  const historical = { ...badge('wf-impossible', true), secret: true };
  const matched = { ...badge('pp-uq4'), secret: true };
  const otherBadges = [
    badge('p75-p0', true), badge('pall-u20', true), badge('im-possible', true),
    badge('gq-hunter', true), badge('speedrun-uq', true), badge('pp-q0', true),
    badge('wf-g0', true), badge('pp-u0', true), badge('wf-p01', true),
    badge('wf-p21', true), badge('wf-g12-extra', true), { id: 14, name: 'PP G5', earned: true },
  ];
  const matrix = buildDifficultyBadgeMatrix({ badges: [historical, ...otherBadges, matched] });
  assert.deepEqual(matrix.otherBadges, otherBadges);
  const cells = cellsOf(matrix);
  assert.deepEqual(cells.get('Impossible').badges, [historical]);
  assert.equal(cells.get('Impossible').state, 'wf');
  assert.deepEqual(cells.get('UQ4').badges, [matched]);
  assert.equal(cells.get('UQ4').state, 'locked');
  assert.deepEqual(cells.get('Censored').badges, []);
  assert.deepEqual(cells.get('Qq').badges, []);
});

test('a profile clear count or a standalone WFPP record does not award either badge', () => {
  const standalone = badge('wfpp-gq2', true);
  const difficulties = [
    { id: 30, name: 'GQ2 (G9~G12)' }, { id: 31, name: 'Q0' },
    { id: 32, name: 'QQ (legacy)', type: 'LEGACY' },
  ];
  const counts = { 30: 2, 31: 8, 32: 1 };
  const cells = cellsOf(buildDifficultyBadgeMatrix({
    badges: [standalone], difficulties, clearCounts: counts,
  }));
  assert.deepEqual(cells.get('GQ2').badges, [standalone]);
  assert.equal(cells.get('GQ2').state, 'clear');
  assert.equal(cells.get('GQ0').state, 'locked');
  assert.equal(cells.get('Qq').state, 'clear');
  assert.equal(cells.get('Qq').clearCount, 1);
});
