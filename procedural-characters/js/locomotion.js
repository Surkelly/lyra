// Locomotion math: allocation-light vec3 helpers, 2-bone analytic IK, and the
// clocked-gait footstep planner shared by every legged morphology.

import { clamp, lerp, easeInOut } from './springs.js';

// ---- tiny vec3 helpers (plain arrays) --------------------------------------
export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm: (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
  cross: (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
};

// Rotate a local-space offset by the root yaw and translate to world.
export function localToWorld(local, rootPos, cy, sy) {
  const x = local[0] * cy + local[2] * sy;
  const z = -local[0] * sy + local[2] * cy;
  return [rootPos[0] + x, rootPos[1] + local[1], rootPos[2] + z];
}

// Analytic 2-bone IK. Returns the mid-joint (knee/elbow) world position such
// that hip->mid->target has segment lengths l1,l2, bending toward poleDir.
export function solveIK2(hip, target, l1, l2, poleDir) {
  let d = v3.sub(target, hip);
  let dist = v3.len(d);
  const maxLen = l1 + l2 - 1e-3;
  const minLen = Math.abs(l1 - l2) + 1e-3;
  dist = clamp(dist, minLen, maxLen);
  const dir = dist > 1e-5 ? v3.scale(d, 1 / v3.len(d)) : [0, -1, 0];

  // Law of cosines: distance from hip to the knee's projection on hip->target.
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const perp = Math.sqrt(Math.max(0, l1 * l1 - along * along));

  // Bend basis: component of poleDir perpendicular to the limb axis.
  let bp = v3.sub(poleDir, v3.scale(dir, v3.dot(poleDir, dir)));
  let bl = v3.len(bp);
  if (bl < 1e-4) {
    // Degenerate pole — pick any perpendicular.
    bp = v3.cross(dir, [0, 0, 1]);
    bl = v3.len(bp) || 1;
  }
  bp = v3.scale(bp, 1 / bl);

  return [
    hip[0] + dir[0] * along + bp[0] * perp,
    hip[1] + dir[1] * along + bp[1] * perp,
    hip[2] + dir[2] * along + bp[2] * perp,
  ];
}

// Clocked-gait foot planner. The gait clock advances with ground speed so feet
// never slide; each foot swings during (duty..1) of its phase-shifted cycle and
// plants for (0..duty). Returns the foot world position and fires a callback on
// touchdown (used for dust + squash).
export class Foot {
  constructor(phase, duty) {
    this.phase = phase;
    this.duty = duty;
    this.plant = [0, 0, 0];
    this.lift = [0, 0, 0];
    this.land = [0, 0, 0];
    this.pos = [0, 0, 0];
    this.wasSwing = false;
    this.initialized = false;
  }

  reset(homeWorld) {
    this.plant = [...homeWorld];
    this.pos = [...homeWorld];
    this.land = [...homeWorld];
    this.lift = [...homeWorld];
    this.initialized = true;
  }

  // clock: gait clock in [0,1). homeWorld: neutral stance point (ground).
  // lead: world vector to bias the landing ahead of stance (anticipation).
  update(clock, homeWorld, stepHeight, groundY, lead, onPlant) {
    if (!this.initialized) this.reset(homeWorld);
    const c = (clock + this.phase) % 1;
    const swing = c >= this.duty;

    if (swing && !this.wasSwing) {
      // Lift-off: freeze the start, predict the landing spot slightly ahead.
      this.lift = [...this.plant];
      this.land = [homeWorld[0] + lead[0], groundY, homeWorld[2] + lead[2]];
    }
    if (!swing && this.wasSwing) {
      // Touchdown.
      this.plant = [...this.land];
      if (onPlant) onPlant(this.plant);
    }

    if (swing) {
      const t = (c - this.duty) / (1 - this.duty);
      const et = easeInOut(t);
      const x = lerp(this.lift[0], this.land[0], et);
      const z = lerp(this.lift[2], this.land[2], et);
      const arc = Math.sin(Math.PI * t) * stepHeight;
      this.pos[0] = x;
      this.pos[1] = groundY + arc;
      this.pos[2] = z;
      this.plant = [x, groundY, z]; // keep plant current for a clean touchdown
    } else {
      this.pos[0] = this.plant[0];
      this.pos[1] = groundY;
      this.pos[2] = this.plant[2];
    }
    this.wasSwing = swing;
    return this.pos;
  }
}
