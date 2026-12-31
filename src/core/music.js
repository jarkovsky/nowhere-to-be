// Calm lo-fi music under the game: some two dozen tracks (public/music, CC0, see CREDITS.md there)
// played in a shuffled order that goes on from visit to visit, with a quiet spell between one and
// the next. Each is streamed through one <audio> element rather than decoded whole, which would
// take tens of megabytes a track. The files are already matched in loudness and fade in and out.

export const TRACKS = [
  'autumn',
  'letting-go-of-the-past',
  'clouds',
  'dream-pop',
  'old-age',
  'poor-but-happy',
  'a-little-shade',
  'two-hour-delay',
  'something-in-the-air',
  'first-snow',
  'night-driving',
  'lost-in-your-eyes',
  'windows-down',
  'glad-to-be-stuck-inside',
  'city-in-the-rearview',
  'a-cup-of-tea',
  'cat-caffe',
  'cue',
  'florist',
  'oceanside',
  'rainy-forest',
  'sleepy-head',
  'sleepy-little-mouse',
  'imaginary-friend',
  'echoes-of-yesterday',
  'vintage-hawaii',
  'in-the-lobby',
];

/** Seconds of quiet between one track and the next, long enough to hear the nature sounds under it. */
const GAP = [15, 38];
/** How loud the music is, before the master volume. */
const LEVEL = 0.3;

/**
 * The track to play next, given those already `heard` (the latest last), and the list with it added:
 * any that has not been heard yet. Once all have, the half heard longest ago is free to come round
 * again, in a new order, so there is always half of the music between a track and its return.
 */
export function nextTrack(heard, random = Math.random) {
  let kept = heard.filter(track => TRACKS.includes(track));
  if (TRACKS.every(track => kept.includes(track))) kept = kept.slice(-Math.floor(TRACKS.length / 2));
  const fresh = TRACKS.filter(track => !kept.includes(track));
  const track = fresh[Math.floor(random() * fresh.length)];
  return { track, heard: [...kept, track] };
}

/**
 * Plays the tracks into `destination`. Call `start()` from a click, so the browser lets it play.
 * `heard` is what was played on earlier visits, and `onHeard` is told the new list with each track.
 */
export function createMusic(context, destination, { heard = [], onHeard = () => {}, random = Math.random } = {}) {
  const element = new Audio();
  element.preload = 'auto';
  // Hi-hats a touch softer, so it stays in the background.
  const soften = context.createBiquadFilter();
  soften.type = 'highshelf';
  soften.frequency.value = 5000;
  soften.gain.value = -4;
  const gain = context.createGain();
  gain.gain.value = LEVEL;
  context.createMediaElementSource(element).connect(soften).connect(gain).connect(destination);

  let loaded = false;
  let wanted = false;
  let nextAt = 0;
  let failures = 0;

  const seconds = () => performance.now() / 1000;

  function load() {
    const next = nextTrack(heard, random);
    heard = next.heard;
    element.src = `music/${next.track}.mp3`;
    loaded = true;
    onHeard(heard);
  }

  function resume() {
    element.play().catch(() => {});
  }

  element.addEventListener('ended', () => {
    loaded = false;
    failures = 0;
    nextAt = seconds() + GAP[0] + random() * (GAP[1] - GAP[0]);
  });
  // A track that won't load is skipped; if none will, the music stops trying.
  element.addEventListener('error', () => {
    loaded = false;
    failures++;
    nextAt = failures < TRACKS.length ? seconds() + 1 : Infinity;
  });

  return {
    /**
     * From a click: the first track starts at once, and the browser lets the element play from
     * then on. Later, it carries on with the track, or waits out the quiet between tracks.
     */
    start() {
      wanted = true;
      if (!loaded && seconds() >= nextAt) load();
      if (loaded) resume();
    },
    /** Every frame: whether the music should be heard (sound on, game running and in view). */
    update(on) {
      if (on !== wanted) {
        wanted = on;
        if (!on) element.pause();
        else if (loaded) resume();
      }
      if (wanted && !loaded && seconds() >= nextAt) {
        load();
        resume();
      }
    },
  };
}
