import { create } from 'zustand';
import type { RoomType } from '@firstline/shared';

export interface BookingSelection {
  room: RoomType;
  checkInDate: string;
}

interface BookingState {
  selection: BookingSelection | null;
  selectRoom: (room: RoomType) => void;
  setCheckInDate: (date: string) => void;
  clearSelection: () => void;
  total: () => number;
}

export const useBookingStore = create<BookingState>((set, get) => ({
  selection: null,

  selectRoom: (room: RoomType) => {
    set({ selection: { room, checkInDate: '' } });
  },

  setCheckInDate: (date: string) => {
    set((state) => ({
      selection: state.selection ? { ...state.selection, checkInDate: date } : null,
    }));
  },

  clearSelection: () => set({ selection: null }),

  total: () => {
    const sel = get().selection;
    if (!sel) return 0;
    return sel.room.monthly_rent + sel.room.security_deposit;
  },
}));
