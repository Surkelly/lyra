// Morphology generators: turn a seeded RNG into a "body plan". A plan is pure
// data — proportions, limb counts, attach points, gait timing — with no runtime
// state. The Creature class instantiates a plan into an animated rig.
//
// Local space convention: +Z = forward (facing / travel), +Y = up, +X = right.
// Spine nodes are listed pelvis -> head. Limb phases are gait-cycle offsets in
// [0,1); `group` is used only for footstep-dust variety.

// ---- small helpers ----------------------------------------------------------
const jitter = (rng, v, amt) => v * (1 + rng.range(-amt, amt));

function mirrorLegs(base, sides = [-1, 1]) {
  // base: limb template with a *right-side* local offset (hipLocal or
  // shoulderLocal). Returns concrete left/right limbs with the X mirrored.
  const key = base.hipLocal ? 'hipLocal' : 'shoulderLocal';
  const out = [];
  for (const s of sides) {
    const o = base[key];
    out.push({ ...base, side: s, [key]: [o[0] * s, o[1], o[2]] });
  }
  return out;
}

// ============================================================================
//  BIPED  — humanoid-ish: upright spine, two legs, two counter-swinging arms.
// ============================================================================
export function biped(rng) {
  const s = jitter(rng, 1.0, 0.18);
  const chub = rng.range(0.85, 1.25); // roundness multiplier on radii
  const r = (v) => v * chub * s;
  const spine = [
    { p: [0, 0, 0], r: r(0.34) },
    { p: [0, 0.32 * s, 0.02 * s], r: r(0.37) },
    { p: [0, 0.62 * s, 0.0], r: r(0.39) },
    { p: [0, 0.86 * s, 0.03 * s], r: r(0.19) },
    { p: [0, 1.12 * s, 0.05 * s], r: r(0.33) }, // head
  ];
  const legLen = 0.44 * s;
  return {
    kind: 'biped',
    scale: s,
    spine,
    headIndex: 4,
    legs: mirrorLegs({
      hipIndex: 0,
      hipLocal: [0.2 * s, -0.04 * s, 0],
      upper: legLen,
      lower: legLen,
      footLen: 0.2 * s,
      rHip: r(0.16),
      rKnee: r(0.13),
      rFoot: r(0.12),
      poleDir: [0, -0.2, 1], // knee points forward
    }).map((l, i) => ({ ...l, phase: i * 0.5, group: i })),
    arms: mirrorLegs({
      shoulderIndex: 2,
      shoulderLocal: [0.34 * s, 0.04 * s, 0],
      upper: 0.32 * s,
      lower: 0.3 * s,
      rShoulder: r(0.14),
      rElbow: r(0.11),
      rHand: r(0.12),
      poleDir: [0.2, -1, -0.3], // elbow points down/back
    }).map((a, i) => ({ ...a, phase: i * 0.5 + 0.5 })),
    ears: [
      { side: -1, pos: [-0.2 * s, 0.28 * s, 0.02 * s], dir: [-0.3, 1, -0.1], len: 0.24 * s, r1: r(0.09), r2: r(0.02) },
      { side: 1, pos: [0.2 * s, 0.28 * s, 0.02 * s], dir: [0.3, 1, -0.1], len: 0.24 * s, r1: r(0.09), r2: r(0.02) },
    ],
    snout: rng.chance(0.5) ? { pos: [0, -0.02 * s, 0.28 * s], dir: [0, -0.1, 1], len: 0.16 * s, r1: r(0.14), r2: r(0.1) } : null,
    tail: null,
    eyes: { fwd: 0.3 * s, up: 0.06 * s, sep: 0.15 * s, size: r(0.07) },
    gait: gaitFor('biped', s),
    gooeyness: 0.12 * s * chub,
  };
}

