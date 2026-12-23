import { moveTo, newRound, ROUND_SECONDS, step } from './game.js';
import { icon } from './icons.js';
import { play, toggleSound } from './sound.js';

const $ = (selector, root = document) => root.querySelector(selector);
const root = document.documentElement;
const canvas = $('#world');
const TITLE = document.title;
const NAME = $('h1').textContent;

const PORTS = [
  { port: 3000, process: 'node', risk: 'Safe' },
  { port: 25, process: 'smtpd', risk: 'Caution' },
  { port: 3306, process: 'mysqld', risk: 'Warning' },
  { port: 23, process: 'telnetd', risk: 'Critical' },
];

// Exchange R1-X1 from KidneyLoop's recorded run. "from" is the patient the donor came with.
const SWAPS = [
  { from: 'P194', patient: 'P002' },
  { from: 'P002', patient: 'P242' },
  { from: 'P242', patient: 'P194' },
];

const SHIPMENT = [
  { place: 'Plan', next: 'Book the ship', news: 'The shipment is planned.' },
  { place: 'Booking', next: 'Send the papers', news: 'The ship is booked.' },
  { place: 'Papers', next: 'Clear customs', news: 'The papers are sent.' },
  { place: 'Customs', next: 'Deliver the goods', news: 'The goods have cleared customs.' },
  { place: 'Stock', next: 'Start again', news: 'The goods are in stock.' },
];

// The 3D world loads after the page. Until then, tell() keeps the latest message of each kind for it.
let world = null;
const told = new Map();
function tell(message, value) {
  told.set(message, value);
  world?.[message](value);
}

const sections = new Map([...document.querySelectorAll('.panel')].map((panel) => [panel.id, panel]));
const currentPlace = () => (sections.has(location.hash.slice(1)) ? location.hash.slice(1) : 'me');

