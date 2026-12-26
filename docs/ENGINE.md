# How Velour works

## Boundary between the game and the host

The [Blood package](../game/package.blood) links the vendored Blood XR world, geometry, input, ABI and interaction packages. [exports.blood](../game/exports.blood) owns the handle for a world, hair simulation, chair, appointment, rig and ledger. The same entry points compile for the browser and native harness.

The browser supplies the assets and presents the game. [Salon](../src/host/engine.js) adapts the Blood XR host to the game exports. [Runtime](../src/host/runtime.js) coordinates the animation loop, headset session, sounds, save timing and screens. [Studio](../src/host/studio.js) manages booking slots and undo history. [StylistInput](../src/host/input.js) turns gestures into strokes. The flat UI and [in-world tablet](../src/ui/tablet.js) both call Runtime. The website preview loads the same Salon, models, shaders and rules on demand.

The [instrument tray](../game/rack.blood) is an XR-only part of the calibrated workspace. The [art host](../src/art/rack.js) keeps six tool meshes resident across four drawers. Slot 32 holds the case, 33 through 38 hold tools, 39 and 40 show selection, and 41 carries the printed liner on texture 7. Controls 43 through 45 select the drawer, current slot and training mask. A zero drawer stows the tray. Report words 47 through 51 contain one pickup command, hover slot and 3D sound position. A grip inside the slot volume takes priority over a more distant ray hit. Once grabbed, the hand carries the model until release without starting a stroke.

## Hands-on play

[hands.blood](../game/hands.blood) runs the station when control word 64 is set. That happens in a headset unless the player chose to work from a distance. It decides what each hand is near, in order from the wrist slate to the board, and reports one block of 32 words per hand from word 64. [Hands](../src/host/hands.js) turns those blocks into strokes, sounds and haptics. Each hand owns a stroke serial, so two tools can work at once and one undo covers both.

[palm.blood](../game/palm.blood) poses both hands. Controllers drive a 25-joint skeleton with a grasp for each tool. Tracked hands use the runtime's joints. A held tool rides on the wrist, because fingers travel as they pinch. For the same reason a bare hand keeps the target it was over when the pinch began. [The hand mesh](../src/art/hands.js) is modeled around the same resting skeleton and skinned in the vertex shader from texture 10.

`Hair.near` finds the lock closest to a point, and `Hair.ruffle` pushes strands away from the fingers without editing the style. Both reject a lock by its middle particle and half its length before looking at segments.

Player height is a lift on the tracking rig (word 91). Reach (word 92) moves the hands out along the arm, growing with the distance from the shoulder. Joystick movement uses Blood XR's locomotion. `walk_round` keeps the player out of the furniture but never resists a real step. `gather_station` folds the props away during a walk and places them around the player again beside the chair.

The local [Blood XR tracker](../vendor/blood-xr/engine/input/tracker.blood) accepts either a grip or an aim pose from an immersive controller. If both disappear, the tracker freezes the hold for up to 350 ms and zeros the stick. Velour stops the motion ramp and waits for release before a trigger or grip can act again. A touch tool such as the comb can resume the same pass. Flat controls, pointers and hand joints keep their own tracking rules.

[Lesson](../src/host/lesson.js) reads the same reports. Its steps are in [content/lesson.js](../content/lesson.js), and each one waits for the action itself, not a button.

## Clients and staging

[presence.blood](../game/presence.blood) adds breath, attention and gestures to the head on top of the chair's pose. It settles whenever an instrument touches the hair. Control words 93 to 96 carry whether it is on, the jaw, a flinch and a gesture. [Guest](../src/host/guest.js) decides what the client says and does. It never talks over Odette.

A voice plays from the client's mouth through an HRTF panner. An analyser on the same clip opens the jaw. `mouth` in [client.js](../src/art/client.js) weights each point of the shared head by its distance along the skin to either lip, so touching lips part cleanly. It finds the inside of the mouth by following the closed loop of edges where the lips meet. The jaw weight shares a vertex channel with the complexion's depth.