// ============================================================================
//  QUADRUPED — horizontal spine, four legs (diagonal trot), head out front.
// ============================================================================
export function quadruped(rng) {
  const s = jitter(rng, 1.0, 0.2);
  const chub = rng.range(0.9, 1.3);
  const r = (v) => v * chub * s;
  const bodyLen = 1.1 * s;
  const spine = [
    { p: [0, 0, -bodyLen * 0.5], r: r(0.32) }, // hindquarters
    { p: [0, 0.05 * s, -bodyLen * 0.16], r: r(0.36) },
    { p: [0, 0.06 * s, bodyLen * 0.16], r: r(0.36) },
    { p: [0, 0.05 * s, bodyLen * 0.5], r: r(0.3) }, // shoulders
    { p: [0, 0.14 * s, bodyLen * 0.72], r: r(0.16) }, // neck
    { p: [0, 0.2 * s, bodyLen * 0.95], r: r(0.29) }, // head
  ];
  const legLen = 0.4 * s;
  const legTmpl = (hipIndex, z) => ({
    hipIndex,
    upper: legLen,
    lower: legLen,
    footLen: 0.14 * s,
    rHip: r(0.14),
    rKnee: r(0.11),
    rFoot: r(0.1),
    poleDir: [0, -0.2, z >= 0 ? 1 : -1], // front knees forward, hind knees back
  });
  // Diagonal trot: FL & HR together (phase 0), FR & HL together (phase .5).
  const legs = [
    { ...legTmpl(3, 1), side: -1, hipLocal: [-0.22 * s, -0.02 * s, 0], phase: 0.0, group: 0 }, // front-left
    { ...legTmpl(3, 1), side: 1, hipLocal: [0.22 * s, -0.02 * s, 0], phase: 0.5, group: 1 }, // front-right
    { ...legTmpl(0, -1), side: -1, hipLocal: [-0.22 * s, -0.02 * s, 0], phase: 0.5, group: 1 }, // hind-left
    { ...legTmpl(0, -1), side: 1, hipLocal: [0.22 * s, -0.02 * s, 0], phase: 0.0, group: 0 }, // hind-right
  ];
  return {
    kind: 'quadruped',
    scale: s,
    spine,
    headIndex: 5,
    legs,
    arms: [],
    ears: [
      { side: -1, pos: [-0.16 * s, 0.24 * s, 0.02 * s], dir: [-0.4, 1, -0.1], len: 0.2 * s, r1: r(0.08), r2: r(0.02) },
      { side: 1, pos: [0.16 * s, 0.24 * s, 0.02 * s], dir: [0.4, 1, -0.1], len: 0.2 * s, r1: r(0.08), r2: r(0.02) },
    ],
    snout: { pos: [0, -0.04 * s, 0.24 * s], dir: [0, -0.15, 1], len: 0.2 * s, r1: r(0.13), r2: r(0.09) },
    tail: {
      baseIndex: 0,
      baseDir: [0, 0.3, -1],
      segs: [
        { len: 0.24 * s, r: r(0.09) },
        { len: 0.22 * s, r: r(0.07) },
        { len: 0.2 * s, r: r(0.045) },
      ],
    },
    eyes: { fwd: 0.24 * s, up: 0.08 * s, sep: 0.14 * s, size: r(0.06) },
    gait: gaitFor('quadruped', s),
    gooeyness: 0.12 * s * chub,
  };
}

// ============================================================================
//  HEXAPOD — low bug-like body, six legs, alternating-tripod gait.
// ============================================================================
export function hexapod(rng) {
  const s = jitter(rng, 0.85, 0.2);
  const chub = rng.range(1.0, 1.4);
  const r = (v) => v * chub * s;
  const bodyLen = 1.0 * s;
  const spine = [
    { p: [0, 0, -bodyLen * 0.5], r: r(0.3) },
    { p: [0, 0.02 * s, -bodyLen * 0.1], r: r(0.34) },
    { p: [0, 0.02 * s, bodyLen * 0.28], r: r(0.32) },
    { p: [0, 0.06 * s, bodyLen * 0.62], r: r(0.24) }, // head
  ];
  const legLen = 0.34 * s;
  // Three pairs along the body; tripod = {L0,R1,L2} vs {R0,L1,R2}.
  const rows = [-0.34, 0.0, 0.34];
  const legs = [];
  rows.forEach((zf, ri) => {
    for (const side of [-1, 1]) {
      const tripodA = (ri % 2 === 0) === (side < 0);
      legs.push({
        hipIndex: ri === 0 ? 0 : ri === 2 ? 2 : 1,
        hipLocal: [0.26 * s * side, 0.0, zf * bodyLen * 0.6],
        side,
        upper: legLen,
        lower: legLen * 1.05,
        footLen: 0.1 * s,
        rHip: r(0.1),
        rKnee: r(0.075),
        rFoot: r(0.06),
        poleDir: [side, -0.2, 0], // knees splay outward
        phase: tripodA ? 0.0 : 0.5,
        group: tripodA ? 0 : 1,
        splay: 1.35, // feet planted wider than hips
      });
    }
  });
  return {
    kind: 'hexapod',
    scale: s,
    spine,
    headIndex: 3,
    legs,
    arms: [],
    ears: [],
    antennae: [
      { side: -1, pos: [-0.1 * s, 0.16 * s, 0.16 * s], dir: [-0.5, 0.9, 0.6], len: 0.3 * s, r1: r(0.04), r2: r(0.015) },
      { side: 1, pos: [0.1 * s, 0.16 * s, 0.16 * s], dir: [0.5, 0.9, 0.6], len: 0.3 * s, r1: r(0.04), r2: r(0.015) },
    ],
    snout: null,
    tail: null,
    eyes: { fwd: 0.18 * s, up: 0.06 * s, sep: 0.16 * s, size: r(0.07) },
    gait: gaitFor('hexapod', s),
    gooeyness: 0.1 * s * chub,
  };
}

