# Velour Hair Studio

[Play in the browser](https://nearbycoder.github.io/stylist-vr/play.html) · [Explore the salon and watch the films](https://nearbycoder.github.io/stylist-vr/) · [Player handbook](docs/PLAY.md) · [Contribute](CONTRIBUTING.md)

Velour is an open-source salon simulator written in [Blood](https://blood-lang.org) and [Blood XR](https://github.com/nearbycoder/blood-xr). Run a small salon, work to a client's reference, or put on headphones and comb through a head of curls. The website, WebXR world, desktop and mobile game all ship together.

[![Amina smiles in the salon chair with auburn waves, peach tips and a pearl headband](public/art/appointment-after.webp)](https://nearbycoder.github.io/stylist-vr/play.html)

## Take your first appointment

Open **Play Now** in a WebGL 2 browser. Drag the brush over Sofia's hair. Drag the background to turn her chair. Select a request to prepare the right tool, then use it on the hair. Click the eye or press **I** to light up missed locks. **Apply to all** can cover the rest of a section. Save the finished look to the portfolio to compare the results or reopen it in Creative.

On a headset, open the same HTTPS page and choose **Enter the salon**. Your first booking is a spoken lesson with Odette. She has you ring a bell, set your height and reach, run your fingers through Sofia's hair, turn the chair, take a brush from the tray, lift a lock, cut it, undo it on your wrist, mix copper on a palette and show the result. A gold arrow points at whatever comes next. Everything works with controllers or bare hands, sitting or standing, and the left stick walks you around the salon.

![Mixing color in VR: a palette over the left hand, the tint brush in the right](docs/hands.webp)

All saves and photos stay in the browser's local storage and IndexedDB. Export a backup before clearing site data or moving to another device.

## In the salon

- **Stay a while.** Odette works at the next station, a wet evening street moves behind the windows, the lights rise as you arrive, and the radio on your shelf plays four records. The newest, *Apricot Hour*, pairs soft keys with brushes and plucked bass.
- **Turn the chair to the mirror.** The lights go down, the client sees your work first, and what they say depends on what you did. Tips land in the dish.
- **Meet real clients.** In VR they breathe, look at you, talk, flinch at a tug and light up when they love the result. All 28 keep their own voices. The front desk offers a short captioned consultation when you tap a matching request.
- **Use your hands.** In VR the tools, the bell, the camera and the paint are objects you pick up, one in each hand. Menus stay on your wrist until you ask for them.
- **Cut and sculpt.** Freehand length, measured cuts, layers, a blunt perimeter, guards, fades, tapers, razor designs, facial hair and nine gathered styles.
- **Treat and color.** Wet, lather, rinse, condition, detangle and style with heat. Mix pigments and paint roots, lengths, highlights, balayage and ombré. Foils and clips protect sections.
- **Practice by hand.** The optional stroke guide shows a motion on the visible hair. Record technique marks for 24 tools and unlock two ornaments across modes.
- **Study your work.** Compare the requested look and the real cut from five angles, then photograph the transformation for a reusable portfolio.
- **Style an event.** Eight wedding parties and runway shows link three clients each. Finish a set with consistent results to earn a tiara or pair of silver pins.
- **Build a business.** Choose bookings, replenish products, buy training, hire a team, equip more stations and open up to three locations with their own interiors.
- **Try ten modes.** Career, Creative, Barbershop, Makeover, Bridal Studio, Fashion Week, Hair Emergency, Daily Challenge, ASMR and Competition keep separate in-progress appointments.
- **Work at your pace.** Adjust your own height and reach, input hand, chair height, recline, camera, movement, haptics, audio, detail and motion. The competition clock begins with the first successful stroke.

The catalog includes 28 fictional clients, 44 brief templates (39 specific requests, four moods and one free styling brief), 24 tools and 24 base pigments. The simulation uses 384 scalp guides and up to 136 beard guides, with 17 particles per guide. Strand ribbons, lighting, physical poses and the mirror are rendered from the live state. The [architecture notes](docs/ENGINE.md) explain the physics and tradeoffs.

## Run locally

Use Node 22.14 or later and npm. A compiled WebAssembly module and the assets are in the repository. No developer credentials or remote service are needed to play.

```sh
git clone https://github.com/nearbycoder/stylist-vr.git
cd stylist-vr
npm ci
npm run dev
```

Open [the local site](http://127.0.0.1:4179/) or [go straight to the chair](http://127.0.0.1:4179/play.html). Use `PORT=4190 npm run dev` to change the port. For a static build run `npm run build` and serve `dist/` over HTTPS. Opening HTML directly from the filesystem cannot load the module.

## Rebuild the Blood game

Linux and Apple silicon builds use the toolchain pinned in [workspace.blood](workspace.blood) and a system LLVM toolchain with Clang and wasm-ld 19 or later. The release workflow uses Linux x86-64, Node 24 and LLVM 19. These commands assume Ubuntu 24.04 with git, curl and npm installed.

```sh
sudo apt-get update
sudo apt-get install clang-19 lld-19
.github/install-blood.sh
export PATH="$HOME/.blood/bin:/usr/lib/llvm-19/bin:$PATH"
blood pkg fetch
npm ci
npm run check
npm run build:blood
npm test
npm run build
```

The installer verifies the upstream installer and compiler archive against pinned SHA-256 digests. The source lock selects the math package. `npm run build:blood` regenerates the rules, WebAssembly module and [source and artifact digests](blood-build.json). `npm run check:binary` verifies the bundled module. Each release build uses a fresh compiler database to avoid differences in function ordering after incremental edits. A different system linker may produce different bytes. The release workflow exercises the bundled module and a clean rebuild. It then packages the committed, digest-checked module for Pages and repeats the first appointment against those exact bytes.

## Verification and deployment

| Command | What it exercises |
| --- | --- |
| `npm run test:core` | Node tests against the packaged Blood module, artwork, bookings, controls and saves |
| `npm test` | Blood unit tests followed by the Node suites |
| `npm run verify` | Packaged digests, Blood check, rebuild, tests, site bundle and a browser booking |
| `npm run test:browser` | Desktop and touch gameplay, recovery, marketing interactions, films, stereo WebXR with emulated controllers and hands |
| `npm run test:parties` | Three-client bridal and runway bookings, reload, change warning and awards |
| `npm run test:restore` | Import, export, photo restoration and interrupted saves in Chrome |
| `npm run test:audio` | Browser decode, levels, onsets, spatial tools, the new stereo loop and fades |
| `npm run test:mix` | Measure the game output through mouse, touch, focus changes, missing audio and stereo XR |
| `npm run test:profile` | Frame workload and WebGL timer samples on the local GPU |
| `npm run test:engine` | The upstream Blood XR engine and JavaScript XR host test suites |
| `npm run test:native` | Linux native game ABI and synthetic stereo frames |
| `npm run test:android` | Android ARM64 library and harness with `ANDROID_NDK_HOME` set |

Browser tests use an installed Chrome or `CHROME_BIN=/path/to/chromium`. Run `npm run build` first. On headless machines use `SOFTWARE_GL=1`. Reports and screenshots go under `test-results/`. See [validation and platform notes](docs/VALIDATION.md) for device coverage, measurements and manual QA.

The [release workflow](.github/workflows/release.yml) tests pull requests and deploys successful builds of `main` to GitHub Pages. For a fork, enable Pages with **GitHub Actions** as the source and edit the project links. A static host must serve `.wasm` as `application/wasm`. No server-side application is required.

## Platforms and scope

Quest 3, Quest 3S and Android XR are browser targets through WebXR. Desktop and mobile use the same Blood simulation with flat controls. The host requests 90 Hz when available. Physical headset comfort, tracking and sustained frame rates still need on-device validation. The [native investigation](docs/NATIVE.md) covers the Linux harness and Android ARM64 build. This repository does not distribute a store APK.

[MIT license](LICENSE) · [Asset sources, licenses and credits](THIRD_PARTY.md) · [Art and film production](docs/ART.md) · [Content and contribution guide](CONTRIBUTING.md)
