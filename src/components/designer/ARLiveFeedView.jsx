/**
 * ARLiveFeedView.jsx  — Laptop side of the Live AR feature
 *
 * • Receives JPEG frames from mobile over WebSocket and shows them in <img>
 * • Overlays a transparent Three.js canvas with placed furniture
 * • Drag/rotate furniture on the laptop; position syncs to mobile in real-time
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Wifi, WifiOff, Loader2, X, Info, Move, RotateCw } from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { createARSession } from '../../services/arSession.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getModelAssetUrl } from '../../data/modelManifest.js';

// ─── Placeholder geometry ─────────────────────────────────────────────────────
function buildPlaceholder(furniture) {
  const group = new THREE.Group();
  const hex = parseInt((furniture.colorHex || '#D7CEC2').replace('#', ''), 16);
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a7356, roughness: 0.75 });
  const type = furniture.modelType || furniture.category?.replace('s', '') || 'sofa';

  if (type === 'sofa' || type === 'rounded-rect') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 0.75), mat);
    seat.position.y = 0.25; group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.2), mat);
    back.position.set(0, 0.65, -0.27); group.add(back);
  } else if (type === 'chair') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), mat);
    seat.position.y = 0.46; group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.07), mat);
    back.position.set(0, 0.78, -0.26); group.add(back);
  } else if (type === 'table' || type === 'rect') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.8), mat);
    top.position.y = 0.75; group.add(top);
    const legGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8);
    [[-0.62,0.375,0.34],[0.62,0.375,0.34],[-0.62,0.375,-0.34],[0.62,0.375,-0.34]].forEach(([x,y,z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat); leg.position.set(x,y,z); group.add(leg);
    });
  } else if (type === 'bed') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 2.1), mat);
    base.position.y = 0.125; group.add(base);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.12), mat);
    hb.position.set(0, 0.7, -0.95); group.add(hb);
  } else if (type === 'cupboard') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 0.5), mat);
    body.position.y = 0.9; group.add(body);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat);
    box.position.y = 0.4; group.add(box);
  }
  group.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  group.userData = { ...furniture, isFurniture: true };
  return group;
}

function setHighlight(obj, on) {
  obj.traverse((c) => {
    if (!c.isMesh) return;
    const mats = Array.isArray(c.material) ? c.material : [c.material];
    mats.forEach((m) => {
      if (m.emissive) m.emissive.set(on ? 0x667755 : 0x000000);
      if ('emissiveIntensity' in m) m.emissiveIntensity = on ? 0.4 : 0;
    });
  });
}

// ─── Component ────────────────────────────────────────────────────────────────
export const ARLiveFeedView = ({ sessionId, onClose }) => {
  const { displayDesign, updateItems, beginDesignTransaction } = useDesign();
  const currentDesign = displayDesign;

  const imgRef      = useRef(null);   // front <img> always visible
  const imgBackRef  = useRef(null);   // back <img> loads next frame silently
  const activeBlobRef = useRef(null); // currently displayed blob URL
  const overlayRef  = useRef(null);   // Three.js canvas
  const containerRef = useRef(null);
  const sceneRef    = useRef(null);
  const cameraRef   = useRef(null);
  const rendererRef = useRef(null);
  const animFrameRef = useRef(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const floorPlaneRef = useRef(null);
  const furnitureObjectsRef = useRef({});
  const sessionRef  = useRef(null);
  const loaderRef   = useRef(new GLTFLoader());

  const dragStateRef = useRef({ active: false, instanceId: null, object: null, offsetX: 0, offsetZ: 0 });
  const dragModeRef  = useRef('move');
  const lastPointerXRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [dragMode, setDragMode]   = useState('move');
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => { dragModeRef.current = dragMode; }, [dragMode]);

  // ── Three.js init ──────────────────────────────────────────────────────────
  const initThree = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;

    const scene    = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
    camera.position.set(0, 4, 6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;

    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    floorPlaneRef.current = floor;

    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const sun = new THREE.DirectionalLight(0xfff8e7, 2.0);
    sun.position.set(4, 8, 5); sun.castShadow = true;
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0xd0c8b0, 0.5));

    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!canvas) return;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ── Sync DesignContext → Three.js scene ───────────────────────────────────
  useEffect(() => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;
    const items = currentDesign?.placedItems || [];
    const currentIds = new Set(items.map((i) => i.instanceId));

    Object.keys(furnitureObjectsRef.current).forEach((id) => {
      if (!currentIds.has(id)) {
        scene.remove(furnitureObjectsRef.current[id]);
        delete furnitureObjectsRef.current[id];
      }
    });

    items.forEach((item) => {
      const pos   = item.pos3D || { x: 0, y: 0, z: 0, ry: 0 };
      const scale = item.scale3D || item.scale || 1;
      const dimW  = (item.dimensions?.width  || 100) / 100;
      const dimD  = (item.dimensions?.depth  || 60)  / 100;
      const dimH  = (item.dimensions?.height || 80)  / 100;

      if (dragStateRef.current.active && dragStateRef.current.instanceId === item.instanceId) return;

      if (!furnitureObjectsRef.current[item.instanceId]) {
        const modelUrl = getModelAssetUrl({ id: item.furnitureId, modelUrl: item.modelUrl });
        const addObj = (obj) => {
          obj.userData.instanceId = item.instanceId;
          obj.position.set(pos.x, pos.y, pos.z);
          obj.rotation.y = pos.ry || item.rotation || 0;
          obj.scale.setScalar(scale);
          scene.add(obj);
          furnitureObjectsRef.current[item.instanceId] = obj;
        };
        if (modelUrl) {
          loaderRef.current.load(modelUrl, (gltf) => {
            const obj = gltf.scene;
            const box = new THREE.Box3().setFromObject(obj);
            const size = new THREE.Vector3(); box.getSize(size);
            const sf = Math.max(dimW / (size.x||1), dimD / (size.z||1), dimH / (size.y||1));
            obj.scale.setScalar(sf * scale);
            addObj(obj);
          }, undefined, () => addObj(buildPlaceholder(item)));
        } else {
          addObj(buildPlaceholder(item));
        }
      } else {
        const obj = furnitureObjectsRef.current[item.instanceId];
        obj.position.set(pos.x, pos.y, pos.z);
        obj.rotation.y = pos.ry || item.rotation || 0;
        obj.scale.setScalar(scale);
      }
    });
  }, [currentDesign?.placedItems, currentDesign?.roomDimensions]);

  // ── Broadcast placement to mobile — debounced 200ms ───────────────────────
  useEffect(() => {
    if (!sessionRef.current) return;
    const timer = setTimeout(() => {
      sessionRef.current?.sendPlacement(
        currentDesign?.placedItems || [],
        currentDesign?.roomDimensions || null,
      );
    }, 200);
    return () => clearTimeout(timer);
  }, [currentDesign?.placedItems]);

  // ── NDC + floor raycast helpers ───────────────────────────────────────────
  const getNDC = useCallback((clientX, clientY) => {
    const canvas = overlayRef.current;
    if (!canvas) return new THREE.Vector2();
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - rect.left) / rect.width)  *  2 - 1,
      ((clientY - rect.top)  / rect.height) * -2 + 1,
    );
  }, []);

  const raycastFloor = useCallback((clientX, clientY) => {
    const ndc = getNDC(clientX, clientY);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);
    const hits = raycasterRef.current.intersectObject(floorPlaneRef.current);
    return hits.length > 0 ? hits[0].point : null;
  }, [getNDC]);

  // ── Pointer events ────────────────────────────────────────────────────────
  const handlePointerDown = useCallback((e) => {
    if (e.button !== 0) return;
    const ndc = getNDC(e.clientX, e.clientY);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);
    const hits = raycasterRef.current.intersectObjects(Object.values(furnitureObjectsRef.current), true);

    if (!hits.length) {
      if (dragStateRef.current.instanceId) {
        setHighlight(furnitureObjectsRef.current[dragStateRef.current.instanceId], false);
      }
      dragStateRef.current.instanceId = null;
      setSelectedId(null);
      return;
    }

    let obj = hits[0].object;
    while (obj.parent && !obj.parent.isScene) obj = obj.parent;
    const instanceId = obj.userData.instanceId;

    if (dragStateRef.current.instanceId && dragStateRef.current.instanceId !== instanceId) {
      setHighlight(furnitureObjectsRef.current[dragStateRef.current.instanceId], false);
    }
    setHighlight(obj, true);
    setSelectedId(instanceId);

    if (dragModeRef.current === 'move') {
      const pt = raycastFloor(e.clientX, e.clientY);
      if (!pt) return;
      dragStateRef.current = { active: true, instanceId, object: obj,
        offsetX: obj.position.x - pt.x, offsetZ: obj.position.z - pt.z };
      beginDesignTransaction?.();
    } else {
      dragStateRef.current = { active: true, instanceId, object: obj, offsetX: 0, offsetZ: 0 };
      lastPointerXRef.current = e.clientX;
    }
    overlayRef.current.style.cursor = 'grabbing';
  }, [getNDC, raycastFloor, beginDesignTransaction]);

  const handlePointerMove = useCallback((e) => {
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object) return;

    if (dragModeRef.current === 'rotate') {
      ds.object.rotation.y += (e.clientX - lastPointerXRef.current) * 0.015;
      lastPointerXRef.current = e.clientX;
      sessionRef.current?.sendDrag(ds.instanceId, {
        x: ds.object.position.x, y: ds.object.position.y,
        z: ds.object.position.z, ry: ds.object.rotation.y,
      });
      return;
    }

    const pt = raycastFloor(e.clientX, e.clientY);
    if (!pt) return;
    const newX = pt.x + ds.offsetX, newZ = pt.z + ds.offsetZ;
    ds.object.position.set(newX, ds.object.position.y, newZ);
    sessionRef.current?.sendDrag(ds.instanceId, { x: newX, y: ds.object.position.y, z: newZ, ry: ds.object.rotation.y });
  }, [raycastFloor]);

  const handlePointerUp = useCallback(() => {
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object) return;
    updateItems?.([{ instanceId: ds.instanceId, updates: { pos3D: {
      x: ds.object.position.x, y: ds.object.position.y,
      z: ds.object.position.z, ry: ds.object.rotation.y,
    } } }]);
    dragStateRef.current.active = false;
    if (overlayRef.current) overlayRef.current.style.cursor = 'default';
  }, [updateItems]);

  const handleRemoteDrag = useCallback(({ instanceId, pos3D }) => {
    const obj = furnitureObjectsRef.current[instanceId];
    if (!obj) return;
    obj.position.set(pos3D.x, pos3D.y, pos3D.z);
    obj.rotation.y = pos3D.ry || 0;
  }, []);

  // ── Session init ──────────────────────────────────────────────────────────
  useEffect(() => {
    const cleanup = initThree();

    // Double-buffer: load next frame into back img, swap when ready → no flicker
    const onFrame = (blobUrl) => {
      const back = imgBackRef.current;
      const front = imgRef.current;
      if (!back || !front) { URL.revokeObjectURL(blobUrl); return; }

      back.onload = () => {
        // Swap: show back as front
        front.src = back.src;
        // Revoke previous blob
        if (activeBlobRef.current) URL.revokeObjectURL(activeBlobRef.current);
        activeBlobRef.current = blobUrl;
        if (!frameReady) setFrameReady(true);
      };
      back.src = blobUrl;
    };

    const session = createARSession('laptop', sessionId, onFrame, null, handleRemoteDrag);
    sessionRef.current = session;
    session.connect().then(() => setConnected(true)).catch(console.error);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      rendererRef.current?.dispose();
      session.close();
      cleanup?.();
    };
  }, [sessionId, initThree, handleRemoteDrag]);

  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    canvas.style.pointerEvents = 'auto';
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup',   handlePointerUp);
    return () => {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup',   handlePointerUp);
    };
  }, [handlePointerDown, handlePointerMove, handlePointerUp]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="relative w-full h-full bg-black overflow-hidden rounded-xl flex items-center justify-center">

      {/* Mobile camera feed — double buffered to prevent flicker */}
      <img ref={imgRef}
        alt="Mobile camera"
        className="absolute inset-0 w-full h-full object-cover"
        style={{ display: frameReady ? 'block' : 'none' }}
      />
      {/* Hidden back buffer — loads next frame silently */}
      <img ref={imgBackRef} alt="" aria-hidden="true" style={{ display: 'none' }} />

      {/* Three.js overlay */}
      <canvas ref={overlayRef}
        className="absolute inset-0 w-full h-full"
        style={{ cursor: 'default' }}
      />

      {/* Waiting state */}
      {!frameReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white z-10 p-8 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-olive-400" />
          <p className="text-sm font-medium text-white/90">
            {connected ? 'Waiting for mobile camera…' : 'Connecting…'}
          </p>
          <p className="text-xs text-white/50 max-w-xs">
            Scan the QR code on your phone, then allow camera access.
          </p>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium shadow pointer-events-auto ${
          frameReady ? 'bg-green-900/80 text-green-300' : 'bg-black/60 text-white/70'
        }`}>
          {frameReady
            ? <><Wifi className="w-3 h-3" /> Mobile connected</>
            : <><WifiOff className="w-3 h-3" /> {connected ? 'Waiting for camera…' : 'Connecting…'}</>}
        </div>

        {frameReady && (
          <div className="flex items-center gap-1 bg-black/60 rounded-full p-1 pointer-events-auto">
            {['move','rotate'].map((m) => (
              <button key={m} onClick={() => setDragMode(m)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  dragMode === m ? 'bg-olive-600 text-white' : 'text-white/60 hover:text-white'
                }`}>
                {m === 'move' ? <Move className="w-3 h-3" /> : <RotateCw className="w-3 h-3" />}
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        )}

        <button onClick={onClose}
          className="p-1.5 rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors pointer-events-auto">
          <X className="w-4 h-4" />
        </button>
      </div>

      {frameReady && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-black/50 text-white/70">
          <Info className="w-3 h-3" />
          {selectedId
            ? `${dragMode === 'move' ? 'Drag to move' : 'Drag to rotate'} · tap elsewhere to deselect`
            : `${currentDesign?.placedItems?.length || 0} pieces · tap a piece to select`}
        </div>
      )}
    </div>
  );
};
