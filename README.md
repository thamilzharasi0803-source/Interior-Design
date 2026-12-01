# AR Interior Designer

A Scandinavian-inspired furniture catalogue and room-planning web app. Users
can create accounts, browse furniture, inspect catalogue previews, arrange a
room in 2D or 3D, and save layouts. Real device AR is offered for individual
furniture only when a valid GLB/GLTF asset and a compatible device/browser are
available.

## Parallel Java/Vaadin migration (in progress)

The original React/Vite + Express application remains intact. A separate Java
21, Spring Boot, and Vaadin application is being developed in `java-app/`;
it is not a replacement and is not yet at feature parity. It currently has a
Vaadin shell, health endpoint, login/registration, existing-catalogue
filtering and details, dashboard, saved-design listing/ownership CRUD
services, and a version-aware saved-layout JSON codec. The interactive room
editor, 2D/3D interoperability, model viewer, AR, and cutover are not yet
implemented in the Java app.

The Java application reads the existing SQLite schema without creating tables,
seeding rows, or migrating data. **Never point it at the original database.**
Use a separate copied database for local runs and tests. Create a safe copy
from the project root using SQLite's online backup API (the source is read-only
to this operation):

```powershell
New-Item -ItemType Directory -Force java-app\data
@'
import sqlite3
source = sqlite3.connect(r"backend\prisma\dev.db")
destination = sqlite3.connect(r"java-app\data\java-test.db")
source.backup(destination)
destination.close()
source.close()
'@ | python -
```

With JDK 21 and Maven installed, run the Java app from `java-app` against that
copy:

```powershell
Set-Location java-app
$env:AR_DESIGNER_DB_PATH = (Resolve-Path .\data\java-test.db).Path
$env:SERVER_PORT = '8081'
mvn spring-boot:run
```

Open `http://127.0.0.1:8081`. The Java app's default port is 8080; set
`SERVER_PORT` if another application is already using it. Registration and
design changes in the Java app affect only the database copy.

Run the Java tests with the same isolated database configured:

```powershell
$env:AR_DESIGNER_DB_PATH = (Resolve-Path .\data\java-test.db).Path
mvn test
```

The current Java test suite exercises schema compatibility, seeded bcrypt
login, registration validation, catalogue metadata, saved-design ownership
and CRUD services, and legacy/version-2/version-3 layout JSON handling. Tests
that write design rows work on temporary copies. See
[JAVA_MIGRATION_PLAN.md](./JAVA_MIGRATION_PLAN.md) and
[JAVA_FEATURE_PARITY.md](./JAVA_FEATURE_PARITY.md) for staged progress and
known gaps.

## Current capabilities

- React 18, Vite, Tailwind CSS, and React Router frontend.
- Express API with JWT authentication and bcrypt password hashing.
- Prisma with SQLite persistence for users, furniture, and saved designs.
- A 2D canvas and Three.js 3D room planner with room presets, layout transforms,
  snapping, collision warnings, room customization, and history. The 3D room
  labels any category-based placeholder as illustrative.
- Google `<model-viewer>` for model-backed 3D viewing and device-supported
  WebXR, Android Scene Viewer, or Apple Quick Look AR.
- Existing ivory, beige, charcoal, and muted-olive design palette.

The catalogue has 18 furniture records. Sixteen currently use genuine,
downloaded Poly Haven CC0 GLTF assets as **category-level reference models**,
not exact representations of their catalogue products. Several are vintage
assets whose style differs from the product descriptions. Their model names,
creators, license, and source pages are credited in
[public/models/ASSET_CREDITS.md](public/models/ASSET_CREDITS.md). The product
and room designer label these as reference assets. The Malmö nesting-table set
and Lumina floor lamp remain unmapped because no candidate files could be
verified for inclusion; the product viewer reports this and the 3D room uses
labelled illustrative geometry only to preserve placement editing. Sketchfab
metadata lists possible CC BY 4.0 references for both items, but its download
endpoint returned HTTP 401 without authentication, so no asset files or
dependencies could be verified or included. Details and links are in
[public/models/ASSET_CREDITS.md](public/models/ASSET_CREDITS.md).
AR is offered only after a real model loads and the device/browser reports
support. The room designer does not provide room-wide AR.

## Project layout

```text
src/
  components/
    designer/       2D canvas, 3D room, catalogue sidebar, property panel
    furniture/      furniture cards, model-viewer and AR
  context/          authentication and room-design state
  data/             furniture catalogue, model manifest, and sample layouts
  pages/            routes and application screens
  services/         frontend API client
public/models/
  sofas/ chairs/ tables/ beds/ cupboards/ decorations/
  ASSET_CREDITS.md
backend/
  controllers/      authentication, furniture, and design endpoints
  middleware/       bearer-token authentication
  prisma/           SQLite schema, database, and seed script
  routes/           Express API routes
  test/             API integration test
```

## Requirements

