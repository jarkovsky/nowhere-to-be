// How the game goes on when frames come late, because the device is warm or busy with something else.
//
// A late frame can't be helped once it is late, but what is made of it can. Moved on by all the time
// that has gone by, the world stands still while the frame is waited for and then leaps, and it is
// the leap that is seen: so the time a frame is given is evened out here (createEvenTime), and what a
// late frame owes is made up over the frames after it, too little in each to be noticed. And where
// frames keep coming late, less is asked for (createPace): a picture of fewer dots if it is the
// graphics chip that can't keep up, and fewer pictures, evenly spaced, if it is anything else.

/** The longest a frame may move the world on by, in ms: slower than this, the world slows down. */
const LONGEST = 50;
/** How much of the way to the frames' own length the evened one goes with each frame, twice over (see below). */
const EASE = 0.22;

/**
 * Evens out the time between frames. What it gives adds up to the time that has gone by, but for
 * what a stall takes beyond one more frame's worth, which is let go: nobody misses it, and making it
 * up would be seen.
 */
export function createEvenTime(usual = 1000 / 60) {
  // The frames' length smoothed, and that smoothed again, so that what a late frame owes comes in as
  // gently as it goes out.
  let once = usual;
  let twice = usual;
  let asked = usual;
  /**
   * How long the frame that comes `ms` after the last is to move the world on by, in ms, where one is
   * asked for every `every` ms.
   */
  return function even(ms, every) {
    // Asked for more or less often from now on: that is no lateness.
    if (every !== asked) asked = once = twice = every;
    once += (Math.min(ms, twice * 2, LONGEST) - once) * EASE;
    twice += (once - twice) * EASE;
    return twice;
  };
}

/** The frames are judged so many ms at a time. */
const SPELL = 1000;
/** A frame that comes this much later than asked for, in ms, is late: a screen's next turn is 8 ms off at the least. */
const LATE = 6;
/**
 * More of the frames than MANY late is too many; more than MOST, and evenly spaced ones half as often look
 * better; fewer than FEW, and more may be asked for again.
 */
const MANY = 0.3;
const MOST = 0.45;
const FEW = 0.05;
/** The share of a frame's time that is too much to take, and the share the graphics chip is to be left with. */
const TOO_MUCH = 0.85;
const ROOM = 0.65;
/** How much the picture's sharpness changes at a time, as a share of the full: too little to be seen. */
const STEP = 0.06;
/** Where the chip can't be timed: the share of the late frames there may still be once there are fewer dots, for it to have helped. */
const HELPED = 0.7;
/** The spells of good frames before more is asked for, to begin with, and the longest it gets, doubling each time it was too much. */
const WAIT = 8;
const LONGEST_WAIT = 600;

/**
 * Says how sharp the picture is to be (`sharpness`, from `least` to 1, dots to a side) and how often one
 * is to be drawn (`every`, in ms), from how the frames have been coming.
 */
