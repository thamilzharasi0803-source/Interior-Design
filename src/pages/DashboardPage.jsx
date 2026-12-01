import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Compass, 
  Sparkles, 
  ArrowRight, 
  Layers, 
  Plus, 
  FolderHeart, 
  Clock, 
  Box, 
  Eye,
  Sliders,
  Calendar,
  Camera,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { FURNITURE_CATEGORIES } from '../data/furnitureData';
import { FurnitureCard } from '../components/furniture/FurnitureCard';
import { CategoryCard } from '../components/furniture/CategoryCard';
import { ProductViewer } from '../components/furniture/ProductViewer';

export const DashboardPage = () => {
  const { savedDesigns, loadingDesigns, loadDesign, createNewDesign, recentlyViewed } = useDesign();
  const navigate = useNavigate();
  const [selected3DFurniture, setSelected3DFurniture] = useState(null);

  const handleOpenDesign = (designId) => {
    loadDesign(designId);
    navigate('/designer');
  };

  const handleStartNewDesign = (roomType = 'Living Room') => {
    createNewDesign(roomType);
    navigate('/designer');
  };

  return (
    <div className="min-h-screen bg-ivory py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* WELCOME SECTION */}
        <div className="relative rounded-3xl bg-gradient-to-r from-beige-200 via-beige-100 to-ivory border border-beige-300 p-8 sm:p-10 shadow-soft overflow-hidden">
          <div className="relative z-10 max-w-2xl space-y-4">
            <div className="inline-flex items-center space-x-2 px-3 py-1 bg-white/80 backdrop-blur-sm rounded-full text-xs font-semibold text-olive-800 border border-beige-300">
              <Sparkles className="w-3.5 h-3.5 text-olive-600" />
              <span>Designer Studio Portal</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal">
              Welcome to AR Interior Designer
            </h1>

            <p className="text-sm sm:text-base text-charcoal-muted leading-relaxed">
              Design Scandinavian room layouts in 2D and 3D, place furniture, and stream your live mobile camera for real-time AR overlays.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => handleStartNewDesign('Living Room')}
                className="px-6 py-3 bg-charcoal hover:bg-charcoal-light text-ivory rounded-full text-xs sm:text-sm font-semibold transition-all shadow-luxury flex items-center space-x-2 group"
              >
                <Compass className="w-4 h-4 text-olive-400 transition-transform group-hover:rotate-45" />
                <span>Launch Room Designer</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <Link
                to="/designer"
                className="px-6 py-3 bg-olive-500 hover:bg-olive-600 text-white rounded-full text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 shadow-sm"
              >
                <Camera className="w-4 h-4" />
                <span>AR Live Camera</span>
              </Link>

              <Link
                to="/designs"
                className="px-6 py-3 bg-white hover:bg-beige-100 border border-beige-300 text-charcoal rounded-full text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2"
              >
                <FolderHeart className="w-4 h-4 text-olive-700" />
                <span>Saved Designs ({savedDesigns.length})</span>
              </Link>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="mt-8 pt-6 border-t border-beige-300/80 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-charcoal-muted font-medium">Saved Rooms</span>
              <p className="font-serif text-2xl font-bold text-charcoal mt-0.5">{savedDesigns.length}</p>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-charcoal-muted font-medium">Studio Mode</span>
              <p className="font-serif text-2xl font-bold text-olive-700 mt-0.5">2D & 3D Spatial</p>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-charcoal-muted font-medium">Furniture AR</span>
              <p className="font-serif text-2xl font-bold text-charcoal mt-0.5">Model-dependent</p>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-charcoal-muted font-medium">Catalogue Pieces</span>
              <p className="font-serif text-2xl font-bold text-charcoal mt-0.5">18 Authentic</p>
            </div>
          </div>
        </div>

        {/* QUICK ACCESS TO ROOM DESIGNER (PRESET STARTERS) */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-1">
                Quick Launcher
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal">
                Start a New Room Concept
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: 'Living Room',
                desc: 'Open layout with modular seating & low coffee tables',
                image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=600&q=80',
                type: 'Living Room',
              },
              {
                title: 'Master Suite',
                desc: 'Calm sanctuary with platform beds & bouclé textures',
                image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=600&q=80',
                type: 'Bedroom',
              },
              {
                title: 'Dining Alcove',
                desc: 'Solid oak gathering table & paper cord chairs',
                image: 'https://images.unsplash.com/photo-1615066390971-03e4e1c36ddf?auto=format&fit=crop&w=600&q=80',
                type: 'Dining Room',
              },
              {
                title: 'Home Architecture Studio',
                desc: 'Ergonomic swivel armchairs & quiet storage plinths',
                image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=600&q=80',
                type: 'Office',
              },
            ].map((preset, i) => (
              <div
                key={i}
                onClick={() => handleStartNewDesign(preset.type)}
                className="group relative rounded-3xl overflow-hidden bg-beige-200 border border-beige-300 p-6 flex flex-col justify-end aspect-[4/3] cursor-pointer shadow-soft hover:shadow-luxury transition-all"
              >
                <img
                  src={preset.image}
                  alt={preset.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/40 to-transparent" />

                <div className="relative z-10 text-ivory">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-olive-300 mb-1 block">
                    Preset Environment
                  </span>
                  <h3 className="font-serif font-bold text-xl text-white group-hover:text-beige-100 transition-colors">
                    {preset.title}
                  </h3>
                  <p className="text-xs text-beige-200 mt-1 line-clamp-1">
                    {preset.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RECENTLY SAVED ROOM DESIGNS */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-1">
                Your Portfolio
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal">
                Recently Saved Room Designs
              </h2>
            </div>
            <Link
              to="/designs"
              className="text-xs sm:text-sm font-semibold text-charcoal hover:text-olive-700 flex items-center space-x-1"
            >
              <span>Manage All</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingDesigns ? (
            <div className="py-12 text-center text-xs text-charcoal-muted font-medium bg-white rounded-3xl border border-beige-300">
              Loading your saved designs from database...
            </div>
          ) : savedDesigns.length === 0 ? (
            <div className="p-8 bg-white rounded-3xl border border-beige-300 text-center">
              <p className="text-sm text-charcoal-muted mb-4">No saved room designs in your portfolio yet.</p>
              <button
                onClick={() => handleStartNewDesign('Living Room')}
                className="px-5 py-2.5 bg-charcoal text-ivory rounded-full text-xs font-semibold hover:bg-charcoal-light transition-colors"
              >
                Create Your First Design
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {savedDesigns.slice(0, 3).map((design) => (
                <div
                  key={design.id}
                  className="bg-white rounded-3xl border border-beige-300 overflow-hidden shadow-soft hover:shadow-luxury transition-all flex flex-col justify-between"
                >
                  <div className="relative aspect-[16/10] bg-beige-100 overflow-hidden">
                    <img
                      src={design.thumbnail}
                      alt={design.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-full text-[10px] font-semibold text-charcoal">
                      {design.roomType || 'Living Room'}
                    </div>
                    <div className="absolute bottom-3 right-3 bg-charcoal/80 backdrop-blur-sm text-ivory px-2.5 py-1 rounded-full text-[10px] font-mono">
                      {design.placedItems?.length || 0} Pieces
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-serif font-bold text-lg text-charcoal mb-1">
                        {design.name}
                      </h3>
                      <div className="flex items-center space-x-3 text-xs text-charcoal-muted font-mono mb-4">
                        <span>{design.roomDimensions?.width || 6.5}m × {design.roomDimensions?.length || 5.0}m</span>
                        <span>•</span>
                        <span>Updated {new Date(design.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-beige-200 flex items-center justify-between">
                      <button
                        onClick={() => handleOpenDesign(design.id)}
                        className="px-4 py-2 bg-charcoal hover:bg-charcoal-light text-ivory rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Edit in Studio</span>
                      </button>

                      <Link
                        to={`/designer?design=${design.id}`}
                        className="text-xs font-semibold text-olive-700 hover:text-olive-800"
                      >
                        Open in Designer
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* FURNITURE CATEGORIES */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-1">
                Explore The Library
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal">
                Furniture Categories
              </h2>
            </div>
            <Link
              to="/catalogue"
              className="text-xs sm:text-sm font-semibold text-charcoal hover:text-olive-700 flex items-center space-x-1"
            >
              <span>Full Catalogue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {FURNITURE_CATEGORIES.filter((c) => c.id !== 'all').map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </div>

        {/* RECENTLY VIEWED FURNITURE */}
        {recentlyViewed && recentlyViewed.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-1">
                  History
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal">
                  Recently Viewed Furniture
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentlyViewed.slice(0, 3).map((item) => (
                <FurnitureCard
                  key={item.id}
                  furniture={item}
                  onOpen3D={(f) => setSelected3DFurniture(f)}
                />
              ))}
            </div>
          </div>
        )}

      </div>

      {/* 3D Product Viewer Modal */}
      {selected3DFurniture && (
        <ProductViewer
          furniture={selected3DFurniture}
          isOpen={!!selected3DFurniture}
          onClose={() => setSelected3DFurniture(null)}
        />
      )}
    </div>
  );
};
