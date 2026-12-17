"use client";

import { useEffect, useRef, useState } from "react";
import {
  Button,
  Divider,
  Input,
  Modal,
  Select,
  Switch,
  Tabs,
  message,
} from "antd";
import {
  CameraOutlined,
  LockOutlined,
  LogoutOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState } from "@/app/store/store";
import {
  useChangePasswordMutation,
  useLogoutUserMutation,
  useUpdatePreferencesMutation,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
} from "@/app/store/api/auth.api";
import { logout, setUser } from "@/app/store/features/authSlice";
import { setUserChat } from "@/app/store/features/chatSlice";
import { TAvailabilityStatus } from "@/app/types";
import UserAvatar from "./UserAvatar";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ProfileSettingsModal({ open, onClose }: Props) {
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const router = useRouter();
  const [msgApi, contextHolder] = message.useMessage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [updateProfile, { isLoading: savingProfile }] =
    useUpdateProfileMutation();
  const [uploadAvatar, { isLoading: uploadingAvatar }] =
    useUploadAvatarMutation();
  const [changePassword, { isLoading: changingPassword }] =
    useChangePasswordMutation();
  const [updatePreferences] = useUpdatePreferencesMutation();
  const [logoutUser] = useLogoutUserMutation();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [customStatus, setCustomStatus] = useState("");
  const [availability, setAvailability] =
    useState<TAvailabilityStatus>("online");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (user && open) {
      setName(user.name || "");
      setUsername(user.username || "");
      setBio(user.bio || "");
      setCustomStatus(user.customStatus || "");
      setAvailability(user.availability || "online");
    }
  }, [user, open]);

  const handleSaveProfile = async () => {
    try {
      const res = await updateProfile({
        name,
        username,
        bio,
        customStatus,
        availability,
      }).unwrap();
      if (res?.data) {
        dispatch(setUser(res.data));
      }
      msgApi.success("Profile updated");
    } catch (err: unknown) {
      msgApi.error(
        (err as { data?: { message?: string } })?.data?.message ||
          "Failed to update profile",
      );
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("avatar", file);

    try {
      const res = await uploadAvatar(formData).unwrap();
      if (res?.data) {
        dispatch(setUser(res.data));
      }
      msgApi.success("Profile picture updated");
    } catch (err: unknown) {
      msgApi.error(
        (err as { data?: { message?: string } })?.data?.message ||
          "Failed to upload avatar",
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 6) {
      msgApi.error("Enter current password and a new password (min 6 chars)");
      return;
    }
    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      setCurrentPassword("");
      setNewPassword("");
      msgApi.success("Password updated successfully");
    } catch (err: unknown) {
      msgApi.error(
        (err as { data?: { message?: string } })?.data?.message ||
          "Password update failed",
      );
    }
  };

  const handleTogglePref = async (
    key: "soundEnabled" | "browserNotifications" | "messagePreview",
    checked: boolean,
  ) => {
    if (
      key === "browserNotifications" &&
      checked &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        msgApi.warning("Browser notification permission was not granted");
      }
    }

    try {
      const res = await updatePreferences({ [key]: checked }).unwrap();
      if (res?.data) {
        dispatch(setUser(res.data));
      }
      msgApi.success("Preferences saved");
    } catch {
      msgApi.error("Failed to update preferences");
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // continue local cleanup
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("accessToken");
      document.cookie = "auth_present=; path=/; max-age=0";
    }
    dispatch(setUserChat(null));
    dispatch(logout());
    onClose();
    router.push("/login");
  };

  return (
    <Modal
      title="Profile & Settings"
      open={open}
      onCancel={onClose}
      footer={null}
      width={540}
      destroyOnClose
    >
      {contextHolder}
      <Tabs
        items={[
          {
            key: "profile",
            label: (
              <span>
                <UserOutlined className="mr-1" /> Profile
              </span>
            ),
            children: (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <UserAvatar user={user} size={72} />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                  </div>
                  <div>
                    <h4 className="font-semibold text-base">{user?.name}</h4>
                    <p className="text-xs text-gray-500">{user?.email}</p>
                    <Button
                      size="small"
                      className="mt-2"
                      icon={<CameraOutlined />}
                      loading={uploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Change Avatar
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    Display Name
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Display Name"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    Username
                  </label>
                  <Input
                    prefix="@"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    Availability
                  </label>
                  <Select
                    className="w-full"
                    value={availability}
                    onChange={(val) => setAvailability(val)}
                    options={[
                      { value: "online", label: "Online" },
                      { value: "away", label: "Away" },
                      { value: "busy", label: "Busy (Do Not Disturb)" },
                      { value: "offline", label: "Appear Offline" },
                    ]}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    Custom Status Message
                  </label>
                  <Input
                    value={customStatus}
                    onChange={(e) => setCustomStatus(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Working from home, Available for calls"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    Bio
                  </label>
                  <Input.TextArea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    maxLength={250}
                    placeholder="Tell your contacts a little about you"
                  />
                </div>

                <Button
                  type="primary"
                  loading={savingProfile}
                  onClick={handleSaveProfile}
                  style={{ background: "#6D42D8" }}
                  className="w-full"
                >
                  Save Profile
                </Button>
              </div>
            ),
          },
          {
            key: "notifications",
            label: "Notifications",
            children: (
              <div className="space-y-5 py-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Sound Alerts & Ringtones</p>
                    <p className="text-xs text-gray-500">
                      Play audio chimes for incoming messages, notifications, and calls
                    </p>
                  </div>
                  <Switch
                    checked={
                      user?.notificationPreferences?.soundEnabled ?? true
                    }
                    onChange={(c) => handleTogglePref("soundEnabled", c)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Browser Desktop Notifications</p>
                    <p className="text-xs text-gray-500">
                      Show OS notifications when tab is inactive
                    </p>
                  </div>
                  <Switch
                    checked={
                      user?.notificationPreferences?.browserNotifications ??
                      true
                    }
                    onChange={(c) =>
                      handleTogglePref("browserNotifications", c)
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Show Message Previews</p>
                    <p className="text-xs text-gray-500">
                      Include message text inside desktop notifications
                    </p>
                  </div>
                  <Switch
                    checked={
                      user?.notificationPreferences?.messagePreview ?? true
                    }
                    onChange={(c) => handleTogglePref("messagePreview", c)}
                  />
                </div>
              </div>
            ),
          },
          {
            key: "security",
            label: (
              <span>
                <LockOutlined className="mr-1" /> Account
              </span>
            ),
            children: (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    Current Password
                  </label>
                  <Input.Password
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">
                    New Password
                  </label>
                  <Input.Password
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                  />
                </div>
                <Button
                  type="primary"
                  loading={changingPassword}
                  onClick={handleChangePassword}
                  style={{ background: "#6D42D8" }}
                >
                  Change Password
                </Button>

                <Divider />

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-red-600">Sign Out</p>
                    <p className="text-xs text-gray-500">
                      Disconnect your session and go offline
                    </p>
                  </div>
                  <Button
                    danger
                    icon={<LogoutOutlined />}
                    onClick={handleLogout}
                  >
                    Logout
                  </Button>
                </div>
              </div>
            ),
          },
        ]}
      />
    </Modal>
  );
}
