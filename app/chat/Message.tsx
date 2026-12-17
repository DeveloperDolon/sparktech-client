"use client";

import { useState } from "react";
import { Dropdown, Popover, Tooltip, message } from "antd";
import type { MenuProps } from "antd";
import {
  CheckOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FileOutlined,
  FilePdfOutlined,
  MoreOutlined,
  PhoneOutlined,
  PushpinOutlined,
  RollbackOutlined,
  SmileOutlined,
} from "@ant-design/icons";
import { downloadAuthorizedFile } from "@/app/store/api/message.api";
import { TMessage, TUser } from "@/app/types";
import {
  formatFileSize,
  formatTo12HourTime,
} from "@/app/utils/formatTo12HourTime";
import AuthorizedImage from "./_components/AuthorizedImage";
import { QUICK_REACTIONS } from "./_components/EmojiPicker";
import UserAvatar from "./_components/UserAvatar";

interface MessageProps {
  messageObj: TMessage;
  isSender: boolean;
  currentUserId: string;
  peerUser?: TUser | null;
  currentUser?: TUser | null;
  highlighted?: boolean;
  onReply: (msg: TMessage) => void;
  onEdit: (msg: TMessage) => void;
  onDelete: (messageId: string, mode: "everyone" | "me") => void;
  onReact: (messageId: string, emoji: string) => void;
  onPin: (messageId: string) => void;
  onJumpToMessage?: (messageId: string) => void;
}

