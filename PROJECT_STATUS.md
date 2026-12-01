# AR Interior Designer — Project Status

Status after model/AR integration and Phase 4. Existing application routes and
database schema are preserved; saved version-2 and legacy design layouts remain
readable alongside the new version-3 format.

## Java/Vaadin migration preview

The Java application is being built in parallel under `java-app/`. The
React/Vite + Express application remains intact, and no Java operation has
modified the original SQLite database. The Java datasource has been pointed
only at a separate test copy.

### Implemented and verified in Java

- Java 21, Spring Boot 3.5.16, Vaadin 24.8.17, and Maven 3.10.2 setup.
- Read-only schema compatibility checks and JDBC repositories that use the
  existing `users`, `furniture`, and `designs` tables without schema generation
  or seeding.
- Login/registration with bcrypt compatibility, normalized email, Vaadin
  session sign-in/sign-out, and protected dashboard/design routes.
- Existing 18-row furniture catalogue with all requested taxonomy filters,
  search, sorting, price limits, product details, dimensions, and truthful
  reference/missing-model disclosures.
- Dashboard, saved-design list, design summary/rename UI, and owner-checked
  create/read/update/delete/duplicate services.
- Version-3 saved-layout serialization and version-2/raw-array readers. JSON
  tests preserve furniture transforms, surface attachment, colors/materials,
  room dimensions/settings, and before/after snapshots.

### Java migration incomplete

- The saved-design page shows a summary and supports renaming, but there is no
  Java 2D/3D room editor yet.
- Three.js/GLTF model loading, JavaScript interoperability, AR integrations,
  furniture placement/transforms/material customization, room settings,
  budget tools, and before/after UI are not implemented in Java.
- Java auth currently uses Vaadin session state; it does not yet recreate the
  original JWT REST authentication contract.
- Catalogue categories without real inventory remain empty. Reference model
  files are disclosed but are not yet served in a Java product/room viewer.
- Java responsive-browser coverage and end-to-end saved-design CRUD browser
  flows remain to be tested. The production package has built successfully.

### Latest Java validation

- `mvn test`: **16 passed, 0 failures, 0 errors, 0 skipped**. Integration tests
  use the isolated database and temporary per-test copies for writes.
- Browser smoke checks passed for health, catalogue listing, product details,
  existing bcrypt login, new registration, sign out, protected dashboard
  redirect, saved-design listing, and opening an existing legacy layout.
- The temporary browser-created test account was removed from the isolated
  copy. It again contains 5 users, 18 furniture rows, and 4 designs; SQLite
  `integrity_check` returns `ok`.
- Java preview URL during this session: `http://127.0.0.1:8081`. The migration
  is not complete and must not be used as a replacement/cutover.

## Phase 4 Smart Studio status

### Implemented

- Added the requested universal room/category taxonomy and metadata for the
  existing 18 catalogue items. Empty categories remain empty; no furniture
  records or model assets were fabricated.
- Frontend catalogue data hydrates missing taxonomy/model metadata from the
  existing local records when an older running API omits Phase 4 fields;
  category selection continues to work without restarting that API.
- Added item placement/surface metadata, metric dimensions, grid/wall/corner
  and tabletop/shelf/desk/cabinet snapping, room-boundary/collision warnings,
  and preview feedback. Invalid placements remain editable.
- Kept a shared 2D/3D coordinate state, including rotation and elevation.
  Added Ctrl/Cmd multi-select and group movement, copy/paste, duplication,
  deletion, undo/redo, and reset transformations.
- Added room presets, editable dimensions, wall color/texture, floor material,
  day/night and light controls, and door/window openings (one opening per wall).
- Added category budget subtotals and original/redesign layout snapshots.
- Extended the existing `Design.furnitureItems` JSON envelope to version 3
  while retaining version-2 and legacy-array reads. Position, scale, rotation,
  elevation, attachment, color, material slot, room settings, and snapshots
  remain in the existing column; no Prisma schema or database migration was
  required.