[Reveal](../src/host/reveal.js) directs the mirror moment on a fixed list of beats. The visit is settled at the bell or at time expiry, so leaving halfway costs nothing. The chair clears the line of sight from the tracked eye height to the glass and then the receipt. [reactions.js](../content/reactions.js) turns the grade, the state of the hair and how the visit was handled into a mood and a list of spoken lines. An open brief is task kind 13. `Summary.match_mood` uses `Hair.styled_share` to assess how much of the current look has changed.

[Fasteners](../game/fasteners.blood) reuse the last fit until an edit, load or change in the resting hair shape. Loose ends settle along the slope of the cape and are swept off at checkout.

[Expression](../game/expression.blood) moves the eyes, brows, cheeks and lips. The scan has a blink and a smile. The rest is computed in the skin's vertex shader from where a point sits on the shared head, and its three amounts travel in the instance tint, which skin has no other use for.

[Company](../src/host/company.js) puts Odette and a resting guest in the room. Both are baked once into plain meshes: a head without live morphs, hair frozen from the spare simulation, and a modelled body. [people.blood](../game/people.blood) sways, turns and talks for them. They cost three draws and never enter the hair simulation.

[stage.blood](../game/stage.blood) draws the sign and the dark. `Runtime.curtain` lowers the lights, changes something, and raises them. The street behind the windows is in the fragment shader. Each layer is intersected at its real distance from the eye, which gives correct stereo and parallax without geometry.

## Frame data

1. The host fills Blood XR's view and input words. Flat mode unprojects an off-center pointer ray through the camera. WebXR uses the runtime's eye, aim, grip and hand poses. The game control block includes chair targets, comfort settings, tool, section and brush radius.
2. Blood updates the tracking rig, locomotion, chair and hair. The [mirror](../game/world.blood) reflects the client, chair, fasteners and jewelry about a common plane and magnifies them around the same head. Both views sample the same hair. The detailed mesh follows the face into the glass during the close-up, keeping the triangle budget constant. The mirrored room behind the opening is modeled scenery.
3. [interaction.blood](../game/interaction.blood) intersects the input ray with the angled tablet and the visible hair polyline segments in head space. The nearest candidate respects head, neck and cape occlusion. Blood reports the lock position, local motion, active hand, twist, section and tablet coordinates. The JS input layer applies the tool only when the gesture is active and the contact is valid.
4. [strands.blood](../game/strands.blood) exports one row per guide, 21 RGBA texels per row. `salon_report` writes directly into a reserved buffer. One nearest-filtered RGBA32F update supplies both eyes. The renderer draws the Blood XR instance list with the same poses in both presentations.
5. On release, the host commits one undo operation for the whole gesture. Motion between sparse pointer samples is subdivided. Blood deduplicates single-pass tools by a stroke serial. A repeated brush can move the same lock without multiplying its work credit.

## Hair model

Lengths and poses use meters. [hair.blood](../game/hair.blood) creates twelve staggered rows of 32 roots over a curved scalp. Facial hair uses 120 jaw anchors and 16 upper-lip anchors fitted to the client. A guide contains 17 particles, a rest curve, previous positions, chord lengths and its own material state.

The rest builder follows scalp curvature with substeps, curl phase, direction, sweep, lift and gravitational fall. It recalculates affected locks after a structural edit. Measured perimeter cuts account for roots higher on the scalp. A cut interpolates the surviving mid and end pigments. Clipping, a braid or a chignon gives a guide a different rest path. [updo.blood](../game/updo.blood) routes bundles over the head and winds the plait or pinned coil.

[grip.blood](../game/grip.blood) records the nearest particle of each eligible guide when the fingers close. A backward pass starts at the constraint. A forward pass starts at the scalp. Three iterations preserve the guide's segment lengths with collision projection. While the grip stays closed, the free hand can contact only this bundle. Cutting, pinning and changing the length release the affected particles. The constraint is transient. Changes in lift and sweep persist.

