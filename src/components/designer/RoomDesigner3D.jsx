import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Move,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  Layers,
  RefreshCw,
  Loader2,
  Info,
  Minus,
  Plus,
} from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { getModelAssetDetails, getModelAssetUrl } from '../../data/modelManifest.js';
import { FLOOR_MATERIALS, ROOM_PRESETS } from '../../data/roomPresets.js';
import { computePlacement } from '../../services/placement.js';
import { getRotatedHalfExtents, planToWorld } from '../../services/roomCoordinates.js';

const getFurnitureType = (furniture) => furniture.modelType || ({
  sofas: 'sofa',
  chairs: 'chair',
  tables: 'table',
  beds: 'bed',
  cupboards: 'cupboard',
  decorations: 'decor',
}[furniture.category] || 'sofa');

const disposeObject = (root) => {
  root.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        Object.values(material).forEach((value) => {
          if (value && value.isTexture) value.dispose();
        });
        material.dispose();
      });
    }
  });
};

const createWallGeometry = (width, height, thickness, opening) => {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();

  if (opening) {
    const openingWidth = Math.min(width - 0.2, Math.max(0.4, Number(opening.width) || 0.9));
    const openingHeight = Math.min(height - 0.1, Math.max(0.5, Number(opening.height) || 1.2));
    const sill = Math.max(0, Math.min(height - openingHeight, Number(opening.sill) || 0));
    const center = Math.max(-width / 2 + openingWidth / 2, Math.min(width / 2 - openingWidth / 2, Number(opening.offset) || 0));
    const hole = new THREE.Path();
    hole.moveTo(center - openingWidth / 2, sill);
    hole.lineTo(center - openingWidth / 2, sill + openingHeight);
    hole.lineTo(center + openingWidth / 2, sill + openingHeight);
    hole.lineTo(center + openingWidth / 2, sill);
    hole.closePath();
    shape.holes.push(hole);
  }

  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
};

const createWallTexture = (style) => {
  if (!style || style === 'smooth') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  if (style === 'tile') {
    context.strokeStyle = '#d8d2c8';
    context.lineWidth = 3;
    for (let point = 0; point <= 256; point += 64) {
      context.beginPath();
      context.moveTo(point, 0);
      context.lineTo(point, 256);
      context.moveTo(0, point);
      context.lineTo(256, point);
      context.stroke();
    }
  } else if (style === 'linen') {
    context.strokeStyle = '#e8e4dd';
    context.lineWidth = 1;
    for (let point = 0; point < 256; point += 4) {
      context.beginPath();
      context.moveTo(point, 0);
      context.lineTo(point, 256);
      context.moveTo(0, point);
      context.lineTo(256, point);
      context.stroke();
    }
  } else {
    context.fillStyle = '#f1eee8';
    for (let point = 0; point < 900; point += 1) {
      const x = (point * 73) % 256;
      const y = (point * 151) % 256;
      context.fillRect(x, y, 2, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

const getWorldPosition = (item, roomDimensions) => {
  return item.pos3D || planToWorld(item, roomDimensions);
};

// Illustrative geometry preserves placement editing, but is not a product model.
function buildIllustrativePlaceholder(furniture) {
  const group = new THREE.Group();
  const hex = parseInt((furniture.colorHex || '#D7CEC2').replace('#', ''), 16);
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a7356, roughness: 0.75, metalness: 0.0 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xb0a080, roughness: 0.3, metalness: 0.6 });

  const type = getFurnitureType(furniture);

  if (type === 'sofa' || type === 'rounded-rect') {
    // Seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 0.75), mat);
    seat.position.y = 0.25; seat.castShadow = true; seat.receiveShadow = true;
    group.add(seat);
    // Backrest
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.2), mat);
    back.position.set(0, 0.65, -0.27); back.castShadow = true;
    group.add(back);
    // Armrests
    [-0.85, 0.85].forEach(x => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.75), mat);
      arm.position.set(x, 0.5, 0); arm.castShadow = true;
      group.add(arm);
    });
    // Legs
    const legGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.2, 10);
    [[-0.78, 0.1, 0.3], [0.78, 0.1, 0.3], [-0.78, 0.1, -0.3], [0.78, 0.1, -0.3]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z); leg.castShadow = true;
      group.add(leg);
    });
  } else if (type === 'chair') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), mat);
    seat.position.y = 0.46; seat.castShadow = true; seat.receiveShadow = true;
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.07), mat);
    back.position.set(0, 0.78, -0.26); back.castShadow = true;
    group.add(back);
    const legGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.46, 10);
    [[-0.25, 0.23, 0.25], [0.25, 0.23, 0.25], [-0.25, 0.23, -0.25], [0.25, 0.23, -0.25]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z); leg.castShadow = true;
      group.add(leg);
    });
  } else if (type === 'table' || type === 'rect') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.8), mat);
    top.position.y = 0.75; top.castShadow = true; top.receiveShadow = true;
    group.add(top);
    const legGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.75, 12);
    [[-0.62, 0.375, 0.34], [0.62, 0.375, 0.34], [-0.62, 0.375, -0.34], [0.62, 0.375, -0.34]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z); leg.castShadow = true;
      group.add(leg);
    });
  } else if (type === 'bed') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 2.1), mat);
    base.position.y = 0.125; base.castShadow = true; base.receiveShadow = true;
    group.add(base);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 2.0), new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.9 }));
    mattress.position.y = 0.36; mattress.castShadow = true;
    group.add(mattress);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.12), mat);
    headboard.position.set(0, 0.7, -0.95); headboard.castShadow = true;
    group.add(headboard);
    const legGeo = new THREE.BoxGeometry(0.08, 0.15, 0.08);
    [[-0.73, 0.075, 0.95], [0.73, 0.075, 0.95]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z); leg.castShadow = true;
      group.add(leg);
    });
  } else if (type === 'cupboard') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 0.5), mat);
    body.position.y = 0.9; body.castShadow = true; body.receiveShadow = true;
    group.add(body);
    // Doors
    [-0.3, 0.3].forEach(x => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.57, 1.72, 0.03), new THREE.MeshStandardMaterial({ color: parseInt((furniture.colorHex || '#D7CEC2').replace('#', ''), 16), roughness: 0.5 }));
      door.position.set(x, 0.9, 0.265);
      group.add(door);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 8), metalMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(x > 0 ? x - 0.18 : x + 0.18, 0.9, 0.285);
      group.add(handle);
    });
  } else if (type === 'decor' || type === 'lamp') {
    // Floor lamp
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 12), metalMat);
    pole.position.y = 0.8; pole.castShadow = true;
    group.add(pole);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.32, 20, 1, true), mat);
    shade.position.y = 1.68; shade.castShadow = true;
    group.add(shade);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 20), metalMat);
    base.position.y = 0.03;
    group.add(base);
  } else {
    // Generic box fallback
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat);
    box.position.y = 0.4; box.castShadow = true; box.receiveShadow = true;
    group.add(box);
  }

  group.userData = { ...furniture, isFurniture: true };
  group.traverse((child) => {
    if (!child.isMesh) return;
    child.userData.isWood = child.material === woodMat;
    child.userData.isMetal = child.material === metalMat;
  });
  return group;
}

