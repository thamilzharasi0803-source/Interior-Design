import React, { useRef, useState, useEffect } from 'react';
import { 
  ZoomIn, 
  ZoomOut, 
  Maximize, 
  Grid, 
  RotateCw, 
  Move, 
  Compass, 
  Sparkles,
  Layers,
  Info,
  Undo2,
  Redo2
} from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { computePlacement } from '../../services/placement.js';
import { planToWorld, worldToPlan } from '../../services/roomCoordinates.js';
import { FLOOR_MATERIALS } from '../../data/roomPresets.js';

export const DesignCanvas = ({ onSelectFurnitureFor3D }) => {
  const {
    displayDesign,
    comparisonMode,
    selectedItemIds,
    setSelectedItemId,
    focusSelectedItem,
    toggleItemSelection,
    updateItems,
    beginDesignTransaction,
    setComparisonMode,
    removeItem,
    undoDesignChange,
    redoDesignChange,
    canUndo,
    canRedo,
  } = useDesign();

  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [dragItemId, setDragItemId] = useState(null);
  const [dragItemIds, setDragItemIds] = useState([]);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragOriginsRef = useRef([]);
  const [placementPreview, setPlacementPreview] = useState(null);
  const currentDesign = displayDesign;

  // Handle Dragging of furniture items
  const handleItemPointerDown = (e, item) => {
    if (comparisonMode !== 'live') return;
    e.stopPropagation();
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      toggleItemSelection(item.instanceId);
      return;
    }
    const groupIds = selectedItemIds.includes(item.instanceId) ? selectedItemIds : [item.instanceId];
    if (groupIds.length === 1) setSelectedItemId(item.instanceId);
    else focusSelectedItem(item.instanceId);
    setDragItemIds(groupIds);
    dragOriginsRef.current = (currentDesign.placedItems || [])
      .filter((placed) => groupIds.includes(placed.instanceId))
      .map((placed) => ({ ...placed, pos3D: placed.pos3D ? { ...placed.pos3D } : undefined }));
    beginDesignTransaction();
    setIsDragging(true);
    setDragItemId(item.instanceId);

    const canvasRect = canvasRef.current.getBoundingClientRect();
    setDragOffset({
      x: (e.clientX - canvasRect.left) / zoom - item.x,
      y: (e.clientY - canvasRect.top) / zoom - item.y,
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !dragItemId || !canvasRef.current || comparisonMode !== 'live') return;
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const newX = Math.round((e.clientX - canvasRect.left) / zoom - dragOffset.x);
    const newY = Math.round((e.clientY - canvasRect.top) / zoom - dragOffset.y);

    // Keep item within room canvas boundaries (with padding)
    const item = (currentDesign.placedItems || []).find((placed) => placed.instanceId === dragItemId);
    const originItem = dragOriginsRef.current.find((placed) => placed.instanceId === dragItemId);
    if (!item || !originItem) return;
    const itemWidth = (item?.width || 100) * (item?.scale || 1);
    const itemHeight = (item?.height || 60) * (item?.scale || 1);
    const clampedX = Math.max(0, Math.min(720 - itemWidth, newX));
    const clampedY = Math.max(0, Math.min(540 - itemHeight, newY));
    const dimensions = currentDesign.roomDimensions || { width: 6.5, length: 5 };
    const groupIds = new Set(dragItemIds);
    const stationaryItems = (currentDesign.placedItems || []).filter((placed) => !groupIds.has(placed.instanceId));
    const anchorPosition = planToWorld({ ...originItem, x: clampedX, y: clampedY }, dimensions);
    const anchorResult = computePlacement({
      item,
      items: stationaryItems,
      desiredPosition: anchorPosition,
      roomDimensions: dimensions,
      snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
      gridSize: currentDesign.roomSettings?.gridSize ?? 0.1,
    });
    const anchorPlan = worldToPlan(anchorResult.position, dimensions, originItem);
    const groupDeltaX = anchorPlan.x - originItem.x;
    const groupDeltaY = anchorPlan.y - originItem.y;
    const updates = dragOriginsRef.current.map((origin) => {
      const currentItem = (currentDesign.placedItems || []).find((placed) => placed.instanceId === origin.instanceId);
      const width = (origin.width || 100) * (origin.scale || 1);
      const height = (origin.height || 60) * (origin.scale || 1);
      const x = Math.max(0, Math.min(720 - width, origin.x + groupDeltaX));
      const y = Math.max(0, Math.min(540 - height, origin.y + groupDeltaY));
      const result = origin.instanceId === dragItemId
        ? anchorResult
        : computePlacement({
          item: currentItem,
          items: stationaryItems,
          desiredPosition: planToWorld({ ...origin, x, y }, dimensions),
          roomDimensions: dimensions,
          snapEnabled: currentDesign.roomSettings?.snapEnabled !== false,
          gridSize: 0,
        });
      if (origin.instanceId === dragItemId) setPlacementPreview(result);
      return {
        instanceId: origin.instanceId,
        updates: {
          ...worldToPlan(result.position, dimensions, origin),
          pos3D: result.position,
          elevation: result.position.y,
          surfaceAttachment: result.attachment,
          placementWarnings: result.warnings,
        },
      };
    });
    updateItems(updates);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragItemId(null);
    setDragItemIds([]);
    dragOriginsRef.current = [];
    setPlacementPreview(null);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('pointermove', handleMouseMove);
      window.addEventListener('pointerup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('pointermove', handleMouseMove);
      window.removeEventListener('pointerup', handleMouseUp);
    };
  }, [isDragging, dragItemId, dragItemIds, dragOffset, zoom, currentDesign.placedItems]);

  // Handle canvas background click to deselect
  const handleCanvasClick = (e) => {
    if (!e.target.closest('[data-furniture-item]')) {
      setSelectedItemId(null);
    }
  };

  return (
    <div className="relative flex-1 bg-beige-100 flex flex-col h-full overflow-hidden select-none">
      {/* Top Floating Controls Bar */}
      <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {placementPreview && (
          <div
            role={placementPreview.warnings.length ? 'alert' : 'status'}
            className={`pointer-events-auto rounded-full border px-3 py-1.5 text-[10px] shadow-soft ${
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
        {/* Room Info Pill */}
        <div className="pointer-events-auto flex items-center space-x-2 bg-white/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-beige-300 shadow-soft">
          <span className="w-2 h-2 rounded-full bg-olive-500 animate-pulse" />
          <span className="text-xs font-semibold text-charcoal">{currentDesign.roomType || 'Living Room'}</span>
          <span className="text-[11px] text-charcoal-muted font-mono">
            {currentDesign.roomDimensions?.width || 6.5}m × {currentDesign.roomDimensions?.length || 5.0}m
          </span>
        </div>

        {/* Canvas Toolbar Controls */}
        <div className="pointer-events-auto flex items-center space-x-1.5 bg-white/90 backdrop-blur-md p-1 rounded-full border border-beige-300 shadow-soft">
          <button
            onClick={undoDesignChange}
            disabled={!canUndo}
            className="p-2 rounded-full text-charcoal-muted hover:text-charcoal hover:bg-beige-200 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redoDesignChange}
            disabled={!canRedo}
            className="p-2 rounded-full text-charcoal-muted hover:text-charcoal hover:bg-beige-200 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-4 bg-beige-300 mx-1" />

          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`p-2 rounded-full transition-colors ${
              showGrid ? 'bg-olive-500 text-white' : 'text-charcoal-muted hover:text-charcoal hover:bg-beige-200'
            }`}
            title="Toggle Floor Grid"
          >
            <Grid className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-4 bg-beige-300 mx-1" />

          <button
            onClick={() => setZoom((prev) => Math.max(0.7, prev - 0.1))}
            className="p-2 rounded-full text-charcoal-muted hover:text-charcoal hover:bg-beige-200 transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span className="text-[11px] font-mono font-medium text-charcoal px-1 min-w-[3rem] text-center">
            {Math.round(zoom * 100)}%
          </span>

          <button
            onClick={() => setZoom((prev) => Math.min(1.4, prev + 0.1))}
            className="p-2 rounded-full text-charcoal-muted hover:text-charcoal hover:bg-beige-200 transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            onClick={() => setZoom(1)}
            className="p-2 rounded-full text-charcoal-muted hover:text-charcoal hover:bg-beige-200 transition-colors"
            title="Reset Zoom"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Canvas Scrollable / Panning Area */}
      <div 
        className="flex-1 overflow-auto flex items-center justify-center p-8 canvas-background"
        onClick={handleCanvasClick}
      >
        {comparisonMode !== 'live' && (
          <div className="absolute left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-olive-300 bg-white/95 px-3 py-2 text-xs shadow-soft">
            <span>Viewing {comparisonMode === 'original' ? 'original' : 'redesigned'} snapshot</span>
            <button type="button" className="font-semibold text-olive-800 underline" onClick={() => setComparisonMode('live')}>
              Return to editing
            </button>
          </div>
        )}
        <div
          ref={canvasRef}
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
            backgroundColor: FLOOR_MATERIALS[currentDesign.roomSettings?.floorMaterial]?.color || '#F4F0E8',
          }}
          className={`relative w-[720px] h-[540px] rounded-3xl border-4 border-charcoal/80 shadow-luxury overflow-hidden ${
            showGrid ? 'bg-grid-pattern' : ''
          }`}
        >
          {/* Grid SVG Layer */}
          {showGrid && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-25" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="smallGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#252522" strokeWidth="0.5" />
                </pattern>
                <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
                  <rect width="60" height="60" fill="url(#smallGrid)" />
                  <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#252522" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>
          )}

          {/* Wall Measurement Indicators */}
          <div className="absolute top-2 left-6 right-6 flex items-center justify-between text-[11px] font-mono text-charcoal-muted border-b border-dashed border-beige-400 pb-1">
            <span>North Wall ({currentDesign.roomDimensions?.width || 6.5} m)</span>
            <span>Scale: 1m ≈ {Math.round(720 / (currentDesign.roomDimensions?.width || 6.5))}px</span>
          </div>

          <div className="absolute left-2 top-8 bottom-8 flex flex-col justify-between text-[11px] font-mono text-charcoal-muted border-r border-dashed border-beige-400 pr-1 writing-vertical-lr rotate-180">
            <span>West Wall ({currentDesign.roomDimensions?.length || 5.0} m)</span>
          </div>

          {/* Compass / Orientation Indicator */}
          <div className="absolute bottom-4 right-4 flex items-center space-x-1.5 px-3 py-1 bg-beige-100 rounded-full border border-beige-300 text-[10px] font-mono text-charcoal-muted">
            <Compass className="w-3.5 h-3.5 text-olive-600" />
            <span>ROOM ORIENTATION: NORTH</span>
          </div>

          {(currentDesign.roomSettings?.openings || []).map((opening) => {
            const widthInPixels = (opening.width || 0.9) /
              ((opening.wall === 'north' || opening.wall === 'south'
                ? currentDesign.roomDimensions?.width
                : currentDesign.roomDimensions?.length) || 5) * 720;
            const alongWidth = opening.wall === 'north' || opening.wall === 'south';
            const offset = Number(opening.offset) || 0;
            const style = alongWidth
              ? {
                left: `${360 + (offset / (currentDesign.roomDimensions?.width || 6.5)) * 720 - widthInPixels / 2}px`,
                top: opening.wall === 'north' ? '0px' : '528px',
                width: `${widthInPixels}px`,
                height: '12px',
              }
              : {
                left: opening.wall === 'west' ? '0px' : '708px',
                top: `${270 + (offset / (currentDesign.roomDimensions?.length || 5)) * 540 - widthInPixels / 2}px`,
                width: '12px',
                height: `${widthInPixels}px`,
              };
            return (
              <div
                key={opening.id}
                title={`${opening.type} on ${opening.wall} wall`}
                aria-label={`${opening.type} on ${opening.wall} wall`}
                className={`absolute z-[5] border border-white shadow-sm ${
                  opening.type === 'window' ? 'bg-sky-300/80' : 'bg-amber-800/80'
                }`}
                style={style}
              />
            );
          })}

          {/* Placed Furniture Items */}
          {currentDesign.placedItems?.map((item) => {
            const isSelected = selectedItemIds.includes(item.instanceId);
            const w = (item.width || 100) * (item.scale || 1);
            const h = (item.height || 60) * (item.scale || 1);
            const rot = item.rotation || 0;

            return (
              <div
                key={item.instanceId}
                onPointerDown={(e) => handleItemPointerDown(e, item)}
                data-furniture-item="true"
                style={{
                  left: `${item.x}px`,
                  top: `${item.y}px`,
                  width: `${w}px`,
                  height: `${h}px`,
                  transform: `rotate(${rot}deg)`,
                  backgroundColor: item.colorHex || '#EDE8E0',
                }}
                className={`absolute cursor-move select-none transition-shadow ${
                  item.shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
                } border-2 ${
                item.placementWarnings?.length
                  ? 'border-red-600 shadow-[0_0_0_2px_rgba(220,38,38,0.2)]'
                  : isSelected
                    ? 'border-olive-600 shadow-luxury ring-2 ring-olive-400 ring-offset-2 z-30'
                    : 'border-charcoal/40 shadow-soft hover:border-charcoal z-10'
                } flex flex-col items-center justify-center p-1.5 overflow-hidden group`}
              >
                {/* Visual Representation Graphic */}
                <div className="w-full h-full flex flex-col items-center justify-center text-center pointer-events-none">
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-8 h-8 rounded-md object-cover opacity-75 mb-0.5"
                    />
                  )}
                  <span className="text-[10px] font-semibold text-charcoal leading-tight px-1 truncate max-w-full">
                    {item.name}
                  </span>
                  <span className="text-[9px] font-mono text-charcoal/70">
                    {Math.round(rot)}°
                  </span>
                </div>

                {/* Selection Indicators (Corners) */}
                {isSelected && (
                  <>
                    <span className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-olive-600 rounded-full" />
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-olive-600 rounded-full" />
                    <span className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-olive-600 rounded-full" />
                    <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-olive-600 rounded-full" />
                  </>
                )}
              </div>
            );
          })}

          {/* Empty Canvas Prompt */}
          {(!currentDesign.placedItems || currentDesign.placedItems.length === 0) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center pointer-events-none">
              <div className="w-16 h-16 rounded-3xl bg-beige-200 text-olive-600 flex items-center justify-center mb-3">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="font-serif font-bold text-xl text-charcoal mb-1">
                Your Room Canvas is Ready
              </h3>
              <p className="text-xs text-charcoal-muted max-w-xs">
                Select and add furniture from the left catalogue drawer to start planning your Scandinavian space.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Hint Strip */}
      <div className="px-6 py-2.5 bg-white/80 border-t border-beige-300 text-xs text-charcoal-muted flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Info className="w-3.5 h-3.5 text-olive-600" />
          <span>Click to select an item. Drag to reposition. Use the right panel to rotate, scale, or recolor.</span>
        </div>
        <span className="font-mono text-[11px] text-charcoal font-medium">
          {currentDesign.placedItems?.length || 0} pieces placed
        </span>
      </div>
    </div>
  );
};
