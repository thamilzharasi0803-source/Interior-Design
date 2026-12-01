import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Box, 
  Smartphone, 
  Plus, 
  Sparkles, 
  ShieldCheck, 
  Truck, 
  RotateCcw, 
  Check, 
  Ruler, 
  Palette,
  Layers,
  Heart
} from 'lucide-react';
import { FURNITURE_DATA } from '../data/furnitureData';
import { useDesign } from '../context/DesignContext';
import { ProductViewer } from '../components/furniture/ProductViewer';
import { LoadingState } from '../components/common/LoadingState';
import { getModelAssetUrl } from '../data/modelManifest.js';
import api from '../services/api';

export const FurnitureDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addItemToCanvas, addRecentlyViewed } = useDesign();

  const [furniture, setFurniture] = useState(() => FURNITURE_DATA.find((item) => item.id === id) || null);
  const [loading, setLoading] = useState(false);
  const [activeImage, setActiveImage] = useState(furniture?.image || '');
  const [selectedColor, setSelectedColor] = useState(furniture?.colors?.[0] || null);
  const [show3DModal, setShow3DModal] = useState(searchParams.get('preview3d') === 'true');
  const [isFavorited, setIsFavorited] = useState(false);
  const hasModelAsset = Boolean(getModelAssetUrl(furniture));

  useEffect(() => {
    let active = true;
    const fetchPiece = async () => {
      setLoading(true);
      try {
        const res = await api.getFurnitureById(id);
        if (active && res.success && res.data) {
          const item = res.data;
          setFurniture(item);
          setActiveImage(item.image || item.imageUrl);
          setSelectedColor(item.colors?.[0] || null);
          addRecentlyViewed(item);
        }
      } catch (err) {
        if (active) {
          const localItem = FURNITURE_DATA.find((item) => item.id === id);
          if (localItem) {
            setFurniture(localItem);
            setActiveImage(localItem.image);
            setSelectedColor(localItem.colors?.[0] || null);
            addRecentlyViewed(localItem);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPiece();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center">
        <LoadingState message="Loading furniture details from database..." />
      </div>
    );
  }

  if (!furniture) {
    return (
      <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-6 text-center">
        <h2 className="font-serif text-3xl font-bold text-charcoal mb-2">Furniture Not Found</h2>
        <p className="text-sm text-charcoal-muted mb-6">The requested Scandinavian piece is not available in our library.</p>
        <Link to="/catalogue" className="px-6 py-3 bg-charcoal text-ivory rounded-full text-xs font-semibold">
          Return to Catalogue
        </Link>
      </div>
    );
  }

  const handlePlaceInRoom = () => {
    addItemToCanvas({
      ...furniture,
      selectedColor,
    });
    navigate('/designer');
  };

  return (
    <div className="min-h-screen bg-ivory py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* BREADCRUMB NAVIGATION */}
        <div className="flex items-center space-x-2 text-xs text-charcoal-muted">
          <Link to="/catalogue" className="hover:text-charcoal flex items-center space-x-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Catalogue</span>
          </Link>
          <span>/</span>
          <span className="capitalize">{furniture.subcategoryName || furniture.categoryName || furniture.category}</span>
          <span>/</span>
          <span className="text-charcoal font-medium truncate">{furniture.name}</span>
        </div>

        {/* MAIN PRODUCT DETAIL GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          
          {/* LEFT: GALLERY & PHOTOGRAPHY */}
          <div className="lg:col-span-7 space-y-4">
            {/* Primary Large Image */}
            <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-beige-200 border border-beige-300 shadow-luxury group">
              <img
                src={activeImage || furniture.image || furniture.imageUrl}
                alt={furniture.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />

              {/* Floating Badges */}
              <div className="absolute top-4 left-4 flex gap-2">
                {furniture.featured && (
                  <span className="px-3 py-1 bg-olive-500 text-white text-xs uppercase font-bold tracking-wider rounded-full shadow-sm">
                    Featured Collection
                  </span>
                )}
                {furniture.isNew && (
                  <span className="px-3 py-1 bg-charcoal text-ivory text-xs uppercase font-bold tracking-wider rounded-full shadow-sm">
                    New Arrival
                  </span>
                )}
              </div>

              {/* 3D Action Floating Chip */}
              <button
                onClick={() => setShow3DModal(true)}
                className="absolute bottom-4 right-4 flex items-center space-x-2 px-4 py-2.5 bg-white/95 backdrop-blur-md rounded-full text-xs font-semibold text-charcoal hover:bg-white hover:scale-105 transition-all shadow-luxury"
              >
                <Box className="w-4 h-4 text-olive-600" />
                <span>Interactive 3D Inspection</span>
              </button>
            </div>

            {/* Thumbnail Strip */}
            {furniture.gallery && furniture.gallery.length > 1 && (
              <div className="flex items-center space-x-3 overflow-x-auto pb-2">
                {furniture.gallery.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(img)}
                    className={`relative w-24 h-20 rounded-2xl overflow-hidden border-2 transition-all flex-shrink-0 ${
                      activeImage === img ? 'border-olive-600 shadow-sm' : 'border-beige-300 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: SPECIFICATIONS & ACTIONS */}
          <div className="lg:col-span-5 space-y-8 bg-white p-8 rounded-3xl border border-beige-300 shadow-soft">
            {/* Header info */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs uppercase tracking-widest text-olive-700 font-semibold">
                  {furniture.designer}
                </span>
                <button
                  onClick={() => setIsFavorited(!isFavorited)}
                  className={`p-2 rounded-full border transition-colors ${
                    isFavorited
                      ? 'border-red-300 bg-red-50 text-red-500'
                      : 'border-beige-300 text-charcoal-muted hover:text-charcoal'
                  }`}
                  title="Save to favorites"
                >
                  <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
                </button>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal tracking-tight">
                {furniture.name}
              </h1>

              <div className="flex items-baseline space-x-3 mt-3">
                <span className="font-serif text-3xl font-bold text-charcoal">
                  ${furniture.price.toLocaleString()}
                </span>
                <span className="text-xs text-charcoal-muted">Includes VAT & Insured White-Glove Shipping</span>
              </div>
            </div>

            {/* Narrative Description */}
            <div className="space-y-2">
              <h3 className="text-xs uppercase font-semibold tracking-wider text-charcoal-muted">
                Design Narrative
              </h3>
              <p className="text-xs sm:text-sm text-charcoal leading-relaxed">
                {furniture.description}
              </p>
            </div>

            {/* Dimensions Card */}
            <div className="p-4 rounded-2xl bg-beige-100 border border-beige-300 space-y-2">
              <div className="flex items-center space-x-2 text-xs font-semibold text-charcoal uppercase tracking-wider">
                <Ruler className="w-4 h-4 text-olive-700" />
                <span>Millimetric Dimensions</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1 font-mono">
                <div className="bg-white p-2 rounded-xl border border-beige-200">
                  <span className="text-[10px] text-charcoal-muted block uppercase">Width</span>
                  <span className="text-sm font-bold text-charcoal">{furniture.dimensions.width} cm</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-beige-200">
                  <span className="text-[10px] text-charcoal-muted block uppercase">Depth</span>
                  <span className="text-sm font-bold text-charcoal">{furniture.dimensions.depth} cm</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-beige-200">
                  <span className="text-[10px] text-charcoal-muted block uppercase">Height</span>
                  <span className="text-sm font-bold text-charcoal">{furniture.dimensions.height} cm</span>
                </div>
              </div>
              <p className="text-xs text-charcoal-muted" role="status">
                {hasModelAsset
                  ? 'A model asset is mapped. AR availability is checked after the model loads.'
                  : 'No GLB/GLTF model is mapped to this item; AR is unavailable.'}
              </p>
            </div>

            {/* Color / Finish Swatches */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted flex items-center space-x-1.5">
                  <Palette className="w-3.5 h-3.5" />
                  <span>Available Architectural Finishes</span>
                </label>
                <span className="text-xs font-medium text-charcoal">{selectedColor?.name}</span>
              </div>

              <div className="flex items-center space-x-3">
                {furniture.colors?.map((color, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedColor(color)}
                    className={`w-9 h-9 rounded-full border-2 transition-all flex items-center justify-center ${
                      selectedColor?.name === color.name
                        ? 'border-charcoal scale-110 shadow-md ring-2 ring-olive-400'
                        : 'border-beige-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: color.hex }}
                    title={color.name}
                  >
                    {selectedColor?.name === color.name && (
                      <Check className="w-4 h-4 text-charcoal" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Materials Breakdown */}
            <div className="text-xs text-charcoal-muted space-y-1">
              <span className="font-semibold text-charcoal">Materials & Joinery:</span>
              <p>{furniture.material}</p>
            </div>

            {/* ACTION CTA BUTTONS */}
            <div className="space-y-3 pt-2">
              <button
                onClick={handlePlaceInRoom}
                className="w-full py-4 bg-charcoal hover:bg-charcoal-light text-ivory rounded-2xl text-xs sm:text-sm font-semibold transition-all shadow-luxury flex items-center justify-center space-x-2"
              >
                <Plus className="w-4 h-4" />
                <span>Place in Room Designer Studio</span>
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setShow3DModal(true)}
                  className="py-3 px-4 bg-beige-200 hover:bg-beige-300 border border-beige-300 text-charcoal rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5"
                >
                  <Box className="w-4 h-4 text-olive-700" />
                  <span>View in 3D</span>
                </button>

                <button
                  onClick={() => setShow3DModal(true)}
                  disabled={!hasModelAsset}
                  title={hasModelAsset ? 'Open the model viewer and check AR support' : 'A valid model asset is required for AR'}
                  className="py-3 px-4 bg-olive-500 hover:bg-olive-600 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5 shadow-sm disabled:cursor-not-allowed disabled:bg-beige-300 disabled:text-charcoal-muted"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{hasModelAsset ? 'Check AR Availability' : 'AR Unavailable'}</span>
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* 3D Product Viewer Modal */}
      {show3DModal && (
        <ProductViewer
          furniture={furniture}
          isOpen={show3DModal}
          initialColor={selectedColor}
          onClose={() => setShow3DModal(false)}
        />
      )}
    </div>
  );
};
