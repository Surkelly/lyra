# Blobfolk — procedural toon ragdolls

A self-contained Three.js tech-art demo exploring a **new, AI-generatable 3D
character style**: ragdoll-like creatures built from primitive shapes that fuse
into one seamless, claylike, toon-shaded body — with a single procedural
animation system that drives **2-legged, 4-legged, 6-legged, no-legged
(hopping), and flying** morphologies. Every character — its body plan,
proportions, palette and gait — falls out of one integer **seed**.

> Open `index.html` from any static server and drag to orbit. No build step,
> no CDN, no network — Three.js is vendored locally.

```sh
# from this folder:
npx http-server -p 8080        # or: python3 -m http.server 8080
# then open http://localhost:8080/
```

---

## The core idea: seamless primitives via a smooth-SDF toon shader

Each creature's body is described as a handful of **round cones** (tapered
capsules) strung between skeleton joints. Instead of drawing those primitives as
separate meshes — which would show ugly seams where they meet — a single
fragment shader **raymarches the smooth union** of all the cones inside one
bounding box. The smooth-minimum operator melts the primitives into one
continuous surface, which is then toon-shaded in the same pass.

```
skeleton joints ──▶ round cones ──▶ smooth-union SDF ──▶ raymarch + toon shade
   (CPU, cheap)      (a few floats)   (fuses the seams)     (one GPU pass)
```

**Why it's mobile-friendly.** Full-screen raymarching is expensive; this isn't
full-screen. Each character raymarches only inside a **proxy box** sized to hug
it, and a ray/AABB slab test trims each ray to the box interval — so empty
screen costs nothing and fill cost scales with a character's on-screen
footprint. There are no textures and no per-frame geometry rebuilds: the CPU
just uploads ~a few dozen floats (the cone endpoints) each frame and the GPU
does the rest. Step count is a compile-time quality tier chosen from the device.

**Shading** (all in `js/shaders.js`):
- 3-band toon ramp (shadow / mid / light) with hue-shifted, art-directed colors
- belly two-tone (downward-facing surfaces take an accent ramp)
- cheap 4-tap ambient occlusion that deepens the joints — which is exactly what
  sells the fused primitives as one grown body
- rim light, a tight specular glint, and an SDF-based **inked contour**
- analytic `gl_FragDepth` so characters composite correctly with the ground,
  contact shadows and each other

Bloom is **decoupled from surface brightness**: materials write a bloom-key in
their alpha channel (only glints and eye sparkles), so no broad flank, pale
body, or bright horizon can ever haze the frame (`js/postfx.js`).

## One animation system, every body plan

`js/creature.js` drives a morphology-agnostic rig. The skeleton is posed on the
CPU each frame, then emitted as world-space cones for the shader.

- **Legged (biped / quadruped / hexapod)** — a **clocked gait** advances with
  ground speed so feet never slide; each foot swings on an arc during its
  phase-shifted slice of the cycle and plants otherwise. Phase offsets give
  alternating (biped), diagonal-trot (quadruped) and tripod (hexapod) gaits.
  Legs use analytic **2-bone IK**.
- **Hopper (no legs)** — a squash-anticipate-launch-arc-splat cycle with real
  squash & stretch; feet tuck in the air.
- **Flyer (with arms/wings)** — hovers and bobs, banks into turns, flaps wings,
  tucks its legs.

Layered on top for **juice**: spring-driven secondary motion (a lagging spine
chain, a rope-constrained tail, head bobble), squash & stretch on footfalls and
landings, footstep **dust**, soft **contact shadows**, procedural **eyes** with
blinking, and gentle bloom. Everything is a spring relaxing toward a target
(`js/springs.js`).

## Procedurally generated, from a seed

`js/morphology.js` turns a seeded RNG (`js/rng.js`) into a pure **body plan**
(proportions, limb counts, attach points, gait timing); `js/palette.js` derives
a harmonious, art-directed toon palette from the same seed. Hit **🎲 New DNA**
to reseed the whole herd — the seed is shown in the HUD so any character is
reproducible.

## Controls

- **Drag** to orbit, **scroll / pinch** to zoom
- Body-type chips: Mixed · 2-legged · 4-legged · 6-legged · Hopper · Flyer
- **🎲 New DNA** — reseed · **Theme** — cycle sky/ground palettes
- Sliders: **Speed**, **Gooeyness** (SDF blend radius), **Herd** size
- Toggles: **Bloom**, **Ink outline**, **Auto-orbit**

## File map

| File | Responsibility |
|------|----------------|
| `shaders.js` | The seamless-body raymarch toon shader (GLSL) |
| `sdfBody.js` | Binds the shader; streams skeleton→cone uniforms + AABB |
| `morphology.js` | Seed → body plan generators for each locomotion class |
| `creature.js` | Live rig: controllers, secondary springs, eyes, bone emission |
| `locomotion.js` | 2-bone IK + clocked-gait footstep planner + vec3 helpers |
| `springs.js` | Spring/damper primitives and easing (the "juice") |
| `palette.js` | Procedural toon palettes |
| `particles.js` | Dust puffs and soft contact shadows |
| `environment.js` | Gradient sky dome + toon ground |
| `postfx.js` | Alpha-keyed bloom composer (core-Three only) |
| `controls.js` | Minimal orbit controller |
| `main.js` | Scene, herd management, UI, main loop |
| `rng.js` | Seeded RNG (mulberry32) |
| `vendor/` | Vendored `three.module.js` (r160) — offline, no CDN |

## Performance notes

The raymarch is fragment-bound, so cost scales with each character's screen
footprint × step count × cone count. Defaults target a small hero herd; the
**Herd** slider and the device quality tier (`main.js`) let you scale it. For a
large crowd on low-end mobile, lower the herd size or the step tier. Device
pixel ratio is capped since extra pixels are extra raymarch work.