- Exposes named material slots only from a successfully loaded GLB/GLTF model.
  Existing model/viewer AR availability messaging remains in place.

### Incomplete / limitations

- The 18-item catalogue is unchanged. Many taxonomy filters intentionally
  return zero products until real product data is added.
- Sixteen of the 18 models are disclosed category-level reference assets; two
  items remain unmapped. No exact product meshes or model-specific fabric/wood
  variant sets were verified. Material slots appear only when an actual model
  exposes named materials.
- Collision checks use catalogue-derived bounds rather than detailed mesh
  physics. Room openings are geometric previews, limited to one opening per
  wall.
- Before/after comparison stores and switches layout snapshots; it does not
  capture image files. Full-room AR is not implemented. Android, iOS, WebXR,
  and Quick Look launch behavior still requires compatible-device testing.

### Latest Phase 4 validation

- Focused catalogue, model-manifest, coordinate, placement, and budget tests:
  **17 passed**.
- Backend API integration against a disposable SQLite database:
  **25 passed**, including auth, taxonomy filtering, version-3 save/reopen,
  surface attachment, room settings, snapshots, and ownership checks. The
  disposable database was removed; the existing database was not used.
- Production frontend build: **passed** with Vite's advisory that several
  JavaScript chunks exceed 500 kB after minification.
- Browser interactions: room floor/day-night settings and openings, snapshots,
  2D group selection/movement, copy/paste, duplicate/delete, budget updates,
  undo/redo, populated catalogue filtering against the running legacy API, and
  3D canvas mounting passed without application page errors.

## Model and AR status

| Feature | Status | Evidence / notes |
|---|---|---|
| Model asset inventory | COMPLETED | Inspected the catalogue, Prisma Furniture model, seed data, API, and model files. Sixteen genuine category-level CC0 reference assets are mapped; additional candidates were not integrated because their actual downloads could not be verified. |
| Model manifest and category folders | COMPLETED | `src/data/modelManifest.js` explicitly maps all 18 furniture IDs. Sixteen entries point to local GLTFs with verified buffer/texture dependencies; two remain `null`. All six category folders remain in place. |
| Exact catalogue product models integrated | NOT IMPLEMENTED | No exact product-specific model has been verified. All 16 genuine reference assets are disclosed as not depicting the exact catalogue products; several have a visibly vintage style. |
| Product model viewer | PARTIALLY COMPLETED | `<model-viewer>` loads mapped local GLTF assets and supports camera rotation/zoom/reset, progress, and load errors. Source, author, license, and reference-only status are shown. Physical-device AR is unverified. |
| Room model loading | PARTIALLY COMPLETED | `GLTFLoader` loads mapped real models, reports progress/errors, and preserves placement transforms. The two unmapped items still use clearly identified illustrative geometry. |
| AR UI and availability checks | PARTIALLY COMPLETED | The `VIEW IN YOUR ROOM` control is rendered only after a model loads and `<model-viewer>` reports `canActivateAR`. Unsupported-device and load-error states are shown. |
| Android Scene Viewer / WebXR / Quick Look | PARTIALLY COMPLETED | `<model-viewer>` is configured for `webxr scene-viewer quick-look`. No compatible physical device was available for launch testing. |
| Saved model references | COMPLETED | Valid model URLs continue to be serialized with furniture placements. The existing Prisma `modelUrl` field is reused; no schema migration was made. |

### Models successfully integrated

Sixteen real Poly Haven GLTF assets (1K variants) are bundled with all
referenced buffers and textures. Poly Haven releases its assets under CC0 1.0.
They are category-level references, not exact product meshes; several source
models have a vintage style that differs from the catalogue. The application
discloses that limitation and links to each source. Full provenance is in
[`public/models/ASSET_CREDITS.md`](public/models/ASSET_CREDITS.md).

