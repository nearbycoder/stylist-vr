# Release evidence and playtesting

## What was exercised

The browser target was exercised on Linux with Chrome 154, WebGL 2 and a Radeon 780M. Touch coverage uses a phone viewport and synthesized touch input. The headset suite injects the IWER Quest 3 profile into Chrome. It drives the WebXR API, starts a stereo session, changes drawers with controllers and hand pinches, checks grip pickup and release before cutting, verifies career tool restrictions, uses a virtual controller to brush hair and choose scissors on the world-space tablet, lifts a section, cuts it with the free hand, undoes the cut, performs a tracked-hand pinch cut, leaves the session and undoes that cut. It reenters VR, completes a client brief from the tablet, collects the $107 payment and takes the next booking. A physical headset was unavailable.

| Command | Evidence |
| --- | --- |
| `npm run verify` | Compiler typecheck, fresh WebAssembly build, simulation and Node tests, site build and one Chrome appointment |
| `npm run test:layout` | Check eleven in-game dialogs at six viewport sizes with standard and large text. Included in `verify` |
| `npm run test:graphics` | Restore WebGL, compare the image and saved cut, exercise the razor, check the veil at two stations and sample the reflection under four lights across eight complexions. Included in `verify` |
| `npm run test:audio` | Measure 54 mono regions, both channels and the seam of the 72-second record. Render an interrupted verdict to catch a pop. Check spatial motors, room switching and mute. Included in `verify` |
| `npm run test:mix` | Measure master output from mouse and touch appointments, including silent startup, separate levels, offline fallback and focus. Check a card tap, the clipper, XR visibility and session re-entry in stereo |
| `npm run test:engine` | Upstream ABI, geometry, input, interaction, world, session and host tests |
| `npm run test:ui` | Desktop and touch strokes, undo, guidance, reference angles, a same-angle comparison, perfect first payout, save and reload, portfolio, upgrade, interior, color, beard, mode and settings |
| `npm run test:parties` | Bridal and runway casts, reload after the opener, scorecards, abandonment prompts and wearable rewards on desktop and touch |
| `npm run test:restore` | Download and import a backup with editable portfolio, recover a damaged local save |
| `npm run test:site` | Responsive layout, campaign controls, both films with captions and seeking, WebGL looks, tools, rooms, comparison sliders, all mode links and launch |
| `npm run test:hands` | Odette's whole lesson in the stereo emulator, once with controllers and once with tracked hands. Height, reach, walking, two-hand cutting, wrist undo, palette, bell and camera |
| `npm run test:contact` | Transfer a brush, dip in copper, test face and side contact, stow shampoo while combing and switch between ray and hand tools in the stereo emulator |
| `npm run test:tracking` | Keep the gamepad connected, remove grip and aim poses and test walking, turning, both scissor modes, a brief comb interruption and recovery |
| `npm run test:services` | Complete a four-client shift by mouse and touch, reload a missed train wish and use the world card and bell after a partial rinse in stereo |
| `npm run test:reveal` | Reach time expiry at the basin, ring the bell with both preferred hands and check residue, face and receipt clearance at three heights with the mirror on and off |
| `npm run test:presence` | The opening sign, a client's voice, lips and flinch, the radio, and the lights between two guests |
| `npm run test:xr` | Working from a distance. Stereo emulator, controller, hand, virtual tablet, camera picture checks, payment, a three-guest wedding, award and desktop return |
| `npm run test:profile` | Workload report in `test-results/profile.json` |
| `npm run test:native` and `npm run test:android` | See [native evidence](NATIVE.md) |

The booking sweep runs each of the 44 recipes with seven seeds. The tests also check that an unrelated zone is protected, a partial stroke cannot masquerade as the requested entire style, wet services work, styling survives a mode change, a timer cannot be rewound and a duplicate receipt cannot pay twice. [The suites](../tests) run against the same module used by the browser. Test-only browser control is injected by the harness.

The [barber suite](../tests/barbershop.test.mjs) checks individual touches, five profiles, protected scalp lengths and undo. It tests four shaped requests against an incorrect uniform pass and a correct contour on each bearded client. The [mesh tests](../tests/art.test.mjs) compare moustache roots with anatomical landmarks to catch attachments on the nose.

The [stroke guide sweep](../tests/strokes.test.mjs) samples nine tool motions, five clients and four chair angles with precision assistance on and off. It points simulated rays through the markers. A second test follows the motion with each of the 24 tools, checks the saved journal and replays undo and redo. The desktop and phone exercises use actual browser pointer and touch events. The headset emulator reads the resulting technique history on the tablet.

