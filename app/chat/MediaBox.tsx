"use client";

import { Button, Empty, Spin, Tabs, message } from "antd";
import {
  DownloadOutlined,
  FileOutlined,
  FilePdfOutlined,
  LinkOutlined,
} from "@ant-design/icons";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { useGetChatroomMediaQuery } from "../store/api/chatroom.api";
import { downloadAuthorizedFile } from "../store/api/message.api";
import { formatFileSize, formatRelativeLastSeen } from "../utils/formatTo12HourTime";
import AuthorizedImage from "./_components/AuthorizedImage";
import UserAvatar from "./_components/UserAvatar";

interface MediaAttachmentItem {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt?: string;
}

interface MediaLinkItem {
  url: string;
  messageId: string;
  createdAt?: string;
}

const MediaBox = ({ height }: { height: string }) => {
  const userChat = useSelector((state: RootState) => state.chat.userChat);
  const chatUser = useSelector((state: RootState) => state.chat.chatUser);
  const [msgApi, contextHolder] = message.useMessage();

  const { data, isLoading } = useGetChatroomMediaQuery(userChat?.id || "", {
    skip: !userChat?.id,
  });

  const images: MediaAttachmentItem[] = data?.data?.images || [];
  const files: MediaAttachmentItem[] = data?.data?.files || [];
  const links: MediaLinkItem[] = data?.data?.links || [];

  const handleDownload = async (url: string, name: string) => {
    try {
      await downloadAuthorizedFile(url, name);
    } catch {
      msgApi.error("Failed to download file");
    }
  };

  if (!userChat || !chatUser) {
    return (
      <div
        className="h-full bg-white border-l border-gray-200 flex items-center justify-center p-6 text-center text-gray-400 text-sm"
        style={{ height }}
      >
        Select a conversation to view shared media, files, and links.
      </div>
    );
  }

  return (
    <div
      className="bg-white border-l border-gray-200 overflow-y-auto p-5"
      style={{ height }}
    >
      {contextHolder}
      {/* Contact info summary */}
      <div className="flex flex-col items-center text-center pb-5 border-b border-gray-100">
        <UserAvatar user={chatUser} size={68} />
        <h3 className="mt-3 text-base font-semibold text-gray-900">
          {chatUser.name}
        </h3>
        {chatUser.username && (
          <p className="text-xs text-gray-400">@{chatUser.username}</p>
        )}
        <p className="text-xs text-gray-500 mt-1">
          {chatUser.isOnline
            ? chatUser.availability || "Online"
            : formatRelativeLastSeen(chatUser.lastSeen || chatUser.lastActive)}
        </p>
        {chatUser.customStatus && (
          <p className="text-xs text-[#6D42D8] mt-1">{chatUser.customStatus}</p>
        )}
        {chatUser.bio && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-3">
            {chatUser.bio}
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="py-10 flex justify-center">
          <Spin />
        </div>
      ) : (
        <Tabs
          className="mt-4"
          defaultActiveKey="media"
          items={[
            {
              key: "media",
              label: `Media (${images.length})`,
              children:
                images.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No shared images"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-lg overflow-hidden border border-gray-100"
                      >
                        <AuthorizedImage
                          url={img.url}
                          alt={img.originalName}
                          width="100%"
                          height={96}
                        />
                      </div>
                    ))}
                  </div>
                ),
            },
            {
              key: "files",
              label: `Files (${files.length})`,
              children:
                files.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No shared files"
                  />
                ) : (
                  <div className="space-y-3">
                    {files.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F8F9] border border-gray-100"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {file.mimeType === "application/pdf" ? (
                            <FilePdfOutlined className="text-xl text-red-500" />
                          ) : (
                            <FileOutlined className="text-xl text-[#6D42D8]" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-800 truncate">
                              {file.originalName}
                            </p>
                            <p className="text-[11px] text-gray-400">
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="text"
                          size="small"
                          icon={<DownloadOutlined />}
                          onClick={() => handleDownload(file.url, file.originalName)}
                        />
                      </div>
                    ))}
                  </div>
                ),
            },
            {
              key: "links",
              label: `Links (${links.length})`,
              children:
                links.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No shared links"
                  />
                ) : (
                  <div className="space-y-2.5">
                    {links.map((link, idx) => (
                      <a
                        key={`${link.messageId}-${idx}`}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2.5 p-2.5 rounded-xl border border-gray-200 hover:border-[#6D42D8]/40 transition-colors"
                      >
                        <LinkOutlined className="text-[#6D42D8] mt-0.5" />
                        <span className="text-xs text-[#6D42D8] break-all">
                          {link.url}
                        </span>
                      </a>
                    ))}
                  </div>
                ),
            },
          ]}
        />
      )}
    </div>
  );
};

export default MediaBox;
