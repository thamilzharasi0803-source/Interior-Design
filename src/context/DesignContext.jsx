import React, { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_ROOM_DESIGNS } from '../data/sampleDesigns';
import { FURNITURE_DATA, enrichFurnitureRecord } from '../data/furnitureData';
import { getFurnitureMetadata } from '../data/furnitureMetadata';
import { DEFAULT_ROOM_SETTINGS, ROOM_PRESETS, getRoomSettingsForPreset } from '../data/roomPresets';
import { getModelAssetUrl } from '../data/modelManifest.js';
import { clampWorldPosition, planToWorld, worldToPlan } from '../services/roomCoordinates.js';
import { computePlacement } from '../services/placement.js';
import api from '../services/api';
import { useAuth } from './AuthContext';

const DesignContext = createContext(null);

const ROOM_DIMENSIONS = Object.fromEntries(
  Object.entries(ROOM_PRESETS).map(([name, preset]) => [
    name,
    { width: preset.width, length: preset.length, unit: 'm' },
  ])
);

const getModelType = (furniture) => {
  if (furniture.modelType && !/\.(glb|gltf)(?:$|[?#])/i.test(furniture.modelType)) {
    return furniture.modelType;
  }
  return {
    sofas: 'sofa',
    chairs: 'chair',
    tables: 'table',
    beds: 'bed',
    cupboards: 'cupboard',
    decorations: 'decor',
  }[furniture.category] || 'sofa';
};

const normalizePlacedItems = (items, roomDimensions, catalogue) => {
  const dimensions = roomDimensions || ROOM_DIMENSIONS['Living Room'];
  return (items || []).map((item) => {
    const furniture = catalogue.find((entry) => entry.id === item.furnitureId);
    const metadata = getFurnitureMetadata({
      id: item.furnitureId || furniture?.id,
      dimensions: item.dimensions || furniture?.dimensions,
    });
    const rotation = Number(item.rotation) || 0;
    const scale = item.scale ?? item.scale3D ?? 1;
    const width = item.width ?? furniture?.canvasSize?.width ?? Math.min(210, Math.max(35, (furniture?.dimensions?.width || 100) * 0.58));
    const height = item.height ?? furniture?.canvasSize?.height ?? Math.min(210, Math.max(35, (furniture?.dimensions?.depth || 60) * 0.58));
    const x = Number.isFinite(Number(item.x)) ? Number(item.x) : 360;
    const y = Number.isFinite(Number(item.y)) ? Number(item.y) : 270;
    const pos3D = item.pos3D || {
      x: ((x + (width * scale) / 2 - 360) / 720) * dimensions.width,
      y: 0,
      z: ((y + (height * scale) / 2 - 270) / 540) * dimensions.length,
      ry: (rotation * Math.PI) / 180,
    };
    const modelUrl = getModelAssetUrl({
      id: item.furnitureId || furniture?.id,
      modelUrl: item.modelUrl || furniture?.modelUrl,
    });

    return {
      ...item,
      furnitureId: item.furnitureId || furniture?.id,
      name: item.name || furniture?.name || 'Furniture item',
      modelUrl,
      modelType: item.modelType || getModelType(furniture || item),
      dimensions: item.dimensions || furniture?.dimensions,
      roomCategory: item.roomCategory || furniture?.roomCategory || metadata.roomCategory,
      subcategoryId: item.subcategoryId || furniture?.subcategoryId || metadata.subcategoryId,
      subcategoryName: item.subcategoryName || furniture?.subcategoryName || metadata.subcategoryName,
      placementType: item.placementType || furniture?.placementType || metadata.placementType,
      supportedSurfaces: item.supportedSurfaces || furniture?.supportedSurfaces || metadata.supportedSurfaces,
      surfaceTypes: item.surfaceTypes || furniture?.surfaceTypes || metadata.surfaceTypes,
      collisionDimensions: item.collisionDimensions || furniture?.collisionDimensions || metadata.collisionDimensions,
      minScale: item.minScale ?? furniture?.minScale ?? metadata.minScale,
      maxScale: item.maxScale ?? furniture?.maxScale ?? metadata.maxScale,
      materialOptions: item.materialOptions || furniture?.materialOptions || metadata.materialOptions,
      width,
      height,
      price: item.price ?? furniture?.price ?? 0,
      pos3D,
      rotation,
      scale,
      scale3D: item.scale3D ?? item.scale ?? 1,
      elevation: Number(item.elevation ?? item.pos3D?.y) || 0,
      surfaceAttachment: item.surfaceAttachment || null,
      colorHex: item.colorHex || furniture?.colors?.[0]?.hex || '#EDE8E0',
      colorName: item.colorName || furniture?.colors?.[0]?.name || 'Default',
    };
  });
};

const normalizeDesign = (design, catalogue) => {
  const roomDimensions = design.roomDimensions || ROOM_DIMENSIONS[design.roomType] || ROOM_DIMENSIONS['Living Room'];
  return {
    ...design,
    roomDimensions,
    roomSettings: {
      ...getRoomSettingsForPreset(design.roomType),
      ...design.roomSettings,
      lighting: {
        ...DEFAULT_ROOM_SETTINGS.lighting,
        ...design.roomSettings?.lighting,
      },
    },
    comparisonSnapshots: design.comparisonSnapshots || { original: null, redesign: null },
    placedItems: normalizePlacedItems(design.placedItems, roomDimensions, catalogue),
  };
};

export const DesignProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();

  // Saved designs list (synced with backend when authenticated)
  const [savedDesigns, setSavedDesigns] = useState(() => {
    try {
      const stored = localStorage.getItem('ar_interior_designs');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return INITIAL_ROOM_DESIGNS;
    } catch (e) {
      return INITIAL_ROOM_DESIGNS;
    }
  });

  const [loadingDesigns, setLoadingDesigns] = useState(false);

  // Available furniture catalogue (loaded from backend SQLite database)
  const [furnitureCatalogue, setFurnitureCatalogue] = useState(FURNITURE_DATA);
  const [loadingFurniture, setLoadingFurniture] = useState(false);
  const [modelMaterialSlots, setModelMaterialSlots] = useState({});

  // Current active design in room canvas
  const [currentDesign, setCurrentDesign] = useState(() => {
    const design = savedDesigns[0] || {
        id: 'new-design',
        name: 'My New Living Room',
        roomType: 'Living Room',
        roomDimensions: { width: 6.0, length: 5.0, unit: 'm' },
        placedItems: [],
      };
    return normalizeDesign(design, FURNITURE_DATA);
  });
  const [pastDesigns, setPastDesigns] = useState([]);
  const [futureDesigns, setFutureDesigns] = useState([]);
  const [comparisonMode, setComparisonMode] = useState('live');
  const [clipboardItem, setClipboardItem] = useState(null);

  const commitDesign = (nextDesign) => {
    setPastDesigns((past) => [...past, currentDesign].slice(-50));
    setFutureDesigns([]);
    setCurrentDesign(typeof nextDesign === 'function' ? nextDesign(currentDesign) : nextDesign);
  };

  // Canvas selection state
  const [selectedItemId, setSelectedItemIdState] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const setSelectedItemId = (instanceId) => {
    setSelectedItemIdState(instanceId);
    setSelectedItemIds(instanceId ? [instanceId] : []);
  };
  const focusSelectedItem = (instanceId) => {
    setSelectedItemIdState(instanceId);
    if (!selectedItemIds.includes(instanceId)) setSelectedItemIds(instanceId ? [instanceId] : []);
  };
  const toggleItemSelection = (instanceId) => {
    const next = selectedItemIds.includes(instanceId)
      ? selectedItemIds.filter((id) => id !== instanceId)
      : [...selectedItemIds, instanceId];
    setSelectedItemIds(next);
    setSelectedItemIdState(next[next.length - 1] || null);
  };

  // Recently viewed furniture
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const stored = localStorage.getItem('ar_recently_viewed');
      return stored ? JSON.parse(stored) : [FURNITURE_DATA[0], FURNITURE_DATA[4], FURNITURE_DATA[8]];
    } catch (e) {
      return [FURNITURE_DATA[0], FURNITURE_DATA[4], FURNITURE_DATA[8]];
    }
  });

  // Fetch furniture catalogue from backend database
  useEffect(() => {
    const fetchFurniture = async () => {
      setLoadingFurniture(true);
      try {
        const res = await api.getFurniture();
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setFurnitureCatalogue(res.data.map(enrichFurnitureRecord));
        }
      } catch (err) {
        console.warn('Backend furniture fetch fallback to local data:', err.message);
      } finally {
        setLoadingFurniture(false);
      }
    };

    fetchFurniture();
  }, []);

  // Fetch authenticated user's saved designs from backend
  useEffect(() => {
    const fetchUserDesigns = async () => {
      const token = api.getToken();
      if (!token || !isAuthenticated) return;

      setLoadingDesigns(true);
      try {
        const res = await api.getSavedDesigns();
        if (res.success && Array.isArray(res.data)) {
          setSavedDesigns(res.data);
          if (res.data.length > 0 && currentDesign.id === 'new-design') {
            setCurrentDesign(normalizeDesign(res.data[0], furnitureCatalogue));
          }
        }
      } catch (err) {
        console.warn('Backend saved designs fetch fallback to local storage:', err.message);
      } finally {
        setLoadingDesigns(false);
      }
    };

    fetchUserDesigns();
  }, [isAuthenticated, user?.id]);

  // Persist saved designs to localStorage as a safety cache
  useEffect(() => {
    try {
      localStorage.setItem('ar_interior_designs', JSON.stringify(savedDesigns));
    } catch (e) {
      console.error('Failed to persist designs cache', e);
    }
  }, [savedDesigns]);

  // Persist recently viewed
  useEffect(() => {
    try {
      localStorage.setItem('ar_recently_viewed', JSON.stringify(recentlyViewed));
    } catch (e) {
      console.error('Failed to persist recently viewed', e);
    }
  }, [recentlyViewed]);

  const addRecentlyViewed = (furniture) => {
    if (!furniture) return;
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((item) => item.id !== furniture.id);
      return [furniture, ...filtered].slice(0, 8);
    });
  };

  // Canvas / designer actions
  const addItemToCanvas = (furniture) => {
    if (!furniture) return;
    const defaultColor = furniture.selectedColor || furniture.colors?.[0] || { name: 'Default', hex: '#EDE8E0' };
    const x = 200 + Math.floor(Math.random() * 60 - 30);
    const y = 160 + Math.floor(Math.random() * 60 - 30);
    const roomDimensions = currentDesign.roomDimensions || ROOM_DIMENSIONS[currentDesign.roomType] || ROOM_DIMENSIONS['Living Room'];
    const width = furniture.canvasSize?.width || Math.min(210, Math.max(35, (furniture.dimensions?.width || 100) * 0.58));
    const height = furniture.canvasSize?.height || Math.min(210, Math.max(35, (furniture.dimensions?.depth || 60) * 0.58));
    const metadata = getFurnitureMetadata(furniture);
    const newItem = {
      ...metadata,
      instanceId: 'inst-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      furnitureId: furniture.id,
      name: furniture.name,
      category: furniture.category,
      x,
      y,
      rotation: 0,
      scale: 1,
      scale3D: 1,
      pos3D: { ...planToWorld({ x, y, width, height, scale: 1, rotation: 0 }, roomDimensions), y: 0 },
      elevation: 0,
      surfaceAttachment: null,
      modelUrl: getModelAssetUrl(furniture),
      modelType: getModelType(furniture),
      colorHex: defaultColor.hex,
      colorName: defaultColor.name,
      width,
      height,
      shape: furniture.shape || 'rounded-rect',
      image: furniture.image || furniture.imageUrl,
      material: furniture.material,
      dimensions: furniture.dimensions,
      price: furniture.price,
    };

    commitDesign((prev) => ({
      ...prev,
      placedItems: [...(prev.placedItems || []), newItem],
    }));

    setSelectedItemId(newItem.instanceId);
    return newItem;
  };

  const updateItem = (instanceId, updates, { recordHistory = true } = {}) => {
    const normalizedUpdates = { ...updates };
    const dimensions = currentDesign.roomDimensions || ROOM_DIMENSIONS[currentDesign.roomType] || ROOM_DIMENSIONS['Living Room'];
    const item = (currentDesign.placedItems || []).find((placedItem) => placedItem.instanceId === instanceId);
    const nextPosition = normalizedUpdates.pos3D;

    if (nextPosition) {
      const canvasPosition = worldToPlan(nextPosition, dimensions, { ...item, ...normalizedUpdates });
      normalizedUpdates.x = canvasPosition.x;
      normalizedUpdates.y = canvasPosition.y;
      normalizedUpdates.rotation = (nextPosition.ry || 0) * (180 / Math.PI);
      normalizedUpdates.elevation = Number(nextPosition.y) || 0;
    } else if (normalizedUpdates.x !== undefined || normalizedUpdates.y !== undefined) {
      normalizedUpdates.pos3D = planToWorld(
        { ...item, ...normalizedUpdates, rotation: normalizedUpdates.rotation ?? item?.rotation },
        dimensions
      );
      normalizedUpdates.elevation = normalizedUpdates.pos3D.y;
    } else if (normalizedUpdates.rotation !== undefined) {
      const scale = item?.scale || 1;
      normalizedUpdates.pos3D = {
        ...(item?.pos3D || {
          x: ((((item?.x ?? 360) + ((item?.width || 100) * scale) / 2 - 360) / 720) * dimensions.width),
          y: 0,
          z: ((((item?.y ?? 270) + ((item?.height || 60) * scale) / 2 - 270) / 540) * dimensions.length),
        }),
        ry: (normalizedUpdates.rotation * Math.PI) / 180,
      };
    }
    if (normalizedUpdates.elevation !== undefined) {
      const currentPosition = normalizedUpdates.pos3D || item?.pos3D || planToWorld(item || {}, dimensions);
      normalizedUpdates.pos3D = {
        ...currentPosition,
        y: Number(normalizedUpdates.elevation) || 0,
        ry: normalizedUpdates.rotation !== undefined
          ? (normalizedUpdates.rotation * Math.PI) / 180
          : currentPosition.ry,
      };
    }

    if (normalizedUpdates.scale !== undefined) {
      normalizedUpdates.scale3D = normalizedUpdates.scale;
    } else if (normalizedUpdates.scale3D !== undefined) {
      normalizedUpdates.scale = normalizedUpdates.scale3D;
    }

    const update = (prev) => ({
      ...prev,
      placedItems: (prev.placedItems || []).map((item) =>
        item.instanceId === instanceId ? { ...item, ...normalizedUpdates } : item
      ),
    });
    if (recordHistory) {
      commitDesign(update);
    } else {
      setCurrentDesign(update);
    }
  };

  const updateItems = (items) => {
    items.forEach(({ instanceId, updates }) => {
      updateItem(instanceId, updates, { recordHistory: false });
    });
  };

  const beginDesignTransaction = () => {
    setPastDesigns((past) => [...past, currentDesign].slice(-50));
    setFutureDesigns([]);
  };

  const removeItem = (instanceId) => {
    commitDesign((prev) => ({
      ...prev,
      placedItems: (prev.placedItems || []).filter((item) => item.instanceId !== instanceId),
    }));
    if (selectedItemIds.includes(instanceId)) {
      const remainingIds = selectedItemIds.filter((id) => id !== instanceId);
      setSelectedItemIds(remainingIds);
      if (selectedItemId === instanceId) {
        setSelectedItemIdState(remainingIds[remainingIds.length - 1] || null);
      }
    }
    setModelMaterialSlots((slots) => {
      const next = { ...slots };
      delete next[instanceId];
      return next;
    });
  };

  const registerModelMaterialSlots = (instanceId, slots) => {
    setModelMaterialSlots((current) => ({ ...current, [instanceId]: slots }));
  };

  const clearCanvas = () => {
    commitDesign((prev) => ({
      ...prev,
      placedItems: [],
    }));
    setSelectedItemId(null);
  };

  const resetRoom = () => {
    const roomDimensions = ROOM_DIMENSIONS[currentDesign.roomType] || ROOM_DIMENSIONS['Living Room'];
    commitDesign((prev) => ({
      ...prev,
      roomDimensions: { ...roomDimensions },
      roomSettings: getRoomSettingsForPreset(prev.roomType),
      placedItems: [],
    }));
    setSelectedItemId(null);
  };

  const setRoomDimensions = (dimensions) => {
    if (!Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.length)) return;
    const previousDimensions = currentDesign.roomDimensions || ROOM_DIMENSIONS[currentDesign.roomType] || ROOM_DIMENSIONS['Living Room'];
    const roomDimensions = {
      width: Math.min(20, Math.max(2, dimensions.width)),
      length: Math.min(20, Math.max(2, dimensions.length)),
      unit: 'm',
    };
    const placedItems = (currentDesign.placedItems || []).map((item) => {
      const position = clampWorldPosition(
        item.pos3D || planToWorld(item, previousDimensions),
        item,
        roomDimensions
      );
      return {
        ...item,
        ...worldToPlan(position, roomDimensions, item),
        pos3D: position,
      };
    });
    commitDesign((prev) => ({ ...prev, roomDimensions, placedItems }));
  };

  const setRoomSettings = (updates) => {
    commitDesign((prev) => ({
      ...prev,
      roomSettings: {
        ...DEFAULT_ROOM_SETTINGS,
        ...prev.roomSettings,
        ...updates,
        lighting: {
          ...DEFAULT_ROOM_SETTINGS.lighting,
          ...prev.roomSettings?.lighting,
          ...updates.lighting,
        },
        openings: updates.openings || prev.roomSettings?.openings || [],
      },
    }));
  };

  const undoDesignChange = () => {
    if (pastDesigns.length === 0) return;
    const previous = pastDesigns[pastDesigns.length - 1];
    setPastDesigns((past) => past.slice(0, -1));
    setFutureDesigns((future) => [currentDesign, ...future].slice(0, 50));
    setCurrentDesign(previous);
    setSelectedItemId(null);
  };

  const redoDesignChange = () => {
    if (futureDesigns.length === 0) return;
    const next = futureDesigns[0];
    setFutureDesigns((future) => future.slice(1));
    setPastDesigns((past) => [...past, currentDesign].slice(-50));
    setCurrentDesign(next);
    setSelectedItemId(null);
  };

  const addCopiedCanvasItem = (item) => {
    const dimensions = currentDesign.roomDimensions || ROOM_DIMENSIONS[currentDesign.roomType] || ROOM_DIMENSIONS['Living Room'];
    const nextX = Math.min(720 - (item.width || 100) * (item.scale || 1), item.x + 30);
    const nextY = Math.min(540 - (item.height || 60) * (item.scale || 1), item.y + 30);
    const newInstanceId = 'inst-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const copiedItem = {
      ...item,
      instanceId: newInstanceId,
      elevation: 0,
      surfaceAttachment: null,
    };
    const placement = computePlacement({
      item: copiedItem,
      items: currentDesign.placedItems || [],
      desiredPosition: planToWorld(
        { ...copiedItem, x: nextX, y: nextY, elevation: 0 },
        dimensions
      ),
      roomDimensions: dimensions,
      snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
      gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
    });
    const planPosition = worldToPlan(placement.position, dimensions, copiedItem);
    const newItem = {
      ...copiedItem,
      ...planPosition,
      elevation: placement.position.y,
      surfaceAttachment: placement.attachment,
      placementWarnings: placement.warnings,
      pos3D: placement.position,
    };
    commitDesign((prev) => ({
      ...prev,
      placedItems: [...(prev.placedItems || []), newItem],
    }));
    setSelectedItemId(newItem.instanceId);
    return newItem;
  };

  const duplicateCanvasItem = (instanceId) => {
    const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === instanceId);
    if (item) addCopiedCanvasItem(item);
  };

  const copyCanvasItem = (instanceId) => {
    const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === instanceId);
    if (item) setClipboardItem(JSON.parse(JSON.stringify(item)));
  };

  const pasteCanvasItem = () => {
    if (clipboardItem) addCopiedCanvasItem(clipboardItem);
  };

  const setDesignRoomType = (roomType) => {
    const presetSettings = getRoomSettingsForPreset(roomType);
    commitDesign((prev) => ({
      ...prev,
      roomType,
      roomDimensions: { ...(ROOM_DIMENSIONS[roomType] || prev.roomDimensions || ROOM_DIMENSIONS['Living Room']) },
      roomSettings: {
        ...presetSettings,
        environment: prev.roomSettings?.environment || presetSettings.environment,
        lighting: {
          ...presetSettings.lighting,
          ...prev.roomSettings?.lighting,
        },
        snapEnabled: prev.roomSettings?.snapEnabled ?? presetSettings.snapEnabled,
        gridSize: prev.roomSettings?.gridSize ?? presetSettings.gridSize,
        openings: prev.roomSettings?.openings || presetSettings.openings,
      },
    }));
  };

  const setDesignName = (name) => {
    setCurrentDesign((prev) => ({
      ...prev,
      name,
    }));
  };

  // Save or update room design with database synchronization
  const saveCurrentDesign = async (customName) => {
    const title = customName || currentDesign.name || currentDesign.designName || 'Untitled Scandinavian Space';
    const roomDimensions = currentDesign.roomDimensions || ROOM_DIMENSIONS[currentDesign.roomType] || ROOM_DIMENSIONS['Living Room'];
    const placedItems = normalizePlacedItems(currentDesign.placedItems, roomDimensions, furnitureCatalogue);
    const thumbnail =
      placedItems?.[0]?.image ||
      currentDesign.thumbnail ||
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80';

    const payload = {
      designName: title,
      roomType: currentDesign.roomType || 'Living Room',
      furnitureItems: placedItems,
      roomDimensions,
      roomSettings: currentDesign.roomSettings || getRoomSettingsForPreset(currentDesign.roomType),
      comparisonSnapshots: currentDesign.comparisonSnapshots || { original: null, redesign: null },
      thumbnail,
    };

    const token = api.getToken();
    if (token && isAuthenticated) {
      try {
        const isExistingInDb = Boolean(currentDesign.furnitureItems);
        let response;
        if (isExistingInDb) {
          response = await api.updateDesign(currentDesign.id, payload);
        } else {
          response = await api.saveDesign(payload);
        }

        if (!response.success || !response.data) throw new Error('The server did not confirm that the design was saved.');
        const savedData = normalizeDesign(response.data, furnitureCatalogue);
        setCurrentDesign(savedData);
        setSavedDesigns((prev) => {
          const exists = prev.findIndex((d) => d.id === savedData.id);
          if (exists >= 0) {
            const copy = [...prev];
            copy[exists] = savedData;
            return copy;
          }
          return [savedData, ...prev];
        });
        return savedData;
      } catch (err) {
        throw new Error(`Could not save your design to the account: ${err.message}`);
      }
    }

    // Local / Offline fallback
    const localDesign = normalizeDesign({
      ...currentDesign,
      roomDimensions,
      placedItems,
      roomSettings: currentDesign.roomSettings || getRoomSettingsForPreset(currentDesign.roomType),
      comparisonSnapshots: currentDesign.comparisonSnapshots || { original: null, redesign: null },
      id: currentDesign.id.startsWith('new-') ? 'design-' + Date.now() : currentDesign.id,
      name: title,
      designName: title,
      updatedAt: new Date().toISOString(),
      thumbnail,
    }, furnitureCatalogue);

    setSavedDesigns((prev) => {
      const idx = prev.findIndex((d) => d.id === localDesign.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = localDesign;
        return copy;
      }
      return [localDesign, ...prev];
    });
    setCurrentDesign(localDesign);
    return localDesign;
  };

  const loadDesign = async (designId) => {
    // Check local list first
    const target = savedDesigns.find((d) => d.id === designId);
    if (target) {
      setCurrentDesign(normalizeDesign({ ...target, name: target.designName || target.name }, furnitureCatalogue));
      setPastDesigns([]);
      setFutureDesigns([]);
      setSelectedItemId(null);
      setComparisonMode('live');
      return true;
    }

    // If not in local list, attempt to fetch from backend
    const token = api.getToken();
    if (token) {
      try {
        const res = await api.getDesignById(designId);
        if (res.success && res.data) {
          setCurrentDesign(normalizeDesign({ ...res.data, name: res.data.designName || res.data.name }, furnitureCatalogue));
          setPastDesigns([]);
          setFutureDesigns([]);
          setSelectedItemId(null);
          setComparisonMode('live');
          return true;
        }
      } catch (e) {
        console.error('Error fetching design from backend:', e);
      }
    }
    return false;
  };

  const createNewDesign = (roomType = 'Living Room') => {
    const freshDesign = {
      id: 'new-' + Date.now(),
      name: `New Scandinavian ${roomType}`,
      roomType,
      roomDimensions: { ...(ROOM_DIMENSIONS[roomType] || ROOM_DIMENSIONS['Living Room']) },
      roomSettings: getRoomSettingsForPreset(roomType),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      placedItems: [],
      comparisonSnapshots: { original: null, redesign: null },
    };
    setCurrentDesign(freshDesign);
    setPastDesigns([]);
    setFutureDesigns([]);
    setSelectedItemId(null);
    return freshDesign;
  };

  const deleteDesign = async (designId) => {
    const token = api.getToken();
    if (token && isAuthenticated) {
      try {
        await api.deleteDesign(designId);
      } catch (err) {
        throw new Error(`Could not delete the saved design: ${err.message}`);
      }
    }

    setSavedDesigns((prev) => prev.filter((d) => d.id !== designId));
    if (currentDesign.id === designId) {
      const remaining = savedDesigns.filter((d) => d.id !== designId);
      if (remaining.length > 0) {
        setCurrentDesign(remaining[0]);
      } else {
        createNewDesign();
      }
    }
  };

  const duplicateDesign = async (designId) => {
    const target = savedDesigns.find((d) => d.id === designId);
    if (!target) return;

    const duplicatePayload = {
      designName: `${target.name || target.designName} (Copy)`,
      roomType: target.roomType,
      furnitureItems: target.placedItems || [],
      roomDimensions: target.roomDimensions || ROOM_DIMENSIONS[target.roomType] || ROOM_DIMENSIONS['Living Room'],
      roomSettings: target.roomSettings || getRoomSettingsForPreset(target.roomType),
      comparisonSnapshots: target.comparisonSnapshots || { original: null, redesign: null },
      thumbnail: target.thumbnail,
    };

    const token = api.getToken();
    if (token && isAuthenticated) {
      try {
        const res = await api.saveDesign(duplicatePayload);
        if (!res.success || !res.data) throw new Error('The server did not confirm that the design was duplicated.');
        setSavedDesigns((prev) => [res.data, ...prev]);
        return res.data;
      } catch (err) {
        throw new Error(`Could not duplicate the design to the account: ${err.message}`);
      }
    }

    const duplicated = {
      ...target,
      id: 'design-' + Date.now(),
      name: `${target.name || target.designName} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setSavedDesigns((prev) => [duplicated, ...prev]);
    return duplicated;
  };

  const selectedItem = (currentDesign.placedItems || []).find(
    (item) => item.instanceId === selectedItemId
  );
  const comparisonSnapshot = comparisonMode === 'live'
    ? null
    : currentDesign.comparisonSnapshots?.[comparisonMode];
  const displayDesign = comparisonSnapshot
    ? { ...currentDesign, ...comparisonSnapshot }
    : currentDesign;

  const captureDesignSnapshot = (name) => {
    if (!['original', 'redesign'].includes(name)) return;
    const snapshot = JSON.parse(JSON.stringify({
      placedItems: currentDesign.placedItems || [],
      roomDimensions: currentDesign.roomDimensions,
      roomSettings: currentDesign.roomSettings || getRoomSettingsForPreset(currentDesign.roomType),
      capturedAt: new Date().toISOString(),
    }));
    commitDesign((prev) => ({
      ...prev,
      comparisonSnapshots: {
        ...prev.comparisonSnapshots,
        [name]: snapshot,
      },
    }));
    setComparisonMode('live');
  };

  const changeComparisonMode = (mode) => {
    setComparisonMode(['live', 'original', 'redesign'].includes(mode) ? mode : 'live');
    if (mode !== 'live') setSelectedItemId(null);
  };

  return (
    <DesignContext.Provider
      value={{
        savedDesigns,
        loadingDesigns,
        furnitureCatalogue,
        loadingFurniture,
        currentDesign,
        displayDesign,
        comparisonMode,
        selectedItemId,
        selectedItemIds,
        selectedItem,
        modelMaterialSlots,
        registerModelMaterialSlots,
        recentlyViewed,
        addRecentlyViewed,
        setSelectedItemId,
        focusSelectedItem,
        toggleItemSelection,
        addItemToCanvas,
        updateItem,
        updateItems,
        beginDesignTransaction,
        removeItem,
        clearCanvas,
        resetRoom,
        setRoomDimensions,
        setRoomSettings,
        canUndo: pastDesigns.length > 0,
        canRedo: futureDesigns.length > 0,
        undoDesignChange,
        redoDesignChange,
        duplicateCanvasItem,
        copyCanvasItem,
        pasteCanvasItem,
        hasCopiedItem: Boolean(clipboardItem),
        captureDesignSnapshot,
        setComparisonMode: changeComparisonMode,
        setDesignRoomType,
        setDesignName,
        saveCurrentDesign,
        loadDesign,
        createNewDesign,
        deleteDesign,
        duplicateDesign,
      }}
    >
      {children}
    </DesignContext.Provider>
  );
};

export const useDesign = () => {
  const context = useContext(DesignContext);
  if (!context) {
    throw new Error('useDesign must be used within a DesignProvider');
  }
  return context;
};
