import React, { useEffect, useRef, useState } from 'react';
import '@google/model-viewer';
import {
  AlertCircle,
  Loader2,
  Maximize2,
  RotateCcw,
  Smartphone,
  ZoomIn,
} from 'lucide-react';
import { getModelAssetUrl } from '../../data/modelManifest.js';

export const ModelViewerAR = ({
  modelUrl,
  furnitureId,
  iosModelUrl,
  furnitureName,
  selectedColor,
}) => {
  const viewerRef = useRef(null);
  const resolvedModelUrl = getModelAssetUrl({ id: furnitureId, modelUrl });
  const [loading, setLoading] = useState(Boolean(resolvedModelUrl));
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [arSupported, setArSupported] = useState(null);
  const [colorError, setColorError] = useState(false);

  useEffect(() => {
    setLoading(Boolean(resolvedModelUrl));
    setProgress(0);
    setLoaded(false);
    setError(false);
    setArSupported(null);
    setColorError(false);
    if (!resolvedModelUrl) return undefined;

    const viewer = viewerRef.current;
    if (!viewer) return undefined;

    const handleLoad = () => {
      setLoading(false);
      setProgress(100);
      setLoaded(true);
      setError(false);
      setArSupported(Boolean(viewer.canActivateAR));
    };
    const handleProgress = (event) => {
      const totalProgress = Number(event.detail?.totalProgress);
      if (Number.isFinite(totalProgress)) {
        setProgress(Math.round(Math.min(1, Math.max(0, totalProgress)) * 100));
      }
    };
    const handleError = () => {
      setLoading(false);
      setLoaded(false);
      setError(true);
      setArSupported(false);
    };

    viewer.addEventListener('load', handleLoad);
    viewer.addEventListener('progress', handleProgress);
    viewer.addEventListener('error', handleError);
    if (viewer.loaded) handleLoad();

    return () => {
      viewer.removeEventListener('load', handleLoad);
      viewer.removeEventListener('progress', handleProgress);
      viewer.removeEventListener('error', handleError);
    };
  }, [resolvedModelUrl]);

  useEffect(() => {
    if (!loaded || !selectedColor || !viewerRef.current) return;
    const materials = viewerRef.current.model?.materials || [];
    const editableMaterials = materials.filter((material) => material.pbrMetallicRoughness);
    if (!editableMaterials.length) {
      setColorError(true);
      return;
    }

    const hex = selectedColor.hex;
    const red = parseInt(hex.slice(1, 3), 16) / 255;
    const green = parseInt(hex.slice(3, 5), 16) / 255;
    const blue = parseInt(hex.slice(5, 7), 16) / 255;
    editableMaterials.forEach((material) => {
      material.pbrMetallicRoughness.setBaseColorFactor([red, green, blue, 1]);
    });
    setColorError(false);
  }, [loaded, selectedColor]);

  if (!resolvedModelUrl) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl bg-beige-100 p-8 text-center">
        <AlertCircle className="mb-3 h-10 w-10 text-amber-700" />
        <p className="text-sm font-semibold text-charcoal">Real 3D model not available</p>
        <p className="mt-2 max-w-md text-xs text-charcoal-muted">
          No GLB or GLTF asset is mapped to this furniture item. The product viewer will not
          replace it with category-based geometry. Add a licensed model in the model manifest
          to enable 3D inspection and AR.
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl bg-[#F7F5F0]">
      {loading && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-ivory/90 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="mb-2 h-8 w-8 animate-spin text-olive-600" />
          <p className="text-xs font-medium text-charcoal-muted">
            {progress > 0 ? `Loading 3D model · ${progress}%` : 'Loading 3D model…'}
          </p>
          <progress className="mt-3 h-1 w-40 accent-olive-600" max="100" value={progress} />
        </div>
      )}

      {error && !loading && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-ivory/95 p-6 text-center"
          role="alert"
        >
          <AlertCircle className="mb-3 h-10 w-10 text-red-500" />
          <p className="text-sm font-semibold text-charcoal">Could not load the 3D model</p>
          <p className="mt-2 max-w-md text-xs text-charcoal-muted">
            The mapped file could not be fetched or decoded. Verify that the GLB/GLTF file
            exists and is a valid model; AR is disabled for this item.
          </p>
        </div>
      )}

      <model-viewer
        ref={viewerRef}
        src={resolvedModelUrl}
        ios-src={iosModelUrl || undefined}
        alt={`3D model of ${furnitureName}`}
        camera-controls
        auto-rotate
        auto-rotate-delay="1500"
        rotation-per-second="10deg"
        shadow-intensity="1.2"
        shadow-softness="0.8"
        exposure="0.9"
        environment-image="neutral"
        ar
        ar-modes="webxr scene-viewer quick-look"
        ar-scale="auto"
        loading="eager"
        style={{
          width: '100%',
          height: '100%',
          minHeight: '340px',
          backgroundColor: '#F7F5F0',
        }}
      >
        {loaded && arSupported && (
          <button
            slot="ar-button"
            className="absolute bottom-4 right-4 z-10 flex items-center space-x-2 rounded-full bg-olive-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-olive-700"
          >
            <Smartphone className="h-4 w-4" />
            <span>VIEW IN YOUR ROOM</span>
          </button>
        )}
      </model-viewer>

      <div className="absolute right-3 top-3 z-10 flex flex-col space-y-1.5">
        <button
          type="button"
          onClick={() => {
            const viewer = viewerRef.current;
            if (viewer) {
              viewer.cameraOrbit = 'auto';
              viewer.fieldOfView = 'auto';
              viewer.cameraTarget = 'auto';
            }
          }}
          title="Reset camera"
          aria-label="Reset camera"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-beige-300 bg-white/90 shadow-sm hover:bg-white"
        >
          <RotateCcw className="h-3.5 w-3.5 text-charcoal" />
        </button>
        <button
          type="button"
          onClick={() => {
            const viewer = viewerRef.current;
            if (viewer) viewer.fieldOfView = `${Math.max(15, (parseFloat(viewer.getFieldOfView()) || 45) - 5)}deg`;
          }}
          title="Zoom in"
          aria-label="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-beige-300 bg-white/90 shadow-sm hover:bg-white"
        >
          <ZoomIn className="h-3.5 w-3.5 text-charcoal" />
        </button>
        <button
          type="button"
          onClick={() => {
            const viewer = viewerRef.current;
            if (viewer) viewer.fieldOfView = `${Math.min(90, (parseFloat(viewer.getFieldOfView()) || 45) + 5)}deg`;
          }}
          title="Zoom out"
          aria-label="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-beige-300 bg-white/90 shadow-sm hover:bg-white"
        >
          <Maximize2 className="h-3.5 w-3.5 text-charcoal" />
        </button>
      </div>

      <div className="absolute bottom-3 left-3 z-10">
        <span className="pointer-events-none rounded-full border border-beige-300 bg-white/80 px-2.5 py-1 text-[10px] text-charcoal-muted backdrop-blur-sm">
          Drag to rotate · Pinch / scroll to zoom
        </span>
      </div>

      {loaded && arSupported === false && (
        <div
          className="absolute left-3 top-3 z-10 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] text-amber-800"
          role="status"
        >
          This browser/device does not report an available AR mode. 3D viewing remains available.
        </div>
      )}

      {colorError && (
        <div className="absolute bottom-12 left-3 z-10 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] text-amber-800">
          This model does not expose editable materials
        </div>
      )}

      <p className="absolute bottom-1 left-3 right-3 z-10 text-center text-[9px] text-charcoal-muted">
        AR requires a successfully loaded model and compatible mobile device/browser; WebXR generally requires HTTPS.
      </p>
    </div>
  );
};