// ============================================================================
//  HOPPER — no legs. A rounded body that squashes, launches on a ballistic
//  arc, and splats on landing. Optional tucked feet.
// ============================================================================
export function hopper(rng) {
  const s = jitter(rng, 0.95, 0.2);
  const chub = rng.range(1.1, 1.5);
  const r = (v) => v * chub * s;
  const spine = [
    { p: [0, 0, 0], r: r(0.44) }, // big round body
    { p: [0, 0.42 * s, 0.06 * s], r: r(0.3) },
    { p: [0, 0.66 * s, 0.12 * s], r: r(0.34) }, // head
  ];
  return {
    kind: 'hopper',
    scale: s,
    spine,
    headIndex: 2,
    legs: [],
    arms: [],
    feet: [
      { side: -1, pos: [-0.22 * s, -0.3 * s, 0.16 * s], dir: [0, -0.2, 1], len: 0.22 * s, r1: r(0.1), r2: r(0.12) },
      { side: 1, pos: [0.22 * s, -0.3 * s, 0.16 * s], dir: [0, -0.2, 1], len: 0.22 * s, r1: r(0.1), r2: r(0.12) },
    ],
    ears: [
      { side: -1, pos: [-0.16 * s, 0.24 * s, 0.0], dir: [-0.2, 1, -0.2], len: 0.3 * s, r1: r(0.08), r2: r(0.02) },
      { side: 1, pos: [0.16 * s, 0.24 * s, 0.0], dir: [0.2, 1, -0.2], len: 0.3 * s, r1: r(0.08), r2: r(0.02) },
    ],
    snout: null,
    tail: null,
    eyes: { fwd: 0.26 * s, up: 0.05 * s, sep: 0.16 * s, size: r(0.08) },
    gait: gaitFor('hopper', s),
    gooeyness: 0.14 * s * chub,
  };
}

// ============================================================================
//  FLYER — hovers/bobs, two flapping wings (arms), little tucked legs.
// ============================================================================
export function flyer(rng) {
  const s = jitter(rng, 0.95, 0.2);
  const chub = rng.range(0.9, 1.2);
  const r = (v) => v * chub * s;
  const spine = [
    { p: [0, 0, -0.1 * s], r: r(0.32) },
    { p: [0, 0.05 * s, 0.16 * s], r: r(0.34) },
    { p: [0, 0.16 * s, 0.44 * s], r: r(0.18) },
    { p: [0, 0.24 * s, 0.66 * s], r: r(0.28) }, // head
  ];
  return {
    kind: 'flyer',
    scale: s,
    spine,
    headIndex: 3,
    legs: [],
    arms: [],
    wings: [
      { side: -1, shoulderIndex: 1, shoulderLocal: [-0.2 * s, 0.06 * s, 0], span: 0.62 * s, chord: 0.34 * s, r: r(0.1), phase: 0 },
      { side: 1, shoulderIndex: 1, shoulderLocal: [0.2 * s, 0.06 * s, 0], span: 0.62 * s, chord: 0.34 * s, r: r(0.1), phase: 0 },
    ],
    feet: [
      { side: -1, pos: [-0.12 * s, -0.28 * s, 0.0], dir: [0, -0.6, 0.6], len: 0.16 * s, r1: r(0.05), r2: r(0.04) },
      { side: 1, pos: [0.12 * s, -0.28 * s, 0.0], dir: [0, -0.6, 0.6], len: 0.16 * s, r1: r(0.05), r2: r(0.04) },
    ],
    ears: [],
    snout: { pos: [0, 0.0, 0.24 * s], dir: [0, -0.1, 1], len: 0.18 * s, r1: r(0.08), r2: r(0.03) }, // beak
    tail: {
      baseIndex: 0,
      baseDir: [0, 0.1, -1],
      segs: [
        { len: 0.2 * s, r: r(0.07) },
        { len: 0.18 * s, r: r(0.05) },
      ],
    },
    eyes: { fwd: 0.22 * s, up: 0.08 * s, sep: 0.15 * s, size: r(0.06) },
    gait: gaitFor('flyer', s),
    gooeyness: 0.12 * s * chub,
  };
}

// ---- gait parameter presets -------------------------------------------------
function gaitFor(kind, s) {
  switch (kind) {
    case 'biped':
      return { restHeight: 0.98 * s, stride: 0.62 * s, stepHeight: 0.26 * s, duty: 0.55, speed: 1.7 * s, bob: 0.06 * s };
    case 'quadruped':
      return { restHeight: 0.52 * s, stride: 0.5 * s, stepHeight: 0.18 * s, duty: 0.62, speed: 2.1 * s, bob: 0.04 * s };
    case 'hexapod':
      return { restHeight: 0.36 * s, stride: 0.34 * s, stepHeight: 0.12 * s, duty: 0.6, speed: 1.7 * s, bob: 0.02 * s };
    case 'hopper':
      return { restHeight: 0.5 * s, hopDist: 1.0 * s, hopHeight: 0.7 * s, hopPeriod: 0.95, speed: 1.05 * s };
    case 'flyer':
      return { restHeight: 1.5 * s, bob: 0.16 * s, flapHz: 3.2, speed: 2.2 * s, span: 1 };
    default:
      return { restHeight: s, stride: 0.5 * s, stepHeight: 0.2 * s, duty: 0.6, speed: 1.6 * s, bob: 0.05 * s };
  }
}

export const GENERATORS = { biped, quadruped, hexapod, hopper, flyer };
export const KINDS = Object.keys(GENERATORS);

export function generatePlan(rng, kind) {
  const k = kind && GENERATORS[kind] ? kind : rng.pick(KINDS);
  return GENERATORS[k](rng);
}
