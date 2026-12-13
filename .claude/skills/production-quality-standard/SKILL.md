---
name: production-quality-standard
description: GLOBAL PRODUCTION QUALITY STANDARD — mandatory for every scene, 3D asset, environment, animation and camera move in Rigmo Max films/explainers. Load BEFORE building or revising any scene, model, map, interaction, scientific visualization or camera. Covers no-low-effort assets, complete scene construction, physical/spatial contact accuracy, functional assets, scientific accuracy, continuous purposeful camera motion, easing rules (Ease Out / Ease In Out only, never Ease In) and the final verification checklist.
---

# GLOBAL PRODUCTION QUALITY STANDARD
Absolute Visual Fidelity, Asset Detail & Cinematic Camera Rules

These rules are mandatory for every scene, every 3D asset, every environment, every animation, and every camera movement.

Never decide that an object, environment, animation, or visual element deserves less attention because it is small, distant, secondary, or visible only briefly. Everything that exists in the scene is an intentional production asset.

Works together with: `rigmo-film-director`, `shot-rule`, `user-camera-style`, `motion`, `map-explainer`. User camera edits always win over the camera rules below.

---

## 1. NO LOW-EFFORT ASSETS

Never reduce quality because of physical size, screen-space size, distance from camera, or perceived importance. Small is NOT an excuse for low-poly geometry, missing details, primitive shapes, incomplete textures, or inaccurate construction. Apply a strict 1:1 quality mentality.

Examples:
- Human brain: detailed anatomy, realistic surface topology, recognizable gyri and sulci, correct proportions, carefully built materials.
- Neuron: properly modeled dendrites, cell body, axon, axon terminals.
- Synapse: distinguishable pre-synaptic and post-synaptic structures.
- Piano: individually modeled keys, correct spacing, realistic proportions, detailed surfaces, functional key movement.
- Small desk object: complete geometry, materials, construction.
- Background furniture: never crude placeholder geometry if it appears in the final shot.

Rules:
- Do not use primitive geometry as a substitute for a finished asset.
- Do not assume an object will never be inspected closely.
- Every asset must be production-ready, not merely recognizable from a distance.

## 2. COMPLETE SCENE CONSTRUCTION

Treat every scene as a complete physical environment. Never build only the objects named in the narration.

Example — someone practicing piano needs:
- Fully constructed room: floor, walls, ceiling, architectural details.
- Complete piano with individual keys, legs, pedals, music stand, other components.
- Properly modeled chair or piano bench.
- Realistic human character with correct hands, fingers, wrists, arms, body proportions.
- Appropriate environmental lighting, shadows, reflections, material properties.
- Relevant background objects and set dressing.

Every environment must feel like a real, intentionally designed location. No meaningful empty spaces. Never looks like a prototype, blockout, or unfinished game level.

## 3. PHYSICAL AND SPATIAL ACCURACY

All objects, characters, and interactions obey consistent spatial relationships. Every interaction has a valid physical target and accurate coordinates.

Piano example:
1. Each finger has a defined position and orientation.
2. Each finger corresponds to its intended key.
3. The fingertip reaches the actual key surface.
4. The key responds to the interaction.
5. The key moves down along its correct mechanical axis.
6. The key returns to rest after release.
7. The finger follows the key's movement naturally.
8. Wrist, hand, arm keep believable anatomical relationships.

NEVER: fingers floating above keys, penetrating objects, missing targets, or using wrong coordinates.

Same principle for ALL interactions: hands holding objects, fingers pressing buttons, opening doors, sitting on chairs, feet on ground, vehicles on roads, tools on materials, neurons connecting, microscopic biological interactions.

## 4. FUNCTIONAL ASSETS, NOT STATIC DECORATIONS

An object that interacts must be built with the functionality that interaction needs.

- **Piano**: independently addressable keys; respond to the correct input; realistic travel distance; key motion synced with finger animation.
- **Doors**: correct hinges and pivot points; open/close on the correct rotation axis; handles correctly placed.
- **Biological visualization**: anatomically consistent neuron connections; signals travel intended pathways; synaptic transmission at correct structures; particles never float randomly through unrelated geometry.
- **Human characters**: correct proportions; correctly configured skeleton/joints; hands and feet keep contact with intended objects/surfaces; animation preserves anatomical continuity.

No decorative stand-ins for objects that must perform real interactions.

## 5. NO SHORTCUTS IN SCIENTIFIC VISUALIZATION

Scientific visualization gets hero-asset detail. A microscopic object is not a disposable background element.

Neuroscience:
- Brain anatomy recognizable and structurally detailed.
- Neurons with distinct biological components.
- Dendrites not random decorative branches.
- Axons follow coherent paths.
- Synapses have identifiable structures.
- Neurotransmitters have defined release and receiving locations.
- Electrical signals travel in the correct direction.
- Neural connections never randomly intersect or terminate without explanation.

