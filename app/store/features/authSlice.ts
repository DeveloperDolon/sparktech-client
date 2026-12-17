import { TUser } from "@/app/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface AuthState {
  isAuthenticated: boolean;
  user: TUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  onlineUsers: TUser[];
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  token: null,
  loading: false,
  error: null,
  onlineUsers: [],
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<TUser | null>) {
      state.loading = false;
      state.isAuthenticated = Boolean(action.payload);
      state.user = action.payload;
      state.error = null;
    },
    loginFailure(state, action: PayloadAction<string>) {
      state.loading = false;
      state.error = action.payload;
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
    },
    logout(state) {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.loading = false;
      state.error = null;
      state.onlineUsers = [];
    },
    onlineUsers(state, action: PayloadAction<TUser[]>) {
      state.onlineUsers = action.payload;
    },
    updatePresenceInState(
      state,
      action: PayloadAction<{
        userId: string;
        isOnline?: boolean;
        status?: TUser["status"];
        availability?: TUser["availability"];
        lastSeen?: string | Date;
        avatar?: string;
        name?: string;
        customStatus?: string;
      }>,
    ) {
      const p = action.payload;
      if (state.user?.id === p.userId) {
        state.user = {
          ...state.user,
          ...(p.isOnline !== undefined ? { isOnline: p.isOnline } : {}),
          ...(p.status !== undefined ? { status: p.status } : {}),
          ...(p.availability !== undefined ? { availability: p.availability } : {}),
          ...(p.lastSeen !== undefined ? { lastSeen: p.lastSeen } : {}),
          ...(p.avatar !== undefined ? { avatar: p.avatar } : {}),
          ...(p.name !== undefined ? { name: p.name } : {}),
          ...(p.customStatus !== undefined ? { customStatus: p.customStatus } : {}),
        };
      }
      if (p.isOnline === false) {
        state.onlineUsers = state.onlineUsers.filter((u) => u.id !== p.userId);
      } else {
        state.onlineUsers = state.onlineUsers.map((u) =>
          u.id === p.userId
            ? {
                ...u,
                ...(p.status !== undefined ? { status: p.status } : {}),
                ...(p.isOnline !== undefined ? { isOnline: p.isOnline } : {}),
                ...(p.avatar !== undefined ? { avatar: p.avatar } : {}),
                ...(p.name !== undefined ? { name: p.name } : {}),
                ...(p.customStatus !== undefined ? { customStatus: p.customStatus } : {}),
              }
            : u,
        );
      }
    },
  },
});

export const {
  setUser,
  loginFailure,
  logout,
  onlineUsers,
  updatePresenceInState,
} = authSlice.actions;
export default authSlice;
