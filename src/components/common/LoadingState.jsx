import React from 'react';

export const LoadingState = ({ message = 'Loading Scandinavian space...' }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] py-16 px-4">
      <div className="relative w-14 h-14 mb-4">
        <div className="absolute inset-0 rounded-full border-2 border-beige-300"></div>
        <div className="absolute inset-0 rounded-full border-2 border-olive-500 border-t-transparent animate-spin"></div>
        <div className="absolute inset-3 rounded-full bg-beige-200"></div>
      </div>
      <p className="text-sm font-medium text-charcoal-muted tracking-wide animate-pulse">
        {message}
      </p>
    </div>
  );
};
