"use client";

import { useState } from "react";
import {
  Button,
  Empty,
  Input,
  Popconfirm,
  Spin,
  Tabs,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  MessageOutlined,
  PhoneOutlined,
  SearchOutlined,
  UserAddOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/app/store/store";
import { useSearchUsersQuery } from "@/app/store/api/auth.api";
import {
  useAcceptFriendRequestMutation,
  useCancelFriendRequestMutation,
  useGetFriendRequestsQuery,
  useGetFriendsQuery,
  useRejectFriendRequestMutation,
  useRemoveFriendMutation,
  useSendFriendRequestMutation,
} from "@/app/store/api/friend.api";
import { useCreateChatroomMutation } from "@/app/store/api/chatroom.api";
import { setActiveTab, setUserChat } from "@/app/store/features/chatSlice";
import { useSocketCall } from "@/app/_contexts/SocketCallContext";
import { TFriendRequest, TUser } from "@/app/types";
import { formatRelativeLastSeen } from "@/app/utils/formatTo12HourTime";
import UserAvatar from "./UserAvatar";

export default function FriendsPanel() {
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const { startCall } = useSocketCall();
  const [msgApi, contextHolder] = message.useMessage();

  const [searchTerm, setSearchTerm] = useState("");
  const { data: friendsRes, isLoading: loadingFriends } =
    useGetFriendsQuery(undefined);
  const { data: requestsRes, isLoading: loadingRequests } =
    useGetFriendRequestsQuery(undefined);
  const { data: searchRes, isLoading: searching } =
    useSearchUsersQuery(searchTerm);

  const [sendRequest] = useSendFriendRequestMutation();
  const [acceptRequest] = useAcceptFriendRequestMutation();
  const [rejectRequest] = useRejectFriendRequestMutation();
  const [cancelRequest] = useCancelFriendRequestMutation();
  const [removeFriend] = useRemoveFriendMutation();
  const [createChatroom] = useCreateChatroomMutation();

  const friends: TUser[] = friendsRes?.data || [];
  const incoming: TFriendRequest[] = requestsRes?.data?.incoming || [];
  const outgoing: TFriendRequest[] = requestsRes?.data?.outgoing || [];
  const searchedUsers: TUser[] = searchRes?.data || [];

  const handleStartChat = async (targetUser: TUser) => {
    try {
      const res = await createChatroom({ userId: targetUser.id }).unwrap();
      if (res?.data) {
        dispatch(setUserChat({ ...res.data, user: user as TUser }));
        dispatch(setActiveTab("chats"));
      }
    } catch {
      msgApi.error("Could not open conversation");
    }
  };

  const handleSendRequest = async (receiverId: string) => {
    try {
      await sendRequest(receiverId).unwrap();
      msgApi.success("Friend request sent");
    } catch (err: unknown) {
      msgApi.error(
        (err as { data?: { message?: string } })?.data?.message ||
          "Could not send friend request",
      );
    }
  };

  const handleAccept = async (requestId: string) => {
    try {
      await acceptRequest(requestId).unwrap();
      msgApi.success("Friend request accepted");
    } catch {
      msgApi.error("Failed to accept request");
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      await rejectRequest(requestId).unwrap();
      msgApi.info("Friend request rejected");
    } catch {
      msgApi.error("Failed to reject request");
    }
  };

  const handleCancel = async (requestId: string) => {
    try {
      await cancelRequest(requestId).unwrap();
      msgApi.info("Friend request cancelled");
    } catch {
      msgApi.error("Failed to cancel request");
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    try {
      await removeFriend(friendId).unwrap();
      msgApi.success("Friend removed");
    } catch {
      msgApi.error("Failed to remove friend");
    }
  };

  return (
    <div className="h-full flex flex-col bg-white p-6 overflow-y-auto">
      {contextHolder}
      <div className="max-w-4xl w-full mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Friends & Contacts
            </h1>
            <p className="text-sm text-gray-500">
              Find people, manage friend requests, and start conversations
            </p>
          </div>
          <Input
            size="large"
            allowClear
            placeholder="Search by name, @username, or email..."
            prefix={<SearchOutlined className="text-gray-400" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="sm:w-80 rounded-xl"
          />
        </div>

        <Tabs
          defaultActiveKey="friends"
          items={[
            {
              key: "friends",
              label: `Friends (${friends.length})`,
              children: loadingFriends ? (
                <div className="py-12 flex justify-center">
                  <Spin />
                </div>
              ) : friends.length === 0 ? (
                <Empty description="No friends yet. Switch to Discover People to add friends!" />
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {friends.map((friend) => (
                    <div
                      key={friend.id}
                      className="border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-[#6D42D8]/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar user={friend} size={48} />
                        <div className="min-w-0">
                          <h4 className="font-semibold text-gray-900 truncate">
                            {friend.name}
                          </h4>
                          <p className="text-xs text-gray-500 truncate">
                            @{friend.username || "user"} •{" "}
                            {friend.isOnline
                              ? friend.availability || "Online"
                              : formatRelativeLastSeen(friend.lastSeen)}
                          </p>
                          {friend.customStatus && (
                            <p className="text-xs text-[#6D42D8] truncate mt-0.5">
                              {friend.customStatus}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Tooltip title="Message">
                          <Button
                            type="text"
                            shape="circle"
                            icon={<MessageOutlined style={{ color: "#6D42D8" }} />}
                            onClick={() => handleStartChat(friend)}
                          />
                        </Tooltip>
                        <Tooltip title="Audio Call">
                          <Button
                            type="text"
                            shape="circle"
                            icon={<PhoneOutlined style={{ color: "#22c55e" }} />}
                            onClick={() => startCall(friend, "audio")}
                          />
                        </Tooltip>
                        <Tooltip title="Video Call">
                          <Button
                            type="text"
                            shape="circle"
                            icon={
                              <VideoCameraOutlined style={{ color: "#3b82f6" }} />
                            }
                            onClick={() => startCall(friend, "video")}
                          />
                        </Tooltip>
                        <Popconfirm
                          title="Remove friend?"
                          description={`Remove ${friend.name} from your friends list?`}
                          onConfirm={() => handleRemoveFriend(friend.id)}
                          okText="Remove"
                          okButtonProps={{ danger: true }}
                        >
                          <Button
                            type="text"
                            shape="circle"
                            danger
                            icon={<DeleteOutlined />}
                          />
                        </Popconfirm>
                      </div>
                    </div>
                  ))}
                </div>
              ),
            },
            {
              key: "requests",
              label: `Requests (${incoming.length + outgoing.length})`,
              children: loadingRequests ? (
                <div className="py-12 flex justify-center">
                  <Spin />
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                      Incoming Requests ({incoming.length})
                    </h3>
                    {incoming.length === 0 ? (
                      <p className="text-sm text-gray-400">
                        No pending incoming requests
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {incoming.map((req) => (
                          <div
                            key={req.id}
                            className="border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <UserAvatar user={req.sender} size={44} />
                              <div className="min-w-0">
                                <h4 className="font-semibold truncate">
                                  {req.sender?.name || "User"}
                                </h4>
                                <p className="text-xs text-gray-500 truncate">
                                  @{req.sender?.username} • {req.sender?.email}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="primary"
                                icon={<CheckOutlined />}
                                style={{ background: "#6D42D8" }}
                                onClick={() => handleAccept(req.id)}
                              >
                                Accept
                              </Button>
                              <Button
                                danger
                                icon={<CloseOutlined />}
                                onClick={() => handleReject(req.id)}
                              >
                                Reject
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                      Sent Requests ({outgoing.length})
                    </h3>
                    {outgoing.length === 0 ? (
                      <p className="text-sm text-gray-400">
                        No outgoing pending requests
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {outgoing.map((req) => (
                          <div
                            key={req.id}
                            className="border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <UserAvatar user={req.receiver} size={44} />
                              <div className="min-w-0">
                                <h4 className="font-semibold truncate">
                                  {req.receiver?.name || "User"}
                                </h4>
                                <p className="text-xs text-gray-500 truncate">
                                  @{req.receiver?.username} • Pending approval
                                </p>
                              </div>
                            </div>
                            <Button onClick={() => handleCancel(req.id)}>
                              Cancel Request
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ),
            },
            {
              key: "discover",
              label: "Discover People",
              children: searching ? (
                <div className="py-12 flex justify-center">
                  <Spin />
                </div>
              ) : searchedUsers.length === 0 ? (
                <Empty description="No matching users found" />
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {searchedUsers.map((person) => (
                    <div
                      key={person.id}
                      className="border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar user={person} size={46} />
                        <div className="min-w-0">
                          <h4 className="font-semibold truncate">
                            {person.name}
                          </h4>
                          <p className="text-xs text-gray-500 truncate">
                            @{person.username || "user"} • {person.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {person.friendshipStatus === "friend" ? (
                          <>
                            <Tag color="green">Friend</Tag>
                            <Button
                              size="small"
                              type="primary"
                              style={{ background: "#6D42D8" }}
                              onClick={() => handleStartChat(person)}
                            >
                              Chat
                            </Button>
                          </>
                        ) : person.friendshipStatus === "pending_sent" ? (
                          <Button
                            size="small"
                            onClick={() =>
                              person.friendRequestId &&
                              handleCancel(person.friendRequestId)
                            }
                          >
                            Cancel
                          </Button>
                        ) : person.friendshipStatus === "pending_received" ? (
                          <Button
                            size="small"
                            type="primary"
                            style={{ background: "#22c55e" }}
                            onClick={() =>
                              person.friendRequestId &&
                              handleAccept(person.friendRequestId)
                            }
                          >
                            Accept
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            type="primary"
                            icon={<UserAddOutlined />}
                            style={{ background: "#6D42D8" }}
                            onClick={() => handleSendRequest(person.id)}
                          >
                            Add Friend
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
