# Surfaces

Pictures for the materials' surfaces (`Surface` in `src/doc/types.ts`, laid on in `src/viewer/look.ts`), PBR in glTF's
metallic-roughness layout:

- `*-color.jpg`: base colour (sRGB)
- `*-orm.jpg`: red 1, green roughness, blue metalness (linear)
- `*-normal.jpg`: normals, OpenGL (green up)

| File | Source | Licence |
| --- | --- | --- |
| `old-brass-*` | ambientCG, Metal 048 C (1K JPG), https://ambientcg.com/a/Metal048C | CC0 1.0 |
| `old-steel-*` | ambientCG, Metal 054 A (1K JPG), https://ambientcg.com/a/Metal054A | CC0 1.0 |

Made from the downloads: the colour recompressed (JPEG 85), roughness and metalness packed into one picture (JPEG 90),
the OpenGL normals recompressed (JPEG 90). The brushed surfaces have no pictures: `brushed` and `brushedRadial` in
look.ts make them.
