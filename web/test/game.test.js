import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveTo, newRound, REACH, ROUND_SECONDS, step } from '../src/game.js';

const play = (round, seconds, steer = () => {}) => {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    steer(round);
    events.push(...step(round, 1 / 60));
  }
  return events;
};

test('a crab under the falling star catches it', () => {
  const round = newRound(() => 1);
  moveTo(round, REACH);
  play(round, 4);
  assert.ok(round.caught > 0);
  assert.equal(round.missed, 0);
});

test('a crab on the far side misses', () => {
  const round = newRound(() => 1);
  moveTo(round, -REACH);
  play(round, 4);
  assert.equal(round.caught, 0);
  assert.ok(round.missed > 0);
});

test('the crab cannot leave the island', () => {
  const round = newRound();
  moveTo(round, 999);
  assert.equal(round.x, REACH);
});

test('a round ends once, on time, and then stays still', () => {
  const round = newRound(() => 0.5);
  const events = play(round, ROUND_SECONDS + 5);
  assert.equal(events.filter(({ kind }) => kind === 'over').length, 1);
  assert.equal(round.status, 'over');
  assert.deepEqual(step(round, 1), []);
});
