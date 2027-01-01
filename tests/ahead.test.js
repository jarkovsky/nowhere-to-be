// Whether what the car comes to is on the graphics card before it is drawn, with the real world and
// the real sender, and only an account kept of what would go there: the frame that brings a town into the
// picture round a bend, or into a shadow map, must not have to wait for all of it. Nor may much be sent that
// is never drawn: a graphics card holds only so much, a tablet's least of all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { driveAlong } from './ahead.js';

/**
 * The share of all that is sent that may still not have been drawn when a drive ends. It is up to 0.18 on these two:
 * what stands behind the car at the start, and what the road might have turned to. It would be over 0.2 were it not asked
 * how far off a place is drawn, or how near the car must be for the writing on a sign.
 */
const IDLE = 0.19;
const notForNothing = ({ sent, idle }) =>
  assert.ok(idle < sent * IDLE, `${idle.toFixed(1)} MB of ${sent.toFixed(1)} sent were never drawn`);

test('a town round the bend is on the graphics card before it is in the picture, and little else is', async () => {
  // Past the bend where the new town, its station and the harbour come into view.
  const drive = await driveAlong('first', 120, 14 / 60);
  const { most, ahead } = drive;
  // 10 MB were they sent as they are drawn; what is left is what fills itself in as it is drawn, and the harbour's largest shape.
  assert.ok(most < 4, `${most.toFixed(1)} MB sent in the frame that draws it`);
  assert.ok(ahead > 20, `${ahead.toFixed(1)} MB sent ahead`);
  notForNothing(drive);
});

test('little is sent on the way through the valley that is never drawn', async () => {
  notForNothing(await driveAlong('valley', 270, 0.7));
});
