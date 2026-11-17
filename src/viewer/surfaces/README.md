# Surfaces

Pictures for the materials' surfaces (`Surface` in `src/doc/types.ts`, laid on in `src/viewer/look.ts`), PBR in glTF's
metallic-roughness layout:

- `*-color.jpg`: base colour (sRGB)
- `*-orm.jpg`: red 1, green roughness, blue metalness (linear)
- `*-normal.webp`: normals, OpenGL (green up), lossless

| File | Source | Licence |
| --- | --- | --- |
| `old-brass-*` | ambientCG, Metal 048 C (1K JPG), https://ambientcg.com/a/Metal048C | CC0 1.0 |
| `old-steel-*` | ambientCG, Metal 054 A (1K JPG), https://ambientcg.com/a/Metal054A | CC0 1.0 |
| `mill-scale-*` | ambientCG, Metal 046 B (1K JPG), https://ambientcg.com/a/Metal046B | CC0 1.0 |

Made from the downloads: the colour recompressed (JPEG 85), roughness and metalness packed into one picture (JPEG 90),
the normals worked out anew from the scans' height pictures (Displacement), repeating, their slopes 0.12 on average
(the scans' own normals are nearly flat: the dents would catch no light), stored lossless. The brushed surfaces have no pictures: `brushed` and `brushedRadial` in
look.ts make them.
