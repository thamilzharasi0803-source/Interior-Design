# Furniture model assets

The manifest in `src/data/modelManifest.js` maps catalogue IDs to real GLTF
files in these category folders. Sixteen Poly Haven CC0 assets are included
and are explicitly identified in the product and room viewers as category-level
reference models, not exact representations of the catalogue products. Several
have a vintage style that differs from the catalogue. Their source and creator
credits are recorded in [ASSET_CREDITS.md](./ASSET_CREDITS.md).

GLTF files may depend on adjacent `.bin` and texture files. Keep those
dependencies in the same model subfolder and preserve their relative paths.
The model manifest test checks that each mapped GLTF and every referenced local
dependency exists.

The Malmö nesting-table set and Lumina floor lamp remain without a suitable
real model. In the 3D room these use clearly labelled illustrative placement
geometry; the product viewer reports that a real model is unavailable. Do not
assign category labels or models outside a reasonable furniture category as
product model paths.

Category folders:

- `sofas/`
- `chairs/`
- `tables/`
- `beds/`
- `cupboards/`
- `decorations/`
