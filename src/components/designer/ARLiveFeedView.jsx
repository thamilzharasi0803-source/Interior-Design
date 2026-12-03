/**
 * ARLiveFeedView.jsx  — Laptop side of the Live AR feature
 *
 * • Receives JPEG frames from mobile over WebSocket and renders them onto a 2D canvas
 * • Overlays a transparent Three.js canvas with placed furniture
 * • Drag/rotate furniture on the laptop; position syncs to mobile in real-time
 */

import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { Wifi, WifiOff, Loader2, X, Info, Move, RotateCw } from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { createARSession } from '../../services/arSession.js';
import {
  dedupePlacedItems,
  disposeThreeObject,
  setHighlight,
  syncFurnitureScene,
} from '../../services/arSceneHelpers.js';

export const ARLiveFeedView = ({ sessionId, onClose }) => {
  const { displayDesign, updateItems, beginDesignTransaction } = useDesign();
  const currentDesign = displayDesign;
  const uniquePlacedItems = useMemo(
    () => dedupePlacedItems(currentDesign?.placedItems || []),
    [currentDesign?.placedItems],
  );

  const feedCanvasRef = useRef(null);
  const feedCtxRef = useRef(null);
  const overlayRef = useRef(null);
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const animFrameRef = useRef(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const floorPlaneRef = useRef(null);
  const furnitureObjectsRef = useRef({});
  const activeLoadsRef = useRef(new Set());
  const isMountedRef = useRef(false);
  const sessionRef = useRef(null);
  const latestDesignRef = useRef(currentDesign);

  const frameReadyRef = useRef(false);
  const decodingRef = useRef(false);
  const pendingBlobRef = useRef(null);

  const dragStateRef = useRef({ active: false, instanceId: null, object: null, offsetX: 0, offsetZ: 0 });
  const dragModeRef = useRef('move');
  const lastPointerXRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [dragMode, setDragMode] = useState('move');
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    dragModeRef.current = dragMode;
  }, [dragMode]);

  useEffect(() => {
    latestDesignRef.current = currentDesign;
  }, [currentDesign]);

  // ── Three.js init ──────────────────────────────────────────────────────────
  const initThree = useCallback(() => {
    const canvas = overlayRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
    camera.position.set(0, 4, 6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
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
    sun.position.set(4, 8, 5);
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0xd0c8b0, 0.5));

    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const updateSize = () => {
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      if (!nw || !nh) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    };

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    observer?.observe(container);
    window.addEventListener('resize', updateSize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // ── Sync DesignContext → Three.js scene ───────────────────────────────────
  const syncSceneNow = useCallback(() => {
    if (!sceneRef.current) return;
    syncFurnitureScene({
      scene: sceneRef.current,
      items: latestDesignRef.current?.placedItems || [],
      objectsMap: furnitureObjectsRef.current,
      activeLoadsSet: activeLoadsRef.current,
      activeDragId: dragStateRef.current.active ? dragStateRef.current.instanceId : null,
      isStillActive: () => isMountedRef.current && sceneRef.current !== null,
    });
  }, []);

  useEffect(() => {
    syncSceneNow();
  }, [uniquePlacedItems, currentDesign?.roomDimensions, syncSceneNow]);

  // ── Broadcast placement to mobile — debounced 150ms ───────────────────────
  useEffect(() => {
    if (!connected || !sessionRef.current) return;
    const timer = setTimeout(() => {
      sessionRef.current?.sendPlacement(
        uniquePlacedItems,
        currentDesign?.roomDimensions || null,
      );
    }, 150);
    return () => clearTimeout(timer);
  }, [connected, uniquePlacedItems, currentDesign?.roomDimensions]);

  // ── NDC + floor raycast helpers ───────────────────────────────────────────
  const getNDC = useCallback((clientX, clientY) => {
    const canvas = overlayRef.current;
    if (!canvas) return new THREE.Vector2();
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      ((clientY - rect.top) / rect.height) * -2 + 1,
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
      dragStateRef.current = {
        active: true,
        instanceId,
        object: obj,
        offsetX: obj.position.x - pt.x,
        offsetZ: obj.position.z - pt.z,
      };
      beginDesignTransaction?.();
    } else {
      dragStateRef.current = { active: true, instanceId, object: obj, offsetX: 0, offsetZ: 0 };
      lastPointerXRef.current = e.clientX;
      beginDesignTransaction?.();
    }
    if (overlayRef.current) overlayRef.current.style.cursor = 'grabbing';
  }, [getNDC, raycastFloor, beginDesignTransaction]);

  const handlePointerMove = useCallback((e) => {
    const ds = dragStateRef.current;
    if (!ds.active || !ds.object) return;

    if (dragModeRef.current === 'rotate') {
      ds.object.rotation.y += (e.clientX - lastPointerXRef.current) * 0.015;
      lastPointerXRef.current = e.clientX;
      sessionRef.current?.sendDrag(ds.instanceId, {
        x: ds.object.position.x,
        y: ds.object.position.y,
        z: ds.object.position.z,
        ry: ds.object.rotation.y,
      });
      return;
    }

    const pt = raycastFloor(e.clientX, e.clientY);
    if (!pt) return;
    const newX = pt.x + ds.offsetX;
    const newZ = pt.z + ds.offsetZ;
    ds.object.position.set(newX, ds.object.position.y, newZ);
    sessionRef.current?.sendDrag(ds.instanceId, {
      x: newX,
      y: ds.object.position.y,
      z: newZ,
      ry: ds.object.rotation.y,
    });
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
    sessionRef.current?.sendDragEnd(ds.instanceId, pos3D);
    updateItems?.([{ instanceId: ds.instanceId, updates: { pos3D } }]);
    dragStateRef.current.active = false;
    if (overlayRef.current) overlayRef.current.style.cursor = 'default';
  }, [updateItems]);

  const handleRemoteDrag = useCallback(({ instanceId, pos3D, final }) => {
    const obj = furnitureObjectsRef.current[instanceId];
    if (obj && pos3D) {
      obj.position.set(pos3D.x, pos3D.y, pos3D.z);
      obj.rotation.y = pos3D.ry || 0;
    }
    if (final && pos3D) {
      updateItems?.([{ instanceId, updates: { pos3D } }]);
    }
  }, [updateItems]);

  // ── Session init ──────────────────────────────────────────────────────────
  useEffect(() => {
    isMountedRef.current = true;
    frameReadyRef.current = false;
    setFrameReady(false);
    setConnected(false);

    const cleanupResize = initThree();
    syncSceneNow();

    const drawNextFrame = (blob) => {
      if (!isMountedRef.current) return;
      if (decodingRef.current) {
        // Keep only the freshest frame while the previous bitmap is decoding
        pendingBlobRef.current = blob;
        return;
      }

      const canvas = feedCanvasRef.current;
      if (!canvas) return;
      decodingRef.current = true;

      createImageBitmap(blob)
        .then((bitmap) => {
          if (!isMountedRef.current) {
            bitmap.close();
            return;
          }
          if (!feedCtxRef.current) {
            feedCtxRef.current = canvas.getContext('2d', { alpha: false, desynchronized: true });
          }
          // Only resize canvas when dimensions change to avoid GPU texture reallocation every frame
          if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
          }
          feedCtxRef.current.drawImage(bitmap, 0, 0);
          bitmap.close();

          if (!frameReadyRef.current) {
            frameReadyRef.current = true;
            setFrameReady(true);
          }
        })
        .catch(() => {})
        .finally(() => {
          decodingRef.current = false;
          const nextBlob = pendingBlobRef.current;
          if (nextBlob && isMountedRef.current) {
            pendingBlobRef.current = null;
            drawNextFrame(nextBlob);
          }
        });
    };

    const pushLatestPlacement = () => {
      const items = dedupePlacedItems(latestDesignRef.current?.placedItems || []);
      sessionRef.current?.sendPlacement(items, latestDesignRef.current?.roomDimensions || null);
    };

    const session = createARSession(
      'laptop',
      sessionId,
      drawNextFrame,
      null,
      handleRemoteDrag,
      (isPeerHere, peerRole) => {
        if (isPeerHere && peerRole === 'mobile') {
          pushLatestPlacement();
        }
      },
    );
    sessionRef.current = session;

    session
      .connect()
      .then(() => {
        if (!isMountedRef.current) return;
        setConnected(true);
        pushLatestPlacement();
      })
      .catch(console.error);

    return () => {
      isMountedRef.current = false;
      pendingBlobRef.current = null;
      decodingRef.current = false;
      feedCtxRef.current = null;
      cancelAnimationFrame(animFrameRef.current);

      Object.values(furnitureObjectsRef.current).forEach(disposeThreeObject);
      furnitureObjectsRef.current = {};
      activeLoadsRef.current.clear();

      rendererRef.current?.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      session.close();
      sessionRef.current = null;
      cleanupResize?.();
    };
  }, [sessionId, initThree, handleRemoteDrag, syncSceneNow]);

  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    canvas.style.pointerEvents = 'auto';
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [handlePointerDown, handlePointerMove, handlePointerUp]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="relative w-full h-full bg-black overflow-hidden rounded-xl flex items-center justify-center">
      {/* Mobile camera feed — drawn directly onto canvas */}
      <canvas
        ref={feedCanvasRef}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-150 ${
          frameReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Three.js overlay */}
      <canvas
        ref={overlayRef}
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
            {['move', 'rotate'].map((m) => (
              <button
                key={m}
                onClick={() => setDragMode(m)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  dragMode === m ? 'bg-olive-600 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {m === 'move' ? <Move className="w-3 h-3" /> : <RotateCw className="w-3 h-3" />}
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={onClose}
          className="p-1.5 rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors pointer-events-auto"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {frameReady && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-black/50 text-white/70">
          <Info className="w-3 h-3" />
          {selectedId
            ? `${dragMode === 'move' ? 'Drag to move' : 'Drag to rotate'} · tap elsewhere to deselect`
            : `${uniquePlacedItems.length} piece${uniquePlacedItems.length !== 1 ? 's' : ''} · tap a piece to select`}
        </div>
      )}
    </div>
  );
};