| Catalogue item | Included model | Creator |
|---|---|---|
| `sofa-oslo-boucle` | Sofa 01 | Kirill Sannikov |
| `sofa-bergen-linen` | Sofa 02 | Kirill Sannikov |
| `sofa-aarhus-chaise` | Sofa 03 | Fran Calvente |
| `sofa-gothenburg-daybed` | Chinese Sofa | Kirill Sannikov |
| `chair-stockholm-lounge` | Modern Arm Chair 01 | Vibrant Nordic |
| `chair-helsinki-dining` | Dining Chair 02 | James Ray Cock |
| `chair-fjord-armchair` | Mid Century Lounge Chair | Kuutti Siitonen |
| `chair-lund-stool` | Wooden Stool 02 | Kuutti Siitonen |
| `table-nordic-dining` | Wooden Table 02 | Serhii Khromov |
| `table-copenhagen-coffee` | Modern Coffee Table 01 | Amin |
| `bed-visby-floating` | Gothic Bed 01 | Kirill Sannikov |
| `bed-reykjavik-upholstered` | Old Bed Frame | Luca B |
| `bed-odense-tatami` | Vintage Day Bed | Aron Łyczek |
| `cupboard-aarhus-sideboard` | Modern Wooden Cabinet | Patrik Pangerl |
| `cupboard-kalmar-wardrobe` | Vintage Cabinet 01 | Rico Cilliers |
| `decor-lund-ceramic-vessel` | Ceramic Vase 01 | James Ray Cock |

### Models still missing

Two catalogue items still have no verified local model asset:

- **Tables:** `table-malmo-nesting` — Poly Haven has no suitable nesting-table
  set. Sketchfab lists a CC BY 4.0 candidate, *1960s Nesting Tables* by
  AndyBegg, but its official download endpoint returned HTTP 401 without
  authentication. Its teak mid-century appearance also differs from the
  catalogue's biomorphic birch/linoleum design.
- **Decorations:** `decor-lumina-floor-lamp` — Poly Haven has no suitable
  floor/arc lamp. Sketchfab lists a CC BY 4.0 candidate, *Floor Lamp 3-Color
  CCT — Arc Gold* by CEOHive, but its official download endpoint returned
  HTTP 401 without authentication. Its gold dome shade differs from the
  catalogue's paper shade.

The Sketchfab metadata reports those candidates as downloadable, but their
actual archives, formats, and dependencies could not be verified. Neither
candidate was copied or mapped; see
[`public/models/ASSET_CREDITS.md`](public/models/ASSET_CREDITS.md) for links
and details.

The existing database contains legacy category labels such as `sofa` in some
`modelUrl` values; these are not model files. The furniture API and model
resolver reject such values and return no model URL. The already-running API
process on port 5000 predates this controller change and still returns its
legacy values; restart it to load the updated source. It was left running.

## Preserved project functionality

| Feature | Status | Notes |
|---|---|---|
| Authentication, catalogue, and existing routes | COMPLETED | Existing pages, endpoints, and visual design retained. |
| 2D and 3D room editing | COMPLETED | Existing placement, transforms, presets, dimensions, and room controls remain. The 3D room uses clearly disclosed illustrative geometry where model files are missing. |
| Layout persistence and ownership | COMPLETED | Position, rotation, scale, elevation, surface attachment, color, material slot, room settings, snapshots, and valid model URL use the existing design layout JSON. Backend ownership checks remain in place. |
| SQLite/Prisma schema | COMPLETED | Existing schema and user database were not migrated, reseeded, or modified. |
| Before/after layout comparison | COMPLETED | Users can save original/redesign layout snapshots and switch between them; image capture/export is not implemented. |
| Screenshot/thumbnail export | NOT IMPLEMENTED | No screenshot or thumbnail image export is provided. |

## Validation

- [ ] Successful rendering in a compatible physical device: not tested yet.
- [x] All 11 new GLTF models loaded in the product viewer in a desktop browser;
  each reported AR unavailable, and no AR launch control was offered. The five
  original models were previously verified there as well.
- [x] All 11 new GLTF models loaded in the 3D room. Their GLTF and buffer
  requests returned HTTP 200; the room showed no model-load failure. Unmapped
  furniture remained labelled as illustrative geometry.
