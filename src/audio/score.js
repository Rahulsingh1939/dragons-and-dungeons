import { createSequencer } from '../../engine/pixelcore.js';
import { anvilTracks } from './sfx.js';

// Each token is a sixteenth unless spaced out by a stride. Parallel organ
// lines let common tones stay in the same register through each inversion.
function line(voice, gain, len, phrase, stride = 1) {
  const steps = phrase.split(/\s+/).flatMap(note => [note, ...Array(stride - 1).fill(null)]);
  return { voice, gain, len, steps };
}

function crypts() {
  return createSequencer({ bpm: 84, tracks: [
    line('organ', .32, 15, 'D3 D3 C3 C3 D3 D3 C3 C3', 16),
    line('organ', .29, 15, 'F3 F3 E3 E3 F3 G3 G3 E3', 16),
    line('organ', .24, 14, 'A3 Bb3 G3 A3 A3 Bb3 C4 A3', 16),
    line('bowed', .52, 7, 'D2 A2 Bb1 F2 C2 G2 A1 C2 D2 F2 G2 D2 C2 E2 A1 A2', 8),
    line('pluck', .33, 3, '. A3 D4 . F4 . D4 . . G3 C4 E4 . A3 . E4', 4),
    line('bell', .15, 4, 'A4 . . . . . E4 . . . D5 . C5 . . .', 8),
    line('bell', .24, 2, 'D5 . . . . . A4 . . . F5 . E5 . . .', 8),
  ] });
}

function foundry() {
  return createSequencer({ bpm: 108, tracks: [
    { voice: 'kick', gain: .56, steps: 'X..x|..x.|X...|..x. X..x|..x.|X.x.|...x' },
    { voice: 'snare', gain: .41, steps: '....|X...|...x|X...' },
    { voice: 'hat', gain: .24, steps: '..x.|..X.|..x.|.xx.' },
    ...anvilTracks(),
    line('bell', .26, 1, '. Eb4 . . . A4 . D4', 4),
    line('bass', .59, 2, 'D2 D2 . Eb2 D2 . A1 C2 D2 D2 . Eb2 F2 Eb2 D2 .', 2),
    line('pad', .34, 14, 'A2 Bb2 G2 Eb3', 16),
    line('pluck', .45, 2, 'Eb4 . A3 . . Eb4 D4 . A3 . Eb4 F4 . D4 . C4', 2),
  ] });
}

function ignis() {
  const base = [
    { voice: 'kick', gain: .56, steps: 'X.xx|..x.|X..x|..xx' },
    { voice: 'snare', gain: .42, steps: '....|X...|..x.|X...' },
    line('bass', .55, 1.8, 'D2 D2 A1 D2 F2 D2 A1 D2 Bb1 Bb1 F2 Bb1 G2 F2 E2 C#2', 2),
    line('organ', .42, 7, 'D3 F3 Bb2 A2 D3 A3 G3 A3', 8),
    line('bowed', .54, 3.8, 'D4 A4 F4 E4 D4 F4 E4 C#4 D4 F4 A4 D5 Bb4 G4 E4 C#4', 4),
  ];
  const pursuit = [
    { voice: 'hat', gain: .27, steps: 'x.Xx|x.X.|x.Xx|xxxx' },
    { voice: 'snare', gain: .26, steps: '...x|..x.|...x|..xx' },
    line('lead', .36, 2.6, 'D5 . A5 . F5 E5 D5 . Bb4 D5 F5 . E5 . C#5 . D5 F5 A5 . D6 . C#6 A5 Bb5 . G5 E5 C#5 . A4 C#5', 2),
  ];
  const frenzy = [
    { voice: 'kick', gain: .34, steps: '.x..|.x.x|.x..|.x..' },
    { voice: 'clap', gain: .23, steps: '....|X...|....|X.xx' },
    line('lead', .22, 1.4, '. A4 . D5 . C5 . A4 . F4 . Bb4 . A4 . E4', 2),
  ];
  const seq = createSequencer({ bpm: 140, tracks: [...base, ...pursuit, ...frenzy] });
  // Change layers on the running clock so phase transitions preserve the beat.
  seq.setPhase = phase => {
    pursuit.forEach((_, i) => seq.mute(base.length + i, phase < 2));
    frenzy.forEach((_, i) => seq.mute(base.length + pursuit.length + i, phase < 3));
  };
  return seq;
}

function ending(won) {
  // Two bars, all tracks exactly 32 steps. Resolve to a Picardy third.
  return createSequencer({ bpm: won ? 120 : 72, tracks: won ? [
    line('organ', .46, 7, 'D3 A3 D4 F#4', 8),
    line('bell', .43, 2, 'D4 F4 A4 D5 . A4 C#5 . D5 . F#5 A5 D6 . . .', 2),
    line('bowed', .52, 14, 'D2 D3', 16),
    { voice: 'snare', gain: .32, steps: 'x.xx|x.xx|X...|..xx|X...|....|....|....' },
  ] : [
    line('bowed', .54, 7, 'D3 C3 Bb2 D2', 8),
    line('bell', .3, 2, 'A4 . F4 . E4 . D4 .', 4),
    line('pad', .42, 15, 'F3 D3', 16),
  ] });
}

export function createSoundtrack(audio, run) {
  let active, elapsed, outcome, muted;
  function volume() {
    if (muted === run.muted) return;
    muted = run.muted;
    audio?.setVolume?.('master', muted ? 0 : 1);
  }
  function reset() {
    active = outcome = null;
    elapsed = 0;
    volume();
  }
  function finish(won) {
    outcome ??= won;
  }
  function update(dt) {
    volume();
    if (run.victory || run.defeat) finish(run.victory);
    const next = outcome !== null ? ending : run.bossActive && !run.bossDefeated
      ? ignis : run.biomeIndex === 0 ? crypts : foundry;
    if (active?.theme !== next) {
      // Leave old release tails ringing. Start each new phrase on its downbeat.
      active = { theme: next, seq: next(outcome) };
      elapsed = 0;
    }
    const { seq } = active;
    if (next === ignis) seq.setPhase(run.bossPhase);
    if (next === ending && elapsed + 1 / 60 > 32 * seq.stepDur) return;
    seq.update(elapsed, audio?.note ? audio : null);
    elapsed += dt;
  }
  audio?.setVolume?.('music', .53);
  reset();
  return { update, reset, finish };
}