The dynamic step applies a damped Verlet update with gravity, rotation inertia and local tool impulses. It projects length constraints and collisions through one to three passes per substep. Chord lengths follow the rest curve so a tight curl does not extend into a straight chain. Water lowers volume, dampens curl and increases weight. Heat decays over simulation time. Reduced motion places guides at their new rest positions while advancing the thermal state.

[updo.blood](../game/updo.blood) routes the guides according to a stored pattern and available length. A high or low ponytail holds two nodes at the tie while the ends swing. [fasteners.blood](../game/fasteners.blood) groups held guides by section and drives six clip poses and three cuff poses. The mirror draws the same entities. Undo and reload reconstruct the fasteners from the section data.

The ornament fit uses the rest envelope on the left, right, crown, fringe and nape. It allows an asymmetric part to offset the band without following flying tips. The extra mesh stays opaque. The bridal train has two shared-mesh entities in slots 42 and 43 for the head and its reflection. Blood XR orders the premultiplied translucent train after opaque geometry. The vertex path counter-rotates the hem below the fastening point.

[barber.blood](../game/barber.blood) determines each facial guide's stop from its row and distance along the jaw. The trimmer, guide, inspection and scoring use this same function. Roots follow the mesh at the philtrum and beneath the cheekbone. A beard counts as a complete work area when judging variety in a competition.

[coaching.blood](../game/coaching.blood) chooses a visible lock using the active objective, section, tool, length and head pose. When a silhouette leaves too little room to demonstrate a pass, it tries other visible quadrants. It projects a stroke through the same hit test as the stylus and resamples the longest continuous portion into nine markers. The world only reselects after changes in the cut, work, view, equipment or gesture. The disabled path skips all projections. Its ring and markers are excluded from captures. [handwork.blood](../game/handwork.blood) works in the stylist’s viewing plane and qualifies a real change once per gesture serial. The host records passes by tool in the technique journal. These have no effect on the requested result.

[tools.blood](../game/tools.blood) defines physical changes, product interaction, heat, damage and pigment blending. [design.blood](../game/design.blood) adds narrow etched lines to cropped hair using a 256 × 144 scalp map with two bits per sample. This permits a razor mark smaller than the guide spacing. The state is independent of tessellation quality.

At the shampoo station, [basin.blood](../game/basin.blood) resamples a path around the ear, over the neck rest and into a loose coil in the bowl. Its samples follow arc length. Only long loose hair takes that path. The regular solver reuses the same rest buffer when the basin goes away. [The cape ring table](../content/cape.js) drives both the rendered surface and the collision envelope. Cropped locks project the growth direction onto a tangent at every rest substep.

The input host divides elapsed time across interpolated contacts. A tap starts a small dose, then liquids and heaters work in seconds. Bristles use the distance of a stroke. Contact data from the selected guide includes wetness, knots, density and color. This drives haptic resistance and cue level. [effects.blood](../game/effects.blood) samples removed ends before their original color is lost. A bounded set of up to 48 instanced fragments supplies airborne cuts, splashes, lather and heat effects. Trimmings land against the cape. Motion reduction hides transient effects.

This is a real-time guide model. Strands within a guide share a centerline and material history. The body collisions are analytic approximations, with no quadratic hair-to-hair collision pass. The dye and temperature rules are game mechanics. They are unsuitable for predicting salon chemistry or real treatment times.

## Rendering and Blood XR extensions

The upstream snapshot is identified in [THIRD_PARTY.md](../THIRD_PARTY.md). The Blood packages retain their original APIs. The host adds reserved buffers in [core.js](../vendor/blood-xr/host/core.js), a float field in [textures.js](../vendor/blood-xr/host/gl/textures.js) and material branches in [shaders.js](../vendor/blood-xr/host/gl/shaders.js). [salon.js](../vendor/blood-xr/host/gl/salon.js) supplies the material programs for the studio, facial expression and spline ribbons.

