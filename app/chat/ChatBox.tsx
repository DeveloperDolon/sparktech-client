"use client";

import {
  Button,
  Empty,
  Input,
  Popover,
  Progress,
  Spin,
  Tooltip,
  message as antdMessage,
} from "antd";
import {
  ArrowLeftOutlined,
  CloseOutlined,
  FileOutlined,
  MediumSquareFilled,
  PaperClipOutlined,
  PhoneOutlined,
  PushpinOutlined,
  SearchOutlined,
  SendOutlined,
  SmileOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../store/store";
import { baseApi } from "../store/api/baseApi";
import {
  uploadAttachmentsWithProgress,
  useDeleteMessageMutation,
  useEditMessageMutation,
  useLazyGetMessagesQuery,
  useLazySearchMessagesQuery,
  useMarkConversationReadMutation,
  useSendMessageRestMutation,
  useTogglePinMessageMutation,
  useToggleReactionMutation,
} from "../store/api/message.api";
import { setMobileView, setNewMessage } from "../store/features/chatSlice";
import { useSocketCall } from "../_contexts/SocketCallContext";
import { TMessage } from "../types";
import { formatFileSize, formatRelativeLastSeen } from "../utils/formatTo12HourTime";
import EmojiPicker from "./_components/EmojiPicker";
import UserAvatar from "./_components/UserAvatar";
import MediaBox from "./MediaBox";
import Message from "./Message";
import "./style.css";

interface StagedFile {
  id: string;
  file: File;
  previewUrl?: string;
}

function getDateLabel(dateValue?: string | Date) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const ChatBox = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const userChat = useSelector((state: RootState) => state.chat.userChat);
  const chatUser = useSelector((state: RootState) => state.chat.chatUser);
  const typingByRoom = useSelector(
    (state: RootState) => state.chat.typingByRoom,
  );
  const dispatch = useDispatch();
  const { socket, subscribeMessageEvents, startCall } = useSocketCall();
  const [msgApi, contextHolder] = antdMessage.useMessage();

  const [messages, setMessages] = useState<TMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<TMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<TMessage | null>(null);
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mediaDrawerOpen, setMediaDrawerOpen] = useState(false);

  // Search within conversation
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const [fetchMessages] = useLazyGetMessagesQuery();
  const [triggerSearch, { data: searchData, isFetching: searchingMsgs }] =
    useLazySearchMessagesQuery();
  const [markRead] = useMarkConversationReadMutation();
  const [sendMessageRest] = useSendMessageRestMutation();
  const [editMessage] = useEditMessageMutation();
  const [deleteMessage] = useDeleteMessageMutation();
  const [toggleReaction] = useToggleReactionMutation();
  const [togglePinMessage] = useTogglePinMessageMutation();

  const roomId = userChat?.id;
  const isPeerTyping = Boolean(
    roomId && chatUser?.id && typingByRoom[roomId]?.includes(chatUser.id),
  );

  // Initialize conversation messages & mark read
  useEffect(() => {
    if (!userChat) {
      setMessages([]);
      setHasMore(false);
      return;
    }

    setMessages(userChat.messages || []);
    setHasMore(Boolean(userChat.hasMore));
    setReplyTo(null);
    setEditingMsg(null);
    setSearchOpen(false);
    setSearchQuery("");

    if (userChat.id) {
      markRead(userChat.id).catch(() => undefined);
      if (socket?.connected) {
        socket.emit("conversation:read", { chatRoomId: userChat.id });
      }
    }

    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
    }, 50);
  }, [userChat?.id]);

  // Subscribe to real-time message events
  useEffect(() => {
    if (!roomId || !user?.id) return;

    return subscribeMessageEvents((event) => {
      if (event.type === "message") {
        const incoming = event.payload;
        if (incoming.chatRoom !== roomId) return;

        setMessages((prev) => {
          if (incoming.id && prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });

        if (incoming.receiverId === user.id) {
          socket?.emit("conversation:read", { chatRoomId: roomId });
          markRead(roomId).catch(() => undefined);
        }
        setTimeout(
          () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
          50,
        );
      } else if (event.type === "message:sent") {
        const sent = event.payload;
        if (sent.chatRoom !== roomId) return;
        setMessages((prev) => {
          if (sent.id && prev.some((m) => m.id === sent.id)) {
            return prev.map((m) => (m.id === sent.id ? sent : m));
          }
          const tempIdx = prev.findIndex(
            (m) => m.id?.startsWith("temp-") && m.content === sent.content,
          );
          if (tempIdx >= 0) {
            const copy = [...prev];
            copy[tempIdx] = sent;
            return copy;
          }
          return [...prev, sent];
        });
        dispatch(baseApi.util.invalidateTags(["messages"]));
      } else if (event.type === "message:delivered") {
        if (event.payload.chatRoomId !== roomId) return;
        const idSet = new Set(event.payload.messageIds);
        setMessages((prev) =>
          prev.map((m) =>
            m.id && idSet.has(m.id) && m.status !== "read"
              ? { ...m, status: "delivered", deliveredAt: event.payload.deliveredAt }
              : m,
          ),
        );
      } else if (event.type === "message:seen") {
        if (event.payload.chatRoomId !== roomId) return;
        const idSet = new Set(
          event.payload.messageIds ||
            (event.payload.messageId ? [event.payload.messageId] : []),
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.id && (idSet.size === 0 || idSet.has(m.id)) && m.sender === user.id
              ? { ...m, isSeen: true, status: "read", readAt: event.payload.readAt }
              : m,
          ),
        );
      } else if (event.type === "message:edited") {
        if (event.payload.chatRoom !== roomId) return;
        setMessages((prev) =>
          prev.map((m) => (m.id === event.payload.id ? { ...m, ...event.payload } : m)),
        );
      } else if (event.type === "message:deleted") {
        if (event.payload.chatRoom !== roomId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === event.payload.id
              ? {
                  ...m,
                  isDeleted: true,
                  content: event.payload.content,
                  attachments: [],
                  isPinned: false,
                }
              : m,
          ),
        );
      } else if (event.type === "message:reaction") {
        if (event.payload.chatRoom !== roomId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === event.payload.messageId
              ? { ...m, reactions: event.payload.reactions }
              : m,
          ),
        );
      } else if (event.type === "message:pinned") {
        if (event.payload.chatRoom !== roomId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === event.payload.message.id
              ? { ...m, isPinned: event.payload.isPinned }
              : m,
          ),
        );
      }
    });
  }, [roomId, user?.id, socket, subscribeMessageEvents, markRead, dispatch]);

  const handleLoadOlder = async () => {
    if (!roomId || loadingOlder || messages.length === 0) return;
    const oldest = messages[0]?.createdAt;
    if (!oldest) return;

    setLoadingOlder(true);
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight || 0;

    try {
      const res = await fetchMessages({
        chatRoomId: roomId,
        before: new Date(oldest).toISOString(),
        limit: 30,
      }).unwrap();

      const older: TMessage[] = res?.data?.messages || [];
      setHasMore(Boolean(res?.data?.hasMore));
      if (older.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
          return [...uniqueOlder, ...prev];
        });
        requestAnimationFrame(() => {
          if (container) {
            container.scrollTop = container.scrollHeight - prevScrollHeight;
          }
        });
      }
    } catch {
      msgApi.error("Failed to load older messages");
    } finally {
      setLoadingOlder(false);
    }
  };

  const emitTypingStop = useCallback(() => {
    if (isTypingRef.current && socket && roomId && chatUser?.id) {
      socket.emit("typing:stop", {
        chatRoomId: roomId,
        receiverId: chatUser.id,
      });
      isTypingRef.current = false;
    }
  }, [socket, roomId, chatUser?.id]);

  const handleInputChange = (value: string) => {
    setText(value);
    if (!socket || !roomId || !chatUser?.id) return;

    if (!isTypingRef.current && value.trim()) {
      socket.emit("typing:start", {
        chatRoomId: roomId,
        receiverId: chatUser.id,
      });
      isTypingRef.current = true;
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop();
    }, 1800);
  };

  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newStaged: StagedFile[] = files.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      previewUrl: file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : undefined,
    }));

    setStagedFiles((prev) => [...prev, ...newStaged].slice(0, 10));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeStagedFile = (id: string) => {
    setStagedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId || !chatUser?.id || !user?.id) return;

    const trimmed = text.trim();

    // Edit mode
    if (editingMsg?.id) {
      if (!trimmed) {
        msgApi.warning("Message cannot be empty");
        return;
      }
      try {
        await editMessage({
          messageId: editingMsg.id,
          content: trimmed,
        }).unwrap();
        setMessages((prev) =>
          prev.map((m) =>
            m.id === editingMsg.id
              ? { ...m, content: trimmed, isEdited: true }
              : m,
          ),
        );
        setEditingMsg(null);
        setText("");
      } catch {
        msgApi.error("Failed to edit message");
      }
      return;
    }

    if (!trimmed && stagedFiles.length === 0) return;

    emitTypingStop();

    try {
      let attachmentIds: string[] = [];
      let uploadedAttachments = undefined;

      if (stagedFiles.length > 0) {
        setUploadProgress(0);
        const uploaded = await uploadAttachmentsWithProgress(
          stagedFiles.map((s) => s.file),
          roomId,
          (pct) => setUploadProgress(pct),
        );
        attachmentIds = uploaded.map((a) => a.id);
        uploadedAttachments = uploaded;
        stagedFiles.forEach((s) => {
          if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
        });
        setStagedFiles([]);
        setUploadProgress(null);
      }

      const tempId = `temp-${Date.now()}`;
      const optimistic: TMessage = {
        id: tempId,
        content: trimmed,
        chatRoom: roomId,
        receiverId: chatUser.id,
        sender: user.id,
        attachments: uploadedAttachments,
        replyTo: replyTo?.id || null,
        replyToMessage: replyTo
          ? {
              id: replyTo.id || "",
              sender: replyTo.sender,
              content: replyTo.content,
              messageType: replyTo.messageType || "text",
            }
          : null,
        status: "sent",
        isSeen: false,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimistic]);
      setText("");
      const replyId = replyTo?.id || null;
      setReplyTo(null);
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        30,
      );

      if (socket?.connected) {
        socket.emit(
          "message",
          {
            chatRoomId: roomId,
            receiverId: chatUser.id,
            content: trimmed,
            attachmentIds,
            replyTo: replyId,
          },
          (ack: { success: boolean; data?: TMessage; error?: string }) => {
            if (ack?.success && ack.data) {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempId ? ack.data! : m)),
              );
              dispatch(setNewMessage(`${ack.data.id}:${trimmed}`));
              dispatch(baseApi.util.invalidateTags(["chatroom", "messages"]));
            } else if (!ack?.success) {
              msgApi.error(ack?.error || "Failed to send message");
              setMessages((prev) => prev.filter((m) => m.id !== tempId));
            }
          },
        );
      } else {
        const res = await sendMessageRest({
          chatRoomId: roomId,
          receiverId: chatUser.id,
          content: trimmed,
          attachmentIds,
          replyTo: replyId,
        }).unwrap();
        if (res?.data) {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? res.data : m)),
          );
        }
      }
    } catch (err) {
      setUploadProgress(null);
      msgApi.error(
        err instanceof Error ? err.message : "Failed to send message",
      );
    }
  };

  const handleDelete = async (
    messageId: string,
    mode: "everyone" | "me",
  ) => {
    try {
      await deleteMessage({ messageId, mode }).unwrap();
      if (mode === "me") {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  isDeleted: true,
                  content: "This message was deleted",
                  attachments: [],
                  isPinned: false,
                }
              : m,
          ),
        );
      }
    } catch {
      msgApi.error("Failed to delete message");
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    try {
      const res = await toggleReaction({ messageId, emoji }).unwrap();
      if (res?.data?.reactions) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, reactions: res.data.reactions } : m,
          ),
        );
      }
    } catch {
      msgApi.error("Failed to update reaction");
    }
  };

  const handlePin = async (messageId: string) => {
    try {
      const res = await togglePinMessage(messageId).unwrap();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, isPinned: res?.data?.isPinned } : m,
        ),
      );
      msgApi.success(res?.message || "Pin updated");
    } catch {
      msgApi.error("Failed to update pin");
    }
  };

  const jumpToMessage = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedId(messageId);
      setTimeout(() => setHighlightedId(null), 2000);
    }
  };

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.isPinned && !m.isDeleted),
    [messages],
  );

  const searchResults: TMessage[] = searchData?.data || [];

  if (!chatUser || !userChat) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#F9FAFB] text-center px-6">
        <div className="w-20 h-20 rounded-3xl bg-[#6D42D8]/10 flex items-center justify-center mb-4">
          <SendOutlined className="text-3xl text-[#6D42D8]" />
        </div>
        <h3 className="text-xl font-semibold text-gray-800">
          Select a conversation
        </h3>
        <p className="text-sm text-gray-500 mt-1 max-w-sm">
          Choose a recent chat from the sidebar or visit Friends to start a new
          message, audio call, or video call.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white relative overflow-hidden">
      {contextHolder}

      {/* Conversation Header */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-gray-200 bg-white flex items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => dispatch(setMobileView("list"))}
            className="lg:hidden p-2 rounded-full hover:bg-gray-100 text-gray-700 cursor-pointer"
          >
            <ArrowLeftOutlined />
          </button>

          <UserAvatar user={chatUser} size={46} />

          <div className="min-w-0">
            <h4 className="text-base font-semibold text-gray-900 truncate">
              {chatUser.name}
            </h4>
            {isPeerTyping ? (
              <p className="text-xs text-[#F1674A] font-medium animate-pulse">
                Typing...
              </p>
            ) : (
              <p className="text-xs text-gray-500 truncate">
                {chatUser.isOnline
                  ? chatUser.availability === "busy"
                    ? "Busy"
                    : chatUser.availability === "away"
                      ? "Away"
                      : "Online"
                  : formatRelativeLastSeen(
                      chatUser.lastSeen || chatUser.lastActive,
                    )}
                {chatUser.customStatus ? ` • ${chatUser.customStatus}` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          <Tooltip title="Search in conversation">
            <Button
              type={searchOpen ? "primary" : "text"}
              shape="circle"
              size="large"
              style={searchOpen ? { background: "#6D42D8" } : undefined}
              icon={<SearchOutlined />}
              onClick={() => setSearchOpen((v) => !v)}
            />
          </Tooltip>
          <Tooltip title="Audio Call">
            <Button
              type="text"
              shape="circle"
              size="large"
              icon={<PhoneOutlined style={{ color: "#22c55e", fontSize: 20 }} />}
              onClick={() => startCall(chatUser, "audio", userChat.id)}
            />
          </Tooltip>
          <Tooltip title="Video Call">
            <Button
              type="text"
              shape="circle"
              size="large"
              icon={
                <VideoCameraOutlined
                  style={{ color: "#6D42D8", fontSize: 20 }}
                />
              }
              onClick={() => startCall(chatUser, "video", userChat.id)}
            />
          </Tooltip>
          <Tooltip title="Shared Media & Files">
            <Button
              className="xl:!hidden"
              type="text"
              shape="circle"
              size="large"
              icon={<MediumSquareFilled style={{ color: "#6D42D8", fontSize: 20 }} />}
              onClick={() => setMediaDrawerOpen(true)}
            />
          </Tooltip>
        </div>
      </div>

      {/* In-chat Search Bar */}
      {searchOpen && (
        <div className="px-4 sm:px-6 py-2.5 bg-[#F8F8F9] border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Input
              allowClear
              autoFocus
              placeholder="Search messages in this chat..."
              value={searchQuery}
              onChange={(e) => {
                const val = e.target.value;
                setSearchQuery(val);
                if (val.trim().length >= 2 && roomId) {
                  triggerSearch({ chatRoomId: roomId, q: val });
                }
              }}
              prefix={<SearchOutlined className="text-gray-400" />}
            />
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
            />
          </div>
          {searchQuery.trim().length >= 2 && (
            <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
              {searchingMsgs ? (
                <Spin size="small" />
              ) : searchResults.length === 0 ? (
                <p className="text-xs text-gray-500">No matching messages</p>
              ) : (
                searchResults.map((res) => (
                  <div
                    key={res.id}
                    onClick={() => res.id && jumpToMessage(res.id)}
                    className="text-xs p-2 rounded-lg bg-white hover:bg-purple-50 cursor-pointer border border-gray-100 flex justify-between gap-2"
                  >
                    <span className="truncate font-medium text-gray-700">
                      {res.content}
                    </span>
                    <span className="text-gray-400 flex-shrink-0">
                      {res.createdAt
                        ? new Date(res.createdAt).toLocaleDateString()
                        : ""}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Pinned Message Banner */}
      {pinnedMessages.length > 0 && (
        <div
          onClick={() =>
            pinnedMessages[0].id && jumpToMessage(pinnedMessages[0].id)
          }
          className="px-4 sm:px-6 py-2 bg-[#6D42D8]/5 border-b border-[#6D42D8]/15 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#6D42D8]/10 transition-colors flex-shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <PushpinOutlined className="text-[#6D42D8]" />
            <span className="font-semibold text-[#6D42D8]">
              Pinned ({pinnedMessages.length}):
            </span>
            <span className="text-gray-700 truncate">
              {pinnedMessages[pinnedMessages.length - 1].content || "Attachment"}
            </span>
          </div>
        </div>
      )}

      {/* Message History */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 bg-[#FCFCFD]"
      >
        {hasMore && (
          <div className="flex justify-center pb-2">
            <Button
              size="small"
              loading={loadingOlder}
              onClick={handleLoadOlder}
            >
              Load older messages
            </Button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <Empty description="No messages yet. Say hello!" />
          </div>
        ) : (
          messages.map((msg, idx) => {
            const currentLabel = getDateLabel(msg.createdAt);
            const prevLabel =
              idx > 0 ? getDateLabel(messages[idx - 1].createdAt) : "";
            const showDate = currentLabel && currentLabel !== prevLabel;

            return (
              <div key={msg.id || idx}>
                {showDate && (
                  <div className="flex justify-center my-3">
                    <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-500 text-[11px] font-medium">
                      {currentLabel}
                    </span>
                  </div>
                )}
                <Message
                  messageObj={msg}
                  isSender={user?.id === msg.sender}
                  currentUserId={user?.id || ""}
                  peerUser={chatUser}
                  currentUser={user}
                  highlighted={Boolean(msg.id && msg.id === highlightedId)}
                  onReply={(m) => {
                    setEditingMsg(null);
                    setReplyTo(m);
                  }}
                  onEdit={(m) => {
                    setReplyTo(null);
                    setEditingMsg(m);
                    setText(m.content || "");
                  }}
                  onDelete={handleDelete}
                  onReact={handleReact}
                  onPin={handlePin}
                  onJumpToMessage={jumpToMessage}
                />
              </div>
            );
          })
        )}

        {isPeerTyping && (
          <div className="flex items-center gap-2 text-xs text-gray-500 pl-2">
            <UserAvatar user={chatUser} size={26} showStatus={false} />
            <span className="px-3 py-1.5 rounded-2xl bg-gray-100 italic">
              {chatUser.name} is typing...
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Reply / Edit / Attachment Staging Banners */}
      <div className="bg-white border-t border-gray-200 flex-shrink-0">
        {(replyTo || editingMsg) && (
          <div className="px-4 sm:px-6 py-2 bg-[#F8F8F9] border-b border-gray-200 flex items-center justify-between gap-3">
            <div className="border-l-2 border-[#6D42D8] pl-3 min-w-0">
              <p className="text-xs font-semibold text-[#6D42D8]">
                {editingMsg
                  ? "Editing message"
                  : `Replying to ${
                      replyTo?.sender === user?.id ? "yourself" : chatUser.name
                    }`}
              </p>
              <p className="text-xs text-gray-600 truncate">
                {(editingMsg || replyTo)?.content || "Attachment"}
              </p>
            </div>
            <Button
              size="small"
              type="text"
              icon={<CloseOutlined />}
              onClick={() => {
                setReplyTo(null);
                setEditingMsg(null);
                if (editingMsg) setText("");
              }}
            />
          </div>
        )}

        {stagedFiles.length > 0 && (
          <div className="px-4 sm:px-6 py-2.5 bg-[#F8F8F9] border-b border-gray-200">
            <div className="flex flex-wrap gap-2.5">
              {stagedFiles.map((item) => (
                <div
                  key={item.id}
                  className="relative bg-white border border-gray-200 rounded-xl p-1.5 flex items-center gap-2 pr-7 shadow-2xs"
                >
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-[#6D42D8]/10 flex items-center justify-center">
                      <FileOutlined className="text-[#6D42D8]" />
                    </div>
                  )}
                  <div className="min-w-0 max-w-[140px]">
                    <p className="text-xs font-medium truncate">
                      {item.file.name}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      {formatFileSize(item.file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeStagedFile(item.id)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-gray-200 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px] cursor-pointer"
                  >
                    <CloseOutlined />
                  </button>
                </div>
              ))}
            </div>
            {uploadProgress !== null && (
              <Progress
                percent={uploadProgress}
                size="small"
                strokeColor="#6D42D8"
                className="mt-2 mb-0"
              />
            )}
          </div>
        )}

        {/* Message Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 sm:px-6 py-3 flex items-center gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.json,.zip,.mp3,.wav,.ogg,.webm,.mp4,.mov"
            className="hidden"
            onChange={handleFileSelection}
          />

          <Tooltip title="Attach images or files">
            <Button
              type="text"
              shape="circle"
              size="large"
              disabled={Boolean(editingMsg)}
              icon={<PaperClipOutlined style={{ fontSize: 20, color: "#6D42D8" }} />}
              onClick={() => fileInputRef.current?.click()}
            />
          </Tooltip>

          <Popover
            open={emojiOpen}
            onOpenChange={setEmojiOpen}
            trigger="click"
            placement="topLeft"
            content={
              <EmojiPicker
                onSelect={(emoji) => {
                  handleInputChange(`${text}${emoji}`);
                }}
              />
            }
          >
            <Button
              type="text"
              shape="circle"
              size="large"
              icon={<SmileOutlined style={{ fontSize: 20, color: "#6D42D8" }} />}
            />
          </Popover>

          <Input
            size="large"
            placeholder={
              editingMsg ? "Edit your message..." : "Write a message..."
            }
            value={text}
            onChange={(e) => handleInputChange(e.target.value)}
            className="flex-1 !rounded-full !bg-[#F4F4F6] !border-none !px-4"
          />

          <Button
            htmlType="submit"
            type="primary"
            shape="circle"
            size="large"
            style={{ background: "#6D42D8", borderColor: "#6D42D8" }}
            icon={<SendOutlined />}
          />
        </form>
      </div>

      {/* Mobile/Tablet Slide-Over Media Drawer */}
      {mediaDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end xl:hidden">
          <div className="w-full max-w-sm bg-white h-full relative flex flex-col">
            <div className="p-3 border-b border-gray-200 flex justify-between items-center">
              <span className="font-semibold">Shared Media & Info</span>
              <Button
                type="text"
                icon={<CloseOutlined />}
                onClick={() => setMediaDrawerOpen(false)}
              />
            </div>
            <div className="flex-1 overflow-y-auto">
              <MediaBox height="auto" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatBox;
