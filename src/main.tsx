import React, { Component, StrictMode, createElement, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

class StartupErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SmartBroker failed to render:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return createElement('main', { className: 'min-h-screen bg-slate-50 px-6 py-16 text-slate-900' },
        createElement('section', { className: 'mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm' },
          createElement('h1', { className: 'text-xl font-bold' }, 'SmartBroker could not start'),
          createElement('p', { className: 'mt-3 text-sm leading-6 text-slate-600' },
            'The app hit an error while loading. Refresh the page, and contact your administrator if it continues.'),
        ),
      );
    }
    return this.props.children;
  }
}

const root = createRoot(document.getElementById('root')!);
const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

if (!supabaseConfigured) {
  root.render(createElement('main', { className: 'min-h-screen bg-slate-50 px-6 py-16 text-slate-900' },
    createElement('section', { className: 'mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm' },
      createElement('h1', { className: 'text-xl font-bold' }, 'SmartBroker configuration is incomplete'),
      createElement('p', { className: 'mt-3 text-sm leading-6 text-slate-600' },
        'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for this Vercel environment, then redeploy.'),
    ),
  ));
} else {
  void import('./App.tsx').then(({ default: App }) => {
    root.render(createElement(StrictMode, null,
      createElement(StartupErrorBoundary, null, createElement(App)),
    ));
  }).catch((error: unknown) => {
    console.error('SmartBroker failed to load:', error);
    root.render(createElement('main', { className: 'min-h-screen bg-slate-50 px-6 py-16 text-slate-900' },
      createElement('section', { className: 'mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm' },
        createElement('h1', { className: 'text-xl font-bold' }, 'SmartBroker could not load'),
        createElement('p', { className: 'mt-3 text-sm leading-6 text-slate-600' },
          'Refresh the page. If the problem continues, check the deployment logs or contact your administrator.'),
      ),
    ));
  });
}
