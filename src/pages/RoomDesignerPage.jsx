import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Compass, 
  Save, 
  RotateCcw, 
  CheckCircle2,
  LayoutGrid,
  Box,
  AlertCircle,
  Undo2,
  Redo2,
  SlidersHorizontal,
  Camera,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { Sidebar } from '../components/designer/Sidebar';
import { DesignCanvas } from '../components/designer/DesignCanvas';
import { RoomDesigner3D } from '../components/designer/RoomDesigner3D';
import { PropertyPanel } from '../components/designer/PropertyPanel';
import { ProductViewer } from '../components/furniture/ProductViewer';
import { ARSessionPanel } from '../components/designer/ARSessionPanel';
import { ARLiveFeedView } from '../components/designer/ARLiveFeedView';

export const RoomDesignerPage = () => {
  const [searchParams] = useSearchParams();
  const {
    currentDesign,
    loadDesign,
    saveCurrentDesign,
    resetRoom,
    undoDesignChange,
    redoDesignChange,
    canUndo,
    canRedo,
    setSelectedItemId,
  } = useDesign();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selected3DFurniture, setSelected3DFurniture] = useState(null);
  const [activeView, setActiveView] = useState('2d');
  const [mobilePanel, setMobilePanel] = useState('workspace');
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  // AR Live Camera state
  const [showARPanel, setShowARPanel] = useState(false);     // QR code / pairing panel
  const [arSessionId, setArSessionId] = useState(null);      // active session id
  const [arLiveActive, setArLiveActive] = useState(false);   // live feed view open

  // If URL has ?design=xxx, load that design
  useEffect(() => {
    const designId = searchParams.get('design');
    if (designId) {
      loadDesign(designId);
    }
  }, [searchParams]);

  const handleSave = async () => {
    setSaveError('');
    setSaving(true);
    try {
      await saveCurrentDesign();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (e) {
      setSaveError(e.message || 'The design could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartARSession = (sessionId) => {
    setArSessionId(sessionId);
    setShowARPanel(false);
    setArLiveActive(true);
    setActiveView('ar');
    setMobilePanel('workspace');
  };

  const handleCloseAR = () => {
    setArLiveActive(false);
    setArSessionId(null);
    setActiveView('2d');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] bg-ivory overflow-hidden">
      {/* STUDIO SUB-HEADER BAR */}
      <div className="bg-white border-b border-beige-300 px-4 sm:px-6 py-2.5 flex items-center justify-between z-30 flex-shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-lg bg-charcoal text-ivory flex items-center justify-center">
            <Compass className="w-4 h-4 text-olive-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="font-serif font-bold text-base text-charcoal truncate max-w-[200px] sm:max-w-md">
                {currentDesign.name || 'Scandinavian Room Studio'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-olive-100 text-olive-800 text-[10px] font-semibold">
                Studio Active
              </span>
            </div>
            <p className="text-[11px] text-charcoal-muted">
              Interactive 2D and 3D room planning · furniture AR requires a valid model asset
            </p>
          </div>
        </div>

        {/* Global Action Triggers */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          {savedNotice && (
            <span className="text-xs text-olive-700 font-medium hidden sm:inline-flex items-center space-x-1 animate-fadeIn">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Design Persisted</span>
            </span>
          )}

          <button
            type="button"
            onClick={undoDesignChange}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className="rounded-full border border-beige-300 p-1.5 text-charcoal-muted hover:bg-beige-100 disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redoDesignChange}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className="rounded-full border border-beige-300 p-1.5 text-charcoal-muted hover:bg-beige-100 disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(null);
              setMobilePanel('properties');
            }}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-beige-300 px-3 py-1.5 text-xs font-medium text-charcoal hover:bg-beige-100"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Room settings
          </button>

          {/* ── AR Live Camera button ── */}
          <button
            type="button"
            onClick={() => setShowARPanel(true)}
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              arLiveActive
                ? 'border-olive-500 bg-olive-500 text-white'
                : 'border-olive-400 text-olive-700 hover:bg-olive-50'
            }`}
            title="Stream your phone camera and see AR furniture overlay"
          >
            <Camera className="h-3.5 w-3.5" />
            AR Live
            {arLiveActive && (
              <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse ml-0.5" />
            )}
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-charcoal hover:bg-charcoal-light text-ivory rounded-full text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Design'}</span>
          </button>

          <button
            onClick={resetRoom}
            className="p-1.5 text-charcoal-muted hover:text-charcoal border border-beige-300 rounded-full hover:bg-beige-200 transition-colors"
            title="Reset room and remove all furniture"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* THREE-COLUMN WORKSPACE: LEFT CATALOGUE | CENTER CANVAS | RIGHT PROPERTIES */}
      <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden relative min-h-0">
        <div className="md:hidden flex items-center justify-center gap-1 border-b border-beige-300 bg-white px-2 py-2">
          {[
            ['catalogue', 'Furniture'],
            ['workspace', 'Room'],
            ['properties', 'Properties'],
          ].map(([panel, label]) => (
            <button
              key={panel}
              type="button"
              onClick={() => setMobilePanel(panel)}
              aria-pressed={mobilePanel === panel}
              className={`flex-1 rounded-full px-3 py-2 text-xs font-medium ${
                mobilePanel === panel ? 'bg-charcoal text-ivory' : 'bg-beige-100 text-charcoal-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Left Sidebar: Furniture Catalogue */}
        <div className={`${mobilePanel === 'catalogue' ? 'flex' : 'hidden'} md:flex md:h-full h-[34vh] min-h-0 flex-shrink-0`}>
          <Sidebar
            isCollapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            onOpen3D={(item) => setSelected3DFurniture(item)}
          />
        </div>

        {/* Center: switchable 2D plan / 3D room / AR live feed */}
        <div className={`${mobilePanel === 'workspace' ? 'flex' : 'hidden'} md:flex min-w-0 md:flex-1 flex-col overflow-hidden h-[58vh] md:h-full`}>
          <div className="flex items-center justify-between bg-white/80 border-b border-beige-300 px-3 py-2">
            <div className="inline-flex items-center gap-1 p-1 bg-beige-100 rounded-full" aria-label="Designer view">
              <button
                type="button"
                onClick={() => { setActiveView('2d'); setArLiveActive(false); setArSessionId(null); }}
                aria-pressed={activeView === '2d'}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
                  activeView === '2d' ? 'bg-charcoal text-ivory' : 'text-charcoal-muted hover:bg-beige-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                2D Plan
              </button>
              <button
                type="button"
                onClick={() => { setActiveView('3d'); setArLiveActive(false); setArSessionId(null); }}
                aria-pressed={activeView === '3d'}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
                  activeView === '3d' ? 'bg-charcoal text-ivory' : 'text-charcoal-muted hover:bg-beige-200'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D Room
              </button>
              <button
                type="button"
                onClick={() => setShowARPanel(true)}
                aria-pressed={activeView === 'ar'}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
                  activeView === 'ar' ? 'bg-olive-600 text-white' : 'text-charcoal-muted hover:bg-beige-200'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                AR Live
                {arLiveActive && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
              </button>
            </div>
            <span className="hidden sm:inline text-[10px] text-charcoal-muted">
              {activeView === 'ar'
                ? 'Mobile camera feed with live AR furniture overlay'
                : 'Individual AR needs a valid furniture model and a compatible mobile device.'}
            </span>
          </div>

          <div className="flex-1 min-h-0">
            {activeView === '2d' && (
              <DesignCanvas onSelectFurnitureFor3D={(item) => setSelected3DFurniture(item)} />
            )}
            {activeView === '3d' && <RoomDesigner3D />}
            {activeView === 'ar' && arLiveActive && arSessionId && (
              <ARLiveFeedView
                sessionId={arSessionId}
                onClose={handleCloseAR}
              />
            )}
            {activeView === 'ar' && !arLiveActive && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-charcoal-muted">
                <Camera className="w-12 h-12 text-olive-300" />
                <p className="text-sm font-medium">Click <strong>AR Live</strong> in the toolbar to start</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Selected Furniture Property Panel */}
        <div className={`${mobilePanel === 'properties' ? 'flex' : 'hidden'} md:flex md:h-full h-[58vh] min-h-0 flex-shrink-0`}>
          <PropertyPanel onOpen3D={(item) => setSelected3DFurniture(item)} />
        </div>
      </div>

      {/* QR code / AR session pairing panel */}
      {showARPanel && (
        <ARSessionPanel
          onStart={handleStartARSession}
          onClose={() => setShowARPanel(false)}
        />
      )}

      {/* 3D Product Inspection Modal */}
      {selected3DFurniture && (
        <ProductViewer
          furniture={selected3DFurniture}
          isOpen={!!selected3DFurniture}
          onClose={() => setSelected3DFurniture(null)}
        />
      )}

      {saveError && (
        <div role="alert" className="fixed bottom-4 right-4 z-40 flex max-w-md items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 shadow-lg">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{saveError}</span>
        </div>
      )}
    </div>
  );
};
