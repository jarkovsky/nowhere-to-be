// What is too far off to be watched needn't be moved every frame. It rests, and a few times a second
// is moved on by all the time gone by since it last was, so it is where it would have been anyway.

/** How often what rests is moved on, in seconds. */
export const RESTING = 0.25;

/** How many there are so far: each starts at a moment of its own, so they don't all wake in the same frame. */
let made = 0;

/**
 * Keeps the time for one thing that may rest. Called every frame with that frame's `dt` and whether
 * the thing is `watched`, it gives how long to move it on by now, or null to leave it alone.
 */
export function createRest() {
  let owed = 0;
  let due = RESTING * ((made++ * 0.618) % 1);
  return (dt, watched) => {
    owed += dt;
    if (!watched && owed < due) return null;
    const step = owed;
    owed = 0;
    due = RESTING;
    return step;
  };
}