function openPlace({ focus }) {
  const place = currentPlace();
  if (place !== 'play' && round) {
    endRound();
    showScore({ time: ROUND_SECONDS, caught: 0 });
  }
  for (const [id, panel] of sections) panel.toggleAttribute('data-open', id === place);
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === `#${place}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = place === 'me' ? TITLE : `${$('h2', sections.get(place)).textContent}, ${NAME}`;
  $('main').scrollTop = 0;
  scrollTo(0, 0);
  tell('go', place);
  if (focus) {
    $('h2', sections.get(place)).focus({ preventScroll: true });
    play('open');
  }
}

function setUpPorts() {
  const demo = $('#ports');
  const list = $('.ports', demo);
  const status = $('.status', demo);
  const reset = $('#ports-reset');

  function fill() {
    list.replaceChildren(...PORTS.map(({ port, process, risk }) => {
      const row = document.createElement('li');
      row.innerHTML = `<b>${port}</b><span>${process}</span><span class="risk" data-risk="${risk}">${risk}</span><button type="button" class="button dark" aria-label="Stop ${process} on port ${port}">Stop</button>`;
      $('button', row).addEventListener('click', () => {
        const next = $('button', row.nextElementSibling ?? row.previousElementSibling ?? document.createElement('i'));
        row.remove();
        reset.hidden = Boolean(next);
        (next ?? reset).focus();
        status.textContent = next ? `Stopped ${process}. Port ${port} is free.` : 'Every port is free.';
        world?.snapClaws();
        play('stop');
      });
      return row;
    }));
    status.textContent = '';
    reset.hidden = true;
  }
  reset.addEventListener('click', () => { fill(); $('button', list).focus(); });
  fill();
  demo.hidden = false;
}

function setUpSwap() {
  const demo = $('#swap');
  const status = $('.status', demo);
  const next = $('#swap-next');
  const labels = ['Give the first kidney', 'Give the second kidney', 'Give the third kidney', 'Start again'];
  let done = 0;

  function show() {
    [...$('.steps', demo).children].forEach((item, i) => item.toggleAttribute('data-done', i < done));
    next.textContent = labels[done];
    tell('showSwap', done);
  }
  $('.steps', demo).innerHTML = SWAPS.map(({ from, patient }) => `<li>${from}’s donor gives to ${patient}.</li>`).join('');
  next.addEventListener('click', () => {
    done = (done + 1) % labels.length;
    status.textContent = done === 0 ? '' : done === SWAPS.length ? 'The loop is closed. Everyone has a kidney.' : `${SWAPS[done - 1].patient} has a kidney.`;
    show();
    play('give');
  });
  show();
  demo.hidden = false;
}

function setUpShip() {
  const demo = $('#ship');
  const next = $('#ship-next');
  let at = 0;

  function show() {
    [...$('.track', demo).children].forEach((item, i) => {
      item.toggleAttribute('data-done', i <= at);
      if (i === at) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    next.textContent = SHIPMENT[at].next;
    tell('sailTo', at / (SHIPMENT.length - 1));
  }
  $('.track', demo).innerHTML = SHIPMENT.map(({ place }) => `<li>${place}</li>`).join('');
  next.addEventListener('click', () => {
    at = (at + 1) % SHIPMENT.length;
    $('[role=status]', demo).textContent = SHIPMENT[at].news;
    show();
    play('give');
  });
  show();
  demo.hidden = false;
}

// Turns a list of articles into a row of picture buttons that open one article at a time.
function setUpPicker(section, label, icons, onOpen) {
  const list = $('.shelf', section);
  const items = [...list.children];
  const slots = document.createElement('fieldset');
  slots.className = 'slots';
  slots.innerHTML = `<legend class="sr">${label}</legend>` + items.map((item, i) =>
    `<label class="slot" title="${$('h3', item).textContent}"><input type="radio" name="${section.id}-item" value="${i}"${i ? '' : ' checked'}>${icon(icons[i])}<span class="sr">${$('h3', item).textContent}</span></label>`).join('');
  const open = (index) => items.forEach((item, i) => { item.hidden = i !== index; });
  slots.addEventListener('change', (event) => {
    open(Number(event.target.value));
    onOpen?.(Number(event.target.value));
    play('open');
  });
  list.before(slots);
  open(0);
  onOpen?.(0);
}

const best = {
  get: () => { try { return Number(localStorage.getItem('star-catch-best')) || 0; } catch { return 0; } },
  set: (score) => { try { localStorage.setItem('star-catch-best', score); } catch { /* Storage is blocked in some private windows. */ } },
};
let round = null;

function showScore({ time, caught }) {
  $('#score-time').textContent = Math.ceil(time);
  $('#score-caught').textContent = caught;
  $('#meter').style.width = `${(100 * time) / ROUND_SECONDS}%`;
}

function endRound() {
  if (!round) return;
  round = null;
  canvas.classList.remove('playing');
  tell('setRound', null);
  $('#play-start').hidden = false;
}

function setUpGame() {
  const demo = $('#game');
  const start = $('#play-start');
  const status = $('.status', demo);
  const held = new Set();
  $('#score-best').textContent = best.get();

  function finish() {
    const { caught, missed } = round;
    const record = caught > best.get();
    if (record) best.set(caught);
    $('#score-best').textContent = best.get();
    endRound();
    status.textContent = `${record ? 'New best. ' : ''}You caught ${caught} of ${caught + missed} stars.`;
    start.textContent = 'Play again';
    start.focus({ preventScroll: true });
    play('over');
  }

  function run(previous) {
    requestAnimationFrame((time) => {
      if (!round) return;
      const seconds = Math.min(0.05, (time - previous) / 1000);
      const direction = held.has('ArrowRight') - held.has('ArrowLeft');
      if (direction) moveTo(round, round.x + direction * 18 * seconds);
      const events = step(round, seconds);
      for (const event of events) {
        play(event.kind);
        if (event.kind !== 'over') world.land(event);
      }
      showScore(round);
      if (events.some(({ kind }) => kind === 'over')) finish();
      else run(time);
    });
  }

  start.addEventListener('click', () => {
    round = newRound();
    canvas.classList.add('playing');
    tell('setRound', round);
    status.textContent = '';
    start.hidden = true;
    $('#play-title').focus({ preventScroll: true });
    run(performance.now());
  });
  addEventListener('keydown', (event) => {
    if (!round || event.altKey || event.ctrlKey || event.metaKey || !event.key.startsWith('Arrow')) return;
    held.add(event.key);
    event.preventDefault();
  });
  addEventListener('keyup', (event) => held.delete(event.key));
  addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointermove', (event) => { if (round) moveTo(round, world.crabXAt(event.clientX)); });
  canvas.addEventListener('pointerdown', (event) => { if (round) moveTo(round, world.crabXAt(event.clientX)); });
  demo.hidden = false;
}

function setUpSwitches() {
  const motion = $('#motion');
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const showMotion = () => {
    motion.textContent = still ? 'Resume motion' : 'Pause motion';
    tell('setStill', still);
  };
  motion.addEventListener('click', () => { still = !still; showMotion(); play('open'); });
  showMotion();
  const time = $('#time');
  time.addEventListener('click', () => {
    const next = root.dataset.time === 'day' ? 'night' : 'day';
    root.dataset.time = next;
    time.textContent = next === 'day' ? 'Switch to night' : 'Switch to day';
    $('meta[name=theme-color]').content = next === 'day' ? '#58aee8' : '#0f1036';
    tell('setTime', next);
    play('open');
  });
  $('#sound').addEventListener('click', (event) => {
    event.currentTarget.textContent = toggleSound() ? 'Turn sound\u00a0off' : 'Turn sound\u00a0on';
    play('open');
  });
}

for (const link of document.querySelectorAll('nav a')) link.insertAdjacentHTML('afterbegin', icon(link.dataset.icon));
setUpPorts();
setUpSwap();
setUpShip();
setUpPicker(sections.get('work'), 'Jobs', ['ship', 'truck', 'pipe', 'tag']);
setUpPicker(sections.get('shelf'), 'Crates', ['chart', 'paw', 'map', 'stock'], (index) => tell('liftCrate', index));
setUpSwitches();
openPlace({ focus: false });
addEventListener('hashchange', () => openPlace({ focus: true }));

try {
  const patience = new Promise((done) => setTimeout(done, 2000));
  await Promise.race([document.fonts.load('44px "Jersey 10"').catch(() => {}), patience]);
  const { createWorld } = await import('./world.js');
  world = createWorld(canvas, { swaps: SWAPS, onPick: (place) => { location.hash = place; } });
  for (const [message, value] of told) world[message](value);
  setUpGame();
} catch (error) {
  console.warn('The 3D island could not start, so a picture is shown instead.', error);
  root.classList.add('no-3d');
  $('#play-help').textContent = 'Star catch could not start in this browser.';
}