export function createPace({ least = 0.5 } = {}) {
  const FULL = 1000 / 60;
  const pace = { sharpness: 1, every: FULL, frame, skip, turn };
  // The spell so far: how long, how many frames, how many of them late, and the time that their script, the
  // building after it and the graphics chip took.
  const spell = { ms: 0, frames: 0, late: 0, script: 0, building: 0, chip: 0, timed: 0 };
  /** How many spells in a row have been bad, and good. */
  let bad = 0;
  let good = 0;
  /** The share of late frames before the sharpness was brought down to see whether it helps, and whether it did not. */
  let before = null;
  let blameless = false;
  /** Whether the screen shows more than sixty frames a second, and the share of its last turns that say so. */
  let quick = false;
  let quickly = 0;
  /** How long to wait before more is asked for: a sharper picture, and more frames. */
  const waits = { sharper: WAIT, oftener: WAIT };
  /** Which of the two was last asked for more of. */
  let last = null;

  /** Told of each turn the browser gives the page to draw, `ms` after the last, whether it is taken or not. */
  function turn(ms) {
    quickly += ((ms < 11 ? 1 : 0) - quickly) * 0.05;
    quick ||= quickly > 0.6;
  }

  /** Has the frames so far count for nothing. */
  function skip() {
    for (const key in spell) spell[key] = 0;
  }

  /** What was asked for more of lately was too much: it is waited for twice as long the next time. */
  function tooMuch(what) {
    if (last !== what) return;
    waits[what] = Math.min(LONGEST_WAIT, waits[what] * 2);
    last = null;
  }

  /**
   * A frame drawn `ms` after the last, whose script took `script` ms, and the graphics chip `chip` ms if
   * that is known (null where it isn't). `building` is how long was spent after it on what is built in the
   * time left over: it may make a frame late, but there is less of it where there is less time, so it is
   * no reason not to ask for more frames.
   */
  function frame(ms, script, chip = null, building = 0) {
    spell.ms += ms;
    spell.frames++;
    if (ms > pace.every + LATE) spell.late++;
    spell.script += script;
    spell.building += building;
    if (chip !== null) {
      spell.chip += chip;
      spell.timed++;
    }
    if (spell.ms < SPELL) return;
    judge();
    skip();
  }

  function judge() {
    const late = spell.late / spell.frames;
    const script = spell.script / spell.frames;
    const whole = script + spell.building / spell.frames;
    const chip = spell.timed ? spell.chip / spell.timed : null;
    // A chip with little to do slows itself down and takes longer, so its time alone says nothing while
    // the frames come. Not timed, it is to blame for frames that are late though their script was short,
    // until a picture with fewer dots has been seen not to help.
    const chipSlow =
      chip !== null
        ? late > FEW && chip > pace.every * TOO_MUCH
        : late > MANY && whole < pace.every * 0.5 && !blameless;
    if (!chipSlow && late <= MANY) {
      bad = 0;
      good = late <= FEW ? good + 1 : 0;
      return askForMore(script, chip);
    }
    good = 0;
    // One bad spell is no more than something being loaded.
    if (++bad < 2) return;
    if (chipSlow && pace.sharpness > least) {
      tooMuch('sharper');
      before ??= late;
      const enough = chip === null ? 0 : pace.sharpness * Math.sqrt((pace.every * ROOM) / chip);
      pace.sharpness = Math.max(least, enough, pace.sharpness - STEP);
      return;
    }
    // Down to the fewest dots and no better: something else takes the time, so the picture may as well be sharp.
    if (chipSlow && chip === null && late > before * HELPED) blameless = true;
    if (bad < 3 || late <= MOST) return;
    const slower = pace.every < 20 && quick ? FULL * 1.5 : FULL * 2;
    if (slower <= pace.every) return;
    tooMuch('oftener');
    pace.every = slower;
    bad = 0;
  }

  function askForMore(script, chip) {
    // The sharpness that was given up for nothing comes back at once, though no faster than it went.
    const forNothing = blameless && pace.sharpness < 1;
    const sharper = Math.min(1, pace.sharpness + STEP);
    const roomy = chip !== null && chip * (sharper / pace.sharpness) ** 2 < pace.every * ROOM;
    if (pace.sharpness < 1 && (forNothing || good >= (roomy ? 2 : waits.sharper))) {
      pace.sharpness = sharper;
      last = 'sharper';
      good = 0;
    } else if (pace.every > FULL && good >= waits.oftener && Math.max(script, chip ?? 0) < FULL * TOO_MUCH) {
      pace.every = FULL;
      last = 'oftener';
      good = 0;
      // The chip may be tried again too.
      blameless = false;
      before = null;
    }
  }

  return pace;
}

/** How many frames go by between two that are timed, as asking takes a little time itself. */
const APART = 6;

/**
 * Times the graphics chip over a frame now and then, where the browser lets a page (Chrome and others
 * built on it do; Safari doesn't). `begin` and `end` go round what is drawn, and `took` gives the last
 * time known, in ms, or null.
 */
export function createChipTimer(gl) {
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!timer) return { begin() {}, end() {}, took: () => null };
  const query = gl.createQuery();
  let since = 0;
  let open = false;
  let waiting = false;
  let last = null;
  return {
    begin() {
      if (waiting && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
        waiting = false;
        // The chip was put to sleep or slowed in between, so the time means nothing.
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) last = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      }
      if (waiting || ++since < APART) return;
      since = 0;
      open = true;
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    },
    end() {
      if (!open) return;
      open = false;
      waiting = true;
      gl.endQuery(timer.TIME_ELAPSED_EXT);
    },
    took: () => last,
  };
}
