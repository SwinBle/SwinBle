export const ROUND_SECONDS = 30;
export const REACH = 7.5;
const CATCH_WIDTH = 2.3;
const SKY = 19;
const GROUND = 1.6;

// One round of star catch. status is 'playing' or 'over'; x is the crab's position.
export function newRound(random = Math.random) {
  return { status: 'playing', time: ROUND_SECONDS, x: 0, caught: 0, missed: 0, stars: [], nextStar: 0.4, id: 0, random };
}

export function moveTo(round, x) {
  round.x = Math.max(-REACH, Math.min(REACH, x));
}

// Advances the round and returns what happened, so the caller can play sounds and update the score.
export function step(round, seconds) {
  const events = [];
  if (round.status === 'over') return events;
  round.time = Math.max(0, round.time - seconds);
  const progress = 1 - round.time / ROUND_SECONDS;

  round.nextStar -= seconds;
  if (round.nextStar <= 0) {
    round.stars.push({ id: round.id++, x: (round.random() * 2 - 1) * REACH, y: SKY, speed: 7 + 6 * progress });
    round.nextStar = 1.15 - 0.6 * progress;
  }
  round.stars = round.stars.filter((star) => {
    star.y -= star.speed * seconds;
    if (star.y > GROUND) return true;
    const caught = Math.abs(star.x - round.x) <= CATCH_WIDTH;
    round[caught ? 'caught' : 'missed'] += 1;
    events.push({ kind: caught ? 'caught' : 'missed', x: star.x });
    return false;
  });
  if (round.time === 0) {
    round.status = 'over';
    round.stars = [];
    events.push({ kind: 'over' });
  }
  return events;
}
