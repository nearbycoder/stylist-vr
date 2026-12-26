# Art, sound and capture

## What you see

Every picture and film on the landing page comes from the game. The three covers and the headset stills are taken by `scripts/capture-vr.mjs` in the emulated Quest view, without retouching. The interactive previews, gallery and films use the same models, shaders and hair.

The meshes for chairs, mirrors, walls, fixtures, waiting area, shampoo basin, capes, bottles, tools, jewelry and eyes are built from the original modeling code under [src/art](../src/art). The head mesh and morph input data are CC0. See [credits](../THIRD_PARTY.md) for their provenance. Hair is generated at runtime. The face atlas adds detail inside the facial region and fades into the unpainted scalp. Brow hairs and lashes follow expression weights. The mouth, lids, gaze and expression respond to interaction. Salon lighting presets affect both the space and client. The palette pairs deep plum and black lacquer with warm metal, halo lighting and a range of fabric, floor and wall materials.

## Recreate the gallery and films

Use an installed Chrome with WebGL 2. The capture harness serves sources only on loopback. It runs a fixed-step camera, creates the same scene meshes as the game and uses the same Blood module for cuts, coloration and motion.

```sh
npm ci
npm run gallery
node scripts/capture-vr.mjs
node scripts/record-vr.mjs --proofs
node scripts/record.mjs ritual --proofs
npm run films
npm run build
npm run test:site
```

The proofs step writes one JPEG per shot into `test-results/film`. Full recording also requires FFmpeg with libx264, libvpx, libopus and AAC. It generates 30 fps H.264 MP4, lower-bandwidth VP8 WebM and a matching English WebVTT track. The browser switches between encodings after a decoding error. The [shot list](../scripts/films.mjs) contains timings, camera movement, service descriptions and cue placements. [The director](../scripts/reel.js) supplies the time samples. The soundtrack is mixed from the bundled salon effects. Film production never needs a microphone, soundtrack service or external video file.

GPU drivers, video encoders and installed fonts can affect individual pixels. Marketing media ships in the repository so the ordinary site build neither regenerates images nor calls an AI service.

For the [single-appointment series](../scripts/capture-appointment.mjs), run `npm run build` followed by `npm run gallery:appointment` with Chrome and FFmpeg installed. The script takes four 1920 × 1080 stills from the built game. Amina sits for the same portrait [before](../public/art/appointment-before.webp) and [after](../public/art/appointment-after.webp) her appointment. The [brush view](../public/art/appointment-brush.webp) catches the right hand applying auburn at her temple and the [mirror](../public/art/appointment-mirror.webp) shows the pearl band over peach-tipped waves. The script checks for a real partial tint, a clean rinse and a 100% finish at the bell. It saves the original PNGs under `test-results/stills` and encodes the four WebPs in `public/art`. Build again to include those files in the site.

## Sound library

The Sound plugin generated the original nonmusical sounds in [public/audio](../public/audio). The files were converted to mono MP3 for spatial placement. [Soundstage](../src/host/sound.js) trims transients for individual gestures, loops sustained sources and updates listener position and orientation from the headset. The original 24 mono recordings cover 38 playable regions. The two new mono files bring that to 54 regions, including eight spoken lines. The tool and the hair’s moisture determine which take plays. Moving a motor changes the panner position and eases its gain and playback rate with hair resistance. Lowering the ambience slider to zero releases the recording. Switching rooms uses a short crossfade.

The game ships the mastered MP3s. To master a replacement set, use FFmpeg and run `node scripts/prepare-audio.mjs /path/to/wavs` with input files named `salon_<key>.wav` (`summer` supplies rain and `garden` supplies the courtyard). The script aligns sustained loops by joining the ends in the middle and writes the results to `public/audio`. Adjust the cuts in [sound.js](../src/host/sound.js) for different source takes, then run `npm run test:audio`. Below are the design prompts and requested source durations in seconds.

