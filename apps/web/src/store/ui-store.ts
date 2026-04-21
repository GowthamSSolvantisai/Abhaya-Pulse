import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIState {
  // Future UI state can be added here
}

export const useUIStore = create<UIState>()(
  persist(
    () => ({}),
    {
      name: 'ui-storage',
    }
  )
);
