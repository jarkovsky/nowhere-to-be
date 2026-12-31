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
/** A frame counts for no more than twice the evened one's length: the share of what that left out that each frame after it brings back. */
const BACK = 0.15;

/**
 * Evens out the time between frames. What it gives adds up to the time that has gone by, but for
 * what a stall takes beyond LONGEST, which is let go: nobody misses it, and making it up would be seen.
 */
export function createEvenTime(usual = 1000 / 60) {
  // The frames' length smoothed, and that smoothed again, so that what a late frame owes comes in as
  // gently as it goes out.
  let once = usual;
  let twice = usual;
  let asked = usual;
  let owed = 0;
  /**
   * How long the frame that comes `ms` after the last is to move the world on by, in ms, where one is
   * asked for every `every` ms.
   */
  return function even(ms, every) {
    // Asked for more or less often from now on: that is no lateness. More of them may not come, though they are asked for.
    if (every !== asked) {
      once = twice = Math.min(Math.max(ms, every), Math.max(every, asked));
      asked = every;
    }
    const gone = Math.min(ms, LONGEST);
    const counted = Math.min(gone, twice * 2);
    const back = Math.min(owed * BACK, LONGEST - counted);
    owed = Math.min(owed - back + gone - counted, LONGEST);
    once += (counted + back - once) * EASE;
    twice += (once - twice) * EASE;
    return twice;
  };
}

/** The frames are judged so many ms at a time. */
const SPELL = 1000;
/** A frame that comes this much later than it could, in ms, is late. */
const LATE = 5;
/** A frame may come this much sooner than asked for, in ms, rather than a turn of the screen later. */
const EARLY = 4;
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
/** Where the chip can't be timed: the share of the late frames there may still be once there are fewer dots, or of the time between frames, for it to have helped. */
const HELPED = 0.7;
/** The spells of good frames before more is asked for, to begin with, and the longest it gets, doubling each time it was too much. */
const WAIT = 8;
const LONGEST_WAIT = 600;
/** The spells before the graphics chip may be blamed again once it has been found not to be the cause, to begin with. */
const CLEARED = 120;

/** The screen's turns are looked at so many at a time, and those with nothing done in the one before so many. */
const TURNS = 40;
const IDLE = 12;

/**
 * Finds out how long the screen's turns are (`length`, in ms), whatever screen it is, from how far apart the
 * browser gives the page a turn to draw. A turn may also be long because of what was done in the one
 * before, so only those that come after one with nothing done in it are taken at their word: of the others,
 * those that are short.
 */
function createTurns() {
  const turns = { length: 1000 / 60, told, givenNoMore };
  const lists = { any: new Float64Array(TURNS), idle: new Float64Array(IDLE) };
  const counts = { any: 0, idle: 0 };
  const sorted = { any: new Float64Array(TURNS), idle: new Float64Array(IDLE) };

  /** The length that a quarter of the last turns in a list are under, so that a few odd ones don't matter. */
  function usual(name) {
    sorted[name].set(lists[name]);
    sorted[name].sort();
    return sorted[name][lists[name].length / 4];
  }

  /** Notes in a list that a turn has come `ms` after the last, and every so often looks at what is in it. */
  function note(name, ms) {
    const many = lists[name].length;
    lists[name][counts[name]++ % many] = ms;
    if (counts[name] % (many / 2) || counts[name] < many) return;
    const length = usual(name);
    if (length < turns.length - 1 || (name === 'idle' && length > turns.length + 1)) turns.length = length;
  }

  /** A turn has come `ms` after the last, in which nothing was done if it was `idle`. Gives whether they are found to be shorter than thought. */
  function told(ms, idle) {
    // A page that was hidden, or a stall.
    if (ms > LONGEST) return false;
    const before = turns.length;
    note('any', ms);
    if (idle) note('idle', ms);
    return turns.length < before - 1;
  }

  /** Nothing the game does keeps the turns from coming sooner than they have lately. Gives whether they are longer than thought. */
  function givenNoMore() {
    if (counts.any < TURNS) return false;
    const length = usual('any');
    if (length <= turns.length + 1) return false;
    turns.length = length;
    return true;
  }

  return turns;
}

