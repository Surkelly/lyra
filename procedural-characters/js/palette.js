// Procedural toon palettes. Every character derives a small, harmonious color
// set from its seed. Toon shading needs deliberately-chosen shadow/mid/light
// ramps (not just a darker base), plus a punchy rim — that's what sells the
// "hand-authored" look while being 100% generated.

import * as THREE from 'three';

// Hue-shift shadows toward blue/purple and highlights toward warm — the classic
// painter's trick that makes flat toon shading read as lit form.
function ramp(baseHue, sat, light, hueShiftShadow, hueShiftLight) {
  const shadow = new THREE.Color().setHSL(
    (baseHue + hueShiftShadow + 1) % 1,
    Math.min(1, sat * 1.05),
    Math.max(0.06, light * 0.45)
  );
  const mid = new THREE.Color().setHSL(baseHue, sat, light);
  // Keep the light band saturated and clearly below white so no flat body area
  // ever reaches the bloom threshold — only tight speculars should glow. The
  // min-saturation floor prevents pale/near-white bodies that would bloom.
  const lightC = new THREE.Color().setHSL(
    (baseHue + hueShiftLight + 1) % 1,
    Math.max(0.35, sat * 0.7),
    Math.min(0.7, light * 1.18)
  );
  return { shadow, mid, light: lightC };
}

// A curated set of "moods" — each biases hue range, saturation and rim color so
// randomized characters still feel art-directed rather than noisy.
const MOODS = [
  { name: 'sunset',  hue: [0.02, 0.11], sat: [0.7, 0.95], light: [0.5, 0.62], rim: 0.95 },
  { name: 'jade',    hue: [0.33, 0.45], sat: [0.55, 0.8],  light: [0.45, 0.6], rim: 0.5 },
  { name: 'orchid',  hue: [0.78, 0.9],  sat: [0.55, 0.85], light: [0.55, 0.68], rim: 0.85 },
  { name: 'lagoon',  hue: [0.5, 0.6],   sat: [0.6, 0.85],  light: [0.5, 0.62], rim: 0.55 },
  { name: 'ember',   hue: [0.95, 1.02], sat: [0.7, 0.95],  light: [0.48, 0.6], rim: 0.02 },
  { name: 'mango',   hue: [0.09, 0.16], sat: [0.8, 1.0],   light: [0.55, 0.66], rim: 0.13 },
  { name: 'grape',   hue: [0.68, 0.76], sat: [0.5, 0.75],  light: [0.5, 0.62], rim: 0.78 },
];

export function makePalette(rng) {
  const mood = rng.pick(MOODS);
  const baseHue = rng.range(mood.hue[0], mood.hue[1]) % 1;
  const sat = rng.range(mood.sat[0], mood.sat[1]);
  const light = rng.range(mood.light[0], mood.light[1]);

  const body = ramp(baseHue, sat, light, -0.06, 0.05);

  // Belly/accent uses a lighter split-complement for two-tone — kept saturated
  // enough (min floor) that the underside never reads as bloom-white.
  const accentHue = (baseHue + rng.range(0.08, 0.18) * rng.sign() + 1) % 1;
  const accent = ramp(accentHue, Math.max(0.4, sat * 0.7), Math.min(0.66, light * 1.15), -0.05, 0.05);

  // Rim light: a saturated, high-value pop that outlines the silhouette.
  const rim = new THREE.Color().setHSL(mood.rim, 0.9, 0.62);

  return {
    mood: mood.name,
    body,
    accent,
    rim,
    // Ground / contact-shadow tint keyed to the palette so shadows aren't muddy.
    shadow: new THREE.Color().setHSL(baseHue, 0.4, 0.12),
  };
}
