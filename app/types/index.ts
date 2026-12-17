export type TAvailabilityStatus = "online" | "away" | "busy" | "offline";

export interface TNotificationPreferences {
  soundEnabled: boolean;
  browserNotifications: boolean;
  messagePreview: boolean;
}

export interface TUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  avatar?: string;
  bio?: string;
  customStatus?: string;
  availability?: TAvailabilityStatus;
  status?: TAvailabilityStatus;
  isOnline?: boolean;
  lastActive?: string | Date;
  lastSeen?: string | Date;
  notificationPreferences?: TNotificationPreferences;
  friendshipStatus?: "friend" | "pending_sent" | "pending_received" | "none";
  friendRequestId?: string | null;
}

export type TSignUpUser = {
  password: string;
  user: {
    name: string;
    email: string;
    username?: string;
  };
};

export type TLoginUser = {
  email: string;
  password: string;
};

export interface TMessageAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  category: "image" | "document" | "audio" | "video" | "other";
  url: string;
}

export interface TMessageReaction {
  userId: string;
  emoji: string;
  createdAt?: string;
}

export interface TReplySnapshot {
  id: string;
  sender: string;
  content: string;
  messageType: string;
  attachments?: TMessageAttachment[];
  isDeleted?: boolean;
  createdAt?: string;
}

export type TMessage = {
  id?: string;
  content: string;
  chatRoom: string;
  receiverId: string;
  sender: string;
  messageType?: "text" | "image" | "file" | "call" | "system";
  attachments?: TMessageAttachment[];
  replyTo?: string | null;
  replyToMessage?: TReplySnapshot | null;
  reactions?: TMessageReaction[];
  status?: "sent" | "delivered" | "read";
  deliveredAt?: string | null;
  readAt?: string | null;
  isSeen: boolean;
  isEdited?: boolean;
  editedAt?: string | null;
  isDeleted?: boolean;
  deletedAt?: string | null;
  isPinned?: boolean;
  pinnedAt?: string | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

export type TChatRoom = {
  id: string;
  name?: string;
  users: TUser[];
  usersData?: TUser[];
  messages: TMessage[];
  latestMessage?: TMessage[];
  pinnedMessagesList?: TMessage[];
  unreadCount?: number;
  isGroup: boolean;
  hasMore?: boolean;
  totalMessages?: number;
  newMessage?: string;
};

export interface TFriendRequest {
  id: string;
  senderId: string;
  receiverId: string;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  sender?: TUser | null;
  receiver?: TUser | null;
  createdAt: string;
}

export interface TCallRecord {
  id: string;
  chatRoomId: string;
  callerId: string;
  calleeId: string;
  callType: "audio" | "video";
  status: "ringing" | "connected" | "completed" | "missed" | "rejected" | "failed";
  startedAt: string;
  connectedAt?: string | null;
  endedAt?: string | null;
  durationSeconds: number;
  endReason?: string | null;
  caller?: TUser | null;
  callee?: TUser | null;
  direction?: "incoming" | "outgoing";
}

export interface TNotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  type:
    | "message"
    | "friend_request"
    | "friend_accepted"
    | "call_incoming"
    | "call_missed"
    | "call_rejected";
  title: string;
  body: string;
  entityId?: string | null;
  chatRoomId?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  actor?: Pick<TUser, "id" | "name" | "username" | "avatar"> | null;
}

export type TNavTab = "chats" | "friends" | "calls" | "notifications";
