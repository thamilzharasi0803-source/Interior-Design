import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getModelAssetUrl } from '../data/modelManifest.js';

const sharedLoader = new GLTFLoader();
const gltfSceneCache = new Map();

/**
 * Deduplicate placed items by instanceId while preserving order.
 */
export function dedupePlacedItems(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const map = new Map();
  for (const item of items) {
    if (item?.instanceId) {
      map.set(item.instanceId, item);
    }
  }
  return Array.from(map.values());
}

/**
 * Dispose geometries, materials, and textures on a Three.js object subtree.
 */
export function disposeThreeObject(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (!child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((mat) => {
      for (const key of Object.keys(mat)) {
        const val = mat[key];
        if (val && typeof val === 'object' && typeof val.dispose === 'function' && val.isTexture) {
          val.dispose();
        }
      }
      mat.dispose?.();
    });
  });
}

/**
 * Toggle selection highlight on a furniture group.
 */
export function setHighlight(obj, on) {
  if (!obj) return;
  obj.traverse((c) => {
    if (!c.isMesh || !c.material) return;
    const mats = Array.isArray(c.material) ? c.material : [c.material];
    mats.forEach((m) => {
      if (m.emissive) m.emissive.set(on ? 0x667755 : 0x000000);
      if ('emissiveIntensity' in m) m.emissiveIntensity = on ? 0.4 : 0;
    });
  });
}

/**
 * Build lightweight illustrative fallback geometry for unmapped/failed models.
 */
export function buildPlaceholder(furniture) {
  const group = new THREE.Group();
  const hex = parseInt((furniture.colorHex || '#D7CEC2').replace('#', ''), 16);
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a7356, roughness: 0.75 });
  const type = furniture.modelType || furniture.category?.replace('s', '') || 'sofa';

  if (type === 'sofa' || type === 'rounded-rect') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 0.75), mat);
    seat.position.y = 0.25;
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.2), mat);
    back.position.set(0, 0.65, -0.27);
    group.add(back);
  } else if (type === 'chair') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), mat);
    seat.position.y = 0.46;
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.07), mat);
    back.position.set(0, 0.78, -0.26);
    group.add(back);
  } else if (type === 'table' || type === 'rect') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.8), mat);
    top.position.y = 0.75;
    group.add(top);
    const legGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8);
    [[-0.62, 0.375, 0.34], [0.62, 0.375, 0.34], [-0.62, 0.375, -0.34], [0.62, 0.375, -0.34]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      group.add(leg);
    });
  } else if (type === 'bed') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 2.1), mat);
    base.position.y = 0.125;
    group.add(base);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.12), mat);
    hb.position.set(0, 0.7, -0.95);
    group.add(hb);
  } else if (type === 'cupboard') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 0.5), mat);
    body.position.y = 0.9;
    group.add(body);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat);
    box.position.y = 0.4;
    group.add(box);
  }

  group.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = false;
      c.receiveShadow = false;
    }
  });
  return group;
}

function loadCachedGLTF(modelUrl) {
  if (!gltfSceneCache.has(modelUrl)) {
    const promise = new Promise((resolve, reject) => {
      sharedLoader.load(
        modelUrl,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => {
          gltfSceneCache.delete(modelUrl);
          reject(err);
        },
      );
    });
    gltfSceneCache.set(modelUrl, promise);
  }

  return gltfSceneCache.get(modelUrl).then((cachedScene) => {
    const clone = cachedScene.clone(true);
    // Clone materials per instance so highlight emissive state stays isolated
    clone.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      child.castShadow = false;
      child.receiveShadow = false;
      child.material = Array.isArray(child.material)
        ? child.material.map((m) => m.clone())
        : child.material.clone();
    });
    return clone;
  });
}

function wrapAndNormalizeModel(item, rawModel) {
  rawModel.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(rawModel);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());

  const dimW = Math.max(0.05, (item.dimensions?.width || 100) / 100);
  const dimD = Math.max(0.05, (item.dimensions?.depth || 60) / 100);
  const dimH = Math.max(0.05, (item.dimensions?.height || 80) / 100);

  const scaleFactor = Math.max(
    dimW / Math.max(size.x, 0.001),
    dimD / Math.max(size.z, 0.001),
    dimH / Math.max(size.y, 0.001),
  );
  rawModel.scale.setScalar(scaleFactor);
  rawModel.position.set(
    -center.x * scaleFactor,
    -bounds.min.y * scaleFactor,
    -center.z * scaleFactor,
  );

  const wrapper = new THREE.Group();
  wrapper.add(rawModel);
  wrapper.userData = {
    instanceId: item.instanceId,
    isFurniture: true,
  };
  return wrapper;
}

function applyTransform(obj, item) {
  const pos = item.pos3D || { x: 0, y: 0, z: 0, ry: 0 };
  const scale = item.scale3D || item.scale || 1;
  obj.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
  obj.rotation.y = pos.ry ?? ((Number(item.rotation) || 0) * Math.PI) / 180;
  obj.scale.setScalar(scale);
}

/**
 * Synchronize placed items into a Three.js scene without duplicate async loads.
 * Returns the deduplicated placed items array.
 */
export function syncFurnitureScene({
  scene,
  items,
  objectsMap,
  activeLoadsSet,
  activeDragId = null,
  isStillActive,
}) {
  if (!scene) return [];

  const uniqueItems = dedupePlacedItems(items);
  const currentIds = new Set(uniqueItems.map((i) => i.instanceId));

  // Cancel any pending loads for removed items
  for (const loadingId of Array.from(activeLoadsSet)) {
    if (!currentIds.has(loadingId)) {
      activeLoadsSet.delete(loadingId);
    }
  }

  // Remove objects no longer present
  Object.keys(objectsMap).forEach((id) => {
    if (!currentIds.has(id)) {
      scene.remove(objectsMap[id]);
      disposeThreeObject(objectsMap[id]);
      delete objectsMap[id];
    }
  });

  const installObj = (item, rawModel, normalized = false) => {
    const obj = normalized ? wrapAndNormalizeModel(item, rawModel) : rawModel;
    obj.userData = { ...obj.userData, instanceId: item.instanceId, isFurniture: true };
    applyTransform(obj, item);

    // Replace safely if somehow already present
    if (objectsMap[item.instanceId]) {
      scene.remove(objectsMap[item.instanceId]);
      disposeThreeObject(objectsMap[item.instanceId]);
    }
    scene.add(obj);
    objectsMap[item.instanceId] = obj;
  };

  uniqueItems.forEach((item) => {
    const id = item.instanceId;
    if (activeDragId && activeDragId === id) return;

    if (objectsMap[id]) {
      applyTransform(objectsMap[id], item);
      return;
    }

    if (activeLoadsSet.has(id)) return;

    const modelUrl = getModelAssetUrl({ id: item.furnitureId, modelUrl: item.modelUrl });
    if (!modelUrl) {
      installObj(item, buildPlaceholder(item), false);
      return;
    }

    activeLoadsSet.add(id);
    loadCachedGLTF(modelUrl)
      .then((model) => {
        if (!isStillActive() || !activeLoadsSet.has(id)) {
          disposeThreeObject(model);
          return;
        }
        activeLoadsSet.delete(id);
        installObj(item, model, true);
      })
      .catch(() => {
        if (!isStillActive() || !activeLoadsSet.has(id)) return;
        activeLoadsSet.delete(id);
        installObj(item, buildPlaceholder(item), false);
      });
  });

  return uniqueItems;
}
