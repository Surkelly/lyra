// Critically-tunable spring/damper primitives. These are the backbone of the
// "juice": every follow-through, overshoot, squash and settle in the demo is a
// spring relaxing toward a target. Semi-implicit (symplectic) integration keeps
// them stable even at big timesteps / high stiffness.

export class Spring {
  // stiffness ~ how hard it pulls to target; damping ~ how fast wobble dies.
  constructor(value = 0, stiffness = 120, damping = 14) {
    this.value = value;
    this.target = value;
    this.vel = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }
  step(dt) {
    // Clamp dt so a hitch (tab-out) can't explode the spring.
    dt = Math.min(dt, 1 / 30);
    const a = -this.stiffness * (this.value - this.target) - this.damping * this.vel;
    this.vel += a * dt;
    this.value += this.vel * dt;
    return this.value;
  }
  nudge(v) {
    this.vel += v;
  }
}

// 3-component spring for positions/directions. Uses plain arrays [x,y,z] so it
// stays allocation-free in the hot loop.
export class Spring3 {
  constructor(x = 0, y = 0, z = 0, stiffness = 120, damping = 14) {
    this.value = [x, y, z];
    this.target = [x, y, z];
    this.vel = [0, 0, 0];
    this.stiffness = stiffness;
    this.damping = damping;
  }
  setTarget(x, y, z) {
    this.target[0] = x;
    this.target[1] = y;
    this.target[2] = z;
  }
  step(dt) {
    dt = Math.min(dt, 1 / 30);
    const k = this.stiffness;
    const d = this.damping;
    for (let i = 0; i < 3; i++) {
      const a = -k * (this.value[i] - this.target[i]) - d * this.vel[i];
      this.vel[i] += a * dt;
      this.value[i] += this.vel[i] * dt;
    }
    return this.value;
  }
}

// Frame-rate independent exponential smoothing ("lerp toward target"), handy
// for values that shouldn't overshoot (camera framing, speed blends).
export function damp(current, target, lambda, dt) {
  return target + (current - target) * Math.exp(-lambda * Math.min(dt, 1 / 30));
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
// Perceptual ease used for step arcs and squash — snappy out, soft in.
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