- **snip.mp3** (1.8 s) Three crisp shearing snips of sharp professional salon scissors cutting through a lock of hair, with soft hair crunch and gentle metallic clicks.
- **brush.mp3** (3.2 s) Slow repeated close brush strokes softly detangling a head of long hair with a wooden paddle brush. Silky rustling bristles.
- **clipper.mp3** (3.5 s) Close electric hair clippers buzzing at steady speed, trimming a short fade. Smooth sustained clipper motor buzz.
- **dryer.mp3** (4.5 s) Warm sustained white-noise rush of air from a professional hair blow dryer steadily running at medium speed.
- **spritz.mp3** (1.6 s) Two short clear bursts of water mist from a hand pumped fine mist spray bottle in a hair salon, with a tiny plastic trigger click.
- **rinse.mp3** (4.2 s) Gentle warm shower stream running into a hair salon shampoo basin. Constant soft water splashes and trickling bubbles.
- **lather.mp3** (3.2 s) Soft wet bubbly shampoo lather massaged gently into long hair. Fingers rubbing silky foamy bubbles.
- **iron.mp3** (2.5 s) Ceramic hair straightening iron closes with a gentle clack and smoothly slides down hair with a soft steamy hiss.
- **mix.mp3** (3 s) Small brush softly mixing thick creamy hair color inside a little bowl, rhythmic bristle swishing and light tapping.
- **clip.mp3** (1.4 s) Section clip opens then snaps shut with a small crisp spring-loaded plastic click.
- **shutter.mp3** (1.1 s) A single quiet satisfying camera shutter click of a professional mirrorless portrait camera.
- **room.mp3** (19 s) Very quiet peaceful beauty salon room tone, soft distant rustle of fabric, distant faint hair snips, subtle ventilation through a window, faraway city breeze. No foreground noises.

- **thin.mp3** (2.5 s) Toothed steel thinning shears closing and reopening through dry hair in three crisp double clicks.
- **razor.mp3** (2.9 s) Deliberate short razor passes through crisp beard stubble.
- **comb.mp3** (3.1 s) A fine wooden comb moving through dry hair, individual teeth catching softly.
- **damp.mp3** (3.1 s) Two wet detangling strokes with a bristle brush and a few tiny drops.
- **diffuse.mp3** (4.3 s) A soft, sustained salon diffuser at low speed.
- **detail.mp3** (3.9 s) A narrow, higher electric trimmer buzz with a slight hair crackle.
- **paint.mp3** (2.8 s) A tint brush spreading thick, creamy hair dye in velvety strokes.
- **foil.mp3** (2.1 s) A sheet of highlighting foil pulled free and folded twice.
- **pin.mp3** (1.6 s) A small bobby pin sliding into an updo and springing into place.
- **pump.mp3** (1.8 s) One conditioner pump press and a squish of thick cream.
- **rain.mp3** (17.8 s) Steady rain pattering on garden leaves.
- **courtyard.mp3** (20.4 s) Distant birds in a quiet dawn garden with a soft rustle of leaves.

### Apricot Hour and the front desk

The Sound plugin produced three new recordings. Only the compressed game assets ship, 1,143,352 bytes in all. With the original recordings available locally, `node scripts/prepare-front-desk.mjs /path/to/wavs` reproduces the three 44.1 kHz MP3s. The build copies them without needing a generation service.

- [Apricot Hour](../public/audio/music/apricot.mp3) is a 72-second original instrumental. Soft electric piano, a plucked bass line and a light brushed pulse leave room for speech. The middle passage opens up before the first groove returns. The stereo encode uses 96 kbps. The last notes decay into the downbeat on repeat. It occupies the fourth radio position, preserving all saved selections.
- [The front desk](../public/audio/desk.mp3) uses one adult Voicecaster catalog performance, auditioned separately from the salon cast. Eight phrases occupy separate slots at 64 kbps mono. [The cue sheet](../src/host/desk.js) pairs each extract with its exact English caption. The first four answer a request, two acknowledge measured work, one introduces the turn and one marks a completed shift. The voice stays independent of the client's and Odette's facial animation.
- [At the chair](../public/audio/chair.mp3) holds eight dry effects at 128 kbps mono. Two close snips and two dry comb strokes alternate with existing takes. Each electric trimmer gets its own on and off clicks. The middle, continuous part still comes from the original spatial motor. The audio clock fades it if hand updates stop.

## The trailer

`scripts/record-vr.mjs` plays the game in the emulated headset on a clock of its own. It moves the hands along a short script of positions, aims with the fingertip or the tool's working end, and draws every frame at full quality however long that takes. The game decides everything else. The soundtrack is rebuilt from the voices, recordings and bells that the game asked for, at the moment it asked.
