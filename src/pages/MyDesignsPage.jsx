import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FolderHeart, 
  Plus, 
  Trash2, 
  Copy, 
  Compass, 
  Smartphone, 
  Calendar, 
  Layers, 
  Sparkles,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';

export const MyDesignsPage = () => {
  const navigate = useNavigate();
  const { 
    savedDesigns, 
    loadingDesigns,
    loadDesign, 
    deleteDesign, 
    duplicateDesign, 
    createNewDesign 
  } = useDesign();

  const [notification, setNotification] = useState('');

  const triggerNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 2500);
  };

  const handleEdit = (designId) => {
    loadDesign(designId);
    navigate('/designer');
  };

  const handleDuplicate = async (designId) => {
    try {
      await duplicateDesign(designId);
      triggerNotification('Design duplicated successfully!');
    } catch (error) {
      triggerNotification(error.message || 'The design could not be duplicated.');
    }
  };

  const handleDelete = async (designId) => {
    if (window.confirm('Are you sure you want to delete this room layout?')) {
      try {
        await deleteDesign(designId);
        triggerNotification('Design deleted.');
      } catch (error) {
        triggerNotification(error.message || 'The design could not be deleted.');
      }
    }
  };

  const handleCreateNew = () => {
    createNewDesign();
    navigate('/designer');
  };

  return (
    <div className="min-h-screen bg-ivory py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-olive-700 block mb-1">
              Design Portfolio
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal">
              My Saved Room Designs
            </h1>
            <p className="text-sm text-charcoal-muted mt-1">
              Manage your personal architectural layouts, furniture palettes, and spatial arrangements.
            </p>
          </div>

          <button
            onClick={handleCreateNew}
            className="px-6 py-3 bg-charcoal hover:bg-charcoal-light text-ivory rounded-full text-xs sm:text-sm font-semibold transition-all shadow-luxury flex items-center space-x-2 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Room</span>
          </button>
        </div>

        {/* NOTIFICATION TOAST */}
        {notification && (
          <div className="p-3.5 bg-olive-100 border border-olive-300 rounded-2xl flex items-center space-x-2 text-olive-800 text-xs font-medium animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-olive-700" />
            <span>{notification}</span>
          </div>
        )}

        {/* DESIGNS GRID */}
        {loadingDesigns ? (
          <LoadingState message="Fetching your room portfolio from database..." />
        ) : savedDesigns.length === 0 ? (
          <EmptyState
            icon={FolderHeart}
            title="No Saved Room Designs Yet"
            description="Start by creating your first Scandinavian living room or master suite in our interactive studio."
            actionText="Launch Room Designer"
            onActionClick={handleCreateNew}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {savedDesigns.map((design) => (
              <div
                key={design.id}
                className="group bg-white rounded-3xl border border-beige-300 overflow-hidden shadow-soft hover:shadow-luxury transition-all duration-300 flex flex-col justify-between"
              >
                {/* Thumbnail Area */}
                <div className="relative aspect-[16/10] bg-beige-100 overflow-hidden">
                  <img
                    src={design.thumbnail}
                    alt={design.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/60 via-transparent to-transparent opacity-80" />

                  {/* Room Type Tag */}
                  <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-semibold text-charcoal shadow-sm">
                    {design.roomType || 'Living Room'}
                  </div>

                  {/* Placed Items Badge */}
                  <div className="absolute bottom-3 left-3 text-white text-xs font-medium flex items-center space-x-1.5">
                    <Layers className="w-3.5 h-3.5 text-olive-300" />
                    <span>{design.placedItems?.length || 0} Pieces Arranged</span>
                  </div>

                  {/* AR Quick Action Button */}
                  <Link
                    to={`/designer?design=${design.id}`}
                    className="absolute bottom-3 right-3 p-2 bg-white/90 backdrop-blur-sm hover:bg-white text-charcoal rounded-full shadow-sm transition-all"
                    title="Open in room designer"
                  >
                    <Smartphone className="w-4 h-4 text-olive-600" />
                  </Link>
                </div>

                {/* Details Content */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-serif font-bold text-xl text-charcoal mb-2 group-hover:text-olive-700 transition-colors">
                      {design.name}
                    </h3>
                    
                    <div className="flex items-center space-x-3 text-xs text-charcoal-muted font-mono mb-4">
                      <span>Dimensions: {design.roomDimensions?.width || 6.5}m × {design.roomDimensions?.length || 5.0}m</span>
                    </div>

                    {/* Placed Pieces Mini List */}
                    {design.placedItems && design.placedItems.length > 0 && (
                      <div className="flex items-center space-x-1.5 mb-4 overflow-hidden">
                        {design.placedItems.slice(0, 4).map((item, idx) => (
                          <span
                            key={idx}
                            className="w-4 h-4 rounded-full border border-beige-300"
                            style={{ backgroundColor: item.colorHex || '#EDE8E0' }}
                            title={item.name}
                          />
                        ))}
                        {design.placedItems.length > 4 && (
                          <span className="text-[10px] text-charcoal-muted font-mono">
                            +{design.placedItems.length - 4} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions Strip */}
                  <div className="pt-4 border-t border-beige-200 flex items-center justify-between">
                    <button
                      onClick={() => handleEdit(design.id)}
                      className="px-4 py-2 bg-charcoal hover:bg-charcoal-light text-ivory rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 shadow-sm"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Edit Studio</span>
                    </button>

                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => handleDuplicate(design.id)}
                        className="p-2 text-charcoal-muted hover:text-charcoal hover:bg-beige-100 rounded-full transition-colors"
                        title="Duplicate Design"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleDelete(design.id)}
                        className="p-2 text-charcoal-muted hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                        title="Delete Design"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};
