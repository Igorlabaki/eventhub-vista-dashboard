import { create } from 'zustand';
import { userService } from '@/services/user.service';
import { AxiosError } from 'axios';
import { UpdateUserResponse } from '@/types/user';
import { invalidateEventPendencies, invalidateScheduleOpportunities } from '@/lib/query-client';

interface User {
  id: string;
  email: string;
  username: string;
  name: string;
  avatarUrl?: string;
  googleId?: string;
}

interface UpdateUserData {
  userId: string;
  name?: string;
  email?: string;
  username?: string;
  avatarUrl?: string;
}

interface UpdateAvatarData {
  userId: string;
  file: File;
}

interface UpdatePasswordData {
  userId: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}


interface ErrorResponse {
  message: string;
}

type ApiError = AxiosError<ErrorResponse>;

interface UserState {
  user: User | null;
  setUser: (user: User | null) => void;
  isAuthenticated: boolean;
  setIsAuthenticated: (auth: boolean) => void;
  updateUser: (data: UpdateUserData) => Promise<UpdateUserResponse>;
  updateAvatar: (data: UpdateAvatarData) => Promise<UpdateUserResponse>;
  updatePassword: (data: UpdatePasswordData) => Promise<UpdateUserResponse>;
  searchedUser: User | null;
  isLoading: boolean;
  error: string | null;
  searchUserByEmail: (email: string) => Promise<void>;
}

export const useUserStore = create<UserState>((set, get) => ({
  user: null,
  setUser: (user) => {
    if (get().user?.id !== user?.id) {
      invalidateScheduleOpportunities(true);
      invalidateEventPendencies(undefined, true);
    }
    set({ user });
  },
  isAuthenticated: false,
  setIsAuthenticated: (auth) => {
    if (!auth && get().isAuthenticated) {
      invalidateScheduleOpportunities(true);
      invalidateEventPendencies(undefined, true);
    }
    set({ isAuthenticated: auth });
  },
  updateUser: async (data) => {
    const response = await userService.updateUser(data);
    set((state) => {
      if (!state.user) return state;
      return {
        ...state,
        user: {
          ...state.user,
          ...response.data,
        },
      };
    });
    return response;
  },
  updateAvatar: async (data) => {
    const response = await userService.updateAvatar(data.userId, data.file);
    set((state) => {
      if (!state.user) return state;
      return {
        ...state,
        user: {
          ...state.user,
          avatarUrl: response.data.avatarUrl,
        },
      };
    });
    return response;
  },
  updatePassword: async (data) => {
    const response = await userService.updatePassword(data);
    return response;
  },
  searchedUser: null,
  isLoading: false,
  error: null,
  searchUserByEmail: async (email: string) => {
    try {
      set({ isLoading: true, error: null });
      const response = await userService.getByEmail(email);
      set({ searchedUser: response.data, isLoading: false });
    } catch (err: unknown) {
      const error = err as ApiError;
      set({
        error: error?.response?.data?.message || "Não foi possível buscar o usuário por email.",
        isLoading: false
      });
      throw err;
    }
  },
}));
