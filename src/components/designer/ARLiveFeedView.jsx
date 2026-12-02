/**
 * ARLiveFeedView.jsx  — Laptop side of the Live AR feature
 *
 * • Shows the mobile camera feed via WebRTC in a <video> element
 * • Overlays a transparent Three.js canvas with placed furniture
 * • Supports dragging furniture with the mouse — position is synced
 *   to mobile in real-time via ar-drag socket events
 * • Two-finger pinch / scroll wheel on a selected item rotates it
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Wifi, WifiOff, Camera, Loader2, X, Info, Move, RotateCw } from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { createARSession } from '../../services/arSession.js';
import { ROOM_PRESETS } from '../../data/roomPresets.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getModelAssetUrl } from '../../data/modelManifest.js';

// ─── Shared placeholder geometry ─────────────────────────────────────────────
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

// ─── Highlight helpers ────────────────────────────────────────────────────────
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

  const videoRef    = useRef(null);
  const overlayRef  = useRef(null);
  const containerRef = useRef(null);
  const sceneRef    = useRef(null);
  const cameraRef   = useRef(null);
  const rendererRef = useRef(null);
  const animFrameRef = useRef(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const floorPlaneRef = useRef(null);        // invisible floor for raycasting
  const furnitureObjectsRef = useRef({});    // instanceId → THREE.Group
  const sessionRef  = useRef(null);
  const loaderRef   = useRef(new GLTFLoader());

  // Drag state (all in refs to avoid re-renders mid-drag)
  const dragStateRef = useRef({
    active: false,
    instanceId: null,
    object: null,
    offsetX: 0,   // world-space offset from object origin to click point on floor
    offsetZ: 0,
  });
  const dragModeRef = useRef('move'); // 'move' | 'rotate'
  const lastPointerXRef = useRef(0);

  const [status, setStatus]       = useState('waiting');
  const [statusMsg, setStatusMsg] = useState('Waiting for mobile to connect…');
  const [videoReady, setVideoReady] = useState(false);
  const [dragMode, setDragMode]   = useState('move');
  const [selectedId, setSelectedId] = useState(null);

  // Keep dragMode ref in sync with state
  useEffect(() => { dragModeRef.current = dragMode; }, [dragMode]);

  // ── Three.js init ──────────────────────────────────────────────────────────
  const initThree = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
    camera.position.set(0, 4, 6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // cap at 1.5x on laptop
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;

    // Invisible floor plane used for drag raycasting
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
      const rw = canvas.clientWidth, rh = canvas.clientHeight;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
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

      // Skip updating objects that are currently being dragged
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

  // ── Broadcast placement to mobile on change — debounced 200ms ───────────
  // Debounce prevents flooding when multiple items update in quick succession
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

  // ── NDC helper ────────────────────────────────────────────────────────────
  const getNDC = useCallback((clientX, clientY) => {
    const canvas = overlayRef.current;
    if (!canvas) return new THREE.Vector2();
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - rect.left) / rect.width)  *  2 - 1,
      ((clientY - rect.top)  / rect.height) * -2 + 1,
    );
  }, []);

  // ── Raycast floor → world pos ─────────────────────────────────────────────
  const raycastFloor = useCallback((clientX, clientY) => {
    const ndc = getNDC(clientX, clientY);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);
    const hits = raycasterRef.current.intersectObject(floorPlaneRef.current);
    return hits.length > 0 ? hits[0].point : null;
  }, [getNDC]);

  // ── Pointer events (laptop mouse drag) ───────────────────────────────────
  const handlePointerDown = useCallback((e) => {
    if (e.button !== 0) return;
    const ndc = getNDC(e.clientX, e.clientY);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);

    const objects = Object.values(furnitureObjectsRef.current);
    const hits = raycasterRef.current.intersectObjects(objects, true);

    if (hits.length === 0) {
      // Deselect
      if (dragStateRef.current.instanceId) {
        const prev = furnitureObjectsRef.current[dragStateRef.current.instanceId];
        if (prev) setHighlight(prev, false);
      }
      dragStateRef.current.instanceId = null;
      setSelectedId(null);
      return;
    }

    // Walk up to top-level group
    let obj = hits[0].object;
    while (obj.parent && !obj.parent.isScene) obj = obj.parent;
    const instanceId = obj.userData.instanceId;

    // Highlight
    if (dragStateRef.current.instanceId && dragStateRef.current.instanceId !== instanceId) {
      const prev = furnitureObjectsRef.current[dragStateRef.current.instanceId];
      if (prev) setHighlight(prev, false);
    }
    setHighlight(obj, true);
    setSelectedId(instanceId);

    if (dragModeRef.current === 'move') {
      const floorPoint = raycastFloor(e.clientX, e.clientY);
      if (!floorPoint) return;
      dragStateRef.current = {
        active: true,
        instanceId,
        object: obj,
        offsetX: obj.position.x - floorPoint.x,
        offsetZ: obj.position.z - floorPoint.z,
      };
      beginDesignTransaction?.();
    } else {
      // rotate mode
      dragStateRef.current = { active: true, instanceId, object: obj, offsetX: 0, offsetZ: 0 };
      lastPointerXRef.current = e.clientX;
    }
    overlayRef.current.style.cursor = 'grabbing';
  }, [getNDC, raycastFloor, beginDesignTransaction]);

  const handlePointerMove = useCallback((e) => {
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object) return;

    if (dragModeRef.current === 'rotate') {
      const delta = (e.clientX - lastPointerXRef.current) * 0.015;
      ds.object.rotation.y += delta;
      lastPointerXRef.current = e.clientX;
      const pos3D = {
        x: ds.object.position.x,
        y: ds.object.position.y,
        z: ds.object.position.z,
        ry: ds.object.rotation.y,
      };
      sessionRef.current?.sendDrag(ds.instanceId, pos3D);
      return;
    }

    const floorPoint = raycastFloor(e.clientX, e.clientY);
    if (!floorPoint) return;

    const newX = floorPoint.x + ds.offsetX;
    const newZ = floorPoint.z + ds.offsetZ;
    ds.object.position.set(newX, ds.object.position.y, newZ);

    const pos3D = { x: newX, y: ds.object.position.y, z: newZ, ry: ds.object.rotation.y };
    // Send low-latency drag update to mobile
    sessionRef.current?.sendDrag(ds.instanceId, pos3D);
  }, [raycastFloor]);

  const handlePointerUp = useCallback(() => {
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object) return;

    const pos3D = {
      x: ds.object.position.x,
      y: ds.object.position.y,
      z: ds.object.position.z,
      ry: ds.object.rotation.y,
    };

    // Commit final position back to DesignContext so it persists
    updateItems?.([{ instanceId: ds.instanceId, updates: { pos3D } }]);

    dragStateRef.current.active = false;
    if (overlayRef.current) overlayRef.current.style.cursor = 'default';
  }, [updateItems]);

  // Handle incoming drag from mobile
  const handleRemoteDrag = useCallback(({ instanceId, pos3D }) => {
    const obj = furnitureObjectsRef.current[instanceId];
    if (!obj) return;
    obj.position.set(pos3D.x, pos3D.y, pos3D.z);
    obj.rotation.y = pos3D.ry || 0;
  }, []);

  // ── Socket + WebRTC session ───────────────────────────────────────────────
  useEffect(() => {
    const cleanup = initThree();

    const onRemoteStream = (stream) => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
        setStatus('connected');
        setStatusMsg('Mobile camera connected');
        setVideoReady(true);
      }
    };

    const session = createARSession('laptop', sessionId, onRemoteStream, null, handleRemoteDrag);
    sessionRef.current = session;
    session.connect().then(() => setStatusMsg('Waiting for mobile to scan QR code…'));

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      rendererRef.current?.dispose();
      session.close();
      cleanup?.();
    };
  }, [sessionId, initThree, handleRemoteDrag]);

  // ── Canvas pointer event wiring ───────────────────────────────────────────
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

  // ─── Render ──────────────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="relative w-full h-full bg-black overflow-hidden rounded-xl flex items-center justify-center">

      {/* Remote mobile video feed */}
      <video ref={videoRef} autoPlay playsInline muted
        className="absolute inset-0 w-full h-full object-cover"
        style={{ display: videoReady ? 'block' : 'none' }}
      />

      {/* Three.js overlay — pointer-events enabled for drag */}
      <canvas ref={overlayRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: videoReady ? 'block' : 'none', cursor: 'default' }}
      />

      {/* Waiting state */}
      {!videoReady && (
        <div className="flex flex-col items-center justify-center gap-4 text-white z-10 p-8 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-olive-400" />
          <p className="text-sm font-medium text-white/90">{statusMsg}</p>
          <p className="text-xs text-white/50 max-w-xs">
            Scan the QR code on your phone. Make sure both devices are on the same Wi-Fi.
          </p>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium shadow pointer-events-auto ${
          status === 'connected' ? 'bg-green-900/80 text-green-300' : 'bg-black/60 text-white/70'
        }`}>
          {status === 'connected'
            ? <><Wifi className="w-3 h-3" /> Mobile connected</>
            : <><WifiOff className="w-3 h-3" /> {statusMsg}</>}
        </div>

        {/* Move / Rotate mode toggle */}
        {videoReady && (
          <div className="flex items-center gap-1 bg-black/60 rounded-full p-1 pointer-events-auto">
            <button
              onClick={() => setDragMode('move')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                dragMode === 'move' ? 'bg-olive-600 text-white' : 'text-white/60 hover:text-white'
              }`}
              title="Drag to move furniture"
            >
              <Move className="w-3 h-3" /> Move
            </button>
            <button
              onClick={() => setDragMode('rotate')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                dragMode === 'rotate' ? 'bg-olive-600 text-white' : 'text-white/60 hover:text-white'
              }`}
              title="Drag to rotate furniture"
            >
              <RotateCw className="w-3 h-3" /> Rotate
            </button>
          </div>
        )}

        <button onClick={onClose}
          className="p-1.5 rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors pointer-events-auto"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom hint */}
      {videoReady && (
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
