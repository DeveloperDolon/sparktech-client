"use client";

import { Button, Empty, Spin, Tag, Tooltip } from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { useSelector } from "react-redux";
import { RootState } from "@/app/store/store";
import { useGetCallHistoryQuery } from "@/app/store/api/call.api";
import { useSocketCall } from "@/app/_contexts/SocketCallContext";
import { TCallRecord, TUser } from "@/app/types";
import {
  formatCallDuration,
  formatTo12HourTime,
} from "@/app/utils/formatTo12HourTime";
import UserAvatar from "./UserAvatar";

const STATUS_TAG_COLORS: Record<string, string> = {
  completed: "green",
  missed: "red",
  rejected: "orange",
  failed: "volcano",
  ringing: "blue",
  connected: "cyan",
};

export default function CallHistoryPanel() {
  const user = useSelector((state: RootState) => state.auth.user);
  const { startCall } = useSocketCall();
  const { data, isLoading } = useGetCallHistoryQuery({});

  const calls: TCallRecord[] = data?.data || [];

  return (
    <div className="h-full flex flex-col bg-white p-6 overflow-y-auto">
      <div className="max-w-3xl w-full mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900">Call History</h1>
          <p className="text-sm text-gray-500">
            Recent audio and video calls across your conversations
          </p>
        </div>

        {isLoading ? (
          <div className="py-12 flex justify-center">
            <Spin />
          </div>
        ) : calls.length === 0 ? (
          <Empty description="No call records yet" />
        ) : (
          <div className="space-y-3">
            {calls.map((call) => {
              const isOutgoing = call.callerId === user?.id;
              const peer = (isOutgoing ? call.callee : call.caller) as
                | TUser
                | undefined;

              return (
                <div
                  key={call.id}
                  className="border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-[#6D42D8]/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar user={peer} size={46} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-gray-900 truncate">
                          {peer?.name || "Unknown User"}
                        </h4>
                        <Tag color={STATUS_TAG_COLORS[call.status] || "default"}>
                          {call.status}
                        </Tag>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                        {isOutgoing ? (
                          <ArrowUpOutlined className="text-blue-500" />
                        ) : (
                          <ArrowDownOutlined className="text-green-500" />
                        )}
                        <span>
                          {isOutgoing ? "Outgoing" : "Incoming"}{" "}
                          {call.callType} call
                        </span>
                        {call.durationSeconds > 0 && (
                          <span>• {formatCallDuration(call.durationSeconds)}</span>
                        )}
                        <span>
                          •{" "}
                          {new Date(call.startedAt).toLocaleDateString()}{" "}
                          {formatTo12HourTime(call.startedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {peer && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Tooltip title="Audio Call">
                        <Button
                          shape="circle"
                          icon={<PhoneOutlined style={{ color: "#22c55e" }} />}
                          onClick={() =>
                            startCall(peer, "audio", call.chatRoomId)
                          }
                        />
                      </Tooltip>
                      <Tooltip title="Video Call">
                        <Button
                          shape="circle"
                          icon={
                            <VideoCameraOutlined style={{ color: "#6D42D8" }} />
                          }
                          onClick={() =>
                            startCall(peer, "video", call.chatRoomId)
                          }
                        />
                      </Tooltip>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
