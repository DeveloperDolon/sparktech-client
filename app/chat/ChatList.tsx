"use client";

import { Badge, Empty, Input, Spin } from "antd";
import { CheckOutlined, SearchOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../store/store";
import { useSearchUsersQuery } from "../store/api/auth.api";
import {
  useChatroomListQuery,
  useCreateChatroomMutation,
} from "../store/api/chatroom.api";
import { useGetFriendsQuery } from "../store/api/friend.api";
import { setUserChat } from "../store/features/chatSlice";
import { TChatRoom, TMessage, TUser } from "../types";
import { formatTo12HourTime } from "../utils/formatTo12HourTime";
import UserAvatar from "./_components/UserAvatar";

const ChatList = () => {
  const [search, setSearch] = useState("");
  const user = useSelector((state: RootState) => state.auth.user);
  const activeChatId = useSelector(
    (state: RootState) => state.chat.userChat?.id,
  );
  const typingByRoom = useSelector(
    (state: RootState) => state.chat.typingByRoom,
  );
  const onlineUsersList = useSelector(
    (state: RootState) => state.auth.onlineUsers,
  );
  const dispatch = useDispatch();

  const [createChatroom] = useCreateChatroomMutation();
  const {
    data: chatroomList,
    isLoading,
    refetch,
  } = useChatroomListQuery(search.trim() || undefined);
  const { data: friendsRes } = useGetFriendsQuery(undefined);
  const { data: userSearchRes } = useSearchUsersQuery(search, {
    skip: search.trim().length < 2,
  });

  useEffect(() => {
    refetch();
  }, [refetch]);

  const friends: TUser[] = friendsRes?.data || [];
  const onlineFriends = friends.filter((f) => f.isOnline);
  const onlineStrip =
    onlineFriends.length > 0 ? onlineFriends : onlineUsersList;

  const rooms: Array<
    TChatRoom & {
      usersData: TUser[];
      latestMessage: TMessage[];
      unreadCount?: number;
    }
  > = chatroomList?.data || [];

  const handleOpenChat = async (targetUserId: string) => {
    if (!targetUserId) return;
    try {
      const result = await createChatroom({ userId: targetUserId }).unwrap();
      if (result?.data) {
        dispatch(
          setUserChat({
            ...result.data,
            user: user as TUser,
          }),
        );
      }
      refetch();
    } catch (err) {
      console.error("Failed opening conversation:", err);
    }
  };

  const searchedUsers: TUser[] =
    search.trim().length >= 2 ? userSearchRes?.data || [] : [];

  return (
    <div className="h-full flex flex-col bg-white border-r border-gray-200 px-5 pt-6 pb-4 overflow-hidden">
      <div className="flex items-center justify-between gap-3 mb-4 flex-shrink-0">
        <h1 className="text-2xl font-semibold text-gray-900">Chats</h1>
        <span className="text-xs px-2.5 py-1 rounded-full bg-[#6D42D8]/10 text-[#6D42D8] font-medium">
          {rooms.length} conversations
        </span>
      </div>

      <Input
        allowClear
        size="large"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search conversations or people..."
        prefix={<SearchOutlined className="text-gray-400" />}
        className="!bg-[#F8F8F9] !rounded-xl !border-none mb-5 flex-shrink-0"
      />

      {/* Online Contacts Strip */}
      {onlineStrip.length > 0 && (
        <div className="mb-5 flex-shrink-0">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
            Online Now ({onlineStrip.length})
          </h2>
          <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-1">
            {onlineStrip.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => handleOpenChat(person.id)}
                className="flex flex-col items-center gap-1.5 flex-shrink-0 cursor-pointer group"
              >
                <UserAvatar
                  user={person}
                  size={48}
                  className="group-hover:scale-105 transition-transform"
                />
                <span className="text-xs text-gray-700 font-medium max-w-[60px] truncate">
                  {person.name.split(" ")[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto hide-scrollbar space-y-1.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
          Recent Messages
        </h2>

        {isLoading ? (
          <div className="py-10 flex justify-center">
            <Spin />
          </div>
        ) : rooms.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              search
                ? "No matching conversations"
                : "No conversations yet. Search people or add friends to start chatting!"
            }
          />
        ) : (
          rooms.map((chatRoom) => {
            const peer = chatRoom.usersData?.find(
              (u) => u.id !== user?.id,
            );
            const latest = chatRoom.latestMessage?.[0];
            const unreadCount = chatRoom.unreadCount || 0;
            const isActive = chatRoom.id === activeChatId;
            const isTyping = Boolean(
              peer?.id && typingByRoom[chatRoom.id]?.includes(peer.id),
            );
            const isLatestFromMe = latest?.sender === user?.id;

            let preview = "Start a conversation";
            if (isTyping) {
              preview = "Typing...";
            } else if (latest) {
              if (latest.isDeleted) {
                preview = "Message deleted";
              } else if (latest.content) {
                preview = latest.content;
              } else if (latest.attachments?.length) {
                preview =
                  latest.attachments[0].category === "image"
                    ? "Sent a photo"
                    : `Sent ${latest.attachments[0].originalName}`;
              }
            }

            return (
              <div
                key={chatRoom.id}
                onClick={() => peer?.id && handleOpenChat(peer.id)}
                className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-colors ${
                  isActive
                    ? "bg-[#6D42D8]/10 border border-[#6D42D8]/20"
                    : unreadCount > 0
                      ? "bg-[#F8F8FA] hover:bg-gray-100"
                      : "hover:bg-gray-50"
                }`}
              >
                <UserAvatar user={peer} size={48} />

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center gap-2">
                    <h4 className="text-sm font-semibold text-gray-900 truncate">
                      {peer?.name || "Unknown User"}
                    </h4>
                    <span className="text-[11px] text-gray-400 flex-shrink-0">
                      {formatTo12HourTime(latest?.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isLatestFromMe && !isTyping && (
                        <span
                          className={`inline-flex items-center text-[11px] flex-shrink-0 ${
                            latest?.isSeen || latest?.status === "read"
                              ? "text-[#6D42D8]"
                              : "text-gray-400"
                          }`}
                        >
                          <CheckOutlined />
                          {(latest?.isSeen ||
                            latest?.status === "delivered" ||
                            latest?.status === "read") && (
                            <CheckOutlined className="-ml-1.5" />
                          )}
                        </span>
                      )}
                      <p
                        className={`text-xs truncate ${
                          isTyping
                            ? "text-[#F1674A] font-medium"
                            : unreadCount > 0
                              ? "text-gray-900 font-semibold"
                              : "text-gray-500"
                        }`}
                      >
                        {preview}
                      </p>
                    </div>

                    {unreadCount > 0 && (
                      <Badge
                        count={unreadCount}
                        style={{ backgroundColor: "#6D42D8" }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Quick People Search Results */}
        {searchedUsers.length > 0 && (
          <div className="pt-4 mt-4 border-t border-gray-100">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              People Matching &ldquo;{search}&rdquo;
            </h2>
            <div className="space-y-1.5">
              {searchedUsers.map((person) => (
                <div
                  key={person.id}
                  onClick={() => handleOpenChat(person.id)}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  <UserAvatar user={person} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {person.name}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      @{person.username || person.email}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatList;