The [manual competition sweep](../tests/handwork.test.mjs) plays every timed brief at the highest target of 93 with simulated rays, a 73 mm tool radius and reduced motion. It makes three overlapping strokes per chair angle, with no section shortcuts, guide coordinates or direct style edits. Separate tests check the auto-release iron, density stop, rinse penalty, selective inspection and display-only highlights.

The input suite varies display rates from 30 to 144 Hz and pointer samples up to 500 Hz. A 400 ms dry curl passes through the real browser module at 30, 90 and 120 steps per second. Tests cover the plate temperature, detangling travel and haptic commands. Chrome hardware and SwiftShader both restored the test scene without a changed pixel after an induced GL context loss. These cover software behavior. Haptic feel requires a controller.

The geometry tests reconstruct shoulder clearance from the rendered rings and check coverage in the backwash basin, release, a short occipital cut, signed treatment layers, projected shadows and a settled chair. The profile uses active hair for its timing.

Use `SOFTWARE_GL=1 npm run test:smoke` to check a release on a GPU-less Linux machine. The app requires WebGL 2. Set `SITE_URL=https://nearbycoder.github.io/stylist-vr/` to run the smoke or site test against the deployed site. Use a trailing slash. The default tests use an ephemeral local HTTP listener and temporary browser storage.

## Appointment playtests

### 1. Tool contact

An aimed stroke at Amina's jaw could tint 25 locks behind her head. A second hand brushing through closed scissors let them recut 41 locks in one press. The [contact tests](../tests/contact.test.mjs) check sightlines, exposed hair after a turn, renderer data for scissors, comb, shampoo and tint, a finished comb pass and overlapping strokes in either order. The [stereo test](../tests/contact.mjs) repeats the handoff and wash drawer with both input types.

On the corrected build, a separate sweep of 9,408 rays over all 28 clients, four tools and four angles produced 5,023 edits. Every tool and angle found hair on every client and no edit earned work with an unchanged saved style. A seven-client grid projected far-side picks onto the face mesh. No guide more than 25 mm past center was over 6 cm behind the visible surface in 120,064 frontal rays and 155,232 angled rays. All eight bearded clients still took a moustache and chin trim without scalp edits. These sampled paths do not establish physical reach or contact feel.

The first appointment paid $107 after three services on GPU and software WebGL. `verify` passed 32 Blood and 80 Node tests. The full browser, engine (210 Blood and 50 host tests), native (300 stereo frames) and profile runs passed. Each of the four profile configurations hit 360 of 360 basin samples, reused the idle field and reported zero memory growth and GL errors. A separate left-handed run kept the chosen pigment across a switch between controllers and tracked hands in both directions.

### 2. Requests and shifts

On a soft brief, one brushed lock gave Noor 84%. Repeated passes over the same patch of 26 locks gave 86%. A partial rinse pointed back to shampoo, and tapping the rinse cue could leave the nozzle locked to the fringe. A new guest could inherit the previous bell confirmation. Reloading restored a missed wish, while the tip dish stayed full into the next shift.

The [service tests](../tests/service.test.mjs) now check distinct locks, alternative mood answers, leftover product under the lamp, bonus eligibility and old saves. In a separate sweep of 380 mood bookings across 19 eligible clients and five seeds, 16 passes over one patch scored at most 26%. The example finishes all earned 100%. Following the live guide on the 39 literal recipes with seven seeds each completed all 273 bookings at 94% or higher.

The [browser exercise](../tests/services.mjs) taps through washing, a 65 mm crop, a bob with an accessory and copper waves. Mouse and touch each earned $161 in tips and finished with $593, including the house bonus. The test advances the train clock and reloads the page to check the missed wish. The stereo controller test uses a local nozzle pass, taps the card and checks the two-ring override. A separate four-client stereo run used section actions, controller and hand input, a training purchase, a combined wash and mask, four bells and four reveals. The four 100% results earned $187 in tips. The next guest started with an empty dish.

The build gate passed 32 Blood and 88 Node tests. The browser, software WebGL smoke, 210 engine and 50 host tests, and 300 native stereo frames passed. The four profiling runs each hit 360 of 360 basin samples, reused the idle field and held at 4,032 KiB with no GL errors.

### 3. Mirror reveal and tracking loss

