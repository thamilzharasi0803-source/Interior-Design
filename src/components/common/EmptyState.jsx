import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';

export const EmptyState = ({
  icon: Icon = Sparkles,
  title = 'No items found',
  description = 'Try adjusting your search criteria or explore our featured furniture pieces.',
  actionText = 'Explore Catalogue',
  actionLink = '/catalogue',
  onActionClick,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-12 bg-ivory border border-beige-300 rounded-3xl max-w-lg mx-auto shadow-soft my-8">
      <div className="w-16 h-16 rounded-2xl bg-beige-200 text-olive-600 flex items-center justify-center mb-5 shadow-inner">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="font-serif font-bold text-2xl text-charcoal mb-2">
        {title}
      </h3>
      <p className="text-sm text-charcoal-muted max-w-md mb-6 leading-relaxed">
        {description}
      </p>

      {onActionClick ? (
        <button
          onClick={onActionClick}
          className="inline-flex items-center space-x-2 px-6 py-3 bg-charcoal text-ivory rounded-full text-sm font-medium hover:bg-charcoal-light transition-all shadow-sm group"
        >
          <span>{actionText}</span>
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
        </button>
      ) : actionLink ? (
        <Link
          to={actionLink}
          className="inline-flex items-center space-x-2 px-6 py-3 bg-charcoal text-ivory rounded-full text-sm font-medium hover:bg-charcoal-light transition-all shadow-sm group"
        >
          <span>{actionText}</span>
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
        </Link>
      ) : null}
    </div>
  );
};
