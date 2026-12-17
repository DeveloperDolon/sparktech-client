"use client";

import React, { useEffect, useState } from "react";
import {
  BellOutlined,
  LogoutOutlined,
  MessageOutlined,
  PhoneOutlined,
  SettingOutlined,
  UsergroupAddOutlined,
} from "@ant-design/icons";
import { Badge, Layout, Spin, Tooltip } from "antd";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import logoImage from "@/public/logo.png";
import { SocketCallProvider } from "../_contexts/SocketCallContext";
import { useLogoutUserMutation, useMeQuery } from "../store/api/auth.api";
import { useChatroomListQuery } from "../store/api/chatroom.api";
import { useGetFriendRequestsQuery } from "../store/api/friend.api";
import { useGetUnreadNotificationCountQuery } from "../store/api/notification.api";
import { logout, setUser } from "../store/features/authSlice";
import {
  setActiveTab,
  setUnreadNotifications,
  setUserChat,
} from "../store/features/chatSlice";
import { RootState } from "../store/store";
import { TNavTab } from "../types";
import CallOverlay from "./_components/CallOverlay";
import ProfileSettingsModal from "./_components/ProfileSettingsModal";
import UserAvatar from "./_components/UserAvatar";
import "./style.css";

const ChatLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  const { data, isLoading, isError } = useMeQuery(undefined);
  const dispatch = useDispatch();
  const router = useRouter();
  const activeTab = useSelector((state: RootState) => state.chat.activeTab);
  const authUser = useSelector((state: RootState) => state.auth.user);
  const unreadNotifications = useSelector(
    (state: RootState) => state.chat.unreadNotifications,
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutUser] = useLogoutUserMutation();

  const userId = data?.data?.id;

  const { data: chatListRes } = useChatroomListQuery(undefined, {
    skip: !userId,
  });
  const { data: requestsRes } = useGetFriendRequestsQuery(undefined, {
    skip: !userId,
  });
  const { data: unreadNotifRes } = useGetUnreadNotificationCountQuery(
    undefined,
    { skip: !userId },
  );

  useEffect(() => {
    if (data?.data?.id) {
      dispatch(setUser(data.data));
    }
  }, [data, dispatch]);

  useEffect(() => {
    if (typeof unreadNotifRes?.data?.unreadCount === "number") {
      dispatch(setUnreadNotifications(unreadNotifRes.data.unreadCount));
    }
  }, [unreadNotifRes, dispatch]);

  useEffect(() => {
    if (!isLoading && (isError || (data && !data?.data?.id))) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("accessToken");
        document.cookie = "auth_present=; path=/; max-age=0";
      }
      router.push("/login");
    }
  }, [isLoading, isError, data, router]);

  const totalUnreadMessages: number = (chatListRes?.data || []).reduce(
    (sum: number, room: { unreadCount?: number }) =>
      sum + (room.unreadCount || 0),
    0,
  );
  const pendingIncomingRequests: number =
    requestsRes?.data?.incoming?.length || 0;

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // ignore
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("accessToken");
      document.cookie = "auth_present=; path=/; max-age=0";
    }
    dispatch(setUserChat(null));
    dispatch(logout());
    router.push("/login");
  };

  if (isLoading || !userId) {
    return (
      <Layout style={{ minHeight: "100vh" }}>
        <Layout.Content className="flex flex-col items-center justify-center gap-3 bg-white">
          <Spin size="large" />
          <span className="text-sm text-gray-500">Loading your workspace...</span>
        </Layout.Content>
      </Layout>
    );
  }

  const navItems: Array<{
    key: TNavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: "chats",
      label: "Chats",
      icon: <MessageOutlined />,
      badge: totalUnreadMessages,
    },
    {
      key: "friends",
      label: "Friends",
      icon: <UsergroupAddOutlined />,
      badge: pendingIncomingRequests,
    },
    {
      key: "calls",
      label: "Call History",
      icon: <PhoneOutlined />,
    },
    {
      key: "notifications",
      label: "Notifications",
      icon: <BellOutlined />,
      badge: unreadNotifications,
    },
  ];

  return (
    <SocketCallProvider>
      <div className="h-screen w-screen flex flex-col lg:flex-row overflow-hidden bg-white">
        {/* Desktop Navigation Rail */}
        <aside className="hidden lg:flex w-20 flex-col items-center justify-between py-5 border-r border-gray-200 bg-white flex-shrink-0">
          <div className="flex flex-col items-center gap-6">
            <div className="w-11 h-11 flex items-center justify-center">
              <Image src={logoImage} alt="ChatFlow Logo" width={38} height={38} />
            </div>

            <nav className="flex flex-col items-center gap-3 mt-4">
              {navItems.map((item) => {
                const active = activeTab === item.key;
                return (
                  <Tooltip key={item.key} title={item.label} placement="right">
                    <button
                      type="button"
                      onClick={() => dispatch(setActiveTab(item.key))}
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl transition-all cursor-pointer ${
                        active
                          ? "bg-[#6D42D8] text-white shadow-md shadow-[#6D42D8]/30"
                          : "text-[#6D42D8] hover:bg-[#6D42D8]/10"
                      }`}
                    >
                      <Badge count={item.badge || 0} size="small" offset={[4, -2]}>
                        <span className={active ? "text-white" : "text-[#6D42D8]"}>
                          {item.icon}
                        </span>
                      </Badge>
                    </button>
                  </Tooltip>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col items-center gap-3">
            <Tooltip title="Profile & Settings" placement="right">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                <SettingOutlined />
              </button>
            </Tooltip>

            <Tooltip title="Logout" placement="right">
              <button
                type="button"
                onClick={handleLogout}
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl text-red-500 hover:bg-red-50 cursor-pointer"
              >
                <LogoutOutlined />
              </button>
            </Tooltip>

            <Tooltip
              title={`${authUser?.name || "Profile"} (Settings)`}
              placement="right"
            >
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="cursor-pointer mt-1"
              >
                <UserAvatar user={authUser || data.data} size={42} />
              </button>
            </Tooltip>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 h-full overflow-hidden">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden flex items-center justify-around py-2 px-3 border-t border-gray-200 bg-white flex-shrink-0">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => dispatch(setActiveTab(item.key))}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-lg cursor-pointer ${
                  active ? "text-[#6D42D8] font-semibold" : "text-gray-500"
                }`}
              >
                <Badge count={item.badge || 0} size="small">
                  <span className={active ? "text-[#6D42D8]" : "text-gray-500"}>
                    {item.icon}
                  </span>
                </Badge>
                <span className="text-[10px]">{item.label.split(" ")[0]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-lg text-gray-500 cursor-pointer"
          >
            <SettingOutlined />
            <span className="text-[10px]">Settings</span>
          </button>
        </nav>
      </div>

      <ProfileSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <CallOverlay />
    </SocketCallProvider>
  );
};

export default ChatLayout;
