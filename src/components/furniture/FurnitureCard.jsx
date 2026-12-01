import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Box, Plus, Sparkles, Check } from 'lucide-react';
import { useDesign } from '../../context/DesignContext';
import { getModelAssetDetails, getModelAssetUrl } from '../../data/modelManifest.js';

export const FurnitureCard = ({ furniture, onOpen3D }) => {
  const navigate = useNavigate();
  const { addItemToCanvas } = useDesign();
  const hasModelAsset = Boolean(getModelAssetUrl(furniture));
  const modelDetails = getModelAssetDetails(furniture);

  const handleAddToDesigner = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addItemToCanvas(furniture);
    navigate('/designer');
  };

  const handleOpen3D = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onOpen3D) {
      onOpen3D(furniture);
    } else {
      navigate(`/furniture/${furniture.id}?preview3d=true`);
    }
  };

  return (
    <div className="group bg-white rounded-3xl border border-beige-300/80 overflow-hidden shadow-soft hover:shadow-luxury transition-all duration-300 flex flex-col h-full">
      {/* Image Container */}
      <div className="relative aspect-[4/3] bg-beige-100 overflow-hidden">
        <img
          src={furniture.image}
          alt={furniture.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
          loading="lazy"
        />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
          {furniture.isNew && (
            <span className="px-2.5 py-1 bg-charcoal text-ivory text-[10px] uppercase font-bold tracking-wider rounded-full shadow-sm">
              New
            </span>
          )}
          {furniture.featured && (
            <span className="px-2.5 py-1 bg-olive-500 text-white text-[10px] uppercase font-bold tracking-wider rounded-full shadow-sm">
              Featured
            </span>
          )}
          <span className="px-2.5 py-1 bg-white/90 backdrop-blur-sm text-charcoal text-[10px] uppercase font-semibold tracking-wider rounded-full shadow-sm">
            {furniture.subcategoryName || furniture.categoryName}
          </span>
        </div>

        {/* Floating Quick Action Overlay */}
        <div className="absolute inset-0 bg-charcoal/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center space-x-2 p-4">
          <button
            onClick={handleOpen3D}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-white/95 backdrop-blur-md text-charcoal rounded-full text-xs font-semibold hover:bg-white hover:scale-105 transition-all shadow-luxury"
            title="Inspect 3D Geometry"
          >
            <Box className="w-3.5 h-3.5 text-olive-600" />
            <span>View in 3D</span>
          </button>
          
          <button
            onClick={handleAddToDesigner}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-charcoal text-ivory rounded-full text-xs font-semibold hover:bg-olive-600 hover:scale-105 transition-all shadow-luxury"
            title="Place on Canvas"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Place in Room</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-grow justify-between bg-white">
        <div>
          {/* Designer / Origin */}
          <p className="text-[11px] font-medium text-charcoal-muted uppercase tracking-wider mb-1">
            {furniture.designer}
          </p>

          {/* Title */}
          <Link to={`/furniture/${furniture.id}`}>
            <h3 className="font-serif font-bold text-lg text-charcoal group-hover:text-olive-700 transition-colors line-clamp-1 mb-2">
              {furniture.name}
            </h3>
          </Link>

          {/* Dimensions */}
          <div className="flex items-center space-x-2 text-xs text-charcoal-muted mb-3 font-mono">
            <span>{furniture.dimensions.width}W × {furniture.dimensions.depth}D × {furniture.dimensions.height}H cm</span>
          </div>
          <p className="text-[10px] text-charcoal-muted mb-3">
            {modelDetails?.referenceOnly
              ? 'Reference 3D model · not the exact product'
              : hasModelAsset
                ? '3D model asset available'
                : 'No 3D model asset · illustrative preview only'}
          </p>

          {/* Color swatches preview */}
          <div className="flex items-center space-x-1.5 mb-4">
            {furniture.colors?.map((c, i) => (
              <span
                key={i}
                className="w-3.5 h-3.5 rounded-full border border-beige-300 shadow-xs"
                style={{ backgroundColor: c.hex }}
                title={c.name}
              />
            ))}
            <span className="text-[10px] text-charcoal-muted pl-1">
              {furniture.colors?.length} finishes
            </span>
          </div>
        </div>

        {/* Footer info & action */}
        <div className="pt-3 border-t border-beige-200 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-charcoal-muted uppercase tracking-wider block">Price</span>
            <span className="font-serif font-bold text-xl text-charcoal">
              ${furniture.price.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleOpen3D}
              className="p-2 border border-beige-300 hover:border-olive-500 hover:text-olive-700 rounded-full text-charcoal-muted transition-colors"
              title="View in 3D"
            >
              <Box className="w-4 h-4" />
            </button>
            <Link
              to={`/furniture/${furniture.id}`}
              className="px-3.5 py-1.5 bg-beige-200 hover:bg-beige-300 text-charcoal rounded-full text-xs font-semibold transition-colors flex items-center space-x-1"
            >
              <span>Details</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
