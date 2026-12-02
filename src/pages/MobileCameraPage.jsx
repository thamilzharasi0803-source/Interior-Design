/**
 * MobileCameraPage.jsx  — Mobile (phone) side of the Live AR feature
 *
 * • Accesses the rear camera via getUserMedia
 * • Streams the video to the laptop via WebRTC
 * • Receives furniture placement state from the laptop
 * • Renders furniture as a transparent Three.js overlay on the live camera feed
 * • Touch-drag on a furniture piece moves it; two-finger drag rotates it
 *   and syncs the new position back to the laptop in real-time
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Camera, Loader2, WifiOff, AlertTriangle, Info, Move, RotateCw } from 'lucide-react';
import { createARSession } from '../services/arSession.js';
import { getModelAssetUrl } from '../data/modelManifest.js';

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
export const MobileCameraPage = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session') || 'default';

  const localVideoRef  = useRef(null);
  const overlayRef     = useRef(null);
  const sceneRef       = useRef(null);
  const cameraRef      = useRef(null);
  const rendererRef    = useRef(null);
  const animFrameRef   = useRef(null);
  const raycasterRef   = useRef(new THREE.Raycaster());
  const floorPlaneRef  = useRef(null);
  const furnitureObjectsRef = useRef({});
  const sessionRef     = useRef(null);
  const loaderRef      = useRef(new GLTFLoader());

  // Drag state
  const dragStateRef   = useRef({ active: false, instanceId: null, object: null, offsetX: 0, offsetZ: 0 });
  const dragModeRef    = useRef('move');
  const lastTouchXRef  = useRef(0);

  const [phase, setPhase]             = useState('requesting');
  const [errorMsg, setErrorMsg]       = useState('');
  const [furnitureCount, setFurnitureCount] = useState(0);
  const [connected, setConnected]     = useState(false);
  const [dragMode, setDragMode]       = useState('move');
  const [selectedId, setSelectedId]   = useState(null);

  useEffect(() => { dragModeRef.current = dragMode; }, [dragMode]);

  // ── Three.js init ──────────────────────────────────────────────────────────
  const initThree = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
    camera.position.set(0, 4, 6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false }); // antialias off — big GPU save
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(1); // force 1x — MASSIVE GPU save on 3x displays
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false; // shadows off on mobile — not needed for AR overlay
    rendererRef.current = renderer;

    // Floor plane for raycasting
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    floorPlaneRef.current = floor;

    scene.add(new THREE.AmbientLight(0xffffff, 1.2)); // single ambient — no directional/hemi on mobile
    rendererRef.current = renderer; // already set above, but keep ref safe

    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!canvas) return;
      const rw = canvas.clientWidth, rh = canvas.clientHeight;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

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

  // ── Apply placement from laptop ───────────────────────────────────────────
  const applyPlacement = useCallback(({ placedItems }) => {
    if (!sceneRef.current) return;
    setFurnitureCount(placedItems?.length || 0);
    const scene = sceneRef.current;
    const items = placedItems || [];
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
  }, []);

  // Handle laptop-initiated drag (mirror on mobile)
  const handleRemoteDrag = useCallback(({ instanceId, pos3D }) => {
    const obj = furnitureObjectsRef.current[instanceId];
    if (!obj) return;
    obj.position.set(pos3D.x, pos3D.y, pos3D.z);
    obj.rotation.y = pos3D.ry || 0;
  }, []);

  // ── Touch event handlers ──────────────────────────────────────────────────
  const handleTouchStart = useCallback((e) => {
    e.preventDefault();
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const ndc = getNDC(touch.clientX, touch.clientY);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);

    const objects = Object.values(furnitureObjectsRef.current);
    const hits = raycasterRef.current.intersectObjects(objects, true);

    if (hits.length === 0) {
      if (dragStateRef.current.instanceId) {
        const prev = furnitureObjectsRef.current[dragStateRef.current.instanceId];
        if (prev) setHighlight(prev, false);
      }
      dragStateRef.current.instanceId = null;
      setSelectedId(null);
      return;
    }

    let obj = hits[0].object;
    while (obj.parent && !obj.parent.isScene) obj = obj.parent;
    const instanceId = obj.userData.instanceId;

    if (dragStateRef.current.instanceId && dragStateRef.current.instanceId !== instanceId) {
      const prev = furnitureObjectsRef.current[dragStateRef.current.instanceId];
      if (prev) setHighlight(prev, false);
    }
    setHighlight(obj, true);
    setSelectedId(instanceId);

    if (dragModeRef.current === 'move') {
      const floorPoint = raycastFloor(touch.clientX, touch.clientY);
      if (!floorPoint) return;
      dragStateRef.current = {
        active: true, instanceId, object: obj,
        offsetX: obj.position.x - floorPoint.x,
        offsetZ: obj.position.z - floorPoint.z,
      };
    } else {
      dragStateRef.current = { active: true, instanceId, object: obj, offsetX: 0, offsetZ: 0 };
      lastTouchXRef.current = touch.clientX;
    }
  }, [getNDC, raycastFloor]);

  const handleTouchMove = useCallback((e) => {
    e.preventDefault();
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object || e.touches.length !== 1) return;
    const touch = e.touches[0];

    if (dragModeRef.current === 'rotate') {
      const delta = (touch.clientX - lastTouchXRef.current) * 0.015;
      ds.object.rotation.y += delta;
      lastTouchXRef.current = touch.clientX;
      sessionRef.current?.sendDrag(ds.instanceId, {
        x: ds.object.position.x, y: ds.object.position.y,
        z: ds.object.position.z, ry: ds.object.rotation.y,
      });
      return;
    }

    const floorPoint = raycastFloor(touch.clientX, touch.clientY);
    if (!floorPoint) return;
    const newX = floorPoint.x + ds.offsetX;
    const newZ = floorPoint.z + ds.offsetZ;
    ds.object.position.set(newX, ds.object.position.y, newZ);
    sessionRef.current?.sendDrag(ds.instanceId, {
      x: newX, y: ds.object.position.y, z: newZ, ry: ds.object.rotation.y,
    });
  }, [raycastFloor]);

  const handleTouchEnd = useCallback(() => {
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object) return;
    // Send final position to laptop as a full placement sync
    sessionRef.current?.sendDrag(ds.instanceId, {
      x: ds.object.position.x, y: ds.object.position.y,
      z: ds.object.position.z, ry: ds.object.rotation.y,
    });
    dragStateRef.current.active = false;
  }, []);

  // ── Wire touch events to overlay canvas ───────────────────────────────────
  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas || phase !== 'streaming') return;
    canvas.style.pointerEvents = 'auto';
    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove',  handleTouchMove,  { passive: false });
    canvas.addEventListener('touchend',   handleTouchEnd);
    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove',  handleTouchMove);
      canvas.removeEventListener('touchend',   handleTouchEnd);
    };
  }, [phase, handleTouchStart, handleTouchMove, handleTouchEnd]);

  // ── Main effect: start AR session + camera ────────────────────────────────
  useEffect(() => {
    const threeCleanup = initThree();
    const session = createARSession('mobile', sessionId, null, applyPlacement, handleRemoteDrag);
    sessionRef.current = session;
    let localStream = null;

    const start = async () => {
      try {
        await session.connect();
        setConnected(true);
        localStream = await session.startCamera();
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStream;
          await localVideoRef.current.play().catch(() => {});
          setPhase('streaming');
        }
      } catch (err) {
        console.error('[Mobile AR]', err);
        setErrorMsg(
          err.name === 'NotAllowedError' ? 'Camera permission denied. Please allow and reload.' :
          err.name === 'NotFoundError'   ? 'No camera found on this device.' :
          `Could not start: ${err.message}`
        );
        setPhase('error');
      }
    };
    start();

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      rendererRef.current?.dispose();
      localStream?.getTracks().forEach((t) => t.stop());
      session.close();
      threeCleanup?.();
    };
  }, [sessionId, initThree, applyPlacement, handleRemoteDrag]);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden">

      {/* Local camera video */}
      <video ref={localVideoRef} autoPlay playsInline muted
        className="absolute inset-0 w-full h-full object-cover"
        style={{ display: phase === 'streaming' ? 'block' : 'none' }}
      />

      {/* Three.js AR overlay */}
      <canvas ref={overlayRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: phase === 'streaming' ? 'block' : 'none' }}
      />

      {/* Loading */}
      {phase === 'requesting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black text-white p-8 text-center z-20">
          <Loader2 className="w-12 h-12 animate-spin text-olive-400" />
          <h2 className="text-lg font-semibold">Starting AR Camera</h2>
          <p className="text-sm text-white/60 max-w-xs">Allow camera access when prompted.</p>
          <p className="text-xs text-white/40 font-mono bg-white/10 px-3 py-1 rounded-full">Session: {sessionId}</p>
        </div>
      )}

      {/* Error */}
      {phase === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black text-white p-8 text-center z-20">
          <AlertTriangle className="w-12 h-12 text-red-400" />
          <h2 className="text-lg font-semibold">Camera Error</h2>
          <p className="text-sm text-white/70 max-w-xs">{errorMsg}</p>
          <button onClick={() => window.location.reload()}
            className="mt-2 px-6 py-2.5 rounded-full bg-olive-600 text-white text-sm font-semibold">
            Retry
          </button>
        </div>
      )}

      {/* Top bar */}
      {phase === 'streaming' && (
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/60 to-transparent">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-white font-medium">AR Live</span>
          </div>

          {/* Move / Rotate toggle */}
          <div className="flex items-center gap-1 bg-black/50 rounded-full p-1">
            <button onClick={() => setDragMode('move')}
              className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                dragMode === 'move' ? 'bg-olive-600 text-white' : 'text-white/60'
              }`}>
              <Move className="w-3 h-3" /> Move
            </button>
            <button onClick={() => setDragMode('rotate')}
              className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                dragMode === 'rotate' ? 'bg-olive-600 text-white' : 'text-white/60'
              }`}>
              <RotateCw className="w-3 h-3" /> Rotate
            </button>
          </div>

          <span className="text-xs text-white/60 font-mono">{sessionId}</span>
        </div>
      )}

      {/* Bottom bar */}
      {phase === 'streaming' && (
        <div className="absolute bottom-0 left-0 right-0 z-10 px-4 py-4 bg-gradient-to-t from-black/60 to-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/70 text-xs">
              <Info className="w-3.5 h-3.5" />
              <span>
                {selectedId
                  ? `${dragMode === 'move' ? 'Drag to move' : 'Drag to rotate'}`
                  : `${furnitureCount} piece${furnitureCount !== 1 ? 's' : ''} — tap to select`}
              </span>
            </div>
            {!connected && (
              <div className="flex items-center gap-1.5 text-amber-400 text-xs">
                <WifiOff className="w-3.5 h-3.5" /><span>Connecting…</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileCameraPage;
