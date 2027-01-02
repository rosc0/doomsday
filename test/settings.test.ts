import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { botAction } from '../src/rules/bots.ts';
import { acts, actions, actionText, applySettings, config, defaultAt, defaults, disasters, supplies } from '../src/rules/data.ts';
import { createGame, reduce, step } from '../src/rules/game.ts';
import { clean, groups } from '../src/rules/settings.ts';
import { playOut, summarise } from '../src/rules/simulate.ts';

afterEach(() => applySettings({}));
const all = groups.flatMap((g) => g.settings);

test('every setting exists, once, with its default in range', () => {
  assert.equal(new Set(all.map((x) => x.path)).size, all.length);
  for (const { path, min, max, step: by = 1 } of all) {
    const value = defaultAt(path);
    if (min === undefined) { assert.equal(typeof value, 'boolean', path); continue; }
    assert.ok(typeof value === 'number' && value >= min && value <= max!, `${path} is ${value}`);
    assert.equal(value / by, Math.round(value / by), path);
  }
});

test('settings take effect and go back to normal', () => {
  applySettings({ 'config.handSize': 7, 'config.rivals': 1, 'config.familySize': 2, 'actions.shelving.amount': 4, 'acts.0.rounds': 2 });
  const s = createGame([{ name: 'You', bot: null }, { name: 'Bot', bot: 'generalist' }], 1);
  assert.equal(s.players[0].hand.length, 7);
  assert.equal(s.players[0].family.length, 2);
  assert.equal(s.settings['config.handSize'], 7);
  assert.match(actionText('shelving'), /holds 4 more/);
  assert.equal(acts[0].rounds, 2);
  applySettings({});
  assert.equal(config.handSize, defaults.config.handSize);
  assert.match(actionText('shelving'), /holds 2 more/);
});

test('turning off a disaster removes what only it needs', () => {
  applySettings({ 'on.wildfire': false });
  assert.equal(disasters.wildfire, undefined);
  assert.equal(supplies.goggles, undefined);
  assert.ok(supplies.medicine && supplies.sleepingbag, 'cures stay');
  applySettings({});
  assert.ok(disasters.wildfire && supplies.goggles);
});

test('card text has no gaps left in it', () => {
  for (const id of Object.keys(actions)) assert.doesNotMatch(actionText(id), /[{}]|undefined|NaN/, id);
  applySettings({ 'actions.run.amount': 1 });
  assert.match(actionText('run'), /next 1 face-down supply /);
});

test('clean drops anything that is not a valid change', () => {
  assert.deepEqual(clean({ 'config.handSize': 99, 'config.lookAt': 5, 'config.nope': 1, '__proto__.x': 1, 'config.picksPerTurn': 'lots', 'config.bedsLast': true, 'config.maxBeds': NaN }), { 'config.handSize': 10, 'config.bedsLast': true });
  assert.deepEqual(clean(null), {});
  assert.deepEqual(clean([1, 2]), {});
  assert.equal(Object.keys(clean({ 'on.flood': false, 'on.blackout': false, 'on.pandemic': false, 'on.wildfire': false })).length, 3);
});

test('games run at both ends of every setting', () => {
  for (const { path, min, max } of all) {
    for (const value of min === undefined ? [!defaultAt(path)] : [min, max!]) {
      applySettings(clean({ [path]: value }));
      assert.doesNotThrow(() => playOut(1), `${path} at ${value}`);
      assert.equal(playOut(2).refused, 0, `${path} at ${value}`);
    }
  }
});

test('a last stage with no disasters is reported, not endless', () => {
  const quiet = Object.fromEntries(acts.flatMap((_, i) => ['warnings', 'sudden', 'falseAlarms'].flatMap((k) => ['minor', 'major', 'catastrophic'].map((x) => [`acts.${i}.${k}.${x}`, 0]))));
  applySettings(clean(quiet));
  assert.equal(summarise([playOut(1)]).unfinished, 1);
});

test('playing in place matches playing by copies', () => {
  const seats = ['specialist', 'engineer'].map((bot) => ({ name: bot, bot }));
  let a = createGame(seats, 5);
  const b = createGame(seats, 5);
  while (a.phase !== 'over') { a = reduce(a, botAction(a)); step(b, botAction(b)); }
  assert.deepEqual(a, b);
});
