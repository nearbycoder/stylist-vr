# Release evidence and playtesting

## What was exercised

The browser target was exercised on Linux with Chrome 154, WebGL 2 and a Radeon 780M. Touch coverage uses a phone viewport and synthesized touch input. The headset suite injects the IWER Quest 3 profile into Chrome. It drives the WebXR API, starts a stereo session, uses a virtual controller to brush hair and choose scissors on the world-space tablet, lifts a section, cuts it with the free hand, undoes the cut, performs a tracked-hand pinch cut, leaves the session and undoes that cut. It reenters VR, completes a client brief from the tablet, collects the $107 payment and takes the next booking. A physical headset was unavailable.

| Command | Evidence |
| --- | --- |
| `npm run verify` | Compiler typecheck, fresh WebAssembly build, simulation and Node tests, site build and one Chrome appointment |
| `npm run test:engine` | Upstream ABI, geometry, input, interaction, world, session and host tests |
| `npm run test:ui` | Desktop and touch strokes, undo, guidance, perfect first payout, save and reload, portfolio, upgrade, interior, color, beard, mode and settings |
| `npm run test:restore` | Download and import a backup with editable portfolio, recover a damaged local save |
| `npm run test:site` | Responsive layout, campaign controls, both films with captions and seeking, WebGL looks, tools, rooms, comparison sliders, all mode links and launch |
| `npm run test:xr` | Stereo emulator, controller, hand, virtual tablet and desktop return |
| `npm run test:profile` | Workload report in `test-results/profile.json` |
| `npm run test:native` and `npm run test:android` | See [native evidence](NATIVE.md) |

The booking sweep runs each of the initial 28 recipes with seven seeds. The tests also check that an unrelated zone is protected, a partial stroke cannot masquerade as the requested entire style, wet services work, styling survives a mode change, a timer cannot be rewound and a duplicate receipt cannot pay twice. [The suites](../tests) run against the same module used by the browser. Test-only browser control is injected by the harness.

Use `SOFTWARE_GL=1 npm run test:smoke` to check a release on a GPU-less Linux machine. The app requires WebGL 2. Set `SITE_URL=https://nearbycoder.github.io/stylist-vr/` to run the smoke or site test against the deployed site. Use a trailing slash. The default tests use an ephemeral local HTTP listener and temporary browser storage.

## Initial desktop baseline

The following measurements were taken on December 24, 2026 with Chrome 154, ANGLE using Mesa Radeon 780M graphics, at 1280 × 800, one view. Each row uses a rotating client during a brush gesture. There are 180 warmup steps, 900 simulation timing steps and 75 measured renders. The simulated timestep is 1/90 s. The wall measurement includes a forced pixel readback and synchronization. Times are milliseconds. The GPU query excludes presentation and the compositor.

| Detail | Mirror | Triangles | CPU mean | GPU median | GPU p95 | Readback p95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Light | On | 142,564 | 0.323 | 1.840 | 2.126 | 3.4 |
| Balanced | On | 339,428 | 0.402 | 2.205 | 2.966 | 4.3 |
| Balanced | Off | 195,420 | 0.404 | 2.036 | 2.415 | 3.8 |
| High | On | 526,692 | 0.485 | 2.793 | 3.673 | 5.2 |

The measured world's WebAssembly memory stayed at 3,968 KiB with zero growth and no reported GL errors. This excludes the separate capture world, browser, GPU, scene meshes, audio, DOM and saved photos. The benchmark isolates a styling workload. It does not measure a full session, cold start, or headset frame rate. On systems without timer queries the GPU results are null. Use `SAMPLES=300 npm run test:profile` to increase the sample count.

## Physical release checklist

Repeat on Quest 3, Quest 3S and an Android XR headset. Record device, runtime version, browser, chosen refresh rate, render scale, thermal state, input method and quality settings. A simulator cannot establish physical reach, audio placement or device performance.

- [ ] Start seated, calibrate at two heights and complete a whole booking with no physical walking. Repeat standing. Confirm left and right hands, grip, pinch, tablet return and distant targets.
- [ ] Test local-floor tracking, recenter, teleport aim and cancel, smooth locomotion, both snap turn angles, tracking loss, resume, headset removal and browser exit.
- [ ] Check near-field tool occlusion, readable tablet labels, both eyes, mirror handedness, section targeting, pose during washing, haptic strength and positional cues.
- [ ] Run a minimum 20-minute session with several clients. Include large curls, braided hair, damp guides, a close beard, the mirror, the gallery, rapid tool switches and saved photos. Record p50, p95 and p99 application frame timing, missed frames, peak memory, thermal throttling and viewport changes.
- [ ] Where 90 Hz is available, evaluate missed and reprojected frames against an 11.11 ms display interval. Repeat with the mirror disabled and with Light detail. Capture the actual refresh rate when the runtime declines a requested rate.
- [ ] Export and restore the salon. Verify portfolio and client data after a browser restart. Test low quota, blocked audio, no hand tracking and denied XR permissions.

Please include these observations and a minimal reproduction in device bug reports. Do not infer a Quest 90 FPS result from the desktop table.
