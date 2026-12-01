import React, { useState } from 'react';
import {
  RotateCw,
  Trash2,
  Copy,
  Palette,
  Sliders,
  Save,
  RotateCcw,
  Box,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { FURNITURE_DATA } from '../../data/furnitureData';
import { FLOOR_MATERIALS, ROOM_PRESETS, WALL_TEXTURES } from '../../data/roomPresets';
import { getDesignBudget } from '../../services/designBudget';
import { computePlacement } from '../../services/placement';
import { planToWorld } from '../../services/roomCoordinates';

const BudgetSummary = ({ budget }) => (
  <section className="rounded-2xl border border-beige-300 bg-white p-3">
    <div className="mb-2 flex items-center justify-between text-xs">
      <span className="font-semibold text-charcoal-muted">Room budget · {budget.quantity} items</span>
      <span className="font-serif font-bold text-charcoal">${budget.total.toLocaleString()}</span>
    </div>
    {budget.categories.length > 0 ? (
      <div className="space-y-1">
        {budget.categories.map((category) => (
          <div key={category.name} className="flex justify-between gap-2 text-[10px] text-charcoal-muted">
            <span className="truncate">{category.name} · {category.quantity}</span>
            <span>${category.subtotal.toLocaleString()}</span>
          </div>
        ))}
      </div>
    ) : (
      <p className="text-[10px] text-charcoal-muted">Add furniture to see category subtotals.</p>
    )}
  </section>
);

export const PropertyPanel = ({ onOpen3D }) => {
  const {
    currentDesign,
    selectedItem,
    selectedItemId,
    selectedItemIds,
    modelMaterialSlots,
    setSelectedItemId,
    updateItem,
    removeItem,
    clearCanvas,
    duplicateCanvasItem,
    saveCurrentDesign,
    setDesignName,
    setDesignRoomType,
    setRoomDimensions,
    setRoomSettings,
    captureDesignSnapshot,
    comparisonMode,
    setComparisonMode,
    copyCanvasItem,
    hasCopiedItem,
    pasteCanvasItem,
  } = useDesign();

  const [savedAlert, setSavedAlert] = useState(false);
  const [saving, setSaving] = useState(false);
  const [designTitle, setDesignTitle] = useState(currentDesign.name);
  const [saveError, setSaveError] = useState('');
  const [dimensionInputs, setDimensionInputs] = useState({
    width: String(currentDesign.roomDimensions?.width || 6.5),
    length: String(currentDesign.roomDimensions?.length || 5),
  });

  // Sync title with active design
  React.useEffect(() => {
    setDesignTitle(currentDesign.name);
  }, [currentDesign.name]);

  React.useEffect(() => {
    setDimensionInputs({
      width: String(currentDesign.roomDimensions?.width || 6.5),
      length: String(currentDesign.roomDimensions?.length || 5),
    });
  }, [currentDesign.roomDimensions?.width, currentDesign.roomDimensions?.length]);

  // Lookup original furniture metadata for available color choices
  const originalFurniture = selectedItem
    ? FURNITURE_DATA.find((f) => f.id === selectedItem.furnitureId)
    : null;

  const availableColors = originalFurniture?.colors || [
    { name: 'Warm Cream', hex: '#EDE8E0' },
    { name: 'Oatmeal Beige', hex: '#D7CEC2' },
    { name: 'Muted Olive', hex: '#879078' },
    { name: 'Nordic Charcoal', hex: '#373733' },
  ];

  const applyTransform = (updates, snapEnabled = roomSettings.snapEnabled !== false) => {
    if (!selectedItem) return;
    const dimensions = currentDesign.roomDimensions || { width: 6.5, length: 5 };
    const candidate = { ...selectedItem, ...updates };
    const currentPosition = selectedItem.pos3D || planToWorld(selectedItem, dimensions);
    const desiredPosition = {
      ...currentPosition,
      y: updates.elevation ?? currentPosition.y ?? 0,
      ry: updates.rotation !== undefined ? (updates.rotation * Math.PI) / 180 : currentPosition.ry,
    };
    const result = computePlacement({
      item: candidate,
      items: (currentDesign.placedItems || []).filter((item) => item.instanceId !== selectedItem.instanceId),
      desiredPosition,
      roomDimensions: dimensions,
      snapEnabled,
      gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
    });
    updateItem(selectedItem.instanceId, {
      ...updates,
      pos3D: result.position,
      elevation: result.position.y,
      surfaceAttachment: result.attachment || (
        !snapEnabled && updates.elevation === undefined ? selectedItem.surfaceAttachment : null
      ),
      placementWarnings: result.warnings,
    });
  };

  const handleRotate = (angle) => applyTransform({ rotation: angle });

  const handleRotateBy = (delta) => {
    if (!selectedItem) return;
    const currentRot = selectedItem.rotation || 0;
    const newRot = (currentRot + delta) % 360;
    applyTransform({ rotation: newRot });
  };

  const handleScaleChange = (e) => {
    if (!selectedItem) return;
    applyTransform({ scale: parseFloat(e.target.value) });
  };

  const handleColorChange = (color) => {
    if (!selectedItem) return;
    updateItem(selectedItem.instanceId, {
      colorHex: color.hex,
      colorName: color.name,
    });
  };

  const handleDuplicate = () => {
    if (!selectedItem) return;
    duplicateCanvasItem(selectedItem.instanceId);
  };

  const handleSave = async () => {
    setSaveError('');
    setSaving(true);
    try {
      await saveCurrentDesign(designTitle);
      setSavedAlert(true);
      setTimeout(() => setSavedAlert(false), 2500);
    } catch (e) {
      setSaveError(e.message || 'The design could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleDimensionChange = (key, value) => {
    setDimensionInputs((inputs) => ({ ...inputs, [key]: value }));
    const parsedValue = Number.parseFloat(value);
    if (Number.isFinite(parsedValue)) {
      const currentDimensions = currentDesign.roomDimensions || { width: 6.5, length: 5 };
      setRoomDimensions({ ...currentDimensions, [key]: parsedValue });
    }
  };

  const budget = getDesignBudget(currentDesign.placedItems || [], FURNITURE_DATA);
  const roomSettings = currentDesign.roomSettings || {};
  const materialSlots = selectedItem ? modelMaterialSlots[selectedItem.instanceId] || [] : [];

  const addOpening = (type, wall) => {
    const openings = roomSettings.openings || [];
    if (openings.some((opening) => opening.wall === wall)) return;
    setRoomSettings({
      openings: [
        ...openings,
        {
          id: `${type}-${wall}-${Date.now()}`,
          type,
          wall,
          width: type === 'door' ? 0.9 : 1.2,
          height: type === 'door' ? 2 : 1.2,
          sill: type === 'door' ? 0 : 0.9,
          offset: 0,
        },
      ],
    });
  };

  const updateOpening = (id, updates) => {
    if (updates.wall && (roomSettings.openings || []).some((opening) =>
      opening.id !== id && opening.wall === updates.wall
    )) return;
    setRoomSettings({
      openings: (roomSettings.openings || []).map((opening) =>
        opening.id === id ? { ...opening, ...updates } : opening
      ),
    });
  };

  const removeOpening = (id) => {
    setRoomSettings({
      openings: (roomSettings.openings || []).filter((opening) => opening.id !== id),
    });
  };

  return (
    <aside className="w-full sm:w-80 md:w-88 bg-ivory border-l border-beige-300 p-5 flex flex-col h-full overflow-y-auto">
      {/* Save Status Notification Banner */}
      {savedAlert && (
        <div className="mb-4 p-3 bg-olive-100 border border-olive-300 rounded-2xl flex items-center space-x-2 text-olive-800 text-xs font-medium animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-olive-600" />
          <span>Room design saved to My Designs!</span>
        </div>
      )}
      {saveError && (
        <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{saveError}</span>
        </div>
      )}
      <div className="mb-5">
        <BudgetSummary budget={budget} />
      </div>

      {!selectedItem && (
        <>
      <div className="space-y-3 rounded-2xl border border-beige-300 bg-white p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">Room Appearance</h3>
        <label className="flex items-center justify-between gap-3 text-xs text-charcoal">
          Wall colour
          <input
            type="color"
            value={roomSettings.wallColor || '#F7F5F0'}
            onChange={(event) => setRoomSettings({ wallColor: event.target.value })}
            className="h-8 w-12 cursor-pointer rounded border border-beige-300 bg-white p-0.5"
          />
        </label>
        <label className="block text-xs text-charcoal">
          Floor material
          <select
            value={roomSettings.floorMaterial || 'oak'}
            onChange={(event) => setRoomSettings({ floorMaterial: event.target.value })}
            className="mt-1 w-full rounded-xl border border-beige-300 bg-white px-3 py-2"
          >
            {Object.entries(FLOOR_MATERIALS).map(([id, material]) => (
              <option key={id} value={id}>{material.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-charcoal">
          Wall texture
          <select
            value={roomSettings.wallTexture || 'smooth'}
            onChange={(event) => setRoomSettings({ wallTexture: event.target.value })}
            className="mt-1 w-full rounded-xl border border-beige-300 bg-white px-3 py-2"
          >
            {Object.entries(WALL_TEXTURES).map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-charcoal">
          Environment
          <select
            value={roomSettings.environment || 'day'}
            onChange={(event) => setRoomSettings({ environment: event.target.value })}
            className="mt-1 w-full rounded-xl border border-beige-300 bg-white px-3 py-2"
          >
            <option value="day">Day</option>
            <option value="night">Night</option>
          </select>
        </label>
        <label className="block text-xs text-charcoal">
          Lighting intensity · {Number(roomSettings.lighting?.intensity ?? 1).toFixed(1)}
          <input
            type="range"
            min="0.2"
            max="1.5"
            step="0.1"
            value={roomSettings.lighting?.intensity ?? 1}
            onChange={(event) => setRoomSettings({
              lighting: { ...roomSettings.lighting, intensity: Number(event.target.value) },
            })}
            className="mt-1 w-full accent-olive-600"
          />
        </label>
        <label className="block text-xs text-charcoal">
          Light temperature
          <select
            value={roomSettings.lighting?.temperature || 'warm'}
            onChange={(event) => setRoomSettings({
              lighting: { ...roomSettings.lighting, temperature: event.target.value },
            })}
            className="mt-1 w-full rounded-xl border border-beige-300 bg-white px-3 py-2"
          >
            <option value="warm">Warm</option>
            <option value="cool">Cool</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-3 text-xs text-charcoal">
          Grid and surface snapping
          <input
            type="checkbox"
            checked={roomSettings.snapEnabled !== false}
            onChange={(event) => setRoomSettings({ snapEnabled: event.target.checked })}
            className="h-4 w-4 accent-olive-600"
          />
        </label>
        <label className="block text-xs text-charcoal">
          Grid spacing · metres
          <input
            type="number"
            min="0"
            max="1"
            step="0.05"
            value={roomSettings.gridSize ?? 0.1}
            onChange={(event) => setRoomSettings({ gridSize: Number(event.target.value) || 0 })}
            className="mt-1 w-full rounded-xl border border-beige-300 bg-white px-3 py-2"
          />
        </label>
      </div>

      <div className="space-y-3 rounded-2xl border border-beige-300 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">Doors & Windows</h3>
          <span className="text-[10px] text-charcoal-muted">One opening per wall</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => addOpening('door', 'south')}
            disabled={(roomSettings.openings || []).some((opening) => opening.wall === 'south')}
            className="rounded-lg border border-beige-300 px-2 py-2 text-[10px] text-charcoal disabled:opacity-40"
          >
            Add south door
          </button>
          <button
            type="button"
            onClick={() => addOpening('window', 'north')}
            disabled={(roomSettings.openings || []).some((opening) => opening.wall === 'north')}
            className="rounded-lg border border-beige-300 px-2 py-2 text-[10px] text-charcoal disabled:opacity-40"
          >
            Add north window
          </button>
        </div>
        {(roomSettings.openings || []).map((opening) => (
          <div key={opening.id} className="space-y-2 rounded-xl bg-beige-100 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium capitalize text-charcoal">{opening.type} opening</span>
              <button type="button" onClick={() => removeOpening(opening.id)} className="text-[10px] text-red-700 underline">
                Remove
              </button>
            </div>
            <label className="block text-[10px] text-charcoal-muted">
              Wall
              <select
                value={opening.wall}
                onChange={(event) => updateOpening(opening.id, { wall: event.target.value })}
                className="mt-1 w-full rounded-lg border border-beige-300 bg-white px-2 py-1.5 text-xs text-charcoal"
              >
                {['north', 'south', 'west', 'east'].map((wall) => (
                  <option key={wall} value={wall}>{wall}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['width', 'height', 'offset', ...(opening.type === 'window' ? ['sill'] : [])].map((key) => (
                <label key={key} className="text-[10px] capitalize text-charcoal-muted">
                  {key} · m
                  <input
                    type="number"
                    min={key === 'offset' ? '-8' : '0.2'}
                    max="8"
                    step="0.1"
                    value={opening[key] ?? 0}
                    onChange={(event) => updateOpening(opening.id, { [key]: Number(event.target.value) })}
                    className="mt-1 w-full rounded-lg border border-beige-300 bg-white px-2 py-1.5 text-xs text-charcoal"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl border border-beige-300 bg-white p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">Before & After</h3>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => captureDesignSnapshot('original')} className="rounded-lg border border-beige-300 px-2 py-2 text-[10px] text-charcoal">
            Save original
          </button>
          <button type="button" onClick={() => captureDesignSnapshot('redesign')} className="rounded-lg border border-beige-300 px-2 py-2 text-[10px] text-charcoal">
            Save redesign
          </button>
          <button
            type="button"
            disabled={!currentDesign.comparisonSnapshots?.original}
            onClick={() => setComparisonMode('original')}
            className="rounded-lg border border-beige-300 px-2 py-2 text-[10px] text-charcoal disabled:opacity-40"
          >
            View original
          </button>
          <button
            type="button"
            disabled={!currentDesign.comparisonSnapshots?.redesign}
            onClick={() => setComparisonMode('redesign')}
            className="rounded-lg border border-beige-300 px-2 py-2 text-[10px] text-charcoal disabled:opacity-40"
          >
            View redesign
          </button>
        </div>
        {comparisonMode !== 'live' && (
          <button type="button" onClick={() => setComparisonMode('live')} className="w-full text-xs font-semibold text-olive-800 underline">
            Return to live design
          </button>
        )}
      </div>
        </>
      )}

      {selectedItem ? (
        /* SELECTED FURNITURE PROPERTY INSPECTOR */
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between pb-4 border-b border-beige-300">
            <div>
              <span className="text-[10px] uppercase tracking-widest font-semibold text-olive-700 block mb-0.5">
                Active Selection
              </span>
              <h2 className="font-serif font-bold text-lg text-charcoal">
                {selectedItem.name}
              </h2>
            </div>
            <button
              onClick={() => setSelectedItemId(null)}
              className="text-xs text-charcoal-muted hover:text-charcoal px-2 py-1 rounded-md hover:bg-beige-200"
            >
              Deselect
            </button>
          </div>
          {selectedItemIds.length > 1 && (
            <p className="rounded-xl border border-olive-200 bg-olive-50 px-3 py-2 text-[10px] text-olive-800">
              {selectedItemIds.length} items selected. Drag a selected item in the 2D plan or 3D room to move the group.
            </p>
          )}

          {/* Thumbnail preview */}
          {selectedItem.image && (
            <div className="relative aspect-[16/9] rounded-2xl bg-beige-200 overflow-hidden border border-beige-300 shadow-inner">
              <img
                src={selectedItem.image}
                alt={selectedItem.name}
                className="w-full h-full object-cover"
              />
              {originalFurniture && (
                <button
                  onClick={() => onOpen3D && onOpen3D(originalFurniture)}
                  className="absolute bottom-2 right-2 flex items-center space-x-1 px-2.5 py-1 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-semibold text-charcoal hover:bg-white shadow-soft"
                >
                  <Box className="w-3 h-3 text-olive-600" />
                  <span>3D View</span>
                </button>
              )}
            </div>
          )}

          {/* Color & Material Customizer */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted flex items-center space-x-1.5">
                <Palette className="w-3.5 h-3.5" />
                <span>Finish / Color</span>
              </label>
              <span className="text-xs font-medium text-charcoal">
                {selectedItem.colorName || 'Selected'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {availableColors.map((color, i) => (
                <button
                  key={i}
                  onClick={() => handleColorChange(color)}
                  className={`flex flex-col items-center p-2 rounded-xl border text-center transition-all ${
                    selectedItem.colorHex === color.hex
                      ? 'border-charcoal bg-white shadow-sm ring-2 ring-olive-400'
                      : 'border-beige-300 hover:border-charcoal/40 bg-beige-100'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-beige-300 mb-1"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="text-[10px] text-charcoal-muted truncate w-full">
                    {color.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {materialSlots.length > 0 && (
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
              Loaded model material slot
              <select
                value={selectedItem.materialSlot || ''}
                onChange={(event) => updateItem(selectedItem.instanceId, { materialSlot: event.target.value })}
                className="mt-1.5 w-full rounded-xl border border-beige-300 bg-white px-3 py-2 text-xs font-normal normal-case text-charcoal"
              >
                <option value="">All model materials</option>
                {materialSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
              </select>
              <span className="mt-1 block text-[10px] font-normal normal-case text-charcoal-muted">
                Slots are listed from this loaded GLB/GLTF asset only.
              </span>
            </label>
          )}

          <div className="rounded-xl border border-beige-300 bg-beige-100/60 p-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
              Model dimensions · centimetres
            </p>
            <p className="text-sm font-medium text-charcoal">
              {selectedItem.dimensions?.width ?? '—'} W × {selectedItem.dimensions?.height ?? '—'} H × {selectedItem.dimensions?.depth ?? '—'} D
            </p>
            <p className="mt-1 text-[10px] text-charcoal-muted">
              {selectedItem.surfaceAttachment
                ? `Attached to ${selectedItem.surfaceAttachment.surfaceType.toLowerCase()}`
                : 'No surface attachment'}
            </p>
          </div>

          {/* Rotation Controls */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted flex items-center space-x-1.5">
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotation</span>
              </label>
              <span className="text-xs font-mono font-bold text-charcoal">
                {Math.round(selectedItem.rotation || 0)}°
              </span>
            </div>

            <input
              type="range"
              min="-180"
              max="180"
              value={selectedItem.rotation || 0}
              onChange={(e) => handleRotate(parseInt(e.target.value))}
              className="w-full accent-olive-600 mb-3"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {[-90, -45, 45, 90].map((delta) => (
                <button
                  key={delta}
                  onClick={() => handleRotateBy(delta)}
                  className="py-1 px-2 bg-white hover:bg-beige-200 border border-beige-300 rounded-lg text-xs font-mono text-charcoal transition-colors"
                >
                  {delta > 0 ? `+${delta}°` : `${delta}°`}
                </button>
              ))}
            </div>
          </div>

          {/* Resize / Scale Controls */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted flex items-center space-x-1.5">
                <Sliders className="w-3.5 h-3.5" />
                <span>Scale Multiplier</span>
              </label>
              <span className="text-xs font-mono font-bold text-charcoal">
                {(selectedItem.scale || 1).toFixed(2)}x
              </span>
            </div>

            <input
              type="range"
              min={selectedItem.minScale ?? 0.5}
              max={selectedItem.maxScale ?? 2}
              step="0.05"
              value={selectedItem.scale || 1}
              onChange={handleScaleChange}
              className="w-full accent-olive-600"
            />
            <div className="flex justify-between text-[10px] font-mono text-charcoal-muted mt-1">
              <span>{selectedItem.minScale ?? 0.5}x (Min)</span>
              <span>1.0x (Catalog size)</span>
              <span>{selectedItem.maxScale ?? 2}x (Max)</span>
            </div>
          </div>

          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
            Elevation · metres
            <input
              type="number"
              min="0"
              max="3"
              step="0.01"
              value={Number(selectedItem.elevation || 0).toFixed(2)}
              onChange={(event) => applyTransform({ elevation: Number(event.target.value) || 0 }, false)}
              className="mt-1.5 w-full rounded-xl border border-beige-300 bg-white px-3 py-2 text-xs font-normal text-charcoal"
            />
          </label>

          {/* Action Buttons for Selected Item */}
          <div className="pt-4 border-t border-beige-300 space-y-2">
            <button
              onClick={() => copyCanvasItem(selectedItem.instanceId)}
              className="w-full py-2.5 px-4 bg-white hover:bg-beige-100 border border-beige-300 text-charcoal rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-2"
            >
              <Copy className="w-4 h-4" />
              <span>Copy Piece</span>
            </button>
            <button
              onClick={handleDuplicate}
              className="w-full py-2.5 px-4 bg-beige-200 hover:bg-beige-300 border border-beige-300 text-charcoal rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-2"
            >
              <Copy className="w-4 h-4" />
              <span>Duplicate Piece</span>
            </button>
            <button
              onClick={() => updateItem(selectedItem.instanceId, {
                rotation: 0,
                scale: 1,
                elevation: 0,
                pos3D: {
                  ...(selectedItem.pos3D || {}),
                  y: 0,
                  ry: 0,
                },
                surfaceAttachment: null,
                placementWarnings: [],
              })}
              className="w-full py-2.5 px-4 bg-white hover:bg-beige-100 border border-beige-300 text-charcoal rounded-xl text-xs font-semibold transition-colors"
            >
              Reset Transformations
            </button>
            <button
              onClick={() => removeItem(selectedItem.instanceId)}
              className="w-full py-2.5 px-4 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete from Room</span>
            </button>
          </div>
        </div>
      ) : (
        /* ROOM-WIDE SETTINGS (When no single furniture is selected) */
        <div className="space-y-6">
          <div className="pb-4 border-b border-beige-300">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-olive-700 block mb-0.5">
              Space Overview
            </span>
            <h2 className="font-serif font-bold text-lg text-charcoal">
              Room Properties
            </h2>
            <p className="text-xs text-charcoal-muted mt-1">
              Select any placed furniture piece to customize its finish, angle, and dimensions.
            </p>
          </div>

          {/* Room Title */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted block mb-1.5">
              Design Title
            </label>
            <input
              type="text"
              value={designTitle}
              onChange={(e) => {
                setDesignTitle(e.target.value);
                setDesignName(e.target.value);
              }}
              className="w-full px-3 py-2 bg-white text-xs rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 font-medium text-charcoal"
              placeholder="e.g. Minimalist Master Bedroom"
            />
          </div>

          {/* Room Type Selector */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted block mb-1.5">
              Room Environment
            </label>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(ROOM_PRESETS).map((type) => (
                <button
                  key={type}
                  onClick={() => setDesignRoomType(type)}
                  className={`py-2 px-3 text-xs rounded-xl border font-medium text-left transition-all ${
                    currentDesign.roomType === type
                      ? 'border-charcoal bg-charcoal text-ivory shadow-xs'
                      : 'border-beige-300 bg-white hover:bg-beige-100 text-charcoal'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted block mb-1.5">
              Room Dimensions (metres)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-charcoal-muted">
                Width
                <input
                  type="number"
                  min="2"
                  max="20"
                  step="0.1"
                  value={dimensionInputs.width}
                  onChange={(e) => handleDimensionChange('width', e.target.value)}
                  className="mt-1 w-full px-3 py-2 bg-white text-xs rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 text-charcoal"
                />
              </label>
              <label className="text-[10px] text-charcoal-muted">
                Length
                <input
                  type="number"
                  min="2"
                  max="20"
                  step="0.1"
                  value={dimensionInputs.length}
                  onChange={(e) => handleDimensionChange('length', e.target.value)}
                  className="mt-1 w-full px-3 py-2 bg-white text-xs rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 text-charcoal"
                />
              </label>
            </div>
          </div>

          {/* Placed Elements Summary */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted block mb-2">
              Arranged Elements ({currentDesign.placedItems?.length || 0})
            </label>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {currentDesign.placedItems?.map((item) => (
                <div
                  key={item.instanceId}
                  onClick={() => setSelectedItemId(item.instanceId)}
                  className="flex items-center justify-between p-2 rounded-xl bg-white border border-beige-300 hover:border-olive-400 cursor-pointer text-xs"
                >
                  <span className="font-medium text-charcoal truncate max-w-[140px]">
                    {item.name}
                  </span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-beige-300"
                    style={{ backgroundColor: item.colorHex }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Save & Clear Actions */}
          <div className="pt-4 border-t border-beige-300 space-y-2.5">
            <button
              type="button"
              onClick={pasteCanvasItem}
              disabled={!hasCopiedItem}
              className="w-full py-2.5 px-4 bg-white hover:bg-beige-100 border border-beige-300 text-charcoal rounded-xl text-xs font-semibold transition-colors disabled:opacity-40"
            >
              Paste copied furniture
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full py-3 px-4 bg-olive-500 hover:bg-olive-600 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Room Design'}</span>
            </button>

            <button
              onClick={clearCanvas}
              className="w-full py-2.5 px-4 bg-white hover:bg-beige-200 border border-beige-300 text-charcoal-muted hover:text-charcoal rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Clear Canvas Layout</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
