const TUNES = {
  open: [[440, 0], [660, 0.06]],
  stop: [[300, 0], [180, 0.07]],
  give: [[520, 0], [780, 0.08]],
  caught: [[880, 0], [1320, 0.05]],
  missed: [[160, 0]],
  over: [[660, 0], [520, 0.12], [780, 0.24]],
};

let context = null;
export let soundOn = false;

export function toggleSound() {
  soundOn = !soundOn;
  if (soundOn) {
    context ??= new AudioContext();
    context.resume();
  }
  return soundOn;
}

export function play(name) {
  if (!soundOn) return;
  for (const [frequency, delay] of TUNES[name]) {
    const start = context.currentTime + delay;
    const tone = new OscillatorNode(context, { type: 'square', frequency });
    const volume = new GainNode(context, { gain: 0.05 });
    volume.gain.setValueAtTime(0.05, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.12);
  }
}