- [ ] The two Sketchfab candidates could not be tested in ProductViewer or
  RoomDesigner3D because their actual model downloads were inaccessible.
- [x] Manifest coverage, local dependencies, source metadata, and
  invalid/category URL rejection: `node --test src/data/modelManifest.test.js`
  passed (4 tests), including preservation of the original five paths and the
  two intentionally unmapped items.
- [x] Invalid product and room model paths were tested with a deliberately
  missing `.glb` URL in the disposable test database. Both viewers showed load
  errors and AR remained unavailable.
- [x] Room designer 3D canvas, missing-model placeholders, placement controls,
  and saved transform persistence were verified with browser/API checks.
- [x] Furniture API manifest resolution, model URL persistence, design
  transforms/colors, CRUD, and ownership passed in the API integration suite:
  23 passed, 0 failed, using a uniquely named disposable SQLite database.
- [x] `npm run build` passed in this validation run. Vite emitted its existing
  advisory large-chunk warning.
- [ ] AR launch: not claimed as tested. Requires valid model assets, a
  compatible mobile device/browser, and appropriate HTTPS/camera support.
- [x] Live landing, catalogue, furniture detail, registration, protected
  dashboard, sign-out, and My Designs routes were exercised in Chromium.
  Sofa filtering worked; protected routes redirected signed-out users to login.
- [x] Live 3D room audit: furniture could be added, selected, moved using drag
  controls, rotated, scaled, recolored, and removed; undo/redo controls and
  reset-room controls were present.
- [x] Live save/reopen audit: authenticated room save created a design and
  reopened it with its furniture list. Duplicate and delete controls were
  exercised against the disposable database.
- [x] Mobile viewport audit at 390 x 844 showed no horizontal overflow and
  exposed the Furniture, Room, and Properties mobile panels.
- [x] Browser console contained no application JavaScript errors during route
  checks. React Router future-flag and model-viewer Lit warnings appeared;
  Unsplash remote catalogue imagery was blocked by browser origin-policy in
  this environment.

### Final quality-audit findings

No new furniture models were added during the audit. The integration count
remains 16 mapped and 2 unmapped.

Working correctly:

- Landing page and primary navigation.
- Registration and login against a disposable SQLite database.
- Protected dashboard and design routes.
- Catalogue, category filtering, furniture details, and 3D viewer launch.
- Sixteen local GLTF assets return HTTP 200 and preserve local dependencies.
- Missing-model disclosure for the two unmapped furniture IDs.
- 3D room add, move, rotate, scale, recolor, remove, preset, grid, reset,
  save, reopen, duplicate, and delete flows.
- JWT authentication, password hashing, ownership checks, and design CRUD.
- Desktop AR availability handling: unsupported browsers show 3D fallback and
  never display a fake AR success.

Known non-functional or incomplete areas:

- Real Android Scene Viewer, iOS Quick Look, and WebXR launch are not
  verified from a physical device.
- Two catalogue items remain unmapped.
- The login page has a "Forgot password?" label with no implemented recovery
  flow.
- Footer Privacy Policy, Terms of Service, and Spatial Calibration labels are
  not implemented policy pages.
- Room-wide/full-room AR and screenshot/thumbnail export remain outside the
  current implementation. Before/after layout comparison is implemented using
  saved design-state snapshots, not captured images.
- Remote Unsplash catalogue images require network access and may be blocked
  by restrictive browser/origin policies.

## Remaining work

1. Obtain verified GLB/GLTF downloads for the two unmapped IDs. If using the
   Sketchfab candidates, download them through an authorized account, then
   verify archive contents, formats, and dependencies before mapping.
2. Tune model scale/orientation and materials against the catalogue's intended
   product dimensions and appearance; the reference assets are not exact
   product models.
3. Test model rendering and AR on real compatible Android and iOS devices;
   document any platform or HTTPS requirements confirmed during testing.

For model directory instructions and setup, see [README.md](./README.md).
