// Native global fetch in Node 20+

const BASE_URL = `${process.env.API_BASE_URL || 'http://localhost:5000'}/api`;

async function runTests() {
  console.log('--- STARTING AR INTERIOR DESIGNER BACKEND TESTS ---');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`PASS: ${message}`);
      passed++;
    } else {
      console.error(`FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Health check
    const healthRes = await fetch(`${BASE_URL}/health`);
    const healthJson = await healthRes.json();
    assert(healthRes.status === 200 && healthJson.status === 'healthy', 'Health check endpoint returns healthy status');

    const corsRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert(
      corsRes.status === 204 &&
      corsRes.headers.get('access-control-allow-origin') === 'http://127.0.0.1:5173',
      'Auth preflight allows the 127.0.0.1 frontend origin'
    );

    // 2. User Registration
    const testEmail = `tester-${Date.now()}@scandi.com`;
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Henrik Designer',
        email: testEmail,
        password: 'securePassword123',
      }),
    });
    const regJson = await regRes.json();
    assert(regRes.status === 201 && regJson.success && regJson.token, 'User registration creates new user with JWT token');

    const user1Token = regJson.token;
    const user1Id = regJson.user.id;

    // 3. Duplicate Email Validation
    const dupRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Another Henrik',
        email: testEmail,
        password: 'securePassword123',
      }),
    });
    assert(dupRes.status === 409, 'Duplicate email registration correctly rejected with 409 Conflict');

    // 4. User Login with valid credentials
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'securePassword123',
      }),
    });
    const loginJson = await loginRes.json();
    assert(loginRes.status === 200 && loginJson.success && loginJson.token, 'User login succeeds and returns valid JWT token');

    // 5. User Login with invalid password
    const badLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'wrongPassword!',
      }),
    });
    assert(badLoginRes.status === 401, 'User login with invalid password correctly rejected with 401 Unauthorized');

    // 6. Authenticated User Profile
    const meRes = await fetch(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const meJson = await meRes.json();
    assert(meRes.status === 200 && meJson.user.email === testEmail, 'GET /api/auth/me returns authenticated user profile');

    // 7. Furniture catalogue fetching
    const furnRes = await fetch(`${BASE_URL}/furniture`);
    const furnJson = await furnRes.json();
    assert(furnRes.status === 200 && furnJson.count === 18, `GET /api/furniture returns all 18 seeded furniture pieces (got ${furnJson.count})`);
    assert(
      furnJson.data.every((item) => item.modelUrl === null || /\.(?:glb|gltf)(?:$|[?#])/i.test(item.modelUrl)),
      'Furniture APIs expose only GLB/GLTF model URLs, never category preview labels'
    );
    const mappedChair = furnJson.data.find((item) => item.id === 'chair-stockholm-lounge');
    assert(
      mappedChair?.modelUrl === '/models/chairs/stockholm-lounge/modern_arm_chair_01_1k.gltf',
      'Furniture API resolves the licensed chair model from the manifest'
    );
    const mappedSofa = furnJson.data.find((item) => item.id === 'sofa-oslo-boucle');
    assert(
      mappedSofa?.modelUrl === '/models/sofas/oslo-boucle/Sofa_01_1k.gltf',
      'Furniture API resolves the newly integrated sofa model from the manifest'
    );

    // 8. Furniture category filtering
    const sofasRes = await fetch(`${BASE_URL}/furniture?category=sofas`);
    const sofasJson = await sofasRes.json();
    assert(sofasRes.status === 200 && sofasJson.count === 4, `GET /api/furniture?category=sofas filters correctly (got ${sofasJson.count})`);

    const taxonomyRes = await fetch(`${BASE_URL}/furniture?category=living-sofas`);
    const taxonomyJson = await taxonomyRes.json();
    assert(
      taxonomyRes.status === 200 &&
      taxonomyJson.count === 4 &&
      taxonomyJson.data.every((item) => item.subcategoryId === 'living-sofas'),
      'GET /api/furniture?category=living-sofas filters by the universal catalogue taxonomy'
    );

    // 9. Furniture search
    const searchRes = await fetch(`${BASE_URL}/furniture?search=travertine`);
    const searchJson = await searchRes.json();
    assert(searchRes.status === 200 && searchJson.count >= 1, `GET /api/furniture?search=travertine finds matching pieces (got ${searchJson.count})`);

    // 10. Single furniture by ID
    const singleFurnRes = await fetch(`${BASE_URL}/furniture/table-malmo-nesting`);
    const singleFurnJson = await singleFurnRes.json();
    assert(
      singleFurnRes.status === 200 &&
      singleFurnJson.data.id === 'table-malmo-nesting' &&
      singleFurnJson.data.modelType === 'table' &&
      singleFurnJson.data.modelUrl === null,
      'GET /api/furniture/:id distinguishes preview type from missing model asset'
    );
    const singleLampRes = await fetch(`${BASE_URL}/furniture/decor-lumina-floor-lamp`);
    const singleLampJson = await singleLampRes.json();
    assert(
      singleLampRes.status === 200 &&
      singleLampJson.data.id === 'decor-lumina-floor-lamp' &&
      singleLampJson.data.modelUrl === null,
      'GET /api/furniture/:id keeps the unavailable floor lamp unmapped'
    );

    // 11. Create new Room Design
    const createDesignRes = await fetch(`${BASE_URL}/designs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        designName: 'Nordic Forest Minimal Living Room',
        roomType: 'Living Room',
        roomDimensions: { width: 5.2, length: 4.6, unit: 'm' },
        roomSettings: {
          wallColor: '#D8D1C6',
          floorMaterial: 'stone',
          wallTexture: 'tile',
          environment: 'night',
          lighting: { intensity: 0.6, temperature: 'cool' },
          snapEnabled: false,
          gridSize: 0.2,
          openings: [{ id: 'window-north', type: 'window', wall: 'north', width: 1.2, height: 1.1, sill: 0.8, offset: 0.4 }],
        },
        comparisonSnapshots: {
          original: {
            placedItems: [{ instanceId: 'original-item', furnitureId: 'chair-stockholm-lounge' }],
            roomDimensions: { width: 5.2, length: 4.6 },
            roomSettings: { floorMaterial: 'oak' },
            capturedAt: '2025-01-01T00:00:00.000Z',
          },
          redesign: null,
        },
        furnitureItems: [
          {
            instanceId: 'inst-1',
            furnitureId: 'sofa-oslo-boucle',
            name: 'Oslo Modular Bouclé Sofa',
            modelUrl: '/models/sofas/oslo-boucle/Sofa_01_1k.gltf',
            x: 220,
            y: 180,
            pos3D: { x: -0.5, y: 0.75, z: -0.8, ry: 0.4 },
            elevation: 0.75,
            surfaceAttachment: { targetInstanceId: 'inst-table', surfaceType: 'TABLETOP' },
            materialSlot: 'Fabric',
            rotation: 0,
            scale: 1,
            colorHex: '#879078',
            colorName: 'Muted Olive',
          },
          {
            instanceId: 'inst-2',
            furnitureId: 'table-copenhagen-coffee',
            name: 'Copenhagen Travertine Coffee Table',
            x: 240,
            y: 260,
            rotation: 0,
            scale: 1,
            colorHex: '#E8E1D5',
            colorName: 'Natural Beige Travertine',
          }
        ],
        thumbnail: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=400&q=80',
      }),
    });
    const createDesignJson = await createDesignRes.json();
    assert(createDesignRes.status === 201 && createDesignJson.data.id, 'POST /api/designs saves new room design for authenticated user');
    assert(
      createDesignJson.data.roomDimensions?.width === 5.2 &&
      createDesignJson.data.placedItems[0].pos3D?.z === -0.8 &&
      createDesignJson.data.placedItems[0].pos3D?.y === 0.75 &&
      createDesignJson.data.placedItems[0].elevation === 0.75 &&
      createDesignJson.data.placedItems[0].surfaceAttachment?.targetInstanceId === 'inst-table' &&
      createDesignJson.data.placedItems[0].materialSlot === 'Fabric' &&
      createDesignJson.data.roomSettings?.floorMaterial === 'stone' &&
      createDesignJson.data.comparisonSnapshots?.original?.placedItems?.[0]?.instanceId === 'original-item' &&
      createDesignJson.data.placedItems[0].modelUrl === '/models/sofas/oslo-boucle/Sofa_01_1k.gltf',
      'Saved design preserves transforms, surface attachment, material slot, room settings, snapshots, and model URL'
    );
    const createdDesignId = createDesignJson.data.id;

    // 12. Fetch User's Saved Designs
    const getDesignsRes = await fetch(`${BASE_URL}/designs`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const getDesignsJson = await getDesignsRes.json();
    assert(getDesignsRes.status === 200 && getDesignsJson.count >= 1, `GET /api/designs returns user's saved designs (got ${getDesignsJson.count})`);

    // 13. Update Room Design
    const updateDesignRes = await fetch(`${BASE_URL}/designs/${createdDesignId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        designName: 'Nordic Forest Minimal Living Room (Updated)',
        roomType: 'Living Room',
        roomDimensions: { width: 5.2, length: 4.6, unit: 'm' },
        roomSettings: { wallColor: '#D8D1C6', floorMaterial: 'stone', environment: 'night' },
        comparisonSnapshots: {
          original: { placedItems: [{ instanceId: 'original-item' }], roomDimensions: { width: 5.2, length: 4.6 } },
          redesign: { placedItems: [{ instanceId: 'redesign-item' }], roomDimensions: { width: 5.2, length: 4.6 } },
        },
        furnitureItems: [
          {
            instanceId: 'inst-1',
            furnitureId: 'sofa-oslo-boucle',
            name: 'Oslo Modular Bouclé Sofa',
            modelUrl: '/models/sofas/oslo-boucle/Sofa_01_1k.gltf',
            x: 250,
            y: 200,
            pos3D: { x: 1.2, y: 0.9, z: 0.6, ry: Math.PI / 4 },
            elevation: 0.9,
            surfaceAttachment: { targetInstanceId: 'inst-table', surfaceType: 'TABLETOP' },
            materialSlot: 'Wood',
            rotation: 45,
            scale: 1.1,
            colorHex: '#879078',
            colorName: 'Muted Olive',
          }
        ],
      }),
    });
    const updateDesignJson = await updateDesignRes.json();
    assert(updateDesignRes.status === 200 && updateDesignJson.data.designName.includes('Updated'), 'PUT /api/designs/:id updates furniture placements and room name');

    // 14. Fetch single Design by ID
    const getSingleRes = await fetch(`${BASE_URL}/designs/${createdDesignId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const getSingleJson = await getSingleRes.json();
    assert(
      getSingleRes.status === 200 &&
      getSingleJson.data.id === createdDesignId &&
      getSingleJson.data.roomDimensions?.length === 4.6 &&
      getSingleJson.data.placedItems[0].pos3D?.x === 1.2 &&
      getSingleJson.data.placedItems[0].pos3D?.y === 0.9 &&
      getSingleJson.data.placedItems[0].modelUrl === '/models/sofas/oslo-boucle/Sofa_01_1k.gltf' &&
      getSingleJson.data.placedItems[0].scale === 1.1 &&
      getSingleJson.data.placedItems[0].colorHex === '#879078' &&
      getSingleJson.data.placedItems[0].surfaceAttachment?.surfaceType === 'TABLETOP' &&
      getSingleJson.data.placedItems[0].materialSlot === 'Wood' &&
      getSingleJson.data.roomSettings?.environment === 'night' &&
      getSingleJson.data.comparisonSnapshots?.redesign?.placedItems?.[0]?.instanceId === 'redesign-item',
      'GET /api/designs/:id restores transforms, surface attachment, material, room settings, and snapshots'
    );

    // 15. Security & Ownership check: User 2 cannot access or mutate User 1's design
    const regUser2 = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Intruder User',
        email: `intruder-${Date.now()}@scandi.com`,
        password: 'securePassword123',
      }),
    });
    const user2Json = await regUser2.json();
    const user2Token = user2Json.token;

    const unauthorizedGet = await fetch(`${BASE_URL}/designs/${createdDesignId}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert(unauthorizedGet.status === 403, 'Security: Another user is blocked with 403 Forbidden when trying to view User 1 design');

    const unauthorizedDelete = await fetch(`${BASE_URL}/designs/${createdDesignId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert(unauthorizedDelete.status === 403, 'Security: Another user is blocked with 403 Forbidden when trying to delete User 1 design');

    // 16. Delete Room Design by owner
    const deleteRes = await fetch(`${BASE_URL}/designs/${createdDesignId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert(deleteRes.status === 200, 'DELETE /api/designs/:id deletes design successfully');

    // 17. Verify deletion
    const verifyDelRes = await fetch(`${BASE_URL}/designs/${createdDesignId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert(verifyDelRes.status === 404, 'GET /api/designs/:id returns 404 after deletion');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  console.log(`\n--- TEST SUMMARY ---`);
  console.log(`Total Passed: ${passed}`);
  console.log(`Total Failed: ${failed}`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL BACKEND API TESTS PASSED SUCCESSFULLY!');
  }
}

runTests();
