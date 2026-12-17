"use client";

import { Button, Empty, Spin, Tag } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/app/store/store";
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from "@/app/store/api/notification.api";
import { useCreateChatroomMutation } from "@/app/store/api/chatroom.api";
import {
  setActiveTab,
  setUnreadNotifications,
  setUserChat,
} from "@/app/store/features/chatSlice";
import { TNotificationItem, TUser } from "@/app/types";
import { formatTo12HourTime } from "@/app/utils/formatTo12HourTime";
import UserAvatar from "./UserAvatar";

export default function NotificationsPanel() {
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const { data, isLoading } = useGetNotificationsQuery({});
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] =
    useMarkAllNotificationsReadMutation();
  const [createChatroom] = useCreateChatroomMutation();

  const notifications: TNotificationItem[] = data?.data?.notifications || [];
  const unreadCount: number = data?.data?.unreadCount ?? 0;

  useEffect(() => {
    if (typeof data?.data?.unreadCount === "number") {
      dispatch(setUnreadNotifications(data.data.unreadCount));
    }
  }, [data?.data?.unreadCount, dispatch]);

  const handleOpenNotification = async (item: TNotificationItem) => {
    if (!item.isRead) {
      await markRead(item.id).catch(() => undefined);
    }

    if (item.type === "friend_request" || item.type === "friend_accepted") {
      dispatch(setActiveTab("friends"));
    } else if (
      (item.type === "message" || item.type === "call_missed" || item.type === "call_rejected") &&
      item.actorId
    ) {
      try {
        const res = await createChatroom({ userId: item.actorId }).unwrap();
        if (res?.data) {
          dispatch(setUserChat({ ...res.data, user: user as TUser }));
          dispatch(setActiveTab("chats"));
        }
      } catch {
        dispatch(setActiveTab("chats"));
      }
    }
  };

  return (
    <div className="h-full flex flex-col bg-white p-6 overflow-y-auto">
      <div className="max-w-3xl w-full mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Notifications
            </h1>
            <p className="text-sm text-gray-500">
              {unreadCount > 0
                ? `${unreadCount} unread notification(s)`
                : "You are all caught up"}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              icon={<CheckOutlined />}
              loading={markingAll}
              onClick={() => markAllRead()}
            >
              Mark all as read
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="py-12 flex justify-center">
            <Spin />
          </div>
        ) : notifications.length === 0 ? (
          <Empty description="No notifications yet" />
        ) : (
          <div className="space-y-3">
            {notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleOpenNotification(item)}
                className={`border rounded-2xl p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                  item.isRead
                    ? "border-gray-200 bg-white hover:bg-gray-50"
                    : "border-[#6D42D8]/30 bg-[#6D42D8]/5 hover:bg-[#6D42D8]/10"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <UserAvatar
                    user={item.actor}
                    size={42}
                    showStatus={false}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-gray-900 text-sm">
                        {item.title}
                      </h4>
                      {!item.isRead && <Tag color="purple">New</Tag>}
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5 break-words">
                      {item.body}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(item.createdAt).toLocaleDateString()}{" "}
                      {formatTo12HourTime(item.createdAt)}
                    </p>
                  </div>
                </div>

                {!item.isRead && (
                  <Button
                    size="small"
                    type="text"
                    onClick={(e) => {
                      e.stopPropagation();
                      markRead(item.id);
                    }}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
