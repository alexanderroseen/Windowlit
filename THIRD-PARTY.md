# Third-party code

| Distributed files | License | Notice |
| --- | --- | --- |
| three.js core, controls, loaders, exporter and post-processing | MIT | three.js authors, see below |
| pdf.js, legacy build 4.10.38 (`pdf.min.js`, `pdf.worker.min.js`), fetched only when a PDF is chosen | Apache-2.0 | Mozilla Foundation, see below |
| Geist Latin | SIL OFL 1.1 | [Geist authors](geist-ofl.txt) |
| Instrument Serif Latin | SIL OFL 1.1 | [Instrument Serif authors](instrumentserif-ofl.txt) |
| Battery types (`fn/battery-types.json`), from the Battery Notes library | MIT | Andrew Jackson, see below |
| Linen, weave, walnut, oak and plaster (`surface/*.jpg`), made from materials of Poly Haven | CC0 1.0 | https://polyhaven.com, no notice required |

Optional map of the area © [OpenMapTiles](https://openmaptiles.org/) © OpenStreetMap contributors, served by [OpenFreeMap](https://openfreemap.org/), fetched on request.

Optional satellite picture under that map: [EOxCloudless](https://cloudless.eox.at) 2016 by [EOX IT Services GmbH](https://eox.at) (contains modified Copernicus Sentinel data 2016 & 2017), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), fetched on request and toned by day and night.

Rain radar, lightning and rain ahead on that map, fetched by Home Assistant while somebody looks and changed to three strengths around the home: [SMHI](https://www.smhi.se/) (CC BY 4.0), [EUMETNET OPERA](https://www.eumetnet.eu/) (CC BY 4.0), [NOAA MRMS](https://www.nssl.noaa.gov/projects/mrms/) (public domain), [MET Norway](https://api.met.no/) (CC BY 4.0), [DMI](https://opendatadocs.govcloud.dk/) (CC BY 4.0) and, only when chosen, [RainViewer](https://www.rainviewer.com/) (private use).

Optional surroundings data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright), fetched on request.

- **three.js** (`three.module.min.js`, `three.core.min.js`, `OrbitControls.js`, `GLTFExporter.js`, `GLTFLoader.js`): MIT License, Copyright © 2010-2026 three.js authors. https://github.com/mrdoob/three.js
  `GLTFLoader.js` is three.js `examples/jsm/loaders/GLTFLoader.js` (with `BufferGeometryUtils`) bundled and minified; the only change is that it imports `./three.module.min.js`.
- **three.js USD parsers** (`fn/usd/USDAParser.js`, `fn/usd/USDCParser.js`): three.js `examples/jsm/loaders/usd`, MIT License, Copyright © 2010-2026 three.js authors. The only change is a limit on how much memory a file may ask for.
- **three.js post-processing** (`EffectComposer.js`, `RenderPass.js`, `ShaderPass.js`, `MaskPass.js`, `Pass.js`, `CopyShader.js`, `LuminosityHighPassShader.js`, `UnrealBloomPass.js`, `OutputPass.js`, `OutputShader.js`): from three.js `examples/jsm`, MIT License, Copyright © 2010-2026 three.js authors (same license as above).

- **Battery Notes library** (`fn/battery-types.json`): MIT License, Copyright © 2023-2026 Andrew Jackson. https://github.com/andrew-codechimp/HA-Battery-Notes
  Manufacturers, models, battery types and quantities, shortened and with contradictory rows left out. The file names the exact revision, and the maker's page for the few rows that come from there.

- **pdf.js** (`pdf.min.js`, `pdf.worker.min.js`): Apache License 2.0, Copyright 2024 Mozilla Foundation. https://github.com/mozilla/pdf.js
  The files are `legacy/build/pdf.min.mjs` and `legacy/build/pdf.worker.min.mjs` of pdfjs-dist 4.10.38 with other names and no other change. Full license: [pdf.js](pdfjs-license.txt)

The [MIT license terms](LICENSE) apply to the MIT-licensed libraries above, with the copyright notices above.

# Fonts

- **Geist** (`fonts/geist.woff2`): SIL Open Font License 1.1, Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font).
- **Instrument Serif** (`fonts/instrument-serif.woff2`): SIL Open Font License 1.1, Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif).

Full licenses: [Geist](geist-ofl.txt) and [Instrument Serif](instrumentserif-ofl.txt). The fonts are unmodified apart from the Latin subset.