- Node.js 20 or later (the API test uses Node's built-in `fetch`).
- npm.

Dependencies are already listed in the root and `backend` package manifests.
Install them with `npm install` in each directory if needed.

## Run the application

### 1. Configure the backend

In `backend`, copy `.env.example` to `.env` if no `.env` exists. Set a private,
random `JWT_SECRET`, the local SQLite URL, and the frontend CORS origin:

```dotenv
PORT=5000
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:5173,http://127.0.0.1:5173"
```

Do not use the example secret for a deployed application.

### 2. Prepare SQLite / Prisma

From `backend`:

```powershell
npx prisma generate
npx prisma db push
```

The default SQLite file is `backend/prisma/dev.db` (Prisma resolves the URL
relative to the schema). These commands preserve the existing schema and
database records.

**Do not run `npm run prisma:seed` against a database you need to keep.** The
seed script deletes all users, designs, and furniture before recreating the
demo records. Use it only with a new/disposable database.

### 3. Start the API

In a terminal from `backend`:

```powershell
npm start
```

The API listens on `http://localhost:5000`; health check:
`http://localhost:5000/api/health`.

### 4. Start the frontend

In another terminal from the project root:

```powershell
npm run dev
```

Open `http://127.0.0.1:5173` (or `http://localhost:5173`). The frontend API
defaults to `http://127.0.0.1:5000/api`; to use another API origin, set
`VITE_API_URL` (including `/api`) before starting Vite. The backend CORS
allowlist includes both local frontend origins by default.

## Authentication and demo data

- Register at `/register` or sign in at `/login`.
- The seed script creates a demo account (`astrid.dahl@scandinaviandesign.com`,
  password `scandipassword123`) and sample furniture/design records. These
  credentials exist only if that seed data is present.
- Guest mode is local-only; guest-created designs are not saved to the
  authenticated user's backend account.

## Room designer

1. Open **Room Designer**, choose **2D Plan** or **3D Room**, and add items from
   the catalogue. Existing 18 products keep their real GLB/GLTF disclosure;
   missing models use clearly labelled illustrative geometry in the 3D room.
2. Drag items to compatible tabletops, shelves, desks, cabinets, walls, or the
   floor. Snapping can be disabled. Grid, wall, corner, and surface snapping
   plus room-boundary/collision warnings are available; warnings do not prevent
   editing.
3. Use Ctrl/Cmd-click to multi-select in either view, then drag a selected item
   to move the group. The property panel supports finish color, rotation,
   scale, elevation, duplicate, copy/paste, delete, and reset transformations.
   Named material slots are exposed only after a real model loads in 3D; the
   app does not invent fabric or wood variants that an asset does not contain.
4. Open **Room Settings** for room presets and dimensions, wall color/texture,
   floor material, lighting/day-night, snapping, and supported door/window
   openings. Save original/redesign snapshots to compare those layouts.
5. The budget summary counts placed furniture and reports category subtotals.
   Undo/redo, 2D/3D selection, positions, rotation, elevation, and scale share
   the same design state.
6. Save and reopen through **My Designs**. Saved layouts include furniture
   IDs, 2D/3D positions, rotation, scale, elevation, surface attachment, color,
   material slot, room dimensions/settings, and comparison snapshots. Older
   version-2 envelopes and legacy item-array layouts remain readable.

The universal catalogue taxonomy includes all requested room/category filters,
but inventory remains the existing 18 products. Most new categories therefore
show zero products until real catalogue data is supplied. No fake product or
3D model records are generated.

The existing Prisma schema is retained. Layouts are serialized in the existing
`Design.furnitureItems` text column using a versioned JSON envelope; legacy
JSON arrays are still read.

## Adding real furniture models

The complete furniture-ID mapping is in `src/data/modelManifest.js`. Sixteen Poly Haven 1K GLTF models are mapped to their closest catalogue
categories as reference assets. They are not the exact listed products, and
several have a vintage style; the UI discloses that distinction.
`table-malmo-nesting` and `decor-lumina-floor-lamp` remain unmapped because
candidate downloads could not be verified. See
`public/models/ASSET_CREDITS.md` for source pages, creators, and license details.
Do not treat procedural placeholders or model-type labels such as `sofa` as
model files.

GLTF assets can reference separate `.bin` buffers and texture images. Keep all
dependencies in the same model subfolder with their relative paths intact.
Set the furniture ID's `assetPath` to the main `.gltf` file. The model
manifest test checks both the mapped model file and its local dependencies.
If using the SQLite-backed catalogue, the nullable `modelUrl` field may also
contain a real path; the manifest takes precedence and invalid legacy values
such as `sofa` are rejected by the API and frontend. Verify each new asset in
the product viewer and room designer. AR remains disabled until a model loads
successfully and `<model-viewer>` reports device support.

The catalogue's `modelType` is only a preview category, not a model URL.
Optional platform-specific assets are not currently stored in the Prisma
schema; `<model-viewer>` can use the GLB/GLTF for its supported Quick Look flow.

## Launching AR and compatibility

The product viewer uses Google's `<model-viewer>` component for actual
GLB/GLTF files, with camera rotation, zoom, reset, and loading progress. The
**VIEW IN YOUR ROOM** control appears only after the model loads and
`canActivateAR` is true. `<model-viewer>` selects WebXR, Android Scene Viewer,
or Apple Quick Look modes where the device/browser supports them. Invalid
files show a load error and cannot launch AR; unsupported devices retain
standard 3D viewing with an availability message.

Real AR can require a compatible mobile device and browser, camera permission,
HTTPS (especially for WebXR), a reachable valid model file, and suitable GLB
content. A desktop browser or unsupported phone is not represented as AR
capable. A QR-code or camera-placement simulation is not used.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | API health |
| `POST` | `/api/auth/register` | Register a user |
| `POST` | `/api/auth/login` | Sign in and receive a JWT |
| `GET` | `/api/auth/me` | Get the authenticated user |
| `GET` | `/api/furniture` | Browse/filter furniture |
| `GET` | `/api/furniture/:id` | Get furniture details |
| `POST` | `/api/designs` | Save a design (JWT required) |
| `GET` | `/api/designs` | List the signed-in user's designs |
| `GET` | `/api/designs/:id` | Read an owned design |
| `PUT` | `/api/designs/:id` | Update an owned design |
| `DELETE` | `/api/designs/:id` | Delete an owned design |

Design read/update/delete controllers enforce user ownership.

## Validation

Build the frontend from the project root:

```powershell
npm run build
```

Run the focused Phase 4 tests, including model manifest and model path checks:

```powershell
node --test src/data/furnitureMetadata.test.js src/services/roomCoordinates.test.js src/services/placement.test.js src/services/designBudget.test.js src/data/modelManifest.test.js
```

The API integration test requires a running backend and a seeded database with
furniture records. It creates test accounts and designs, so run it only against
a disposable test database:

In one PowerShell terminal from `backend`, create and seed a uniquely named
database, then start the API on a separate port:

```powershell
$testDbName = 'api-test-' + [guid]::NewGuid().ToString('N') + '.db'
$env:DATABASE_URL = "file:./$testDbName"
npx prisma db push
node prisma/seed.js
$env:PORT = '5001'
$env:JWT_SECRET = 'local-api-test-only'
npm start
```

In another PowerShell terminal from `backend`, run the test:

```powershell
$env:API_BASE_URL = 'http://localhost:5001'
npm run test:api
```

There is no configured frontend lint script. `npm run build` currently
succeeds with Vite's advisory warning that the Three.js and app JavaScript
chunks exceed 500 kB after minification.

Latest Phase 4 validation: the focused catalogue, coordinate, placement,
budget, and model-manifest tests passed (17 tests); the backend API suite
passed (25 checks) against a disposable SQLite database; and `npm run build`
passed with Vite's large-chunk advisory. Browser checks exercised room
appearance, openings, day/night, snapshots, multi-select/group movement,
copy/paste, duplicate/delete, budget updates, undo/redo, and populated
category filtering against the running legacy API. The frontend hydrates
taxonomy metadata from its existing catalogue data when an API response omits
Phase 4 fields. No existing database was used for API tests. All 16 mapped
GLTFs remain category-level reference assets and two products remain unmapped.
Physical-device AR has not been tested.
The two unverified candidates could not be tested in either viewer because
their files were not accessible; both IDs remain unmapped.

Final quality audit:

- Live browser checks passed for landing, catalogue, furniture details,
  registration, login, sign-out, protected routes, and My Designs.
- Live 3D room checks passed for add, move, rotate, scale, recolor, remove,
  preset selection, save, reopen, duplicate, and delete.
- Live 390 x 844 responsive checks showed no horizontal overflow.
- The 16 mapped GLTF URLs returned HTTP 200 on the Vite server. The two
  unmapped IDs displayed clear missing-model and disabled-AR states.
- Desktop Chrome reported no available AR mode and showed the standard 3D
  fallback. Android, iOS, WebXR, and Quick Look launches require device testing.
- Browser console showed only framework/model-viewer warnings and external
  Unsplash image-origin warnings in this environment; no application JavaScript
  route errors were observed.

## Known limitations

- The 16 included models are reference assets, not exact catalogue-product
  meshes; several have visibly different vintage styling. Two catalogue items
  still have no verified model file. Sketchfab lists candidates, but its
  download API requires authentication.
- Successful asset downloads and GLTF dependency integrity are verified by
  the model manifest test; real-device AR launch has not been tested.
- Full-room AR, screenshot/thumbnail capture, and image export are not
  implemented. Before/after layout snapshots and comparison viewing do not
  capture images.
- Furniture/catalogue imagery uses remote image URLs and therefore needs an
  internet connection.
- Device AR behavior cannot be validated from a desktop development browser.