Turning Amina toward the mirror left her pearls on the chair alone. The veil comb could sit 44 cm behind the reflected face, a working tilt hid the eyes and turning off the mirror presented the back of the head. A close view from above also showed a patch of scalp at the part with no lock within 9 mm. Staggering the first row of roots closed it. The [draw tests](../tests/reveal.test.mjs) check the moving reflection, the fit of the headband, detail switching, undo and loose hair on the cape. A second sweep after the change found no hidden hits in the two face grids and 5,076 edits in 9,408 tool probes, with no empty scores or missed tool and angle combinations.

The [reveal test](../tests/reveal.mjs) checks the receipt after a raised, tilted chair at 0.99, 1.34 and 1.84 m eye heights. It uses both preferred hands, controllers, tracked hands and a covered mirror. All 384 scalp guides were clean after a rinse. Expiring with shampoo still in the hair kept the lather and stowed the basin. On the desktop GPU the darkest sampled cheek across eight skin tones and four lights measured 66 out of 255, the brightest 204. The dimmer cheek retained at least 70% of the other cheek's brightness. The [appointment stills](ART.md#recreate-the-gallery-and-films) follow one client through an emulated right-hand tint stroke on 83 locks and a 100% finish.

For the [tracking exercise](../tests/tracking.mjs), the emulated Quest 3 kept its input source and gamepad while `getPose` returned null for that controller's grip and aim. The old build walked 0.734 m in 713 ms on a deflected stick and cut 52 locks at the last pose on a new press. The corrected build stayed still at rest and stopped an active walk or smooth turn immediately. Either pose restored movement. Neither the close scissors nor the distance tool cut until release and a new press. One missing frame kept the comb and its pass, and the other controller could still snap once per push.

The release passed 34 Blood game tests, 93 Node tests, 212 Blood XR engine tests, 50 host tests and 300 native stereo frames. All browser suites passed, including an additional left-handed tracking run. Software WebGL passed the first appointment and graphics checks. Each of the four desktop profiles hit 360 of 360 basin targets, reused the idle field and held at 4,032 KiB with no GL errors. In eleven paired runs of 1,200 moving-chair steps with the veil, the median thread CPU time per step went from 0.369 ms to 0.355 ms. This isolates the simulation, including accessory fitting.

For the mirror workload, the emulator held the three-second reveal pose with copper waves and a pearl band. Three 360-frame runs on Balanced at 1920 × 1080 across both eyes kept the earlier 16 draws and 319,000 triangles per eye, with no WebAssembly memory growth or GL errors. GPU timer samples on the Radeon 780M measured 5.70–5.73 ms median and 5.74–5.77 ms p95 per stereo render, compared with 5.74 and 5.80 ms before this round. Median browser frame intervals ranged from 16.7 to 23.9 ms under varying load. Device timing and comfort still need physical testing.

### Sound pass

Returning to a loading record could start two copies. Window blur left the mixer at full volume and a missing lesson clip could block the next speaker. The [audio tests](../tests/sound.test.mjs) exercise delayed decodes, a held motor with a released opposite hand, the clock deadline and the two close takes of each tool. The [front desk tests](../tests/front-desk.test.mjs) check actual work on the simulated hair, a full shift, old preferences and invalid settings.

The [browser mix test](../tests/mix.mjs) samples the master signal in Chrome. It also counts real buffer starts and ends so a lost reference to a playing loop cannot hide a duplicate. The touch test completes the appointment with failed audio requests and again without Web Audio. The stereo test taps a mood request, presses and releases the clipper, blurs the headset, and exits and re-enters VR. The [layout gate](../tests/layout.mjs) checks the captions against controls and fits all radio options at both text sizes.

On a busy software renderer a checkout outlasted the 25-second smoke test. The desktop chair used the simulation’s 52 ms step limit for every frame. It now measures elapsed time for the 1.7-second turn. In a five-frame replay the first three frames kept the result private, the frame at 1.75 seconds showed the $107 receipt and the last frame still had one payment. A lost-focus replay returned quietly.

Chrome decoded all 777 packaged MP3s, including the four stereo records. A 76-second recording from the game’s master output covered four 100% appointments and the start of the next visit. All eight front desk lines played in full without overlapping one another. One copy of *Apricot Hour* played through its loop and the browser reused the download after mute. At the default settings the recording measured −22.6 LUFS integrated and −9.2 dB true peak. In a separate first appointment with all mixer controls at maximum, peak samples on each channel stayed below 44% of full scale. These measurements cover the game mix before the device volume control.

