'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';

// Dynamic imports to prevent SSR issues
const SimCanvas = dynamic(() => import('@/components/SimCanvas').then((mod) => ({ default: mod.SimCanvas })), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="animate-pulse text-4xl mb-4">🌪️</div>
        <p className="text-muted-foreground">Initializing simulation...</p>
      </div>
    </div>
  ),
});

const ControlPanel = dynamic(() => import('@/components/ControlPanel').then((mod) => ({ default: mod.ControlPanel })), {
  ssr: false,
});

const DiagnosticsPanel = dynamic(() => import('@/components/DiagnosticsPanel').then((mod) => ({ default: mod.DiagnosticsPanel })), {
  ssr: false,
});

export default function Home() {
  return (
    <main className="w-screen h-screen overflow-hidden relative bg-background">
      <Suspense fallback={<div>Loading...</div>}>
        <SimCanvas />
        <ControlPanel />
        <DiagnosticsPanel />
      </Suspense>
    </main>
  );
}
