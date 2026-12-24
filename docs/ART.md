# Art, sound and capture

## What you see

The landing page opens with three campaign illustrations. Its interactive style viewer, tools, four spaces, before-and-after gallery and two films use the game. The opening art illustrates the visual direction. For an exact sample of the renderer, use [The Studio](https://nearbycoder.github.io/stylist-vr/#studio) or [play a booking](https://nearbycoder.github.io/stylist-vr/play.html).

The meshes for chairs, mirrors, walls, fixtures, waiting area, shampoo basin, capes, bottles, tools, jewelry and eyes are built from the original modeling code under [src/art](../src/art). The head mesh and morph input data are CC0. See [credits](../THIRD_PARTY.md) for their provenance. Hair is generated at runtime. The face atlas adds detail inside the facial region and fades into the unpainted scalp. Brow hairs and lashes follow expression weights. The mouth, lids, gaze and expression respond to interaction. Salon lighting presets affect both the space and client. The palette pairs deep plum and black lacquer with warm metal, halo lighting and a range of fabric, floor and wall materials.

## Recreate the gallery and films

Use an installed Chrome with WebGL 2. The capture harness serves sources only on loopback. It runs a fixed-step camera, creates the same scene meshes as the game and uses the same Blood module for cuts, coloration and motion.

```sh
npm ci
npm run gallery
node scripts/record.mjs velour --proofs
node scripts/record.mjs ritual --proofs
npm run films
npm run build
npm run test:site
```

The proofs step writes one JPEG per shot into `test-results/film`. Full recording also requires FFmpeg with libx264, libvpx, libopus and AAC. It generates 30 fps H.264 MP4, lower-bandwidth VP8 WebM and a matching English WebVTT track. The browser switches between encodings after a decoding error. The [shot list](../scripts/films.mjs) contains timings, camera movement, service descriptions and cue placements. [The director](../scripts/reel.js) supplies the time samples. The soundtrack is mixed from the bundled salon effects. Film production never needs a microphone, soundtrack service or external video file.

GPU drivers, video encoders and installed fonts can affect individual pixels. Marketing media ships in the repository so the ordinary site build neither regenerates images nor calls an AI service.

## Sound library

The Sound plugin generated the original nonmusical sounds in [public/audio](../public/audio). The files were converted to mono MP3 for spatial placement. [Soundstage](../src/host/sound.js) trims transients for individual gestures, loops sustained sources and updates listener position and orientation from the headset. There are 24 mono recordings and 38 playable regions. The tool and the hair’s moisture determine which take plays. Moving a motor changes the panner position and eases its gain and playback rate with hair resistance. Lowering the ambience slider to zero releases the recording. Switching rooms uses a short crossfade.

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

## Campaign art prompts

The following inputs document the visual direction used with OpenAI ImageGen. The final WebP files are included. Repeating a prompt will yield a different image.

### wave.webp

> Use case: ads-marketing
>
> Asset type: ONE ultra wide cinematic luxury hair salon simulator game key art background. Beautiful full bleed PHOTOREALISTIC beauty campaign image, 2.05:1 landscape. NO typography, no logo, no symbols.
>
> The composition is right-heavy by design. A stunning close shoulder-up portrait on the RIGHT side, shown mostly from BEHIND in elegant three-quarter view, of a stylish adult woman sitting in a salon chair. Her head is gently turned to the RIGHT in graceful side profile so we see one cheek, long lashes, natural luminous skin, fine arched brow, tip of nose, lips and one small sculptural gold hoop earring, eyes softly closed. Her thick, incredibly glossy, long, flowing DARK AUBURN hair is the hero, freshly styled in luxurious, deep, large sculpted cascading S-waves, with subtle copper and mahogany highlights making shimmering ribbons of hair, down to the bottom edge of the frame. Rich, detailed individual strands and elegant soft flyaways catch golden light. Her crown starts 12% down from the top border. Her head and hair fill the right half of the frame, centered on x=71%, her nose at x=86%. She's wearing an opaque black satin salon cape, covered shoulders.
>
> Setting: an opulent intimate dark BURGUNDY art deco hair salon. Behind her in the soft focus background, elegant tall arched brass mirrors with warm glowing champagne-gold light around their edges, soft amber bokeh from globe sconces, burgundy velvet, vague bottles of hair products on shelves, and brass-trimmed dark salon chairs. Left 45% of the frame falls away into beautiful DARK wine colored shadows, blurred, low contrast negative space, so we can put a headline there later. No bright light on the left. Dark, warm, sophisticated and luxurious, luminous golden rim light. Beautiful, extremely high end, richly detailed hair care editorial, medium-format photograph, dramatic depth of field. No people besides the one adult client. No text, no signage, no brand, no extra graphic elements, no UI, no borders.

### coil.webp

> Use case: ads-marketing
>
> Asset type: ONE ultra wide cinematic luxury hair salon simulator game key art background. Beautiful full bleed PHOTOREALISTIC beauty campaign image, 2.05:1 landscape. NO typography, no logo, no symbols.
>
> The composition is right-heavy by design. A stunning close shoulder-up portrait on the RIGHT side, shown three-quarter profile from BEHIND, of a beautiful dark-skinned Black adult woman sitting in a salon chair. Her head is gently turned to the RIGHT in graceful side profile, with long lashes, natural luminous deep brown skin, sculptural gold drop earring, eyes softly closed. Her deep, espresso-black HAIR is the hero: a glorious, large, high editorial updo with a mass of intricately defined natural tight springy curls and glossy coils piled high and trailing a few beautiful soft corkscrew tendrils at the neck, pinned with a single delicate gold barrette. Rich, detailed individual strands, each curl defined and kissed by subtle golden rim light. Her crown starts 12% down from the top border. Her head and hair fill the right half of the frame, centered on x=71%, her nose at x=86%. She's wearing an opaque black satin salon cape, covered shoulders.
>
> Setting: an opulent intimate dark BURGUNDY art deco hair salon. Behind her in the soft focus background, elegant tall arched brass mirrors with warm glowing champagne-gold light around their edges, soft amber bokeh from globe sconces, burgundy velvet, vague bottles of hair products on shelves, and brass-trimmed dark salon chairs. Left 45% of the frame falls away into beautiful DARK wine colored shadows, blurred, low contrast negative space, so we can put a headline there later. No bright light on the left. Dark, warm, sophisticated and luxurious, luminous golden rim light. Beautiful, extremely high end, richly detailed hair care editorial, medium-format photograph, dramatic depth of field. No people besides the one adult client. No text, no signage, no brand, no extra graphic elements, no UI, no borders.

### bob.webp

> Use case: ads-marketing
>
> Asset type: ONE ultra wide cinematic luxury hair salon simulator game key art background. Beautiful full bleed PHOTOREALISTIC beauty campaign image, 2.05:1 landscape. NO typography, no logo, no symbols.
>
> The composition is right-heavy by design. A stunning close shoulder-up portrait on the RIGHT side, shown three-quarter profile from BEHIND, of a beautiful adult woman with East Asian facial features sitting in a salon chair. Her head is gently turned to the RIGHT in graceful side profile, eyes looking down, with long lashes, natural luminous porcelain skin and tiny gold huggie earrings. Her brand new haircut is the hero: an exquisitely glossy ultra straight chin-length creamy champagne platinum blonde blunt bob, precision cut with a sharp perimeter, sleek and lavish with warm beige and silk highlights. The hair is tucked behind one ear emphasizing the clean line along the free edge. Rich, detailed individual strands. Her crown starts 12% down from the top border. Her head and hair fill the right half of the frame, centered on x=71%, her nose at x=86%. She's wearing an opaque black satin salon cape, covered shoulders.
>
> Setting: an opulent intimate dark BURGUNDY art deco hair salon. Behind her in the soft focus background, elegant tall arched brass mirrors with warm glowing champagne-gold light around their edges, soft amber bokeh from globe sconces, burgundy velvet, vague bottles of hair products on shelves, and brass-trimmed dark salon chairs. Left 45% of the frame falls away into beautiful DARK wine colored shadows, blurred, low contrast negative space, so we can put a headline there later. No bright light on the left. Dark, warm, sophisticated and luxurious, luminous golden rim light. Beautiful, extremely high end, richly detailed hair care editorial, medium-format photograph, dramatic depth of field. No people besides the one adult client. No text, no signage, no brand, no extra graphic elements, no UI, no borders.
