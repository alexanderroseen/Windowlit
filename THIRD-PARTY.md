# Third-party code

| Distributed files | License | Notice |
| --- | --- | --- |
| three.js core, controls, loaders, exporter and post-processing | MIT | three.js authors, see below |
| Geist Latin | SIL OFL 1.1 | [Geist authors](geist-ofl.txt) |
| Instrument Serif Latin | SIL OFL 1.1 | [Instrument Serif authors](instrumentserif-ofl.txt) |
| Battery types (`fn/battery-types.json`), from the Battery Notes library | MIT | Andrew Jackson, see below |
| Linen, weave, walnut, oak and plaster (`surface/*.jpg`), made from materials of Poly Haven | CC0 1.0 | https://polyhaven.com, no notice required |

Optional surroundings data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright), fetched on request.

- **three.js** (`three.module.min.js`, `three.core.min.js`, `OrbitControls.js`, `GLTFExporter.js`, `GLTFLoader.js`): MIT License, Copyright © 2010-2026 three.js authors. https://github.com/mrdoob/three.js
  `GLTFLoader.js` is three.js `examples/jsm/loaders/GLTFLoader.js` (with `BufferGeometryUtils`) bundled and minified; the only change is that it imports `./three.module.min.js`.
- **three.js post-processing** (`EffectComposer.js`, `RenderPass.js`, `ShaderPass.js`, `MaskPass.js`, `Pass.js`, `CopyShader.js`, `LuminosityHighPassShader.js`, `UnrealBloomPass.js`, `OutputPass.js`, `OutputShader.js`): from three.js `examples/jsm`, MIT License, Copyright © 2010-2026 three.js authors (same license as above).

- **Battery Notes library** (`fn/battery-types.json`): MIT License, Copyright © 2023-2026 Andrew Jackson. https://github.com/andrew-codechimp/HA-Battery-Notes
  Manufacturers, models, battery types and quantities, shortened and with contradictory rows left out. The file names the exact revision, and the maker's page for the few rows that come from there.

The [MIT license terms](LICENSE) apply to the above libraries with the copyright notices above.

# Fonts

- **Geist** (`fonts/geist.woff2`): SIL Open Font License 1.1, Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font).
- **Instrument Serif** (`fonts/instrument-serif.woff2`): SIL Open Font License 1.1, Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif).

Full licenses: [Geist](geist-ofl.txt) and [Instrument Serif](instrumentserif-ofl.txt). The fonts are unmodified apart from the Latin subset.
