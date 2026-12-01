import React, { useState } from 'react';
import { 
  Search, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Box, 
  Layers,
  ArrowUpDown
} from 'lucide-react';
import { FURNITURE_DATA } from '../../data/furnitureData';
import { FURNITURE_TAXONOMY } from '../../data/furnitureMetadata';
import { getModelAssetDetails, getModelAssetUrl } from '../../data/modelManifest.js';
import { useDesign } from '../../context/DesignContext';

export const Sidebar = ({ isCollapsed, onToggleCollapse, onOpen3D }) => {
  const { addItemToCanvas, furnitureCatalogue } = useDesign();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const catalogue = furnitureCatalogue && furnitureCatalogue.length > 0 ? furnitureCatalogue : FURNITURE_DATA;

  const filteredFurniture = catalogue.filter((item) => {
    const matchesCategory =
      selectedCategory === 'all' ||
      item.category === selectedCategory ||
      item.subcategoryId === selectedCategory;
    const matchesSearch =
      String(item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(item.designer || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(item.material || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(item.subcategoryName || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  }).sort((a, b) => {
    if (sortBy === 'price-low') return a.price - b.price;
    if (sortBy === 'price-high') return b.price - a.price;
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    return Number(b.featured) - Number(a.featured);
  });

  const categoryCount = (categoryId) => catalogue.filter((item) =>
    item.subcategoryId === categoryId
  ).length;

  return (
    <aside
      className={`relative z-20 bg-ivory border-r border-beige-300 transition-all duration-300 flex flex-col h-full ${
        isCollapsed ? 'w-0 sm:w-16' : 'w-full sm:w-80 md:w-96'
      }`}
    >
      {/* Collapse Toggle Handle */}
      <button
        onClick={onToggleCollapse}
        className="absolute -right-3.5 top-16 z-30 w-7 h-7 rounded-full bg-white border border-beige-300 text-charcoal shadow-soft flex items-center justify-center hover:bg-beige-100 transition-transform"
        title={isCollapsed ? 'Expand Catalogue' : 'Collapse Catalogue'}
      >
        {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {/* When Collapsed (Mini View) */}
      {isCollapsed ? (
        <div className="hidden sm:flex flex-col items-center py-6 space-y-4">
          <div className="w-10 h-10 rounded-xl bg-beige-200 text-olive-700 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div className="writing-vertical-lr rotate-180 text-xs font-semibold text-charcoal-muted uppercase tracking-widest pt-4">
            Catalogue Drawer
          </div>
        </div>
      ) : (
        /* Full Drawer View */
        <div className="flex flex-col h-full p-4 overflow-hidden">
          {/* Header */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-serif font-bold text-lg text-charcoal">
                Furniture Library
              </h2>
              <span className="text-xs font-mono text-charcoal-muted bg-beige-200 px-2 py-0.5 rounded-full">
                {filteredFurniture.length} items
              </span>
            </div>
            <p className="text-xs text-charcoal-muted">
              Click any piece to place it on the canvas floor plan.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative mb-3">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-charcoal-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pieces, materials, oak..."
              className="w-full pl-9 pr-3 py-2 bg-white text-xs rounded-xl border border-beige-300 focus:outline-none focus:border-olive-500 shadow-inner"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
            <label className="sr-only" htmlFor="designer-furniture-category">Furniture category</label>
            <select
              id="designer-furniture-category"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              className="w-full rounded-xl border border-beige-300 bg-white px-3 py-2 text-xs text-charcoal"
            >
              <option value="all">All furniture ({catalogue.length})</option>
              {FURNITURE_TAXONOMY.map((room) => (
                <optgroup key={room.id} label={room.name}>
                  {room.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name} ({categoryCount(category.id)})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <label className="flex items-center gap-2 rounded-xl border border-beige-300 bg-white px-3 py-2 text-xs text-charcoal">
              <ArrowUpDown className="h-3.5 w-3.5 text-olive-700" />
              <span className="sr-only">Sort furniture</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="w-full bg-transparent focus:outline-none"
              >
                <option value="featured">Featured first</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>

          {/* Furniture Items Scroll List */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {filteredFurniture.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white rounded-2xl border border-beige-300">
                <p className="text-xs text-charcoal-muted">No furniture matches your criteria.</p>
              </div>
            ) : (
              filteredFurniture.map((item) => (
                <div
                  key={item.id}
                  className="group bg-white rounded-2xl border border-beige-300/80 p-3 hover:border-olive-400 hover:shadow-soft transition-all duration-200 flex items-center space-x-3 cursor-pointer"
                  onClick={() => addItemToCanvas(item)}
                >
                  {/* Thumbnail */}
                  <div className="relative w-16 h-16 rounded-xl bg-beige-100 overflow-hidden flex-shrink-0">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-semibold text-charcoal group-hover:text-olive-700 transition-colors truncate">
                      {item.name}
                    </h3>
                    <p className="text-[10px] text-charcoal-muted truncate">
                      {item.subcategoryName || item.categoryName}
                    </p>
                    <p className="text-[11px] font-mono text-charcoal-muted">
                      {item.dimensions.width}×{item.dimensions.depth} cm
                    </p>
                    <p className="text-[10px] text-charcoal-muted">
                      Place: {item.placementType || 'FLOOR'}
                      {item.supportedSurfaces?.length > 1 ? ` · also ${item.supportedSurfaces.filter((surface) => surface !== item.placementType).join(', ')}` : ''}
                    </p>
                    <p className="text-[9px] text-charcoal-muted">
                      {getModelAssetDetails(item)?.referenceOnly
                        ? 'Reference 3D model'
                        : getModelAssetUrl(item)
                          ? '3D model available'
                          : 'No 3D model · illustrative placement only'}
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="font-serif font-bold text-xs text-charcoal">
                        ${item.price.toLocaleString()}
                      </span>
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onOpen3D) onOpen3D(item);
                          }}
                          className="p-1 rounded-md text-charcoal-muted hover:text-charcoal hover:bg-beige-200 transition-colors"
                          title="Preview in 3D"
                        >
                          <Box className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 py-0.5 bg-beige-200 group-hover:bg-olive-500 group-hover:text-white text-[10px] font-semibold rounded-md transition-colors flex items-center space-x-0.5">
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
