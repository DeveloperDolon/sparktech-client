import { TChatRoom, TNavTab, TUser } from "@/app/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface TChatSlice {
  userChat: TChatRoom | null;
  newMessage?: string | null;
  chatUser?: TUser | null;
  activeTab: TNavTab;
  typingByRoom: Record<string, string[]>;
  unreadNotifications: number;
  mobileView: "list" | "chat";
}

const initialState: TChatSlice = {
  userChat: null,
  newMessage: null,
  chatUser: null,
  activeTab: "chats",
  typingByRoom: {},
  unreadNotifications: 0,
  mobileView: "list",
};

const chatSlice = createSlice({
  name: "chatSlice",
  initialState,
  reducers: {
    setUserChat(
      state,
      action: PayloadAction<(TChatRoom & { user?: TUser }) | null>,
    ) {
      if (!action.payload) {
        state.userChat = null;
        state.chatUser = null;
        return;
      }
      state.userChat = action.payload;
      if (action.payload.user?.id) {
        state.chatUser =
          (action.payload.users as TUser[])?.find(
            (item: TUser) => item.id !== action.payload?.user?.id,
          ) || null;
      }
      state.mobileView = "chat";
    },
    updateChatUserPresence(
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
      if (state.chatUser && state.chatUser.id === p.userId) {
        state.chatUser = {
          ...state.chatUser,
          ...(p.isOnline !== undefined ? { isOnline: p.isOnline } : {}),
          ...(p.status !== undefined ? { status: p.status } : {}),
          ...(p.availability !== undefined ? { availability: p.availability } : {}),
          ...(p.lastSeen !== undefined ? { lastSeen: p.lastSeen } : {}),
          ...(p.avatar !== undefined ? { avatar: p.avatar } : {}),
          ...(p.name !== undefined ? { name: p.name } : {}),
          ...(p.customStatus !== undefined ? { customStatus: p.customStatus } : {}),
        };
      }
    },
    setNewMessage(state, action: PayloadAction<string | null>) {
      state.newMessage = action.payload;
    },
    setActiveTab(state, action: PayloadAction<TNavTab>) {
      state.activeTab = action.payload;
    },
    setMobileView(state, action: PayloadAction<"list" | "chat">) {
      state.mobileView = action.payload;
    },
    setTypingUser(
      state,
      action: PayloadAction<{
        chatRoomId: string;
        userId: string;
        isTyping: boolean;
      }>,
    ) {
      const { chatRoomId, userId, isTyping } = action.payload;
      const existing = state.typingByRoom[chatRoomId] || [];
      if (isTyping) {
        if (!existing.includes(userId)) {
          state.typingByRoom[chatRoomId] = [...existing, userId];
        }
      } else {
        state.typingByRoom[chatRoomId] = existing.filter((id) => id !== userId);
      }
    },
    setUnreadNotifications(state, action: PayloadAction<number>) {
      state.unreadNotifications = action.payload;
    },
  },
});

export const {
  setUserChat,
  updateChatUserPresence,
  setNewMessage,
  setActiveTab,
  setMobileView,
  setTypingUser,
  setUnreadNotifications,
} = chatSlice.actions;
export default chatSlice;
