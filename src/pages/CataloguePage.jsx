import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Search, 
  SlidersHorizontal, 
  X, 
  Sparkles, 
  RotateCcw,
  Box,
  Layers,
  ArrowUpDown
} from 'lucide-react';
import { FURNITURE_DATA, FURNITURE_CATEGORIES, enrichFurnitureRecord } from '../data/furnitureData';
import { FURNITURE_TAXONOMY } from '../data/furnitureMetadata';
import { FurnitureCard } from '../components/furniture/FurnitureCard';
import { ProductViewer } from '../components/furniture/ProductViewer';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import api from '../services/api';

export const CataloguePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState(2500);
  const [sortBy, setSortBy] = useState('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [selected3DFurniture, setSelected3DFurniture] = useState(null);

  const [products, setProducts] = useState(FURNITURE_DATA);
  const [loading, setLoading] = useState(false);

  // Sync state if URL query param changes
  useEffect(() => {
    const cat = searchParams.get('category');
    if (cat) {
      setActiveCategory(cat);
    }
  }, [searchParams]);

  // Fetch from database API
  useEffect(() => {
    let active = true;
    const fetchCatalogue = async () => {
      setLoading(true);
      try {
        const res = await api.getFurniture({
          search: searchQuery,
          sortBy,
          maxPrice,
        });
        if (active && res.success && Array.isArray(res.data)) {
          setProducts(res.data
            .map(enrichFurnitureRecord)
            .filter((item) =>
              activeCategory === 'all' ||
              item.category === activeCategory ||
              item.subcategoryId === activeCategory
            ));
        }
      } catch (err) {
        if (active) {
          // Fallback to local filtering
          const filtered = FURNITURE_DATA.filter((item) => {
            const matchCategory =
              activeCategory === 'all' ||
              item.category === activeCategory ||
              item.subcategoryId === activeCategory;
            const matchSearch =
              String(item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
              String(item.designer || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
              String(item.material || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchPrice = item.price <= maxPrice;
            return matchCategory && matchSearch && matchPrice;
          }).sort((a, b) => {
            if (sortBy === 'price-low') return a.price - b.price;
            if (sortBy === 'price-high') return b.price - a.price;
            if (sortBy === 'name') return a.name.localeCompare(b.name);
            return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
          });
          setProducts(filtered);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchCatalogue();
    return () => {
      active = false;
    };
  }, [activeCategory, searchQuery, maxPrice, sortBy]);

  const handleCategoryChange = (catId) => {
    setActiveCategory(catId);
    if (catId === 'all') {
      searchParams.delete('category');
      setSearchParams(searchParams);
    } else {
      setSearchParams({ category: catId });
    }
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setSearchQuery('');
    setMaxPrice(2500);
    setSortBy('featured');
    setSearchParams({});
  };

  return (
    <div className="min-h-screen bg-ivory py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* PAGE HEADER */}
        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block">
            Scandinavian Masterpieces
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal tracking-tight">
            Furniture Catalogue
          </h1>
          <p className="text-sm sm:text-base text-charcoal-muted max-w-2xl leading-relaxed">
            Authentic Nordic minimalism crafted with solid certified oak, Belgian linen, Italian Roman travertine, and tactile bouclé.
          </p>
        </div>

        {/* SEARCH, SORT & CATEGORY BAR */}
        <div className="bg-white rounded-3xl border border-beige-300 p-5 shadow-soft space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, designer, material..."
                className="w-full pl-10 pr-4 py-2.5 bg-beige-100 text-xs sm:text-sm rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 shadow-inner"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-charcoal"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filter / Sort Controls */}
            <div className="w-full md:w-auto flex items-center justify-between md:justify-end space-x-3">
              {/* Sort By Dropdown */}
              <div className="flex items-center space-x-2 bg-beige-100 px-3 py-2 rounded-xl border border-beige-300 text-xs font-medium text-charcoal">
                <ArrowUpDown className="w-3.5 h-3.5 text-olive-700" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="featured">Featured First</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="name">Name (A-Z)</option>
                </select>
              </div>

              {/* Price Filter Slider */}
              <div className="hidden lg:flex items-center space-x-3 bg-beige-100 px-4 py-1.5 rounded-xl border border-beige-300">
                <span className="text-xs font-medium text-charcoal-muted">Max Price:</span>
                <input
                  type="range"
                  min="200"
                  max="2500"
                  step="50"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(parseInt(e.target.value))}
                  className="w-28 accent-olive-600"
                />
                <span className="text-xs font-mono font-bold text-charcoal min-w-[3.5rem]">
                  ${maxPrice}
                </span>
              </div>

              {/* Mobile Filter Toggle */}
              <button
                onClick={() => setShowFiltersMobile(!showFiltersMobile)}
                className="lg:hidden p-2.5 bg-beige-100 border border-beige-300 rounded-xl text-charcoal"
                title="Toggle Filters"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              {/* Reset Action */}
              {(activeCategory !== 'all' || searchQuery || maxPrice < 2500) && (
                <button
                  onClick={handleResetFilters}
                  className="flex items-center space-x-1 text-xs text-olive-700 hover:text-olive-800 font-semibold px-2 py-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Filter Drawer (Collapsible) */}
          {showFiltersMobile && (
            <div className="lg:hidden pt-4 border-t border-beige-200 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-charcoal-muted">Max Price</span>
                  <span className="font-mono font-bold">${maxPrice}</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="2500"
                  step="50"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(parseInt(e.target.value))}
                  className="w-full accent-olive-600"
                />
              </div>
            </div>
          )}

          <div className="pt-2">
            <label className="sr-only" htmlFor="catalogue-category">Furniture category</label>
            <select
              id="catalogue-category"
              value={activeCategory}
              onChange={(event) => handleCategoryChange(event.target.value)}
              className="w-full rounded-xl border border-beige-300 bg-beige-100 px-4 py-2.5 text-xs font-semibold text-charcoal md:max-w-md"
            >
              <option value="all">All furniture ({FURNITURE_DATA.length})</option>
              {FURNITURE_TAXONOMY.map((room) => (
                <optgroup key={room.id} label={room.name}>
                  {room.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name} ({FURNITURE_DATA.filter((item) => item.subcategoryId === category.id).length})
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Legacy categories">
                {FURNITURE_CATEGORIES.filter((category) => category.id !== 'all').map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name} ({FURNITURE_DATA.filter((item) => item.category === category.id).length})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>

        {/* RESULTS META STRIP */}
        <div className="flex items-center justify-between text-xs text-charcoal-muted px-1">
          <span>
            Showing <strong className="text-charcoal font-semibold">{products.length}</strong> Scandinavian pieces
          </span>
          <span className="font-mono text-[11px]">
            3D and AR asset availability is shown per item
          </span>
        </div>

        {/* PRODUCT GRID */}
        {loading ? (
          <LoadingState message="Loading Scandinavian collection from database..." />
        ) : products.length === 0 ? (
          <EmptyState
            title="No Scandinavian pieces match your search"
            description="Try loosening your price filters or exploring other categories such as Sofas or Chairs."
            actionText="Clear All Filters"
            onActionClick={handleResetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((furniture) => (
              <FurnitureCard
                key={furniture.id}
                furniture={furniture}
                onOpen3D={(f) => setSelected3DFurniture(f)}
              />
            ))}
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
