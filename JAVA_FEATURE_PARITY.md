# Java Vaadin Feature-Parity Checklist

Status values: **Not started**, **In progress**, **Verified**, or
**Incomplete**. A feature is not **Verified** until the listed behavior has
been exercised in the Java application. The original React/Express app remains
the behavior reference and must remain intact.

## Migration and data protection

- [x] Record original database path, size, hash, and SQLite integrity result.
- [x] Create a pre-migration SQLite online backup outside the Java application;
  verify its SHA-256, SQLite integrity, and existing users/furniture/design
  row counts.
- [x] Create a separate test database copy; point Java tests only at that copy.
- [x] Confirm Java startup has schema generation disabled and does not seed
  or migrate existing tables.
- [x] Confirm original React/Vite, Node/Express, Prisma schema, model assets,
  and production database remain unchanged during development.
- [ ] Retain the original application until explicit user approval after
  parity review.

## Platform and presentation

- [x] Java 21 + Maven project in `java-app/`, independently buildable.
- [x] Spring Boot + Vaadin app starts on its own port without colliding with
  the original app.
- [x] Match the warm ivory `#F7F5F0`, beige `#EAE5DC`, charcoal `#252522`,
  and muted olive `#879078` design language.
- [ ] Responsive navigation and layouts on desktop, tablet, and mobile.
- [ ] Loading, empty, validation, and server-error states are visible and
  useful.
- [ ] No inaccurate claims about product models, full-room AR, or untested
  capabilities.

## Authentication and authorization

- [x] Registration validates name, email, password, and duplicate email.
- [x] Login normalizes email and verifies existing bcrypt hashes.
- [x] Authenticated session/current-user behavior and sign out.
- [x] Protected dashboard access and owner-scoped saved-design access.
- [x] Existing user IDs, profiles, password hashes, and timestamps are
  preserved.
- [x] Design reads, updates, and deletes enforce owner-only access.
- [ ] Invalid credentials, expired/invalid auth, and unauthorized access have
  tested error states.

## Catalogue and product detail

- [x] Display the existing furniture rows without reseeding or data loss.
- [x] All requested living-room, bedroom, dining-room, office, bathroom, and
  decoration category filters; categories with no inventory remain empty.
- [x] Search catalogue records and verify designer search.
- [x] Sort featured, price ascending/descending, and name.
- [x] Apply maximum-price filtering.
- [ ] Browser-check search, filter reset, and all sort/filter controls.
- [ ] Product cards show price, dimensions, colors, category, image, model
  status, and reference/placeholder disclosure.
- [ ] Furniture detail shows product data, image gallery, color selection,
  available 3D preview, and add-to-room action.
- [x] Do not advertise missing or category-level reference GLTFs as exact
  product models.

## Dashboard and saved designs

- [ ] Landing page routes and navigation to catalogue/designer/auth.
- [ ] Dashboard design summary and start-new-design presets.
- [x] List saved designs for the signed-in user.
- [ ] Open/edit a saved design.
- [ ] Duplicate and delete designs with confirmation/error handling.
- [x] Create, read, update, and delete persistence on the isolated DB.
- [x] Existing version-3 design JSON round-trips room dimensions, settings,
  comparison snapshots, and furniture items.
- [x] Legacy version-2 envelopes and raw item-array layouts remain readable.
- [x] Furniture IDs, 2D/3D positions, rotation, scale, elevation, attachment,
  color, and material slot survive save/reopen.

## Room designer and editing

- [ ] Responsive left catalogue, central workspace, right properties panel,
  and top-level save/undo/redo/settings/view controls.
- [ ] 2D plan and 3D room views stay synchronized for position, rotation,
  dimensions, and selection.
- [ ] Correct 2D/metre coordinate conversion and persisted elevation.
- [ ] Add, move, rotate, scale, recolor, reset, duplicate, and delete items.
- [ ] Multi-select and group movement; copy and paste.
- [ ] Undo and redo for supported design changes.
- [ ] Floor, tabletop, shelf, desk, cabinet, wall, and ceiling placement
  metadata is respected where the current inventory supports it.
- [ ] Surface snapping uses surface and object dimensions, avoids floating
  and sinking, and can move items between compatible surfaces and floor.
- [ ] Placement preview, snap toggle, grid/wall/corner alignment, and distance
  feedback.
- [ ] Advisory collision/boundary/incompatible-surface warnings; warnings do
  not trap users or silently prevent editing.
- [ ] Selected-item color/material choices only expose supported asset
  options; named GLTF slots appear only when present in the loaded model.
- [ ] Room width/length, preset, wall color/texture, floor material, lighting,
  day/night, and supported door/window openings.
- [ ] Budget item quantity, category subtotal, and room total update after
  add/remove/duplicate.
- [ ] Original/redesign state snapshots can be saved and switched; image
  capture is not implied unless separately implemented and tested.

## 3D models and AR

- [ ] Every existing model manifest entry resolves; missing assets are
  explicitly identified.
- [ ] GLB/GLTF assets load in the product viewer and 3D room without moving,
  overwriting, or changing their files.
- [ ] Reference assets are labelled as category-level references, not exact
  product meshes.
- [ ] Illustrative placement geometry is labelled and never represented as a
  real product asset.
- [ ] Three.js browser integration supports selection, placement, transforms,
  and synchronization with Java-side design state.
- [ ] Model load errors and unsupported formats are reported; no false
  success fallback.
- [ ] Single-item WebXR, Android Scene Viewer, and iOS Quick Look appear only
  when supported by a loaded model and the browser/device.
- [ ] Desktop fallback and unsupported-device messaging tested.
- [ ] Compatible Android and iOS device AR launches tested before claiming
  those integrations as verified.
- [ ] Full-room AR remains explicitly out of scope unless implemented and
  tested end-to-end.

## Verification, documentation, and release

- [x] Java unit tests for authentication validation, saved-layout codecs, and
  taxonomy.
- [ ] Java unit tests for room placement, coordinates, and budget; those Java
  editing features are not implemented yet.
- [x] Java integration tests for SQLite compatibility and ownership, using
  only the isolated test database.
- [ ] Contract tests for auth, furniture, and design request/response shapes.
- [ ] Browser tests for each page and primary user flow.
- [x] Production build and app startup checked.
- [ ] Responsive and browser console/error checks completed.
- [x] `README.md` documents JDK/Maven setup, test DB creation, app launch,
  configuration, tests, and current limitations.
- [ ] Record which items are verified versus incomplete; do not approve
  cutover until user review.

## Current status

- [x] Existing React/Vite + Express/Prisma architecture and Prisma schema
  inspected.
- [x] Existing auth, furniture, and design controllers inspected.
- [x] SQLite backup created; integrity is `ok`; row counts are 5 users,
  18 furniture, and 4 designs.
- [x] JDK 21 and Maven installed/available.
- [x] Java implementation started: health, auth, catalogue, saved-design
  persistence, Vaadin landing/dashboard, furniture details, and saved-design
  pages are implemented.
- [x] Latest Java test run: 16 tests passed with no failures or skips,
  using the isolated SQLite copy and per-test temporary copies for writes.
- [x] Browser-checked Java health, catalogue, product details, existing-hash
  login, registration, sign out, protected dashboard redirect, saved-design
  list, and opening a legacy saved layout.
- [x] Java production package built successfully with
  `mvn -Pproduction package -DskipTests`; tests were run separately.
- [ ] Java room editor, Three.js/model viewer, AR, and cutover are incomplete;
  do not treat this migration as feature-parity complete.
