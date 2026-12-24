# Materials and licenses

The [MIT license](LICENSE) covers Velour's original code and our rights in the original assets. You may use, modify and redistribute those contributions under its terms. Bundled third-party materials retain their own licenses.

## Blood XR

The scene, input, interaction, geometry and host renderer are based on [Blood XR at 5dfcc100f41668ed5d7a519832dc43625283fdbc](https://github.com/nearbycoder/blood-xr/tree/5dfcc100f41668ed5d7a519832dc43625283fdbc) by Josh Hamilton. See its [MIT notice](vendor/blood-xr/LICENSE). The pinned installer in `.github` and Android compiler shim in `native` also come from that distribution. [ENGINE.md](docs/ENGINE.md) describes the host changes.

[Blood](https://github.com/anomalyco/blood/tree/v0.0.19) is a build dependency. The game imports its math package using [package.lock](package.lock). The [MIT notice](docs/BLOOD-LICENSE.txt) is also included in the site distribution.

## Human head data

The mesh and expression targets used by [portraits.mjs](scripts/portraits.mjs) come from the MakeHuman team's [MPFB assets at 30c159e](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc). The [upstream license, section C](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/LICENSE.md#c-the-license-for-the-bundled-assets) dedicates the graphical data to [CC0 1.0](docs/CC0.md). The importer reads graphical data only. The add-on's code is outside this distribution. Vertex pigmentation is sampled from the [MakeHuman system assets CC0 archive](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html).

The resulting `faces.bin` includes 4,378 head vertices, 4,352 quads, 18 face shapes, 8 pigment samples per vertex and 8 morph targets. The importer also writes `complexion.bin` with two 16-bit chart coordinates per head vertex and `complexion.webp` with eight 512 × 512 face crops from those CC0 diffuse textures. The game combines these with modeled eyes, hair, eyebrows, lashes, clothing and adornments. All clients and their requests are fictional.

To reproduce the face library from the upstream sources, use git, curl, unzip, Node, the locked npm dependencies and FFmpeg with libwebp. The atlas here was encoded with FFmpeg 9.0.2 and libwebp 1.6.0. Other encoders may change the compressed bytes. Run from the project root in a fresh checkout.

```sh
mkdir -p .work
git clone https://github.com/makehumancommunity/mpfb2.git .work/mpfb
git -C .work/mpfb checkout --detach 30c159e4632ce72a6c0c6ec9650987cf432608cc
curl -fL https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip -o .work/faces.zip
echo 'b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107  .work/faces.zip' | sha256sum -c -
node scripts/portraits.mjs
git diff --exit-code -- public/models
```

## Fonts and software

Newsreader, Cormorant Garamond and DM Sans are bundled from pinned Fontsource packages under the SIL Open Font License. The build places a copy of each license next to the WOFF2 files in `dist/fonts/`. The build and test utilities, including esbuild, Playwright Core, IWER, pngjs and Prettier, are resolved through [package-lock.json](package-lock.json). The emulation library only runs in the browser test process.

## Campaign and sound

The three campaign portraits were generated for this project with OpenAI ImageGen. The twelve nonmusical effects were generated with the Sound plugin. Odette is not a real person. Her voice was synthesized locally with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voice `bf_emma`, from the text in [content/lesson.js](content/lesson.js). The clients' lines in [content/voices.js](content/voices.js) use twelve more Kokoro voices. The three records on the radio were generated locally with [ACE-Step 1.5](https://huggingface.co/ACE-Music/Ace-Step1.5) (MIT). The campaign art appears on the website. The interactive previews, gallery and two films use the live game renderer. For inputs, filenames and regeneration steps see [ART.md](docs/ART.md).
