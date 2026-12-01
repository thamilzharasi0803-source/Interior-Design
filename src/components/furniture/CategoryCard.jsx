import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Sofa, Armchair, Square, Bed, Archive, Sparkles } from 'lucide-react';

const CATEGORY_ICONS = {
  sofas: Sofa,
  chairs: Armchair,
  tables: Square,
  beds: Bed,
  cupboards: Archive,
  decorations: Sparkles,
};

const CATEGORY_IMAGES = {
  sofas: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=600&q=80',
  chairs: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=600&q=80',
  tables: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=600&q=80',
  beds: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=600&q=80',
  cupboards: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=600&q=80',
  decorations: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80',
};

export const CategoryCard = ({ category }) => {
  const Icon = CATEGORY_ICONS[category.id] || Sparkles;
  const image = CATEGORY_IMAGES[category.id] || CATEGORY_IMAGES.sofas;

  return (
    <Link
      to={`/catalogue?category=${category.id}`}
      className="group relative rounded-3xl overflow-hidden bg-beige-200 border border-beige-300/80 aspect-[4/5] sm:aspect-square flex flex-col justify-end p-6 shadow-soft hover:shadow-luxury transition-all duration-300"
    >
      {/* Background Image with Dark Vignette */}
      <img
        src={image}
        alt={category.name}
        className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-charcoal/85 via-charcoal/30 to-transparent" />

      {/* Floating Category Icon */}
      <div className="absolute top-4 left-4 w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md text-ivory flex items-center justify-center border border-white/30">
        <Icon className="w-5 h-5" />
      </div>

      {/* External Arrow Link */}
      <div className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 backdrop-blur-md text-white flex items-center justify-center group-hover:bg-olive-500 transition-colors">
        <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>

      {/* Label Content */}
      <div className="relative z-10 text-ivory">
        <span className="text-xs uppercase tracking-widest text-beige-200 font-medium">
          {category.count} Pieces
        </span>
        <h3 className="font-serif font-bold text-2xl text-white mt-1 group-hover:text-beige-100 transition-colors">
          {category.name}
        </h3>
      </div>
    </Link>
  );
};