[lighting.blood](../game/lighting.blood) projects the guides into a 64 × 48 depth field. It fits in the W channel of nodes 10 through 15 in rows 0 through 511. The face shader performs filtered comparisons for soft shadows. The brow, lids, smile and eye direction share [one animation state](../game/expression.blood) in the direct and reflected instances. The cropped hair and guard stencil shade the actual head surface, following its contours and skin color. Material sample 20 stores lather, knots and the gathered state, signed foil or conditioner coverage, and the curl and cut finish.

The simulation writes 174,720 bytes per field update. After 1.75 seconds without a disturbance the dynamic solver can sleep. Product heat and appointment time still advance. Feedback word 38 identifies the last exported field. A caller retaining the output buffer echoes this word into control 42. A new field revision, different backing view or context restoration invalidates the upload cache. Callers with temporary buffers leave that control at zero.

Only the face adds a normalized four-word detail attribute, containing chart coordinates, coverage and tone. The other meshes keep the upstream vertex layout. The optional attribute buffer and the complexion atlas survive GL context restoration.

Each ribbon expands near a cubic spline through the guides with varying width, strand direction, color, shine and flyaways. A separate follower offset lets the tips taper individually. Tight curls vary in pitch and direction, and the highlights follow their local helix. Light uses one main strip per scalp guide with secondary fibers on the upper two rows. Balanced and High use three and five strips respectively. The simulation and persistent cut lengths stay shared. Blood XR can adapt the viewport and fixed foveation when the session exposes them. The optional timer queries in a desktop profile are disabled on multiview paths.

[Inspection](../game/inspection.blood) temporarily overrides the three exported pigment samples on each guide. A gold lock needs work on the active objective. The field revision changes on a lamp, goal, tool or section switch, including when the simulation sleeps. Controls 46 and 47 enable the lamp and choose a one-based goal. Feedback 52 and 53 report unfinished and eligible locks. The photographer has its own unlit control block, so no diagnostic coloring can reach the portfolio.

## Content, scoring and storage

The numeric part of [catalog.js](../content/catalog.js) is compiled into [catalog.blood](../game/catalog.blood). The host uses the descriptive text and icons. [appointments.blood](../game/appointments.blood) draws from compatible profiles and rules, varies the starting challenge and evaluates visits. [evaluation.blood](../game/evaluation.blood) scores individual locks against each task, including the unpainted neighbors in a highlighted look. Client personality adjusts the weighting. Competition and Fashion Week also weight creative change.

The catalog compiler validates every event against its mode and eligible client pool. `salon_invite` uses the event seed and slot to draw three distinct profiles without replacement. The save holds their IDs, the event ID, seed and prior grades. This keeps the call sheet stable if a contributor appends another client. Individual results use normal Blood settlement. The host records the aggregate at the last payment. Reopening a paid chair never issues a second award.

[business.blood](../game/business.blood) quotes and commits purchases through the same conditions. It reserves supplies only after an effective stroke, settles an appointment at most once and tracks income, training, staff, branch decor and reputation. Practice slots are distinct from the career wallet. Words 30 and 31 of the ledger store distinct regulars by client ID. Older bookings reconstruct these bits from each client's best result. The grade passes its 32 used-tool bits through the float ABI as two 16-bit halves. Competition start and elapsed time live outside the reversible style history.

Each style stores 25 float words per guide plus 3,072 packed detail words. [style.blood](../game/style.blood) validates state and reconstructs rest positions. Instantaneous particle velocities are deliberately transient. The browser stores active visits and ledger under `velour/studio-v2`. [portfolio.js](../src/host/portfolio.js) creates a second isolated Blood world sharing the renderer and assets to capture the before, reference and current pose. Its IndexedDB entries include both images and an editable style.

[storage.js](../src/host/storage.js) checks each autosave with an isolated copy of the module. Rotating to `/previous` leaves one prior version while quota permits. Damaged bytes move to `/recovered` before fallback. A tab compares its initial or most recently written value to the current stored value before autosaving. Simultaneous writes are still possible because Web Storage has no atomic compare-and-set. An explicit import validates the whole document, writes its photos as one transaction and replaces the saved salon.
