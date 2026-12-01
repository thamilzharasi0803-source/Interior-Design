# Java Vaadin Migration Plan

## Goal and boundaries

Build a separate Java 21, Spring Boot, and Vaadin application that reaches
feature parity with the existing AR Interior Designer before any cutover.
Keep the current React/Vite and Express/Prisma application, its database, model
assets, and runtime commands intact throughout development. Do not remove the
original application without explicit approval after the Java version has been
tested.

Vaadin UI and application behavior will be authored in Java. Browsers still
render web standards, and the existing Three.js/WebGL and `<model-viewer>` AR
features require client-side JavaScript interoperability; retain and test those
browser integrations rather than claiming that WebGL or WebXR is implemented
in pure Java.

## Existing architecture inspected

- Frontend: React 18, Vite, React Router, Tailwind, and Three.js.
- Backend: Node.js/Express routes for `/api/auth`, `/api/furniture`, and
  authenticated `/api/designs`.
- Persistence: Prisma with SQLite tables `users`, `furniture`, and `designs`.
  The design table stores placed furniture and versioned room settings as JSON
  text in its existing `furnitureItems` column.
- Authentication: normalized email, bcrypt password hashes, JWT bearer
  tokens, and per-design ownership checks.
- Model assets: local GLB/GLTF files with a manifest, plus category-level
  reference assets and two unmapped products. Single-item AR is gated on a
  valid loaded model and browser/device capability.
- Current studio: 2D/3D placement, snapping, advisory collision warnings,
  room presets and appearance settings, design history, multi-select, budget,
  and original/redesign state snapshots.

## Data safety rules

1. Make a consistent SQLite online backup of the current database before
   migration work that touches data. Record its hash and verify SQLite
   integrity plus the existing table row counts.
2. Never run schema creation, migration, seed, or Java test writes against the
   original database.
3. Use a separate SQLite copy for all Java development and integration tests.
   Configure Hibernate with schema generation disabled (`ddl-auto=none`).
4. Preserve table/column names, existing IDs, timestamps, bcrypt hashes, saved
   JSON layouts, furniture rows, and model paths. Do not reseed or transform
   the original data.
5. Keep the existing application and database unchanged until feature-parity
   tests pass and the user explicitly approves cutover.

## Migration stages

| Stage | Work | Exit criteria |
|---|---|---|
| 0. Baseline and safety | Record current routes, data schema, catalogue/model inventory, and feature behavior; create and hash-verify a database backup; make an isolated test database. | Backup matches source; original app and DB remain untouched; baseline checklist is recorded. |
| 1. Java foundation | Install/use JDK 21 and Maven; create `java-app/` with Spring Boot, Vaadin, SQLite JDBC, validation, security/password, and test dependencies. Keep a distinct port and isolated test DB configuration. | Clean Maven build, health endpoint, Vaadin shell loads; no writes to the original DB. |
| 2. Persistence compatibility | Implement Java entities/records, repositories, and JSON layout codecs against the exact Prisma schema; use only the test DB. Add compatibility tests for bcrypt hashes and old array/version-2/version-3 layouts. | Existing test-copy records can be read and saved/reopened without data loss or schema changes. |
| 3. Authentication and catalogue | Implement registration, login/session security, current-user lookup, furniture list/search/category/sorting/price filters, and details using the copied DB. | Auth and catalogue tests pass; existing password hashes authenticate; ownership/security checks pass. |
| 4. Core website pages | Implement landing, registration, login, catalogue, furniture details, dashboard, saved designs, navigation, empty/loading/error states, and the existing responsive Scandinavian theme. | Route/UI tests and browser checks pass against the same test data. |
| 5. Design persistence and room tools | Implement create/read/update/delete and ownership; preserve v3 JSON plus v2/array readers. Port room presets/settings, 2D coordinate rules, selection/history, group operations, budget, snapshots, and persistence UI. | Save/reopen round-trip tests preserve all fields and existing layout formats. |
| 6. 2D/3D and AR interoperability | Port 2D plan interactions and integrate existing model assets through a narrowly scoped Vaadin JavaScript component. Maintain Three.js placement/material handling and `<model-viewer>` device AR capability checks. | Desktop browser checks cover placement, movement, transforms, warnings, and model load/fallback. Device AR is marked verified only after compatible physical-device tests. |
| 7. Parity and cutover readiness | Run Maven unit/integration tests, frontend/browser checks, API contract tests, responsive checks, and compare features against the checklist. Document limitations and launch steps. | Every item is tested or explicitly incomplete; original app still works; user approval required before cutover. |

## Operational conventions

- New Java project location: `java-app/`.
- Development port: `8080`, separate from the existing frontend/API ports.
- Java development datasource: a dedicated copied test database, never the
  original SQLite file.
- Do not add destructive database scripts or automatic schema changes.
- Keep original 3D assets in `public/models/`; reference them without moving
  or replacing them.
- Track actual results in [JAVA_FEATURE_PARITY.md](./JAVA_FEATURE_PARITY.md);
  do not mark a feature complete based only on compilation.

## Current progress

- [x] Existing Prisma schema and auth/design/furniture controllers inspected.
- [x] Migration architecture and data-safety stages defined.
- [x] Feature parity checklist created.
- [x] Consistent SQLite online backup created and integrity-checked; verified
  5 users, 18 furniture rows, and 4 saved designs. Backup SHA-256 recorded in
  the session output; original database was not modified.
- [x] JDK 21.0.13.1 and Maven 3.10.2 installed and available.
- [x] Separate Java test-database copy created and verified; Java tests and
  app startup use this copy, not the original database.
- [x] Spring Boot 3.5.16 + Vaadin 24.8.17 app starts on port 8081 and
  `/api/health` returns HTTP 200.
- [x] Java auth, read-only schema validation, furniture catalogue/details,
  dashboard, saved-design services/pages, and legacy/versioned layout codec
  implemented and tested.
- [x] Current Java test suite: 16 passing tests, no failures or skips.
- [x] Vaadin production package built successfully; tests were run separately.
- [ ] Full room editor, Three.js/model/AR interoperability,
  responsive/browser parity, and final cutover readiness remain incomplete.

Vaadin 24.8.17 is the selected version because the attempted 24.10 line
required a license validation that could not be completed in this environment.
The Java preview remains an independent, incomplete application; do not
repoint it to the original database or remove the existing React/Node app.
