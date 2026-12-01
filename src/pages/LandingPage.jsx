import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Sparkles, 
  ArrowRight, 
  Box, 
  Smartphone, 
  Compass, 
  CheckCircle2, 
  Layers, 
  Eye, 
  SlidersHorizontal 
} from 'lucide-react';
import { FURNITURE_DATA, FURNITURE_CATEGORIES } from '../data/furnitureData';
import { FurnitureCard } from '../components/furniture/FurnitureCard';
import { CategoryCard } from '../components/furniture/CategoryCard';
import { ProductViewer } from '../components/furniture/ProductViewer';

export const LandingPage = () => {
  const [selected3DFurniture, setSelected3DFurniture] = useState(null);

  const featuredPieces = FURNITURE_DATA.filter((item) => item.featured).slice(0, 4);

  return (
    <div className="min-h-screen bg-ivory">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-8 pb-16 lg:pt-16 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Narrative Column */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-beige-200 border border-beige-300 text-xs font-medium text-charcoal">
                <Sparkles className="w-3.5 h-3.5 text-olive-600" />
                <span>Next-Generation Spatial Architecture</span>
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-charcoal tracking-tight leading-[1.15]">
                Design Your Space. <br />
                <span className="italic font-normal text-olive-700">Explore It in 3D.</span>
              </h1>

              <p className="text-base sm:text-lg text-charcoal-muted max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
                Curate a Scandinavian interior in the interactive 2D and 3D studio. Real-world AR is available only for pieces with a valid model asset on a compatible mobile device.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
                <Link
                  to="/designer"
                  className="w-full sm:w-auto px-7 py-3.5 bg-charcoal hover:bg-charcoal-light text-ivory rounded-full text-sm font-semibold transition-all shadow-luxury flex items-center justify-center space-x-2.5 group"
                >
                  <Compass className="w-4 h-4 text-olive-400 transition-transform group-hover:rotate-45" />
                  <span>Start Designing</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/catalogue"
                  className="w-full sm:w-auto px-7 py-3.5 bg-beige-200 hover:bg-beige-300 border border-beige-300 text-charcoal rounded-full text-sm font-semibold transition-all flex items-center justify-center space-x-2"
                >
                  <Layers className="w-4 h-4 text-charcoal-muted" />
                  <span>Explore Furniture</span>
                </Link>
              </div>

              {/* Trust Badges */}
              <div className="pt-6 border-t border-beige-300 flex items-center justify-center lg:justify-start space-x-8 text-xs text-charcoal-muted font-medium">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-olive-600" />
                  <span>AR when a model asset is available</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-olive-600" />
                  <span>FSC-Certified Hardwoods</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-olive-600" />
                  <span>Interactive 3D Studio</span>
                </div>
              </div>
            </div>

            {/* Right Editorial Hero Image Column */}
            <div className="lg:col-span-6 relative">
              <div className="relative mx-auto max-w-lg lg:max-w-none">
                {/* Main Hero Interior Image */}
                <div className="relative rounded-3xl overflow-hidden shadow-floating border border-beige-300 aspect-[4/3] bg-beige-200">
                  <img
                    src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1400&q=80"
                    alt="Scandinavian Minimalist Living Space with Warm Lighting"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/40 via-transparent to-transparent" />
                  
                  {/* Floating AR Target Overlay Card */}
                  <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-xs bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-beige-300 shadow-luxury flex items-center space-x-3.5">
                    <div className="w-10 h-10 rounded-xl bg-olive-500 text-white flex items-center justify-center flex-shrink-0">
                      <Smartphone className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-charcoal">Furniture AR readiness</p>
                      <p className="text-[11px] text-charcoal-muted">Requires a model asset and compatible device</p>
                    </div>
                  </div>
                </div>

                {/* Decorative Scandinavian floating accent element */}
                <div className="hidden sm:block absolute -top-4 -right-4 bg-beige-200 border border-beige-300 rounded-2xl p-4 shadow-luxury max-w-[180px]">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-olive-700 block mb-1">
                    Nordic Aesthetic
                  </span>
                  <p className="text-xs font-serif italic text-charcoal">
                    "Warm ivory, tactile bouclé, and smoked oak."
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section className="py-20 bg-beige-200/50 border-y border-beige-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-2">
              Simple 3-Step Process
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal tracking-tight">
              From Thoughtful Curation to Real-Life Immersion
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="bg-ivory rounded-3xl p-8 border border-beige-300 shadow-soft relative group hover:border-olive-400 transition-all">
              <span className="font-serif text-5xl font-bold text-beige-300 group-hover:text-olive-200 transition-colors block mb-4">
                01
              </span>
              <div className="w-12 h-12 rounded-2xl bg-beige-200 text-olive-700 flex items-center justify-center mb-4">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-xl text-charcoal mb-2">
                Curate Your Furniture
              </h3>
              <p className="text-sm text-charcoal-muted leading-relaxed">
                Browse our hand-selected library of Danish, Swedish, and Finnish furniture pieces with realistic materials and dimensions.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-ivory rounded-3xl p-8 border border-beige-300 shadow-soft relative group hover:border-olive-400 transition-all">
              <span className="font-serif text-5xl font-bold text-beige-300 group-hover:text-olive-200 transition-colors block mb-4">
                02
              </span>
              <div className="w-12 h-12 rounded-2xl bg-beige-200 text-olive-700 flex items-center justify-center mb-4">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-xl text-charcoal mb-2">
                Arrange in 2D & 3D Studio
              </h3>
              <p className="text-sm text-charcoal-muted leading-relaxed">
                Place items on our architectural floor plan canvas. Freely rotate, scale, color-coordinate, and test optimal room flow.
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-ivory rounded-3xl p-8 border border-beige-300 shadow-soft relative group hover:border-olive-400 transition-all">
              <span className="font-serif text-5xl font-bold text-beige-300 group-hover:text-olive-200 transition-colors block mb-4">
                03
              </span>
              <div className="w-12 h-12 rounded-2xl bg-beige-200 text-olive-700 flex items-center justify-center mb-4">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-xl text-charcoal mb-2">
                Experience in Augmented Reality
              </h3>
              <p className="text-sm text-charcoal-muted leading-relaxed">
                Open AR for individual furniture only when its valid 3D asset and your mobile browser support it. No room-wide AR preview is currently available.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED FURNITURE COLLECTIONS */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-2">
                Curated Architecture
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal tracking-tight">
                Featured Furniture Pieces
              </h2>
            </div>
            <Link
              to="/catalogue"
              className="mt-4 md:mt-0 inline-flex items-center space-x-2 text-sm font-semibold text-charcoal hover:text-olive-700 group transition-colors"
            >
              <span>View Complete Catalogue</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredPieces.map((furniture) => (
              <FurnitureCard
                key={furniture.id}
                furniture={furniture}
                onOpen3D={(item) => setSelected3DFurniture(item)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* FURNITURE CATEGORIES GRID */}
      <section className="py-16 bg-beige-100 border-t border-beige-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="font-serif text-3xl font-bold text-charcoal">
              Browse by Category
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-muted mt-2">
              Every design piece crafted with tactile warmth, honest joinery, and peaceful restraint.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {FURNITURE_CATEGORIES.filter((c) => c.id !== 'all').map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES / PHILOSOPHY STRIP */}
      <section className="py-24 bg-charcoal text-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="text-xs uppercase tracking-widest text-olive-300 font-semibold">
                Spatial Philosophy
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                Designed for Calm, Built for True Dimensions
              </h2>
              <p className="text-sm text-beige-300 leading-relaxed">
                Set room dimensions, arrange catalogue furniture in 2D or 3D, and review each piece's placement before saving your layout.
              </p>
              <div className="pt-2">
                <Link
                  to="/designer"
                  className="inline-flex items-center space-x-2 px-6 py-3 bg-olive-500 hover:bg-olive-600 text-white rounded-full text-xs font-semibold transition-all shadow-md"
                >
                  <span>Launch Spatial Room Designer</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-charcoal-light/60 border border-charcoal-border">
                <Eye className="w-6 h-6 text-olive-400 mb-3" />
                <h3 className="font-serif font-bold text-lg mb-1 text-white">Interactive Furniture Preview</h3>
                <p className="text-xs text-beige-300 leading-relaxed">
                  Some catalogue items have CC0 community reference models that may differ from the listed product; missing models are clearly identified.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-charcoal-light/60 border border-charcoal-border">
                <SlidersHorizontal className="w-6 h-6 text-olive-400 mb-3" />
                <h3 className="font-serif font-bold text-lg mb-1 text-white">Live Material Customization</h3>
                <p className="text-xs text-beige-300 leading-relaxed">
                  Change an available finish in the room designer and save that selection with the layout.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-charcoal-light/60 border border-charcoal-border">
                <Compass className="w-6 h-6 text-olive-400 mb-3" />
                <h3 className="font-serif font-bold text-lg mb-1 text-white">Multi-Room Archiving</h3>
                <p className="text-xs text-beige-300 leading-relaxed">
                  Save, reopen, duplicate, and manage room layouts in your personal design portfolio.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-charcoal-light/60 border border-charcoal-border">
                <Smartphone className="w-6 h-6 text-olive-400 mb-3" />
                <h3 className="font-serif font-bold text-lg mb-1 text-white">Compatible-device furniture AR</h3>
                <p className="text-xs text-beige-300 leading-relaxed">
                  WebXR, Android Scene Viewer, or Apple Quick Look may be offered for a furniture item with a compatible model. HTTPS and device/browser support may be required.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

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
