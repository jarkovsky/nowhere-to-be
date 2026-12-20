// The ring on the ground at a first responder's bay and the arrow bobbing over it, shown while it
// is driven (see world/bases.js). Once it is parked there, the arrow shrinks away and the ring
// fades a little; driven off, they come back.
import * as THREE from 'three';
import { buildBayMarks } from './breakdown.js';
import { BASE_RING } from '../core/parkup.js';

/** `heightAt(x, z)` is how high the ground a vehicle drives on is there. */
export function createBaseBay(scene, heightAt) {
  const bay = buildBayMarks(BASE_RING);
  bay.group.visible = false;
  scene.add(bay.group);
  let clock = 0;
  let settled = 0;
  return {
    /**
     * Shows the bay of `base`, or nothing for null; `parked` is whether the vehicle is parked in it.
     * A bay under a roof has the arrow bob over the roof, `base.arrow` metres over the ground.
     */
    update(dt, base, parked) {
      clock += dt;
      bay.group.visible = Boolean(base);
      if (!base) {
        settled = 0;
        return;
      }
      settled = THREE.MathUtils.clamp(settled + (parked ? dt : -dt) * 1.5, 0, 1);
      const ground = heightAt(base.x, base.z);
      bay.ring.position.set(base.x, ground + 0.2, base.z);
      bay.ring.material.opacity = 0.75 - 0.35 * settled;
      bay.arrow.visible = settled < 1;
      bay.arrow.position.set(base.x, ground + (base.arrow ?? 4.6) + Math.sin(clock * 2.4) * 0.45, base.z);
      bay.arrow.scale.setScalar(Math.max(0.01, 1 - settled));
    },
  };
}