When the camera zooms into a microscopic world, that world must already be properly constructed. Never just enlarge an incomplete low-detail model.

## 6. CAMERA: CONTINUOUS VISUAL ENGAGEMENT

The camera must NEVER remain completely static during a scene.

Production timing constraints (pacing rules, not neurological claims):
- **Minimum visual comprehension interval: 350 ms** — let important information stay readable before the next major visual change.
- **Maximum static composition interval: 2 s** — never a fully motionless camera for more than 2 seconds.

Even during observation moments keep subtle movement: very slow push-in or pull-out, slow lateral slide, slow vertical rise/fall, subtle orbit, small controlled perspective changes. Subtle enough to preserve comprehension, enough to stop the frame feeling frozen.

## 7. CAMERA MOVEMENT MUST HAVE PURPOSE

Movement communicates information, reveals details, establishes spatial relationships, or creates emphasis. Never move randomly just to satisfy rule 6.

- **Establishing**: reveal the whole environment; establish character/object spatial relationships.
- **Highlight**: move toward the object being discussed; direct attention to details; reveal mechanical, anatomical or environmental structure.
- **Inspection**: orbit an object; show multiple perspectives; reveal depth, geometry, construction.
- **Transition**: move subject to subject; connect two concepts; keep spatial continuity between shots.
- **Return**: re-establish overall composition before the next sequence.

Every movement has a clear destination and visual purpose.

## 8. CAMERA EASING RULES

Allowed: **Ease Out**, **Ease In Out**. **Ease In is strictly prohibited.**

- **A. Shot start**: Ease Out — strong initial movement decelerating to the first visual target. Never Ease In at shot start.
- **B. Middle / continuation**: Ease In Out between visual targets — controlled acceleration and deceleration.
- **C. Ending / transitions**: Ease In Out toward the next composition. Ease Out allowed to settle into a final target before a transition.

Never linear where controlled cinematic movement is required. No acceleration spikes, abrupt direction changes, or mechanical motion.

## 9. CAMERA MUST NOT WASTE TIME

Avoid unnecessarily slow moves; a camera that takes too long to reach its subject is boring. Prefer clear, decisive movements.

A shot generally has multiple purposeful stages:
1. Establish the environment or subject.
2. Move toward the primary visual information.
3. Reveal another meaningful detail or perspective.
4. Re-establish the composition or transition to the next shot.

Never spend a whole shot on one unchanging angle. Cinematic ≠ slow. Cinematic = controlled, intentional, visually meaningful.

## 10. FINAL QUALITY VERIFICATION

Verify every item before calling a scene complete (numbers AND visual inspection of the frames).

**Asset quality**
- [ ] Every visible asset has finished geometry.
- [ ] No important object uses crude placeholder geometry.
- [ ] Small objects got appropriate modeling attention.
- [ ] Materials and textures properly constructed.
- [ ] Nothing incomplete just because it is small on screen.

**Environment**
- [ ] Whole environment intentionally constructed.
- [ ] Furniture and background objects complete.
- [ ] Scale and proportions consistent.
- [ ] Lighting and shadows appropriate.
- [ ] No unnecessary empty or unfinished areas.

**Physical accuracy**
- [ ] All interactions have correct target coordinates.
- [ ] Hands and fingers reach intended targets.
- [ ] Objects respond correctly to interactions.
- [ ] Contact points accurate.
- [ ] No visible clipping, floating, or penetration.
- [ ] Animation preserves anatomical and mechanical continuity.

**Scientific accuracy**
- [ ] Biological structures recognizable and detailed.
- [ ] Connections follow coherent spatial paths.
- [ ] Signals and particles have correct destinations.
- [ ] Processes visually understandable.
- [ ] No decorative animation contradicts the narrated process.

**Camera**
- [ ] No fully static interval > 2 s.
- [ ] Important information gets ≥ 350 ms readable time.
- [ ] Subtle movement continues during observation.
- [ ] Every major move has a clear purpose.
- [ ] Ease Out at the start of each shot.
- [ ] Ease In Out for subsequent moves.
- [ ] Ease In never used.
- [ ] Movement decisive, not needlessly slow.
- [ ] Every shot reveals meaningful information.

---

## FINAL DIRECTIVE

- Never optimize quality based on how small, distant, secondary, or insignificant an element seems.
- Never assume a scene is complete because the main subject is recognizable.
- Never prioritize the main object while neglecting environment, supporting assets, interactions, or camera presentation.
- Every element in the final scene is production responsibility.

Build complete scenes, not visual approximations.
Build finished assets, not placeholders.
Build physically coherent interactions, not animations that merely look close enough.
Build cinematic camera movements, not static presentations.

The result must look like a professionally produced film, not a collection of unfinished 3D assets assembled to satisfy a narration.