function renderTextWithLinks(text: string, isSender: boolean) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, i) => {
    if (part.match(/^https?:\/\//)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline break-all ${
            isSender ? "text-purple-100 hover:text-white" : "text-[#6D42D8]"
          }`}
        >
          {part}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function Message({
  messageObj,
  isSender,
  currentUserId,
  peerUser,
  currentUser,
  highlighted = false,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
  onJumpToMessage,
}: MessageProps) {
  const [reactionOpen, setReactionOpen] = useState(false);
  const [msgApi, contextHolder] = message.useMessage();

  if (messageObj.messageType === "call") {
    return (
      <div
        id={`msg-${messageObj.id}`}
        className="flex justify-center my-2"
      >
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gray-100 text-gray-600 text-xs">
          <PhoneOutlined />
          <span>{messageObj.content}</span>
          <span className="text-gray-400">
            • {formatTo12HourTime(messageObj.createdAt)}
          </span>
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageObj.content || "");
      msgApi.success("Copied to clipboard");
    } catch {
      msgApi.error("Unable to copy");
    }
  };

  const handleDownload = async (url: string, name: string) => {
    try {
      await downloadAuthorizedFile(url, name);
    } catch {
      msgApi.error("Download failed");
    }
  };

  // Group reactions by emoji
  const reactionSummary = (messageObj.reactions || []).reduce<
    Record<string, { count: number; reactedByMe: boolean }>
  >((acc, r) => {
    const existing = acc[r.emoji] || { count: 0, reactedByMe: false };
    existing.count += 1;
    if (r.userId === currentUserId) existing.reactedByMe = true;
    acc[r.emoji] = existing;
    return acc;
  }, {});

  const menuItems: MenuProps["items"] = [
    {
      key: "reply",
      icon: <RollbackOutlined />,
      label: "Reply",
      onClick: () => onReply(messageObj),
    },
    ...(messageObj.content && !messageObj.isDeleted
      ? [
          {
            key: "copy",
            icon: <CopyOutlined />,
            label: "Copy text",
            onClick: handleCopy,
          },
        ]
      : []),
    ...(!messageObj.isDeleted
      ? [
          {
            key: "pin",
            icon: <PushpinOutlined />,
            label: messageObj.isPinned ? "Unpin message" : "Pin message",
            onClick: () => messageObj.id && onPin(messageObj.id),
          },
        ]
      : []),
    ...(isSender && !messageObj.isDeleted && messageObj.content
      ? [
          {
            key: "edit",
            icon: <EditOutlined />,
            label: "Edit message",
            onClick: () => onEdit(messageObj),
          },
        ]
      : []),
    {
      key: "delete-me",
      icon: <DeleteOutlined />,
      label: "Delete for me",
      onClick: () => messageObj.id && onDelete(messageObj.id, "me"),
    },
    ...(isSender && !messageObj.isDeleted
      ? [
          {
            key: "delete-all",
            icon: <DeleteOutlined />,
            danger: true,
            label: "Delete for everyone",
            onClick: () => messageObj.id && onDelete(messageObj.id, "everyone"),
          },
        ]
      : []),
  ];

  const renderStatusTicks = () => {
    if (!isSender) return null;
    if (messageObj.isSeen || messageObj.status === "read") {
      return (
        <Tooltip title="Read">
          <span className="inline-flex items-center text-[11px] text-purple-200 ml-1 relative">
            <CheckOutlined />
            <CheckOutlined className="-ml-1.5" />
          </span>
        </Tooltip>
      );
    }
    if (messageObj.status === "delivered") {
      return (
        <Tooltip title="Delivered">
          <span className="inline-flex items-center text-[11px] text-white/70 ml-1">
            <CheckOutlined />
            <CheckOutlined className="-ml-1.5" />
          </span>
        </Tooltip>
      );
    }
    return (
      <Tooltip title="Sent">
        <span className="inline-flex items-center text-[11px] text-white/70 ml-1">
          <CheckOutlined />
        </span>
      </Tooltip>
    );
  };

  return (
    <div
      id={`msg-${messageObj.id}`}
      className={`group flex gap-2.5 items-end transition-colors rounded-xl px-1 py-0.5 ${
        isSender ? "justify-end" : "justify-start"
      } ${highlighted ? "bg-amber-100/70" : ""}`}
    >
      {contextHolder}

      {!isSender && (
        <UserAvatar user={peerUser} size={34} showStatus={false} />
      )}

      {/* Hover action bar (left side for sender) */}
      {isSender && !messageObj.isDeleted && messageObj.id && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 self-center">
          <Popover
            open={reactionOpen}
            onOpenChange={setReactionOpen}
            trigger="click"
            content={
              <div className="flex gap-1">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact(messageObj.id!, emoji);
                      setReactionOpen(false);
                    }}
                    className="text-lg hover:scale-125 transition-transform px-1 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            }
          >
            <button
              type="button"
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
            >
              <SmileOutlined />
            </button>
          </Popover>
          <button
            type="button"
            onClick={() => onReply(messageObj)}
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
          >
            <RollbackOutlined />
          </button>
          <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
            <button
              type="button"
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
            >
              <MoreOutlined />
            </button>
          </Dropdown>
        </div>
      )}

      <div
        className={`flex flex-col max-w-[75%] sm:max-w-[65%] ${
          isSender ? "items-end" : "items-start"
        }`}
      >
        <div
          className={`px-4 py-2.5 rounded-2xl shadow-xs ${
            messageObj.isDeleted
              ? "bg-gray-100 text-gray-500 italic border border-gray-200"
              : isSender
                ? "bg-[#6D42D8] text-white rounded-br-sm"
                : "bg-[#F3F4F6] text-gray-900 rounded-bl-sm"
          }`}
        >
          {messageObj.isPinned && !messageObj.isDeleted && (
            <div
              className={`text-[10px] flex items-center gap-1 mb-1 ${
                isSender ? "text-purple-200" : "text-[#6D42D8]"
              }`}
            >
              <PushpinOutlined /> Pinned
            </div>
          )}

          {/* Reply quote */}
          {messageObj.replyToMessage && !messageObj.isDeleted && (
            <div
              onClick={() =>
                messageObj.replyToMessage?.id &&
                onJumpToMessage?.(messageObj.replyToMessage.id)
              }
              className={`mb-2 px-2.5 py-1.5 rounded-lg border-l-2 text-xs cursor-pointer ${
                isSender
                  ? "bg-white/15 border-purple-200 text-purple-100"
                  : "bg-white border-[#6D42D8] text-gray-600"
              }`}
            >
              <p className="font-semibold text-[11px]">
                {messageObj.replyToMessage.sender === currentUserId
                  ? "You"
                  : peerUser?.name || "Contact"}
              </p>
              <p className="truncate max-w-[240px]">
                {messageObj.replyToMessage.isDeleted
                  ? "Deleted message"
                  : messageObj.replyToMessage.content || "Attachment"}
              </p>
            </div>
          )}

          {/* Attachments */}
          {!messageObj.isDeleted &&
            messageObj.attachments &&
            messageObj.attachments.length > 0 && (
              <div className="space-y-2 mb-1.5">
                {messageObj.attachments.map((att) =>
                  att.category === "image" ? (
                    <div key={att.id} className="overflow-hidden rounded-xl">
                      <AuthorizedImage url={att.url} alt={att.originalName} />
                    </div>
                  ) : att.category === "audio" ? (
                    <div
                      key={att.id}
                      className={`flex items-center justify-between gap-3 p-2.5 rounded-xl ${
                        isSender ? "bg-white/15" : "bg-white"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate max-w-[180px]">
                          {att.originalName}
                        </p>
                        <p className="text-[11px] opacity-75">
                          {formatFileSize(att.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownload(att.url, att.originalName)}
                        className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                      >
                        <DownloadOutlined />
                      </button>
                    </div>
                  ) : (
                    <div
                      key={att.id}
                      className={`flex items-center justify-between gap-3 p-2.5 rounded-xl ${
                        isSender ? "bg-white/15" : "bg-white border border-gray-200"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {att.mimeType === "application/pdf" ? (
                          <FilePdfOutlined className="text-xl text-red-400" />
                        ) : (
                          <FileOutlined className="text-xl" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate max-w-[170px]">
                            {att.originalName}
                          </p>
                          <p className="text-[11px] opacity-75">
                            {formatFileSize(att.size)}
                          </p>
                        </div>
                      </div>
                      <Tooltip title="Download">
                        <button
                          type="button"
                          onClick={() =>
                            handleDownload(att.url, att.originalName)
                          }
                          className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                        >
                          <DownloadOutlined />
                        </button>
                      </Tooltip>
                    </div>
                  ),
                )}
              </div>
            )}

          {/* Text content */}
          {messageObj.content && (
            <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
              {messageObj.isDeleted
                ? messageObj.content
                : renderTextWithLinks(messageObj.content, isSender)}
            </p>
          )}

          {/* Footer timestamp & ticks */}
          <div
            className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
              messageObj.isDeleted
                ? "text-gray-400"
                : isSender
                  ? "text-purple-200"
                  : "text-gray-400"
            }`}
          >
            {messageObj.isEdited && !messageObj.isDeleted && (
              <span>edited</span>
            )}
            <span>{formatTo12HourTime(messageObj.createdAt)}</span>
            {renderStatusTicks()}
          </div>
        </div>

        {/* Reactions */}
        {Object.keys(reactionSummary).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1 px-1">
            {Object.entries(reactionSummary).map(([emoji, info]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => messageObj.id && onReact(messageObj.id, emoji)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border cursor-pointer transition-colors ${
                  info.reactedByMe
                    ? "bg-[#6D42D8]/10 border-[#6D42D8] text-[#6D42D8]"
                    : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span>{emoji}</span>
                {info.count > 1 && <span>{info.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Hover action bar (right side for receiver) */}
      {!isSender && !messageObj.isDeleted && messageObj.id && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 self-center">
          <Popover
            open={reactionOpen}
            onOpenChange={setReactionOpen}
            trigger="click"
            content={
              <div className="flex gap-1">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact(messageObj.id!, emoji);
                      setReactionOpen(false);
                    }}
                    className="text-lg hover:scale-125 transition-transform px-1 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            }
          >
            <button
              type="button"
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
            >
              <SmileOutlined />
            </button>
          </Popover>
          <button
            type="button"
            onClick={() => onReply(messageObj)}
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
          >
            <RollbackOutlined />
          </button>
          <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
            <button
              type="button"
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
            >
              <MoreOutlined />
            </button>
          </Dropdown>
        </div>
      )}

      {isSender && (
        <UserAvatar user={currentUser} size={34} showStatus={false} />
      )}
    </div>
  );
}
