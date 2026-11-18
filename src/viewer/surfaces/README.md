# Surfaces

Pictures for the materials' surfaces (`SURFACES` in `src/doc/materials.ts`, laid on in `src/viewer/look.ts`), PBR in
glTF's metallic-roughness layout:

- `*-color.jpg`: base colour (sRGB); laid by hard light over a material's own (see below), `dirt` and `splotches` multiply it
- `*-orm.webp`: red 1, green roughness, blue metalness (linear, lossless), laid by hard light over a material's own
- `*-normal.webp`: normals, OpenGL (green up), lossless
- `*-color.png`: grids, base colour (sRGB)

| File | Source | Licence |
| --- | --- | --- |
| `old-brass-*` | ambientCG, Metal 048 C (1K JPG), https://ambientcg.com/a/Metal048C | CC0 1.0 |
| `old-steel-*` | bare steel: the colour of ambientCG Metal 054 A (https://ambientcg.com/a/Metal054A) as grey, its clouds a quarter as strong, a little darker and rougher where `dirt-*` has fingerprints and scratches (its masks), its normals `dirt-normal.webp`'s (2026-11-18) | CC0 1.0 |
| `mill-scale-*` | ambientCG, Metal 046 B (1K JPG), https://ambientcg.com/a/Metal046B; colour tinted a little blue-grey | CC0 1.0 |
| `birch-plywood-*` | Poly Haven, Plywood (1K JPG), https://polyhaven.com/a/plywood; colour made pale and warm (birch) | CC0 1.0 |
| `mdf-*` | made, not scanned: an even brown with soft blotches, fine speckle and darker fibre bits, roughness about 0.6, a faint grain (seamless value noise; scans of MDF were not to be found, cardboard had flutes and stains) | — |
| `slate-*` | ambientCG, Rock 041 (1K JPG, 2:1 stacked to a square), https://ambientcg.com/a/Rock041; colour made dark blue-grey | CC0 1.0 |
| `concrete-*` | ambientCG, Concrete 042 A (1K JPG), https://ambientcg.com/a/Concrete042A | CC0 1.0 |
| `splotches-*` | ambientCG, Surface Imperfections 013 (1K JPG), https://ambientcg.com/a/SurfaceImperfections013: colour and roughness from its smudge mask (grey and matte where smudged), its normals as they are | CC0 1.0 |
| `bumps-normal.webp`, `brushed-*`, `rings-*`, `grid-*` | made by `scripts/bake-surfaces.ts`: fine bumps (fractal noise, the default dents of a bumpy material), brushing (grooves along x and their shine, a roughness factor; rings around the middle and `rings-outward`, the direction their highlights stretch: red x, green y, blue strength), measuring grids | — |
| `dirt-*` | the user's own (2026-11-18): an AI-made set from a photo of fingerprints, scratches and dust on dark metal, its middle 1100 px square; colour and roughness from its colour picture, normals worked out from its height picture | — |
| `woven-*` | the user's own photo of a grey linen weave (2026-11-18), a 1200 px square, cross-faded with itself shifted half way so it repeats; colour, roughness and normals from its brightness, 80 mm a picture | — |
| `mdf-sides-color.jpg`, `birch-plywood-sides-*` | MDF's colour at half brightness (its cut edges); plies of 1.5 mm, long grain and end grain by turns with dark glue lines between, 24 mm a picture (made with ImageMagick noise) | — |

Made from the downloads: the colour recompressed (JPEG 85), roughness and metalness packed into one picture (lossless WebP since 2026-11-18: JPEG's noise in a flat channel caught the light),
the normals worked out anew from the scans' height pictures (Displacement), repeating, their slopes 0.12 on average
(the scans' own normals are nearly flat: the dents would catch no light), stored lossless.

Material agnostic (2026-11-18): every scan's colour (grey, its luminance) and every roughness and metalness picture
is a detail around mid-grey, laid by hard light over the material's own value (MaterialX `overlay`): mid-grey leaves
it, lighter lightens, darker darkens. Each was made from its picture `v` and that's median `m` as
`0.5 + (v - m) / (2m)` below the median, `0.5 + (v - m) / (2(1 - m))` above it, so a material whose own value is `m`
looks as the picture did. `dirt` and `splotches` keep their colour, which multiplies the material's. The non-metal
scans' metalness is flat mid-grey (their few bright specks only caught the light as veins). `dirt`'s and `splotches`' roughness (and `dirt`'s
colour) count only above their median, `0.5 + (v - m) / (2(1 - m))` and more: their clean ground is the material's own,
only fingerprints, dust and smudges are rougher (and lighter).
Tuned by hand (2026-11-18): MDF's colour, roughness and dents 2.5 times as strong (its standard material shows it at
70 %), concrete's colour 2.5 times; the woodgrain's roughness follows its rings (darker rings shinier).
