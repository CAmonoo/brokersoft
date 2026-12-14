import React from 'react';

export const Preloader: React.FC = () => (
  <div className="flex items-center justify-center min-h-screen w-full bg-slate-50">
    <div className="w-12 h-12 border-4 border-slate-200 border-t-emerald-500 rounded-full animate-spin"></div>
  </div>
);
