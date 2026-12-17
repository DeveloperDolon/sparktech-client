"use client";

import { Avatar, Badge } from "antd";
import { UserOutlined } from "@ant-design/icons";
import { resolveMediaUrl } from "@/app/store/api/fetchBaseQuery";
import { TAvailabilityStatus, TUser } from "@/app/types";

interface UserAvatarProps {
  user?: Partial<TUser> | null;
  size?: number;
  showStatus?: boolean;
  className?: string;
}

export function getStatusColor(
  user?: Partial<TUser> | null,
): string | undefined {
  if (!user) return undefined;
  const effective: TAvailabilityStatus | undefined = user.isOnline
    ? user.availability || user.status || "online"
    : user.status === "online" || user.status === "away" || user.status === "busy"
      ? user.status
      : "offline";

  if (effective === "online") return "#22c55e";
  if (effective === "away") return "#f59e0b";
  if (effective === "busy") return "#ef4444";
  return "#9ca3af";
}

export default function UserAvatar({
  user,
  size = 44,
  showStatus = true,
  className = "",
}: UserAvatarProps) {
  const src = resolveMediaUrl(user?.avatar);
  const avatarNode = (
    <Avatar
      size={size}
      src={src}
      icon={!src ? <UserOutlined /> : undefined}
      style={{
        backgroundColor: src ? undefined : "#6D42D8",
        flexShrink: 0,
      }}
      className={className}
    >
      {!src && user?.name ? user.name.charAt(0).toUpperCase() : null}
    </Avatar>
  );

  if (!showStatus) return avatarNode;

  const dotColor = getStatusColor(user);
  return (
    <Badge
      dot
      color={dotColor}
      offset={[-4, size - 6]}
      style={{
        width: Math.max(9, Math.round(size * 0.22)),
        height: Math.max(9, Math.round(size * 0.22)),
        boxShadow: "0 0 0 2px white",
      }}
    >
      {avatarNode}
    </Badge>
  );
}