export const RoomDesigner3D = ({ roomType = 'Living Room', onSaveLayout }) => {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const animFrameRef = useRef(null);
  const furnitureObjectsRef = useRef({}); // instanceId → THREE.Group
  const selectedObjectRef = useRef(null);
  const isDraggingFurnitureRef = useRef(false);
  const isRotatingFurnitureRef = useRef(false);
  const floorPlaneRef = useRef(null);
  const dragStartPointRef = useRef(new THREE.Vector3());
  const dragGroupStartsRef = useRef([]);
  const placementPreviewByIdRef = useRef(new Map());
  const lastPointerXRef = useRef(0);
  const roomGroupRef = useRef(null);
  const activeLoadsRef = useRef(new Set());
  const currentFurnitureIdsRef = useRef(new Set());
  const currentFurnitureItemsRef = useRef(new Map());
  const selectedItemIdRef = useRef(null);
  const isMountedRef = useRef(false);

  const {
    displayDesign,
    comparisonMode,
    selectedItemId,
    selectedItemIds,
    setSelectedItemId,
    focusSelectedItem,
    toggleItemSelection,
    updateItem,
    updateItems,
    registerModelMaterialSlots,
    beginDesignTransaction,
    setComparisonMode,
    setRoomSettings,
    removeItem,
    setDesignRoomType,
  } = useDesign();

  const currentDesign = displayDesign;
  const preset = currentDesign?.roomType === 'Home Studio'
    ? 'Office'
    : currentDesign?.roomType || roomType || 'Living Room';
  const activePreset = ROOM_PRESETS[preset] || ROOM_PRESETS['Living Room'];
  selectedItemIdRef.current = selectedItemId;
  const [showGrid, setShowGrid] = useState(true);
  const [loadingItems, setLoadingItems] = useState({});
  const [modelProgress, setModelProgress] = useState({});
  const [modelErrors, setModelErrors] = useState({});
  const [renderError, setRenderError] = useState('');
  const [mode, setMode] = useState('move'); // 'move' | 'rotate'
  const gridHelperRef = useRef(null);
  const previewHelperRef = useRef(null);
  const ambientLightRef = useRef(null);
  const sunLightRef = useRef(null);
  const placementPreviewRef = useRef(null);
  const [placementPreview, setPlacementPreview] = useState(null);

  // ─── Build / rebuild the room geometry ───────────────────────────────────────
  const buildRoom = useCallback((scene, presetKey) => {
    const p = ROOM_PRESETS[presetKey] || ROOM_PRESETS['Living Room'];
    const width = currentDesign.roomDimensions?.width || p.width;
    const depth = currentDesign.roomDimensions?.length || p.length;
    const roomSettings = currentDesign.roomSettings || {};
    const { wallHeight, wallColor } = p;
    const floorStyle = FLOOR_MATERIALS[roomSettings.floorMaterial] || FLOOR_MATERIALS.oak;
    const activeWallColor = roomSettings.wallColor || wallColor;

    // Remove old room group
    if (roomGroupRef.current) {
      scene.remove(roomGroupRef.current);
      disposeObject(roomGroupRef.current);
    }
    if (gridHelperRef.current) {
      scene.remove(gridHelperRef.current);
      gridHelperRef.current.geometry.dispose();
      const materials = Array.isArray(gridHelperRef.current.material)
        ? gridHelperRef.current.material
        : [gridHelperRef.current.material];
      materials.forEach((material) => material.dispose());
    }

    const roomGroup = new THREE.Group();

    // Floor
    const floorGeo = new THREE.PlaneGeometry(width, depth, 20, 20);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(floorStyle.color),
      roughness: floorStyle.roughness,
      metalness: 0.0,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'floor';
    roomGroup.add(floor);

    // Floor plane used for raycasting dragging
    const fpGeo = new THREE.PlaneGeometry(width * 10, depth * 10);
    const fpMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    const floorPlane = new THREE.Mesh(fpGeo, fpMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.name = 'floorPlane';
    roomGroup.add(floorPlane);
    floorPlaneRef.current = floorPlane;

    // Walls
    const wallTexture = createWallTexture(roomSettings.wallTexture);
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(activeWallColor),
      map: wallTexture,
      roughness: roomSettings.wallTexture === 'smooth' ? 0.75 : 0.95,
      metalness: 0.0,
      side: THREE.BackSide,
    });
    const wallConfigs = [
      { w: width, d: 0.12, x: 0, z: -depth / 2, ry: 0 },      // back
      { w: width, d: 0.12, x: 0, z: depth / 2, ry: Math.PI },  // front (open)
      { w: depth, d: 0.12, x: -width / 2, z: 0, ry: Math.PI / 2 }, // left
      { w: depth, d: 0.12, x: width / 2, z: 0, ry: -Math.PI / 2 }, // right
    ];
    wallConfigs.forEach(({ w, d, x, z, ry }, i) => {
      const side = i === 0 ? 'north' : i === 1 ? 'south' : i === 2 ? 'west' : 'east';
      const opening = (roomSettings.openings || []).find((entry) => entry.wall === side);
      const geo = createWallGeometry(w, wallHeight, d, opening);
      const mesh = new THREE.Mesh(geo, wallMat.clone());
      const thicknessOffset = side === 'north' || side === 'west' ? -d / 2 : d / 2;
      mesh.position.set(x + (side === 'west' || side === 'east' ? thicknessOffset : 0), 0, z + (side === 'north' || side === 'south' ? thicknessOffset : 0));
      mesh.rotation.y = ry;
      mesh.receiveShadow = true;
      if (i > 0) mesh.material.side = THREE.FrontSide; // only back wall uses BackSide trick
      if (i === 1) {
        mesh.material.transparent = true;
        mesh.material.opacity = 0.12;
        mesh.material.depthWrite = false;
      }
      roomGroup.add(mesh);

      if (opening) {
        const openingWidth = Math.min(w - 0.2, Math.max(0.4, Number(opening.width) || 0.9));
        const openingHeight = Math.min(wallHeight - 0.1, Math.max(0.5, Number(opening.height) || 1.2));
        const sill = Math.max(0, Math.min(wallHeight - openingHeight, Number(opening.sill) || 0));
        const center = Math.max(-w / 2 + openingWidth / 2, Math.min(w / 2 - openingWidth / 2, Number(opening.offset) || 0));
        const frame = new THREE.Group();
        frame.position.set(mesh.position.x, 0, mesh.position.z);
        frame.rotation.y = ry;
        const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x8a7356, roughness: 0.7 });
        const frameWidth = 0.045;
        const frameDepth = 0.08;
        const addFramePart = (partWidth, partHeight, x, y) => {
          const part = new THREE.Mesh(
            new THREE.BoxGeometry(partWidth, partHeight, frameDepth),
            frameMaterial
          );
          part.position.set(center + x, y, d / 2 + 0.015);
          part.castShadow = true;
          frame.add(part);
        };
        addFramePart(frameWidth, openingHeight, -openingWidth / 2, sill + openingHeight / 2);
        addFramePart(frameWidth, openingHeight, openingWidth / 2, sill + openingHeight / 2);
        addFramePart(openingWidth + frameWidth, frameWidth, 0, sill + openingHeight);

        if (opening.type === 'window') {
          addFramePart(openingWidth, frameWidth, 0, sill);
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(openingWidth - frameWidth * 2, Math.max(0.1, openingHeight - frameWidth * 2), 0.018),
            new THREE.MeshStandardMaterial({
              color: 0xc7d8dc,
              transparent: true,
              opacity: 0.35,
              roughness: 0.15,
              metalness: 0.1,
            })
          );
          glass.position.set(center, sill + openingHeight / 2, d / 2 + 0.01);
          frame.add(glass);
        } else {
          const door = new THREE.Mesh(
            new THREE.BoxGeometry(openingWidth - frameWidth * 2, openingHeight - frameWidth, 0.035),
            new THREE.MeshStandardMaterial({ color: 0xb9a487, roughness: 0.75 })
          );
          door.position.set(center, sill + openingHeight / 2, d / 2 + 0.005);
          door.castShadow = true;
          frame.add(door);
        }
        roomGroup.add(frame);
      }
    });

    // Ceiling (subtle)
    const ceilGeo = new THREE.PlaneGeometry(width, depth);
    const ceilMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(activeWallColor), roughness: 1, side: THREE.DoubleSide });
    const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = wallHeight;
    roomGroup.add(ceiling);

    scene.add(roomGroup);
    roomGroupRef.current = roomGroup;

    // Grid helper
    const gridHelper = new THREE.GridHelper(Math.max(width, depth) * 1.5, 20, 0xc5bab0, 0xddd7ce);
    gridHelper.position.y = 0.002;
    gridHelper.visible = showGrid;
    scene.add(gridHelper);
    gridHelperRef.current = gridHelper;

    return { width, depth, wallHeight };
  }, [showGrid, currentDesign.roomDimensions, currentDesign.roomType, currentDesign.roomSettings]);

  // ─── Initialize Three.js scene ────────────────────────────────────────────────
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    isMountedRef.current = true;

    const width = container.clientWidth;
    const height = container.clientHeight || 500;

    // Scene
    const scene = new THREE.Scene();
    const isNight = currentDesign.roomSettings?.environment === 'night';
    const backgroundColor = isNight ? '#34332F' : '#E8E3DB';
    scene.background = new THREE.Color(backgroundColor);
    scene.fog = new THREE.Fog(backgroundColor, 10, 30);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 5.5, 7);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Renderer
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      setRenderError('');
    } catch (error) {
      console.error('Could not initialize the 3D room renderer:', error);
      setRenderError('This browser could not start the 3D room. Try a browser with WebGL enabled.');
      sceneRef.current = null;
      isMountedRef.current = false;
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.1;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 2;
    controls.maxDistance = 40;
    controls.target.set(0, 0.5, 0);
    controlsRef.current = controls;

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    ambientLightRef.current = ambient;
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfff8e7, 1.8);
    sunLightRef.current = sun;
    sun.position.set(4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 0.1;
    sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.bias = -0.001;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xd0e8f0, 0.5);
    fill.position.set(-5, 4, -4);
    scene.add(fill);

    const hemi = new THREE.HemisphereLight(0xfff4e0, 0xd0c8b0, 0.4);
    scene.add(hemi);

    // Build room
    buildRoom(scene, preset);

    // Animation loop
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      isMountedRef.current = false;
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animFrameRef.current);
      controls.dispose();
      renderer.dispose();
      Object.values(furnitureObjectsRef.current).forEach(disposeObject);
      furnitureObjectsRef.current = {};
      if (previewHelperRef.current) {
        scene.remove(previewHelperRef.current);
        previewHelperRef.current.geometry.dispose();
        previewHelperRef.current.material.dispose();
        previewHelperRef.current = null;
      }
      if (roomGroupRef.current) disposeObject(roomGroupRef.current);
      if (gridHelperRef.current) {
        gridHelperRef.current.geometry.dispose();
        if (gridHelperRef.current.material) {
          const materials = Array.isArray(gridHelperRef.current.material)
            ? gridHelperRef.current.material
            : [gridHelperRef.current.material];
          materials.forEach((material) => material.dispose());
        }
      }
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []); // only on mount

  useEffect(() => {
    if (!sceneRef.current) return;
    const isNight = currentDesign.roomSettings?.environment === 'night';
    const intensity = Math.max(0.2, Math.min(1.5, Number(currentDesign.roomSettings?.lighting?.intensity) || 1));
    const backgroundColor = isNight ? '#34332F' : '#E8E3DB';
    sceneRef.current.background = new THREE.Color(backgroundColor);
    if (sceneRef.current.fog) sceneRef.current.fog.color.set(backgroundColor);
    if (ambientLightRef.current) ambientLightRef.current.intensity = (isNight ? 0.3 : 0.6) * intensity;
    if (sunLightRef.current) {
      sunLightRef.current.intensity = (isNight ? 0.15 : 1.8) * intensity;
      sunLightRef.current.color.set(
        isNight
          ? '#A8B8D0'
          : currentDesign.roomSettings?.lighting?.temperature === 'cool'
            ? '#EAF2FF'
            : '#FFF8E7'
      );
    }
  }, [currentDesign.roomSettings]);

  // ─── Rebuild room when preset changes ────────────────────────────────────────
  useEffect(() => {
    if (!sceneRef.current) return;
    buildRoom(sceneRef.current, preset);
  }, [preset, buildRoom]);

  // ─── Toggle grid ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (gridHelperRef.current) gridHelperRef.current.visible = showGrid;
  }, [showGrid]);

  // ─── Sync placedItems → Three.js objects ────────────────────────────────────
  useEffect(() => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;
    const placedItems = currentDesign?.placedItems || [];
    const currentIds = new Set(placedItems.map(i => i.instanceId));
    const roomDefaults = ROOM_PRESETS[preset] || ROOM_PRESETS['Living Room'];
    const roomDimensions = currentDesign.roomDimensions || { width: roomDefaults.width, length: roomDefaults.length };
    currentFurnitureIdsRef.current = currentIds;
    currentFurnitureItemsRef.current = new Map(placedItems.map((item) => [item.instanceId, item]));

    // Remove objects no longer in list
    Object.keys(furnitureObjectsRef.current).forEach(id => {
      if (!currentIds.has(id)) {
        scene.remove(furnitureObjectsRef.current[id]);
        disposeObject(furnitureObjectsRef.current[id]);
        delete furnitureObjectsRef.current[id];
        setLoadingItems((items) => {
          const next = { ...items };
          delete next[id];
          return next;
        });
        setModelProgress((progress) => {
          const next = { ...progress };
          delete next[id];
          return next;
        });
        setModelErrors((errors) => {
          const next = { ...errors };
          delete next[id];
          return next;
        });
      }
    });

    const installFurniture = (item, model, isActualModel = false) => {
      if (!currentFurnitureIdsRef.current.has(item.instanceId) || !isMountedRef.current) {
        disposeObject(model);
        return;
      }

      if (isActualModel) {
        const materialSlots = new Set();
        model.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach((material) => {
            if (material.name?.trim()) materialSlots.add(material.name.trim());
          });
        });
        registerModelMaterialSlots(item.instanceId, [...materialSlots]);
      }

      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const width = Math.max(0.01, (item.dimensions?.width || 100) / 100);
      const height = Math.max(0.01, (item.dimensions?.height || 70) / 100);
      const depth = Math.max(0.01, (item.dimensions?.depth || 100) / 100);
      const scaleX = width / Math.max(size.x, 0.001);
      const scaleY = height / Math.max(size.y, 0.001);
      const scaleZ = depth / Math.max(size.z, 0.001);
      model.scale.set(scaleX, scaleY, scaleZ);
      model.position.set(-center.x * scaleX, -bounds.min.y * scaleY, -center.z * scaleZ);

      const group = new THREE.Group();
      group.add(model);
      const color = parseInt((item.colorHex || '#D7CEC2').replace('#', ''), 16);
      model.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          if (material.color && (!item.materialSlot || material.name === item.materialSlot)) {
            material.color.set(color);
          }
        });
      });
      const position = getWorldPosition(item, roomDimensions);
      group.position.set(position.x || 0, position.y || 0, position.z || 0);
      group.rotation.y = position.ry || 0;
      group.scale.setScalar(item.scale ?? item.scale3D ?? 1);
      group.userData = { instanceId: item.instanceId, isFurniture: true };
      scene.add(group);
      furnitureObjectsRef.current[item.instanceId] = group;
      setLoadingItems((items) => ({ ...items, [item.instanceId]: false }));
      setModelProgress((progress) => {
        const next = { ...progress };
        delete next[item.instanceId];
        return next;
      });
      if (item.instanceId === selectedItemIdRef.current) {
        selectedObjectRef.current = group;
        group.traverse((child) => {
          if (child.isMesh) {
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((material) => {
              if (material.emissive) material.emissive.set(0x879078);
              if ('emissiveIntensity' in material) material.emissiveIntensity = 0.3;
            });
          }
        });
      }
    };

    // Add / update objects
    placedItems.forEach(item => {
      if (furnitureObjectsRef.current[item.instanceId]) {
        // Update position & rotation from context
        const obj = furnitureObjectsRef.current[item.instanceId];
        const position = getWorldPosition(item, roomDimensions);
        obj.position.set(position.x ?? 0, position.y ?? 0, position.z ?? 0);
        obj.rotation.y = position.ry ?? 0;
        obj.scale.setScalar(item.scale ?? item.scale3D ?? 1);
        // Update color
        const hex = parseInt((item.colorHex || '#D7CEC2').replace('#', ''), 16);
        obj.traverse(child => {
          if (child.isMesh && child.material && !child.userData.isWood && !child.userData.isMetal) {
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((material) => {
              if (material.color && (!item.materialSlot || material.name === item.materialSlot)) {
                material.color.set(hex);
              }
            });
          }
        });
        return;
      }

      if (activeLoadsRef.current.has(item.instanceId)) return;

      const modelUrl = getModelAssetUrl(item);
      if (modelUrl) {
        activeLoadsRef.current.add(item.instanceId);
        setLoadingItems((items) => ({ ...items, [item.instanceId]: true }));
        setModelErrors((errors) => {
          const next = { ...errors };
          delete next[item.instanceId];
          return next;
        });
        new GLTFLoader().load(
          modelUrl,
          (gltf) => {
            activeLoadsRef.current.delete(item.instanceId);
            if (!isMountedRef.current || !currentFurnitureIdsRef.current.has(item.instanceId)) {
              disposeObject(gltf.scene);
              return;
            }
            setModelErrors((errors) => {
              const next = { ...errors };
              delete next[item.instanceId];
              return next;
            });
            installFurniture(currentFurnitureItemsRef.current.get(item.instanceId) || item, gltf.scene, true);
          },
          (event) => {
            if (!isMountedRef.current || !currentFurnitureIdsRef.current.has(item.instanceId)) return;
            const percent = event.total > 0 ? Math.round((event.loaded / event.total) * 100) : null;
            setModelProgress((progress) => ({ ...progress, [item.instanceId]: percent }));
          },
          (error) => {
            activeLoadsRef.current.delete(item.instanceId);
            if (!isMountedRef.current || !currentFurnitureIdsRef.current.has(item.instanceId)) return;
            console.error(`Could not load 3D model for ${item.name}:`, error);
            setLoadingItems((items) => ({ ...items, [item.instanceId]: false }));
            setModelErrors((errors) => ({ ...errors, [item.instanceId]: 'failed' }));
            if (currentFurnitureIdsRef.current.has(item.instanceId)) {
              installFurniture(item, buildIllustrativePlaceholder(item));
            }
          }
        );
        return;
      }

      setModelErrors((errors) => ({ ...errors, [item.instanceId]: 'missing' }));
      installFurniture(item, buildIllustrativePlaceholder(item));
    });
  }, [currentDesign?.placedItems, currentDesign.roomDimensions, preset, selectedItemId]);

  // ─── Highlight selected item ─────────────────────────────────────────────────
  useEffect(() => {
    Object.entries(furnitureObjectsRef.current).forEach(([id, obj]) => {
      obj.traverse(child => {
        if (child.isMesh) {
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach((material) => {
            if (material.emissive) material.emissive.set(selectedItemIds.includes(id) ? 0x879078 : 0x000000);
            if ('emissiveIntensity' in material) {
              material.emissiveIntensity = selectedItemIds.includes(id) ? 0.3 : 0;
            }
          });
        }
      });
    });
    selectedObjectRef.current = furnitureObjectsRef.current[selectedItemId] || null;
  }, [selectedItemId, selectedItemIds]);

  // ─── Mouse events for selection & drag ───────────────────────────────────────
  const getMouseNDC = useCallback((e) => {
    const rect = mountRef.current.getBoundingClientRect();
    return new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
  }, []);

  const handlePointerDown = useCallback((e) => {
    if (comparisonMode !== 'live') return;
    if (e.button !== 0) return;
    const ndc = getMouseNDC(e);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);

    const furnitureObjects = Object.values(furnitureObjectsRef.current);
    const hits = raycasterRef.current.intersectObjects(furnitureObjects, true);

    if (hits.length > 0) {
      let obj = hits[0].object;
      // Walk up to find the top-level group
      while (obj.parent && !obj.parent.isScene) obj = obj.parent;

      const instanceId = obj.userData.instanceId || null;
      if (e.ctrlKey || e.metaKey) {
        toggleItemSelection(instanceId);
        e.preventDefault();
        return;
      }
      const groupIds = selectedItemIds.includes(instanceId) ? selectedItemIds : [instanceId];
      focusSelectedItem(instanceId);
      selectedObjectRef.current = obj;

      if (mode === 'move' || mode === 'rotate') {
        beginDesignTransaction();
        controlsRef.current.enabled = false;
        if (mode === 'move') {
          isDraggingFurnitureRef.current = true;
          const floorHits = raycasterRef.current.intersectObject(floorPlaneRef.current);
          if (floorHits.length > 0) {
            dragStartPointRef.current.copy(floorHits[0].point);
            dragGroupStartsRef.current = groupIds
              .map((id) => {
                const groupObject = furnitureObjectsRef.current[id];
                return groupObject ? {
                  id,
                  position: groupObject.position.clone(),
                  rotation: groupObject.rotation.y,
                } : null;
              })
              .filter(Boolean)
              .sort((a, b) => (a.id === instanceId ? -1 : b.id === instanceId ? 1 : 0));
            placementPreviewByIdRef.current = new Map();
          }
        } else {
          isRotatingFurnitureRef.current = true;
          lastPointerXRef.current = e.clientX;
        }
      }
    } else {
      setSelectedItemId(null);
      selectedObjectRef.current = null;
    }
  }, [mode, getMouseNDC, focusSelectedItem, selectedItemIds, toggleItemSelection, comparisonMode, beginDesignTransaction]);

  const handlePointerMove = useCallback((e) => {
    if (comparisonMode !== 'live') return;
    if (isRotatingFurnitureRef.current && selectedObjectRef.current) {
      selectedObjectRef.current.rotation.y += (e.clientX - lastPointerXRef.current) * 0.01;
      lastPointerXRef.current = e.clientX;
      return;
    }
    if (!isDraggingFurnitureRef.current || !selectedObjectRef.current) return;

    const ndc = getMouseNDC(e);
    raycasterRef.current.setFromCamera(ndc, cameraRef.current);
    const floorHits = raycasterRef.current.intersectObject(floorPlaneRef.current);
    if (floorHits.length === 0) return;

    const pointerPosition = floorHits[0].point;
    const deltaX = pointerPosition.x - dragStartPointRef.current.x;
    const deltaZ = pointerPosition.z - dragStartPointRef.current.z;
    const roomDimensions = currentDesign.roomDimensions || activePreset;
    const movingIds = new Set(dragGroupStartsRef.current.map((entry) => entry.id));
    const stationaryItems = (currentDesign.placedItems || []).filter((item) => !movingIds.has(item.instanceId));
    const anchor = dragGroupStartsRef.current[0];
    if (!anchor) return;
    const anchorItem = (currentDesign.placedItems || []).find((placed) => placed.instanceId === anchor.id);
    if (!anchorItem) return;
    const anchorDesired = {
      x: anchor.position.x + deltaX,
      y: anchor.position.y,
      z: anchor.position.z + deltaZ,
      ry: anchor.rotation,
    };
    const anchorResult = computePlacement({
      item: anchorItem,
      items: stationaryItems,
      desiredPosition: anchorDesired,
      roomDimensions,
      snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
      gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
    });
    const groupDeltaX = anchorResult.position.x - anchorDesired.x;
    const groupDeltaZ = anchorResult.position.z - anchorDesired.z;
    dragGroupStartsRef.current.forEach((start) => {
      const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === start.id);
      const object = furnitureObjectsRef.current[start.id];
      if (!item || !object) return;
      const desiredPosition = start.id === anchor.id
        ? anchorDesired
        : {
          x: start.position.x + deltaX + groupDeltaX,
          y: start.position.y,
          z: start.position.z + deltaZ + groupDeltaZ,
          ry: start.rotation,
        };
      const result = start.id === anchor.id
        ? anchorResult
        : computePlacement({
          item,
          items: stationaryItems,
          desiredPosition,
          roomDimensions,
          snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
          gridSize: 0,
        });
      object.position.set(result.position.x, result.position.y, result.position.z);
      object.rotation.y = result.position.ry || 0;
      placementPreviewByIdRef.current.set(start.id, result);
      if (start.id === selectedObjectRef.current.userData.instanceId) {
        setPlacementPreview(result);
        placementPreviewRef.current = result;
        if (!previewHelperRef.current && sceneRef.current) {
          previewHelperRef.current = new THREE.BoxHelper(object, 0x879078);
          sceneRef.current.add(previewHelperRef.current);
        }
        if (previewHelperRef.current) {
          previewHelperRef.current.setFromObject(object);
          previewHelperRef.current.material.color.set(result.warnings.length ? 0xdc2626 : 0x879078);
        }
      }
    });
  }, [currentDesign.placedItems, currentDesign.roomDimensions, currentDesign.roomSettings, getMouseNDC, preset, comparisonMode, activePreset]);

  const handlePointerUp = useCallback(() => {
    if ((isDraggingFurnitureRef.current || isRotatingFurnitureRef.current) && selectedObjectRef.current) {
      const wasDragging = isDraggingFurnitureRef.current;
      const wasRotating = isRotatingFurnitureRef.current;
      controlsRef.current.enabled = true;
      isDraggingFurnitureRef.current = false;
      isRotatingFurnitureRef.current = false;

      const ids = wasDragging
        ? dragGroupStartsRef.current.map((entry) => entry.id)
        : [selectedObjectRef.current.userData.instanceId];
      const updates = ids.map((id) => {
        const obj = furnitureObjectsRef.current[id];
        const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === id);
        if (!obj || !item) return null;
        let result = placementPreviewByIdRef.current.get(id);
        if (!result) {
          result = computePlacement({
            item,
            items: (currentDesign.placedItems || []).filter((placed) => placed.instanceId !== id),
            desiredPosition: {
              x: obj.position.x,
              y: obj.position.y,
              z: obj.position.z,
              ry: obj.rotation.y,
            },
            roomDimensions: currentDesign.roomDimensions || activePreset,
            snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
            gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
          });
        }
        obj.position.set(result.position.x, result.position.y, result.position.z);
        obj.rotation.y = result.position.ry ?? obj.rotation.y;
        return {
          instanceId: id,
          updates: {
            pos3D: {
              x: obj.position.x,
              y: obj.position.y,
              z: obj.position.z,
              ry: obj.rotation.y,
            },
            rotation: (obj.rotation.y * 180) / Math.PI,
            elevation: obj.position.y,
            surfaceAttachment: result.attachment || (wasRotating ? item.surfaceAttachment : null),
            placementWarnings: result.warnings,
          },
        };
      }).filter(Boolean);
      updateItems(updates);
      if (previewHelperRef.current) previewHelperRef.current.visible = false;
      placementPreviewRef.current = null;
      placementPreviewByIdRef.current.clear();
      dragGroupStartsRef.current = [];
      setPlacementPreview(null);
    }
  }, [currentDesign.placedItems, currentDesign.roomDimensions, currentDesign.roomSettings, activePreset, updateItems]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    el.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      el.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [handlePointerDown, handlePointerMove, handlePointerUp]);

  // ─── Rotate selected item ────────────────────────────────────────────────────
  const rotateSelected = (deg) => {
    if (!selectedObjectRef.current || !selectedItemId) return;
    const obj = selectedObjectRef.current;
    const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === selectedItemId);
    if (!item) return;
    const desiredPosition = {
      x: obj.position.x,
      y: obj.position.y,
      z: obj.position.z,
      ry: obj.rotation.y + (deg * Math.PI) / 180,
    };
    const result = computePlacement({
      item,
      items: currentDesign.placedItems.filter((placed) => placed.instanceId !== selectedItemId),
      desiredPosition,
      roomDimensions: currentDesign.roomDimensions || activePreset,
      snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
      gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
    });
    obj.position.set(result.position.x, result.position.y, result.position.z);
    obj.rotation.y = result.position.ry ?? desiredPosition.ry;
    updateItem(selectedItemId, {
      pos3D: result.position,
      rotation: (obj.rotation.y * 180) / Math.PI,
      elevation: obj.position.y,
      surfaceAttachment: result.attachment || (
        currentDesign.roomSettings?.snapEnabled === false ? item.surfaceAttachment : null
      ),
      placementWarnings: result.warnings,
    });
  };

  const scaleSelected = (delta) => {
    if (!selectedObjectRef.current || !selectedItemId) return;
    const obj = selectedObjectRef.current;
    const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === selectedItemId);
    if (!item) return;
    const newScale = Math.max(
      selectedItem?.minScale ?? 0.5,
      Math.min(selectedItem?.maxScale ?? 2, obj.scale.x + delta)
    );
    obj.scale.setScalar(newScale);
    const scaledItem = { ...item, scale: newScale };
    const result = computePlacement({
      item: scaledItem,
      items: currentDesign.placedItems.filter((placed) => placed.instanceId !== selectedItemId),
      desiredPosition: getWorldPosition(item, currentDesign.roomDimensions || activePreset),
      roomDimensions: currentDesign.roomDimensions || activePreset,
      snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
      gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
    });
    obj.position.set(result.position.x, result.position.y, result.position.z);
    updateItem(selectedItemId, {
      scale: newScale,
      pos3D: result.position,
      elevation: result.position.y,
      surfaceAttachment: result.attachment || (
        currentDesign.roomSettings?.snapEnabled === false ? item.surfaceAttachment : null
      ),
      placementWarnings: result.warnings,
    });
  };

  const handleDelete = () => {
    if (!selectedItemId) return;
    removeItem(selectedItemId);
    selectedObjectRef.current = null;
  };

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const dimensions = currentDesign.roomDimensions || activePreset;
    const distance = Math.max(dimensions.width, dimensions.length || dimensions.depth) * 1.15;
    cameraRef.current.position.set(0, distance * 0.8, distance);
    controlsRef.current.target.set(0, 0.5, 0);
    controlsRef.current.update();
  };

  const placedItems = currentDesign?.placedItems || [];
  const selectedItem = placedItems.find(i => i.instanceId === selectedItemId);
  const selectedPosition = selectedItem ? getWorldPosition(
    selectedItem,
    currentDesign.roomDimensions || activePreset
  ) : null;
  const selectedHalfExtents = selectedItem && selectedPosition
    ? getRotatedHalfExtents({ ...selectedItem, pos3D: selectedPosition })
    : { x: 0, z: 0 };
  const nearestWallDistance = selectedPosition
    ? [
      { name: 'north', distance: (currentDesign.roomDimensions?.length || activePreset.length) / 2 + selectedPosition.z - selectedHalfExtents.z },
      { name: 'south', distance: (currentDesign.roomDimensions?.length || activePreset.length) / 2 - selectedPosition.z - selectedHalfExtents.z },
      { name: 'west', distance: (currentDesign.roomDimensions?.width || activePreset.width) / 2 + selectedPosition.x - selectedHalfExtents.x },
      { name: 'east', distance: (currentDesign.roomDimensions?.width || activePreset.width) / 2 - selectedPosition.x - selectedHalfExtents.x },
    ].sort((a, b) => a.distance - b.distance)[0]
    : null;
  const activeLoadingId = Object.keys(loadingItems).find((id) => loadingItems[id]);
  const missingModelCount = Object.values(modelErrors).filter((status) => status === 'missing').length;
  const failedModelCount = Object.values(modelErrors).filter((status) => status === 'failed').length;

  return (
    <div className="relative flex flex-col h-full bg-[#E8E3DB] rounded-2xl overflow-hidden">

      {/* Top toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-white/90 backdrop-blur-sm border-b border-beige-300 flex-shrink-0 z-10">
        {/* Room preset selector */}
        <div className="flex items-center space-x-2">
          <Layers className="w-4 h-4 text-olive-700" />
          <select
            value={preset}
            onChange={e => setDesignRoomType(e.target.value)}
            className="text-xs font-medium text-charcoal bg-transparent border-none outline-none cursor-pointer"
          >
            {Object.keys(ROOM_PRESETS).map(k => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>

        {/* Mode controls */}
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => setMode('move')}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
              mode === 'move' ? 'bg-charcoal text-ivory' : 'text-charcoal-muted hover:bg-beige-200'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>Move</span>
          </button>
          <button
            onClick={() => setMode('rotate')}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
              mode === 'rotate' ? 'bg-charcoal text-ivory' : 'text-charcoal-muted hover:bg-beige-200'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate</span>
          </button>
          <button
            type="button"
            onClick={() => setRoomSettings({ snapEnabled: currentDesign.roomSettings?.snapEnabled === false })}
            aria-pressed={currentDesign.roomSettings?.snapEnabled !== false}
            className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
              currentDesign.roomSettings?.snapEnabled !== false
                ? 'bg-olive-100 text-olive-800'
                : 'bg-beige-100 text-charcoal-muted'
            }`}
            title="Toggle grid and surface snapping"
          >
            Snap {currentDesign.roomSettings?.snapEnabled === false ? 'Off' : 'On'}
          </button>
        </div>

        {/* View controls */}
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => setShowGrid(v => !v)}
            className={`p-1.5 rounded-full text-xs transition-colors border ${
              showGrid ? 'bg-beige-200 border-beige-400 text-charcoal' : 'border-beige-300 text-charcoal-muted hover:bg-beige-100'
            }`}
            title="Toggle grid"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={resetCamera}
            className="p-1.5 rounded-full border border-beige-300 text-charcoal-muted hover:bg-beige-100 transition-colors"
            title="Reset camera"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Three.js Canvas Mount */}
      <div ref={mountRef} className="flex-1 cursor-grab active:cursor-grabbing" style={{ minHeight: 320 }} />
      {comparisonMode !== 'live' && (
        <div className="absolute left-1/2 top-14 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-olive-300 bg-white/95 px-3 py-2 text-xs shadow-soft">
          <span>Viewing {comparisonMode === 'original' ? 'original' : 'redesigned'} snapshot</span>
          <button type="button" className="font-semibold text-olive-800 underline" onClick={() => setComparisonMode('live')}>
            Return to editing
          </button>
        </div>
      )}
      {placementPreview && (
        <div
          role={placementPreview.warnings.length ? 'alert' : 'status'}
          className={`absolute top-14 right-3 z-10 rounded-full border px-3 py-1.5 text-[10px] shadow-soft ${
            placementPreview.warnings.length
              ? 'border-red-300 bg-red-50 text-red-800'
              : 'border-olive-300 bg-white/90 text-olive-800'
          }`}
        >
          {placementPreview.warnings[0]?.message ||
            (placementPreview.attachment
              ? `Surface snap · ${placementPreview.attachment.surfaceType}`
              : placementPreview.alignment
                ? `${placementPreview.alignment} alignment`
                : 'Placement preview')}
        </div>
      )}
      {renderError && (
        <div role="alert" className="absolute inset-0 z-20 flex items-center justify-center bg-ivory/95 p-6 text-center text-sm text-charcoal">
          {renderError}
        </div>
      )}

      {/* Item count badge */}
      <div className="absolute top-14 left-3 z-10">
        <span className="text-[10px] bg-white/80 backdrop-blur-sm border border-beige-300 px-2.5 py-1 rounded-full text-charcoal-muted">
          {currentDesign.roomDimensions?.width || activePreset.width} m × {currentDesign.roomDimensions?.length || activePreset.length} m
          {' · '}{placedItems.length} piece{placedItems.length !== 1 ? 's' : ''} placed
        </span>
      </div>
      {nearestWallDistance && (
        <div className="absolute top-20 left-3 z-10 rounded-full border border-beige-300 bg-white/85 px-2.5 py-1 text-[10px] text-charcoal-muted">
          Nearest wall: {nearestWallDistance.name} · {Math.max(0, nearestWallDistance.distance).toFixed(2)} m
        </div>
      )}

      {Object.values(loadingItems).some(Boolean) && (
        <div className="absolute top-14 right-3 z-10 flex items-center space-x-1.5 bg-white/90 border border-beige-300 px-2.5 py-1 rounded-full text-[10px] text-charcoal" role="status" aria-live="polite">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>
            Loading {placedItems.find((item) => item.instanceId === activeLoadingId)?.name || 'model'}
            {Number.isFinite(modelProgress[activeLoadingId]) ? ` · ${modelProgress[activeLoadingId]}%` : ''}
          </span>
        </div>
      )}

      {(missingModelCount > 0 || failedModelCount > 0) && (
        <div className="absolute top-24 left-3 z-10 max-w-xs bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg text-[10px] text-amber-800" role="status">
          {missingModelCount > 0 && (
            <p>{missingModelCount} item(s) have no GLB/GLTF asset. Category geometry is an illustrative placeholder, not a product model.</p>
          )}
          {failedModelCount > 0 && (
            <p>{failedModelCount} model file(s) failed to load. Verify the manifest path and GLB/GLTF file; only an illustrative placeholder is shown.</p>
          )}
        </div>
      )}

      {/* Controls hint */}
      <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
        <span className="text-[10px] bg-white/70 backdrop-blur-sm border border-beige-300 px-2.5 py-1 rounded-full text-charcoal-muted">
          Drag furniture to move/rotate · Drag the room to orbit · Scroll to zoom
        </span>
      </div>

      {/* Selected item action panel */}
      {selectedItem && (
        <div className="absolute bottom-10 right-3 z-10 bg-white/95 backdrop-blur-sm border border-beige-300 rounded-2xl p-3 shadow-lg space-y-2 w-44">
          <p className="text-[10px] font-semibold text-charcoal truncate">{selectedItem.name}</p>
          <p className="text-[9px] text-charcoal-muted">
            {selectedItem.dimensions?.width} × {selectedItem.dimensions?.depth} × {selectedItem.dimensions?.height} cm
            {' · elevation '}{Number(selectedItem.elevation || 0).toFixed(2)} m
          </p>
          {getModelAssetDetails(selectedItem)?.referenceOnly && (
            <p className="text-[9px] leading-snug text-amber-800">
              Community reference model; not the exact listed product.
            </p>
          )}

          {/* Rotate */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-charcoal-muted">Rotate</span>
            <div className="flex space-x-1">
              <button onClick={() => rotateSelected(-15)} className="w-6 h-6 rounded bg-beige-200 hover:bg-beige-300 flex items-center justify-center text-xs font-bold">‹</button>
              <button onClick={() => rotateSelected(15)} className="w-6 h-6 rounded bg-beige-200 hover:bg-beige-300 flex items-center justify-center text-xs font-bold">›</button>
            </div>
          </div>

          {/* Scale */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-charcoal-muted">Scale</span>
            <div className="flex space-x-1">
              <button onClick={() => scaleSelected(-0.1)} className="w-6 h-6 rounded bg-beige-200 hover:bg-beige-300 flex items-center justify-center">
                <Minus className="w-3 h-3" />
              </button>
              <button onClick={() => scaleSelected(0.1)} className="w-6 h-6 rounded bg-beige-200 hover:bg-beige-300 flex items-center justify-center">
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Delete */}
          <button
            onClick={handleDelete}
            className="w-full flex items-center justify-center space-x-1 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-medium transition-colors border border-red-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove</span>
          </button>
        </div>
      )}
    </div>
  );
};
