'use client';

import { Toaster } from 'sonner';

export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: '#0b0d12',
          border: '1px solid #2b3240',
          borderRadius: '0.75rem',
          color: '#f6f3ec',
          backdropFilter: 'blur(12px)',
        },
        className: 'shadow-lg',
      }}
    />
  );
}

// Re-export toast for convenience
export { toast } from 'sonner';
