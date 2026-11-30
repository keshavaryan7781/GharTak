import React from 'react';
import { ShieldAlert } from 'lucide-react';

/**
 * Persistent clinical safety disclaimer displayed on every screen.
 */
export function SafetyBanner() {
  return (
    <div
      role="note"
      aria-label="Clinical safety notice"
      className="no-print w-full border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-amber-900"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2 text-xs sm:text-sm font-medium leading-snug">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        <p>
          Communication aid only — not medical advice. Always confirm medicines and urgent symptoms with your doctor.
        </p>
      </div>
    </div>
  );
}