/**
 * Says how sharp the picture is to be (`sharpness`, from `least` to 1, dots to a side) and how often one
 * is to be drawn (`every`, in ms), from how the frames have been coming.
 */
export function createPace({ least = 0.5 } = {}) {
  const FULL = 1000 / 60;
  const pace = { sharpness: 1, every: FULL, isDue, frame, skip, turn, keepAbove };
  const turns = createTurns();
  // The spell so far: how long, how many frames, how many of them late, how many left out, and the time that
  // the others' script, the building after it and the graphics chip took.
  const spell = { ms: 0, frames: 0, late: 0, out: 0, script: 0, building: 0, chip: 0, timed: 0 };
  /** What the last frame's script and the building after it took: what the next one may be late for. */
  const before = { script: 0, building: 0 };
  /** Whether anything was drawn in the screen's last turn. */
  let drawn = false;
  /** How many spells in a row have been bad, and good. */
  let bad = 0;
  let good = 0;
  /**
   * How far apart the frames came and how many were late before the sharpness was brought down to see whether it
   * helps, and for how many spells yet the chip isn't to be blamed, as it did not, and how far apart they came then.
   */
  let untried = null;
  let blameless = 0;
  let cleared = 0;
  /** How long to wait before more is asked for: a sharper picture, and more frames; and before the chip is blamed again. */
  const waits = { sharper: WAIT, oftener: WAIT, blamed: CLEARED };
  /** Which of the first two was last asked for more of. */
  let last = null;

  /** How far apart frames come at best on this screen, in ms, if one is asked for `every` so many: a whole number of its turns. */
  const comes = every => Math.max(1, Math.ceil((every - EARLY) / turns.length - 0.01)) * turns.length;

  /**
   * Whether a turn that comes `ms` after the last frame is one to draw in, if one is asked for `every` so many. The
   * turns don't come to the millisecond, nor do all browsers tell the time closer than that.
   */
  function isDue(ms, every) {
    return ms >= comes(every) - Math.min(EARLY, turns.length * 0.3);
  }

  /** Told of each turn the browser gives the page to draw, `ms` after the last, whether it is taken or not. */
  function turn(ms) {
    if (turns.told(ms, !drawn)) letBlame();
    drawn = false;
  }

  /** Has the frames so far count for nothing, as the one that has begun does. It is `idle` if nothing is drawn in it. */
  function skip(idle = false) {
    for (const key in spell) spell[key] = 0;
    before.script = before.building = 0;
    drawn = !idle;
  }

  /** Has the picture be no less sharp than `share` from now on. */
  function keepAbove(share) {
    least = share;
    pace.sharpness = Math.max(pace.sharpness, least);
  }

  /** The chip may be tried again. */
  function letBlame() {
    blameless = 0;
    untried = null;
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
   * time left over: it may make the next frame late, but there is less of it where there is less time, so it
   * is no reason to ask for fewer frames, nor not to ask for more.
   */
  function frame(ms, script, chip = null, building = 0) {
    const due = comes(pace.every);
    const late = ms > Math.max(due, pace.every) + LATE;
    const forBuilding = before.script < due * TOO_MUCH && before.script + before.building > due - 2;
    before.script = script;
    before.building = building;
    drawn = true;
    spell.ms += ms;
    if (late && forBuilding) spell.out++;
    else {
      spell.frames++;
      if (late) spell.late++;
      spell.script += script;
      spell.building += building;
      if (chip !== null) {
        spell.chip += chip;
        spell.timed++;
      }
    }
    if (spell.ms < SPELL) return;
    // Too few are left to go by where most were late for what was built.
    if (spell.frames > spell.out) judge();
    for (const key in spell) spell[key] = 0;
  }

  function judge() {
    const late = spell.late / spell.frames;
    const apart = spell.ms / (spell.frames + spell.out);
    const script = spell.script / spell.frames;
    const whole = script + spell.building / spell.frames;
    const chip = spell.timed ? spell.chip / spell.timed : null;
    const due = comes(pace.every);
    if (blameless && --blameless === 0) letBlame();
    // The sharpness that was given up for nothing comes back though frames are late all the same, unless more of them are for it.
    if (blameless && pace.sharpness < 1 && late > MANY) {
      if (apart > cleared * 1.2) letBlame();
      else pace.sharpness = Math.min(1, pace.sharpness + STEP);
    }
    // A chip with little to do slows itself down and takes longer, so its time alone says nothing while
    // the frames come. Not timed, it is to blame for frames that are late though their script was short,
    // until a picture with fewer dots has been seen not to help.
    const chipSlow =
      chip !== null ? late > FEW && chip > due * TOO_MUCH : late > MANY && whole < due * 0.5 && !blameless;
    if (!chipSlow && late <= MANY) {
      bad = 0;
      good = late <= FEW ? good + 1 : 0;
      if (good) untried = null;
      return askForMore(script, chip);
    }
    good = 0;
    // One bad spell is no more than something being loaded.
    if (++bad < 2) return;
    if (chipSlow && pace.sharpness > least) {
      tooMuch('sharper');
      untried ??= { late, apart };
      const enough = chip === null ? 0 : pace.sharpness * Math.sqrt((due * ROOM) / chip);
      pace.sharpness = Math.max(least, enough, pace.sharpness - STEP);
      return;
    }
    // Down to the fewest dots and no better: something else takes the time, so the picture may as well be sharp.
    if (chipSlow && untried && chip === null && late > untried.late * HELPED && apart > untried.apart * HELPED) {
      blameless = waits.blamed;
      cleared = apart;
      waits.blamed = Math.min(LONGEST_WAIT, waits.blamed * 2);
    }
    // Neither the script nor the chip takes the time: the browser may give no more turns than these, as some
    // do to spare the battery. Then none of the frames was late.
    if (whole < due * 0.5 && (chip !== null ? chip < due * 0.5 : blameless) && turns.givenNoMore()) {
      bad = 0;
      return;
    }
    if (bad < 3 || late <= MOST) return;
    // The next pace this screen has: one between the full and the half, if its turns are short enough.
    const between = comes(FULL * 1.5) < comes(FULL * 2) - 1 ? FULL * 1.5 : FULL * 2;
    const slower = comes(between) > due + 1 ? between : FULL * 2;
    if (slower <= pace.every || comes(slower) <= due + 1) return;
    tooMuch('oftener');
    pace.every = slower;
    bad = 0;
  }

  function askForMore(script, chip) {
    // The sharpness that was given up for nothing comes back at once, though no faster than it went.
    const forNothing = blameless && pace.sharpness < 1;
    const sharper = Math.min(1, pace.sharpness + STEP);
    const roomy = chip !== null && chip * (sharper / pace.sharpness) ** 2 < comes(pace.every) * ROOM;
    if (pace.sharpness < 1 && (forNothing || good >= (roomy ? 2 : waits.sharper))) {
      pace.sharpness = sharper;
      last = 'sharper';
      good = 0;
      return;
    }
    const due = comes(FULL);
    if (pace.every === FULL || due > comes(pace.every) - 1 || good < waits.oftener || script >= due * TOO_MUCH) return;
    // With as many dots as the chip has time for in a shorter frame.
    const share = chip === null ? 1 : Math.min(1, Math.sqrt((due * TOO_MUCH) / chip));
    if (pace.sharpness * share < least) return;
    pace.sharpness *= share;
    pace.every = FULL;
    last = 'oftener';
    good = 0;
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
