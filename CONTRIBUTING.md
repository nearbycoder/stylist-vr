# Contributing to Velour Hair Studio

Start with the [build guide](README.md#run-locally), read the [player handbook](docs/PLAY.md) and try the feature you plan to change on a client. Small pull requests with a reproducible styling example are welcome. Include the mode, client, brief, device or browser, gesture and result with a bug report. A screenshot of a fictional in-game client is useful. Leave private backups and personal device logs out of public issues.

## Content authoring

[content/catalog.js](content/catalog.js) is the source of truth for clients, palettes, modes, tools and appointments. [scripts/catalog.mjs](scripts/catalog.mjs) validates the tuples and generates the numeric part of the catalog in Blood. Keep existing IDs stable. Append entries or write a save migration before reordering. After editing content, run `npm run build:blood` and include the generated files. To try a change during development, keep `npm run dev` open and rebuild the module after editing Blood.

### Add a client

Append a tuple to `roster`. This example describes an adult with a 43 cm starting length.

```js
['June', 2, 2, 4, 0.58, 1, 'Adult', 0x6e5023, 0, 43]
```

Fields are name, face index, pigment index, palette index, curl from 0 to 1, personality index, age or role, iris RGB, beard length in millimeters and head hair in centimeters. Face indices and pigment sets are described in [faces.json](public/models/faces.json). Use a compatible base face for the age range. The role tags Singer, Model and Actor qualify for the exclusive pool. Add dialogue in `personalities` for new reactions. Keep clients fictional and clothed.

### Add a style and a brief

Append to `looks`. A request may contain one to four compatible objectives. The following entry uses tier zero tools and can appear in both Career and Daily Challenge.

```js
['Cocoa silk', 'Please brush out the knots and give me a sleek cocoa finish.', 0, [0, 7],
 [comb, dye(20), wave(0)]]
```

The raw objective format is `[kind, zone, value, variant]`. Zone −1 means the scalp. Zones 0 through 6 mean fringe, crown, left, right, back, nape and beard. A later local goal can override a matching whole-head goal. The generator omits those locks from the earlier score.

| Kind | Value | Variants and meaning |
| --- | --- | --- |
| 0 | scalp length in mm | 0 even, 1 layers, 2 graduated, 3 blunt |
| 0 | beard length in mm (zone 6) | 0 even, 1 sculpted, 2 goatee, 3 moustache, 4 chops |
| 1 | curl percentage | 0 straight, 24 to 100 heated curl |
| 2 | palette index | 0 solid, 1 highlights, 2 balayage, 3 ombré, 4 root melt |
| 3–6 | use the helpers | wash, comb, dry, repair |
| 7 | 1–9 | single plait, twin plaits, chignon, high ponytail, low ponytail, double buns, topknot, rope twist, crown braid |
| 8 | density percentage | a typical thinning pass targets 79 |
| 9 | guard in mm | 0 even, 1 fade, 2 taper |
| 10 | minimum lift percentage | root lift |
| 11 | 0 | creative freedom |
| 12 | minimum length in mm | extensions |

[techniques.js](content/techniques.js) maps tasks to ordered guidance. [evaluation.blood](game/evaluation.blood) is the scoring contract. Extend those together with [tools.blood](game/tools.blood) for a new technique. [bookings.test.mjs](tests/bookings.test.mjs) seats every request at several seeds and runs the guide through the production module. Try the technique by hand too, especially on short, curly and wet hair.

### Add a multi-client event

Append a name, short description and three distinct recipe IDs after the mode number in [events.js](content/events.js). Use mode 4 for a wedding and 5 for a fashion show. Each look must support that mode and suit the same theme. Preserve the order of existing invitations. Run `npm run build:blood` to compile the new call sheet. [The event sweep](tests/events.test.mjs) performs each service, changes modes and reloads a saved event between guests.

Add a new adornment to [ornaments.js](content/ornaments.js) and its mesh to `ornament` in [tools.js](src/art/tools.js). Omit the prize argument to put it in every salon. Check loose curls, cropped hair and gathered work in the mirror.

### Add a tool, color or product

- A palette entry is a readable name and 24-bit sRGB integer. Tint, foil, mixer and previews use these entries directly.
- Append a tool descriptor with a category, icon key, effect cue, short practical instruction, training tier and optional product index. Add defaults and guidance in `content/techniques.js`. Add its model and moving joint in [tools.js](src/art/tools.js), icon in [icons.js](src/ui/icons.js), and relevant settings in [workbench.js](src/ui/workbench.js) and [tablet.js](src/ui/tablet.js).
- Define the matching Blood tool ID and local effect. Decide whether the gesture is single-pass or continuous. Include undo, untouched protected sections, charge-on-first-use, dry and wet behavior and saved style tests.
- The first four stock types have fixed numeric slots. For another stock type, extend the ledger, packed ABI, inventory screens, guide prices and migration together. The grade packs 32 used-tool bits. The loyalty masks cover 64 clients. Extend the respective record and its migration before passing either limit. The legacy customer mask covers only the first 32 IDs.

### Add furniture or a room

[interiors.js](content/interiors.js) holds the material and furniture palettes. [studio.js](src/art/studio.js) assembles meshes in meters using [mesh.js](src/art/mesh.js). Use the existing mirror plane, floor and client position as references. Register options on the flat and XR counters. The saved branch design currently packs four values per category into two bits each. Adding a fifth choice in one category requires a versioned change to the packing in [business.blood](game/business.blood) and the backup validator. New furniture within a theme can use the existing data format.

### Add a challenge or mode

Add a recipe to the appropriate mode pool for ordinary challenges. For a new mode, append a mode descriptor, add at least one suitable brief and define its selection, clock and scoring in [appointments.blood](game/appointments.blood). Include its public preview in [showcase.js](content/showcase.js). Verify mode changes, slot persistence, grades, progression boundaries and tablet navigation.

## Submit a change

1. Add a small automated example that fails before the change. Include a second check for a neighboring lock, mode, saved state or UI path that must remain unchanged.
2. Run `npm run format`, `npm run build:blood`, `npm run verify` and `npm run test:browser`. Changes to XR internals also warrant `npm run test:engine` and the [headset checklist](docs/VALIDATION.md). Native portability changes should run `npm run test:native`.
3. Keep edits to the upstream engine narrow and explain their purpose. Record original asset sources, authors, licenses and production steps. Include source material you have permission to redistribute.
4. Describe the player-visible effect, test coverage and remaining hardware limitations. Screenshots or short recordings help reviewers evaluate a visible change. Contributions are under the [project's MIT license](LICENSE) unless accompanied by a compatible third-party license.
