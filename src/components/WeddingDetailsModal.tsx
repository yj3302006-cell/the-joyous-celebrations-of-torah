import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useWeddings } from '../context/WeddingsContext';
import { WeddingCard } from './WeddingCard';

export const WeddingDetailsModal: React.FC = () => {
  const { selectedWedding, setSelectedWedding } = useWeddings();

  useEffect(() => {
    if (!selectedWedding) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedWedding(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedWedding, setSelectedWedding]);

  if (!selectedWedding) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setSelectedWedding(null);
      }}
    >
      <div className="relative w-full max-w-[420px]">
        <section
          role="dialog"
          aria-modal="true"
          aria-label={`כרטיס החתונה של ${selectedWedding.groomName} ו${selectedWedding.brideName}`}
          className="max-h-[92vh] overflow-y-auto rounded-xl"
        >
          <WeddingCard wedding={selectedWedding} isExpanded />
        </section>
        <button
          type="button"
          onClick={() => setSelectedWedding(null)}
          aria-label="סגירת כרטיס החתונה"
          className="absolute -top-12 left-0 rounded-full border border-stone-300 bg-white p-2 text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
