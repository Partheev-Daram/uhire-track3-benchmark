import { create } from 'zustand';
import { emptyFilters, type Filters } from './filters';
import type { ViewMode } from './layout';

export type Phase = 'landing' | 'entering' | 'explore' | 'leaving';

interface State {
  phase: Phase;
  view: ViewMode;
  selected: string | null;
  hovered: string | null;
  filters: Filters;
  matrixOpen: boolean;
  filtersOpen: boolean;
  tourStep: number | null;
  /** Bumped to ask the camera to return to the current preset even if nothing else changed. */
  recenter: number;
  enter: () => void;
  leave: () => void;
  arrived: () => void;
  setView: (v: ViewMode) => void;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  setFilters: (f: Partial<Filters>) => void;
  resetFilters: () => void;
  setMatrix: (open: boolean) => void;
  setFiltersOpen: (open: boolean) => void;
  setTour: (step: number | null) => void;
}

export const useStore = create<State>((set) => ({
  phase: 'landing',
  view: '3d',
  selected: null,
  hovered: null,
  filters: emptyFilters,
  matrixOpen: false,
  filtersOpen: false,
  tourStep: null,
  recenter: 0,
  enter: () => set({ phase: 'entering', view: '3d', selected: null }),
  leave: () => set({ phase: 'leaving', selected: null, hovered: null, matrixOpen: false, filtersOpen: false, tourStep: null }),
  arrived: () => set((s) => ({ phase: s.phase === 'entering' ? 'explore' : s.phase === 'leaving' ? 'landing' : s.phase })),
  setView: (view) => set((s) => ({ view, selected: null, tourStep: null, recenter: s.recenter + 1 })),
  select: (selected) => set({ selected, tourStep: null, filtersOpen: false }),
  hover: (hovered) => set({ hovered }),
  setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
  resetFilters: () => set({ filters: emptyFilters }),
  setMatrix: (matrixOpen) => set({ matrixOpen }),
  setFiltersOpen: (filtersOpen) => set({ filtersOpen }),
  setTour: (tourStep) => set({ tourStep }),
}));
