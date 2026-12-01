import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Check, Plus, Smartphone, X } from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { getModelAssetDetails, getModelAssetUrl } from '../../data/modelManifest.js';
import { ModelViewerAR } from './ModelViewerAR';

export const ProductViewer = ({ furniture, isOpen, onClose, initialColor }) => {
  const navigate = useNavigate();
  const { addItemToCanvas } = useDesign();
  const [selectedColor, setSelectedColor] = useState(
    initialColor || furniture?.colors?.[0] || { name: 'Warm Cream', hex: '#EDE8E0' }
  );
  const modelUrl = getModelAssetUrl(furniture);
  const modelDetails = getModelAssetDetails(furniture);

  useEffect(() => {
    if (initialColor || furniture?.colors?.[0]) {
      setSelectedColor(initialColor || furniture.colors[0]);
    }
  }, [furniture, initialColor]);

  if (!isOpen || !furniture) return null;

  const handleAddToDesigner = () => {
    addItemToCanvas({ ...furniture, selectedColor });
    onClose();
    navigate('/designer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-md animate-fadeIn sm:p-6">
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-beige-300 bg-ivory shadow-floating"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-beige-300 bg-white/70 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center space-x-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-olive-100 text-olive-800">
              <Box className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-charcoal">{furniture.name}</h2>
              <p className="font-mono text-xs text-charcoal-muted">
                {furniture.dimensions.width}W × {furniture.dimensions.depth}D × {furniture.dimensions.height}H cm
              </p>
              {modelDetails?.referenceOnly && (
                <p className="mt-1 text-[10px] text-charcoal-muted">
                  Reference model: {modelDetails.assetName} by {modelDetails.creator} · {modelDetails.license}
                  {' · '}
                  <a
                    className="underline underline-offset-2"
                    href={modelDetails.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    source
                  </a>
                  {' · Not the exact listed product'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {!modelUrl && (
              <button
                type="button"
                disabled
                title="A valid, loaded GLB/GLTF model is required for AR."
                className="flex cursor-not-allowed items-center space-x-1.5 rounded-full bg-beige-200 px-3 py-1.5 text-xs font-semibold text-charcoal-muted"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>VIEW IN YOUR ROOM · UNAVAILABLE</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-charcoal-muted transition-colors hover:bg-beige-200 hover:text-charcoal"
              aria-label="Close 3D viewer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-[380px] flex-1 items-center justify-center bg-ivory sm:min-h-[460px]">
          <ModelViewerAR
            modelUrl={modelUrl}
            furnitureId={furniture.id}
            iosModelUrl={furniture.iosModelUrl}
            furnitureName={furniture.name}
            selectedColor={selectedColor}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-beige-300 bg-white/80 px-6 py-4">
          <div className="flex items-center space-x-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">Finish:</span>
            <div className="flex items-center space-x-2">
              {furniture.colors?.map((color) => (
                <button
                  key={color.name}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  aria-label={`Select ${color.name} finish`}
                  aria-pressed={selectedColor.name === color.name}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-all ${
                    selectedColor.name === color.name
                      ? 'scale-110 border-charcoal shadow-sm'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                >
                  {selectedColor.name === color.name && <Check className="h-3 w-3 text-charcoal" />}
                </button>
              ))}
            </div>
            <span className="text-xs font-medium text-charcoal">{selectedColor.name}</span>
          </div>

          <div className="flex items-center space-x-3">
            <div className="mr-2 hidden text-right sm:block">
              <span className="block text-[10px] uppercase text-charcoal-muted">Estimated Price</span>
              <span className="font-serif text-lg font-bold text-charcoal">
                ${furniture.price.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={handleAddToDesigner}
              className="flex items-center space-x-2 rounded-full bg-charcoal px-5 py-2.5 text-xs font-semibold text-ivory shadow-sm transition-all hover:bg-charcoal-light"
            >
              <Plus className="h-4 w-4" />
              <span>Add to Room Canvas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
