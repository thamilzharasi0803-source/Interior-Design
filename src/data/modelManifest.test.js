import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { FURNITURE_DATA } from './furnitureData.js';
import { getModelAssetUrl, isModelAssetUrl, MODEL_MANIFEST } from './modelManifest.js';

test('every catalogue item has an explicit manifest entry', () => {
  assert.equal(Object.keys(MODEL_MANIFEST).length, FURNITURE_DATA.length);
  for (const furniture of FURNITURE_DATA) {
    assert.ok(MODEL_MANIFEST[furniture.id], `Missing manifest entry for ${furniture.id}`);
  }
});

test('preserves the original five mappings and leaves only unavailable models unmapped', () => {
  const originalPaths = {
    'chair-stockholm-lounge': '/models/chairs/stockholm-lounge/modern_arm_chair_01_1k.gltf',
    'chair-fjord-armchair': '/models/chairs/fjord-armchair/mid_century_lounge_chair_1k.gltf',
    'table-copenhagen-coffee': '/models/tables/copenhagen-coffee/modern_coffee_table_01_1k.gltf',
    'cupboard-aarhus-sideboard': '/models/cupboards/aarhus-sideboard/modern_wooden_cabinet_1k.gltf',
    'decor-lund-ceramic-vessel': '/models/decorations/lund-ceramic-vessel/ceramic_vase_01_1k.gltf',
  };
  for (const [furnitureId, assetPath] of Object.entries(originalPaths)) {
    assert.equal(MODEL_MANIFEST[furnitureId].assetPath, assetPath);
  }

  const unmappedIds = Object.entries(MODEL_MANIFEST)
    .filter(([, entry]) => entry.assetPath === null)
    .map(([furnitureId]) => furnitureId)
    .sort();
  assert.deepEqual(unmappedIds, ['decor-lumina-floor-lamp', 'table-malmo-nesting']);
});

test('model resolver rejects category labels and unsupported file types', () => {
  assert.equal(getModelAssetUrl({ id: 'table-malmo-nesting', modelUrl: 'table' }), null);
  assert.equal(getModelAssetUrl({ id: 'table-malmo-nesting', modelUrl: '/models/table.osm' }), null);
  assert.equal(isModelAssetUrl('javascript:alert.glb'), false);
  assert.equal(isModelAssetUrl('/models/sofa.glb?rev=2'), true);
  assert.equal(
    getModelAssetUrl({ id: 'table-malmo-nesting', modelUrl: '/models/tables/custom-table.glb' }),
    '/models/tables/custom-table.glb'
  );
});

test('every declared manifest asset exists under public/models', () => {
  const modelsRoot = resolve(process.cwd(), 'public', 'models');
  for (const [furnitureId, entry] of Object.entries(MODEL_MANIFEST)) {
    if (entry.assetPath === null) continue;
    assert.ok(isModelAssetUrl(entry.assetPath), `Invalid model path for ${furnitureId}`);
    const assetFile = resolve(modelsRoot, entry.assetPath.replace(/^\/?models\//, ''));
    assert.ok(existsSync(assetFile), `Missing asset file for ${furnitureId}: ${entry.assetPath}`);
    assert.ok(entry.assetName, `Missing model name for ${furnitureId}`);
    assert.ok(entry.creator, `Missing model creator for ${furnitureId}`);
    assert.ok(entry.sourceUrl, `Missing source URL for ${furnitureId}`);
    assert.equal(entry.license, 'CC0 1.0', `Missing CC0 license for ${furnitureId}`);
    assert.equal(entry.referenceOnly, true, `Reference-model notice missing for ${furnitureId}`);

    if (entry.assetPath.endsWith('.gltf')) {
      const gltf = JSON.parse(readFileSync(assetFile, 'utf8'));
      assert.equal(gltf.asset?.version, '2.0', `Invalid glTF version for ${furnitureId}`);
      const dependencies = [
        ...(gltf.buffers || []).map((buffer) => buffer.uri),
        ...(gltf.images || []).map((image) => image.uri),
      ].filter((uri) => uri && !/^(?:data:|https?:)/i.test(uri));
      for (const uri of dependencies) {
        const dependencyPath = resolve(dirname(assetFile), decodeURIComponent(uri));
        assert.ok(existsSync(dependencyPath), `Missing dependency for ${furnitureId}: ${uri}`);
      }
    }
  }
});