The final build passed 35 game tests, 103 Node tests, 212 engine tests, 50 host tests, 300 native stereo frames, all 13 browser suites and the software-rendered first appointment. During 1,800 frames of the same Balanced mirror view, 222 GPU samples measured 5.69 ms median and 5.75 ms p95 per stereo render. The emulator reported 16 draws and 319,000 triangles per eye, zero WebAssembly growth and no GL errors.

## Desktop workload measurements

Measured on December 24, 2026 with Chrome 154, ANGLE and Mesa Radeon 780M graphics using one 1280 × 800 view. The brush follows a rotating client for 180 warmup steps, 900 simulation timing steps and 75 measured renders. The simulated timestep is 1/90 s. Readback includes a forced pixel read and synchronization. GPU queries exclude presentation and the compositor.

The idle column times 1,200 simulation steps with no contact. The test requires a stable field revision. The basin column includes aiming and applying shampoo and rinse in alternating local passes. The follow-up test requires 360 hits in 360 samples over the same path. All times are milliseconds.

| Detail | Mirror | Triangles | Brush CPU mean | GPU median | GPU p95 | Readback p95 | Idle CPU mean | Basin CPU p95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Light | On | 151,396 | 0.357 | 2.047 | 2.419 | 3.6 | 0.0045 | 0.5 |
| Balanced | On | 272,468 | 0.481 | 2.333 | 3.298 | 4.6 | 0.004 | 0.7 |
| Balanced | Off | 194,900 | 0.478 | 2.255 | 2.815 | 4.1 | 0.0037 | 0.7 |
| High | On | 425,812 | 0.617 | 2.729 | 4.122 | 5.6 | 0.004 | 1 |

The measured world's WebAssembly memory stayed at 3,968 KiB with zero growth and no reported GL errors. This excludes the separate capture world, browser, GPU, scene meshes, audio, DOM and saved photos. The benchmark isolates a styling workload. It does not measure a full session, cold start, or headset frame rate. On systems without timer queries the GPU results are null. Use `SAMPLES=300 npm run test:profile` to increase the sample count.

## Headset view on a desktop GPU

Both eyes at 1680 × 1760 with 4× MSAA, in the emulator, on a Radeon 780M. Each figure is the lowest of three interleaved medians, because the machine was shared. The first column is the build from before the salon gained other people, new skin, hair and floor shading, and the reveal.

| View | Before, ms | Now, ms | Draws | Triangles per eye |
| --- | ---: | ---: | ---: | ---: |
| Client | 7.0 | 6.4 | 29 | 353,430 |
| Window | 5.5 | 5.8 | 22 | 298,490 |
| Rear of the salon | 4.8 | 4.8 | 10 | 190,288 |

The room now draws after everything in front of it, and hair uses about a fifth fewer triangles. These are not headset frame times. The game asks for 90 Hz and lowers foveated and overall resolution when a device falls behind, so a real Quest 3 has to confirm how sharp it stays.

## Physical release checklist

Repeat on Quest 3, Quest 3S and an Android XR headset. Record device, runtime version, browser, chosen refresh rate, render scale, thermal state, input method and quality settings. A simulator cannot establish physical reach, audio placement or device performance.

- [ ] Start seated, calibrate at two heights and complete a whole booking with no physical walking. Repeat standing. Confirm left and right hands, grip, pinch, tablet return and distant targets.
- [ ] Play Odette's lesson with controllers, then with bare hands. Check that the tray, slate and palette are comfortable for short, tall, seated and left-handed players, and that Height and Reach feel natural.
- [ ] Test local-floor tracking, recenter, teleport aim and cancel, smooth locomotion, both snap turn angles, tracking loss, resume, headset removal and browser exit.
- [ ] Check near-field tool occlusion, readable tablet labels, both eyes, mirror handedness, section targeting, pose during washing, haptic strength and positional cues.
- [ ] Run a minimum 20-minute session with several clients. Include large curls, braided hair, damp guides, a close beard, the mirror, the gallery, rapid tool switches and saved photos. Record p50, p95 and p99 application frame timing, missed frames, peak memory, thermal throttling and viewport changes.
- [ ] Where 90 Hz is available, evaluate missed and reprojected frames against an 11.11 ms display interval. Repeat with the mirror disabled and with Light detail. Capture the actual refresh rate when the runtime declines a requested rate.
- [ ] Export and restore the salon. Verify portfolio and client data after a browser restart. Test low quota, blocked audio, no hand tracking and denied XR permissions.

Please include these observations and a minimal reproduction in device bug reports. Do not infer a Quest 90 FPS result from the desktop table.
