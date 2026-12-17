"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io, Socket } from "socket.io-client";
import { useDispatch, useSelector } from "react-redux";
import { message as antdMessage } from "antd";
import { RootState } from "../store/store";
import { baseApi } from "../store/api/baseApi";
import { getApiBaseUrl } from "../store/api/fetchBaseQuery";
import { useGetIceServersQuery } from "../store/api/call.api";
import {
  onlineUsers,
  updatePresenceInState,
} from "../store/features/authSlice";
import {
  setNewMessage,
  setTypingUser,
  setUnreadNotifications,
  updateChatUserPresence,
} from "../store/features/chatSlice";
import {
  TCallRecord,
  TMessage,
  TNotificationItem,
  TUser,
} from "../types";
import {
  playMessageSound,
  playNotificationSound,
  startRingtone,
  stopRingtone,
} from "../utils/soundEffects";

export type CallUIStatus =
  | "idle"
  | "calling"
  | "ringing"
  | "incoming"
  | "connecting"
  | "connected"
  | "reconnecting";

export interface ActiveCallSession {
  callId: string;
  callType: "audio" | "video";
  chatRoomId: string;
  direction: "outgoing" | "incoming";
  peerUser: TUser;
}

export type MessageSocketEvent =
  | { type: "message"; payload: TMessage }
  | { type: "message:sent"; payload: TMessage }
  | {
      type: "message:delivered";
      payload: {
        chatRoomId: string;
        messageIds: string[];
        deliveredTo: string;
        deliveredAt: string;
      };
    }
  | {
      type: "message:seen";
      payload: {
        chatRoomId: string;
        messageId?: string;
        messageIds?: string[];
        seenBy: string;
        readAt: string;
      };
    }
  | { type: "message:edited"; payload: TMessage }
  | {
      type: "message:deleted";
      payload: {
        id: string;
        chatRoom: string;
        isDeleted: boolean;
        content: string;
        mode: string;
      };
    }
  | {
      type: "message:reaction";
      payload: {
        messageId: string;
        chatRoom: string;
        reactions: TMessage["reactions"];
      };
    }
  | {
      type: "message:pinned";
      payload: {
        message: TMessage;
        chatRoom: string;
        isPinned: boolean;
      };
    };

type MessageEventListener = (event: MessageSocketEvent) => void;

interface SocketCallContextValue {
  socket: Socket | null;
  isConnected: boolean;
  subscribeMessageEvents: (listener: MessageEventListener) => () => void;
  // Call state & controls
  callStatus: CallUIStatus;
  activeCall: ActiveCallSession | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
  peerAudioEnabled: boolean;
  peerVideoEnabled: boolean;
  callDuration: number;
  availableCameras: MediaDeviceInfo[];
  startCall: (
    peerUser: TUser,
    callType: "audio" | "video",
    chatRoomId?: string,
  ) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: () => void;
  endCurrentCall: (reason?: string) => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<void>;
}

const SocketCallContext = createContext<SocketCallContextValue | null>(null);

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export const SocketCallProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const user = useSelector((state: RootState) => state.auth.user);
  const activeChatRoomId = useSelector(
    (state: RootState) => state.chat.userChat?.id,
  );
  const dispatch = useDispatch();
  const [msgApi, contextHolder] = antdMessage.useMessage();

  const { data: iceServersData } = useGetIceServersQuery(undefined, {
    skip: !user?.id,
  });

  const socketRef = useRef<Socket | null>(null);
  const [socketState, setSocketState] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const messageListenersRef = useRef<Set<MessageEventListener>>(new Set());
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  // Refs for latest user & activeChatRoomId inside socket callbacks
  const userRef = useRef(user);
  userRef.current = user;
  const activeRoomRef = useRef(activeChatRoomId);
  activeRoomRef.current = activeChatRoomId;

  // WebRTC state
  const [callStatus, setCallStatus] = useState<CallUIStatus>("idle");
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [peerAudioEnabled, setPeerAudioEnabled] = useState(true);
  const [peerVideoEnabled, setPeerVideoEnabled] = useState(true);
  const [callDuration, setCallDuration] = useState(0);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>(
    [],
  );

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const activeCallRef = useRef<ActiveCallSession | null>(null);
  activeCallRef.current = activeCall;
  const callStatusRef = useRef<CallUIStatus>("idle");
  callStatusRef.current = callStatus;
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentCameraIndexRef = useRef(0);

  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS);
  useEffect(() => {
    const servers = iceServersData?.data?.iceServers;
    if (Array.isArray(servers) && servers.length > 0) {
      iceServersRef.current = servers;
    }
  }, [iceServersData]);

  const subscribeMessageEvents = useCallback(
    (listener: MessageEventListener) => {
      messageListenersRef.current.add(listener);
      return () => {
        messageListenersRef.current.delete(listener);
      };
    },
    [],
  );

  const emitMessageEvent = useCallback((event: MessageSocketEvent) => {
    messageListenersRef.current.forEach((listener) => listener(event));
  }, []);

  const cleanupMediaAndPeer = useCallback(() => {
    stopRingtone();
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    pendingIceRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setActiveCall(null);
    setCallStatus("idle");
    setIsMuted(false);
    setIsCameraOff(false);
    setPeerAudioEnabled(true);
    setPeerVideoEnabled(true);
    setCallDuration(0);
  }, []);

  const startDurationTimer = useCallback(() => {
    if (durationTimerRef.current) return;
    setCallDuration(0);
    durationTimerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
  }, []);

  const requestUserMedia = useCallback(
    async (callType: "audio" | "video", deviceId?: string) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        throw new Error(
          "Media devices are unavailable in this browser or non-HTTPS context",
        );
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video:
            callType === "video"
              ? deviceId
                ? { deviceId: { exact: deviceId } }
                : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }
              : false,
        });

        const devices = await navigator.mediaDevices.enumerateDevices();
        setAvailableCameras(devices.filter((d) => d.kind === "videoinput"));

        return stream;
      } catch (err) {
        const domErr = err as { name?: string };
        if (
          domErr?.name === "NotAllowedError" ||
          domErr?.name === "PermissionDeniedError"
        ) {
          throw new Error(
            callType === "video"
              ? "Camera and microphone permissions were denied. Please allow access in your browser."
              : "Microphone permission was denied. Please allow access in your browser.",
          );
        }
        if (domErr?.name === "NotFoundError") {
          throw new Error(
            callType === "video"
              ? "No camera or microphone was found on this device."
              : "No microphone was found on this device.",
          );
        }
        throw err;
      }
    },
    [],
  );

  const createPeerConnection = useCallback(
    (callId: string, peerUserId: string, stream: MediaStream) => {
      if (pcRef.current) {
        pcRef.current.close();
      }

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current,
      });

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      const remote = new MediaStream();
      setRemoteStream(remote);

      pc.ontrack = (event) => {
        console.log("[WebRTC] Remote track received:", {
          kind: event.track?.kind,
          readyState: event.track?.readyState,
          streamCount: event.streams?.length || 0,
        });
        event.streams[0]?.getTracks().forEach((track) => {
          remote.addTrack(track);
        });
        if (!event.streams[0] && event.track) {
          remote.addTrack(event.track);
        }
        setRemoteStream(new MediaStream(remote.getTracks()));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit("call:ice-candidate", {
            callId,
            targetUserId: peerUserId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        console.log("WebRTC connection state:", pc.connectionState);
        if (pc.connectionState === "failed") {
          msgApi.error("WebRTC peer connection failed");
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        console.log("ICE connection state:", state);
        if (state === "connected" || state === "completed") {
          setCallStatus("connected");
          startDurationTimer();
        } else if (state === "disconnected") {
          setCallStatus("reconnecting");
          try {
            pc.restartIce();
          } catch {
            // ignore
          }
        } else if (state === "failed") {
          msgApi.error("Call connection lost due to network failure");
          if (socketRef.current && activeCallRef.current) {
            socketRef.current.emit("call:end", {
              callId: activeCallRef.current.callId,
              reason: "failed",
            });
          }
          cleanupMediaAndPeer();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanupMediaAndPeer, msgApi, startDurationTimer],
  );

  const flushPendingIceCandidates = useCallback(async (pc: RTCPeerConnection) => {
    const queued = [...pendingIceRef.current];
    pendingIceRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn("Failed adding queued ICE candidate", err);
      }
    }
  }, []);

  const startCall = useCallback(
    async (
      peerUser: TUser,
      callType: "audio" | "video",
      chatRoomId?: string,
    ) => {
      if (callStatusRef.current !== "idle") {
        msgApi.warning("You are already in a call");
        return;
      }

      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        msgApi.error("Real-time connection is offline. Please wait.");
        return;
      }

      try {
        const stream = await requestUserMedia(callType);
        localStreamRef.current = stream;
        setLocalStream(stream);
        setCallStatus("calling");
        setIsMuted(false);
        setIsCameraOff(callType === "audio");
        setPeerAudioEnabled(true);
        setPeerVideoEnabled(callType === "video");

        socket.emit(
          "call:initiate",
          {
            calleeId: peerUser.id,
            chatRoomId,
            callType,
          },
          (res: {
            success: boolean;
            data?: { call: TCallRecord; calleeOffline?: boolean };
            error?: string;
          }) => {
            if (!res?.success || !res.data?.call) {
              msgApi.error(res?.error || "Could not place call");
              cleanupMediaAndPeer();
              return;
            }

            if (res.data.calleeOffline) {
              msgApi.info(`${peerUser.name} is offline. Missed call recorded.`);
              dispatch(baseApi.util.invalidateTags(["calls", "chatroom"]));
              cleanupMediaAndPeer();
              return;
            }

            setActiveCall({
              callId: res.data.call.id,
              callType,
              chatRoomId: res.data.call.chatRoomId,
              direction: "outgoing",
              peerUser,
            });
            setCallStatus("ringing");
            startRingtone("outgoing");
          },
        );
      } catch (err) {
        msgApi.error(
          err instanceof Error ? err.message : "Failed to start call",
        );
        cleanupMediaAndPeer();
      }
    },
    [cleanupMediaAndPeer, dispatch, msgApi, requestUserMedia],
  );

  const acceptIncomingCall = useCallback(async () => {
    const current = activeCallRef.current;
    const socket = socketRef.current;
    if (!current || !socket) return;

    try {
      stopRingtone();
      const stream = await requestUserMedia(current.callType);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsMuted(false);
      setIsCameraOff(current.callType === "audio");
      setCallStatus("connecting");

      createPeerConnection(current.callId, current.peerUser.id, stream);

      socket.emit(
        "call:accept",
        { callId: current.callId },
        (res: { success: boolean; error?: string }) => {
          if (!res?.success) {
            msgApi.error(res?.error || "Call is no longer available");
            cleanupMediaAndPeer();
          }
        },
      );
    } catch (err) {
      msgApi.error(
        err instanceof Error ? err.message : "Could not access microphone/camera",
      );
      socket.emit("call:reject", {
        callId: current.callId,
        reason: "media_permission_denied",
      });
      cleanupMediaAndPeer();
    }
  }, [cleanupMediaAndPeer, createPeerConnection, msgApi, requestUserMedia]);

  const rejectIncomingCall = useCallback(() => {
    const current = activeCallRef.current;
    const socket = socketRef.current;
    if (current && socket) {
      socket.emit("call:reject", {
        callId: current.callId,
        reason: "declined",
      });
    }
    dispatch(baseApi.util.invalidateTags(["calls"]));
    cleanupMediaAndPeer();
  }, [cleanupMediaAndPeer, dispatch]);

  const endCurrentCall = useCallback(
    (reason = "hangup") => {
      const current = activeCallRef.current;
      const socket = socketRef.current;
      if (current && socket) {
        socket.emit("call:end", { callId: current.callId, reason });
      }
      dispatch(baseApi.util.invalidateTags(["calls", "chatroom"]));
      cleanupMediaAndPeer();
    },
    [cleanupMediaAndPeer, dispatch],
  );

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);

    if (socketRef.current && activeCallRef.current) {
      socketRef.current.emit("call:media-state", {
        callId: activeCallRef.current.callId,
        audioEnabled: !nextMuted,
        videoEnabled: !isCameraOff,
      });
    }
  }, [isCameraOff, isMuted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !isCameraOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);

    if (socketRef.current && activeCallRef.current) {
      socketRef.current.emit("call:media-state", {
        callId: activeCallRef.current.callId,
        audioEnabled: !isMuted,
        videoEnabled: !nextOff,
      });
    }
  }, [isCameraOff, isMuted]);

  const switchCamera = useCallback(async () => {
    if (availableCameras.length < 2 || !localStreamRef.current || !pcRef.current) {
      msgApi.info("Only one camera device is available");
      return;
    }

    try {
      const nextIndex =
        (currentCameraIndexRef.current + 1) % availableCameras.length;
      currentCameraIndexRef.current = nextIndex;
      const targetDevice = availableCameras[nextIndex];

      const newVideoStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: targetDevice.deviceId } },
      });
      const newVideoTrack = newVideoStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      const oldVideoTrack = localStreamRef.current.getVideoTracks()[0];
      const sender = pcRef.current
        .getSenders()
        .find((s) => s.track?.kind === "video");

      if (sender) {
        await sender.replaceTrack(newVideoTrack);
      }

      if (oldVideoTrack) {
        localStreamRef.current.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }
      localStreamRef.current.addTrack(newVideoTrack);
      newVideoTrack.enabled = !isCameraOff;
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
    } catch (err) {
      console.error("switchCamera failed:", err);
      msgApi.error("Failed to switch camera");
    }
  }, [availableCameras, isCameraOff, msgApi]);

  // Main Socket.IO initialization (single connection for entire /chat session)
  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;

    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken")
        : null;

    const socketUrl =
      process.env.NEXT_PUBLIC_SOCKET_URL || getApiBaseUrl();
    const transports = (
      process.env.NEXT_PUBLIC_SOCKET_TRANSPORTS || "websocket"
    )
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const socket = io(socketUrl, {
      path: "/socket.io/",
      auth: { token },
      withCredentials: true,
      transports,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    socketRef.current = socket;
    setSocketState(socket);

    socket.on("connect", () => {
      console.log("[Socket.IO] Connected:", socket.id);
      setIsConnected(true);
    });

    socket.on("connect_error", (error: Error & { description?: unknown; context?: unknown }) => {
      console.error("[Socket.IO] Connection failed:", {
        message: error.message,
        description: error.description,
        context: error.context,
      });
      setIsConnected(false);
    });

    socket.on("disconnect", (reason) => {
      console.warn("[Socket.IO] Disconnected:", reason);
      setIsConnected(false);
    });

    socket.io.on("reconnect_attempt", (attempt) => {
      console.log("[Socket.IO] Reconnect attempt:", attempt);
      if (typeof window !== "undefined") {
        const latestToken = localStorage.getItem("accessToken");
        socket.auth = { token: latestToken };
      }
    });

    socket.io.on("reconnect", () => {
      console.log("[Socket.IO] Reconnected successfully");
      dispatch(
        baseApi.util.invalidateTags([
          "chatroom",
          "friends",
          "notifications",
          "calls",
        ]),
      );
    });

    socket.on("getOnlineUsers", (data: { users: TUser[] }) => {
      dispatch(onlineUsers(data?.users || []));
    });

    socket.on(
      "presence:update",
      (data: {
        userId: string;
        isOnline?: boolean;
        status?: TUser["status"];
        availability?: TUser["availability"];
        lastSeen?: string;
        avatar?: string;
        name?: string;
        customStatus?: string;
      }) => {
        dispatch(updatePresenceInState(data));
        dispatch(updateChatUserPresence(data));
        dispatch(baseApi.util.invalidateTags(["friends", "chatroom"]));
      },
    );

    socket.on("message", (data: TMessage) => {
      dispatch(setNewMessage(`${data.id || Date.now()}:${data.content}`));
      dispatch(baseApi.util.invalidateTags(["chatroom"]));
      emitMessageEvent({ type: "message", payload: data });
    });

    socket.on("message:sent", (data: TMessage) => {
      dispatch(setNewMessage(`${data.id || Date.now()}:sent`));
      dispatch(baseApi.util.invalidateTags(["chatroom"]));
      emitMessageEvent({ type: "message:sent", payload: data });
    });

    socket.on(
      "message:delivered",
      (data: {
        chatRoomId: string;
        messageIds: string[];
        deliveredTo: string;
        deliveredAt: string;
      }) => {
        emitMessageEvent({ type: "message:delivered", payload: data });
      },
    );

    socket.on(
      "message:seen",
      (data: {
        chatRoomId: string;
        messageId?: string;
        messageIds?: string[];
        seenBy: string;
        readAt: string;
      }) => {
        dispatch(baseApi.util.invalidateTags(["chatroom"]));
        emitMessageEvent({ type: "message:seen", payload: data });
      },
    );

    socket.on("message:edited", (data: TMessage) => {
      dispatch(baseApi.util.invalidateTags(["chatroom"]));
      emitMessageEvent({ type: "message:edited", payload: data });
    });

    socket.on(
      "message:deleted",
      (data: {
        id: string;
        chatRoom: string;
        isDeleted: boolean;
        content: string;
        mode: string;
      }) => {
        dispatch(baseApi.util.invalidateTags(["chatroom"]));
        emitMessageEvent({ type: "message:deleted", payload: data });
      },
    );

    socket.on(
      "message:reaction",
      (data: {
        messageId: string;
        chatRoom: string;
        reactions: TMessage["reactions"];
      }) => {
        emitMessageEvent({ type: "message:reaction", payload: data });
      },
    );

    socket.on(
      "message:pinned",
      (data: { message: TMessage; chatRoom: string; isPinned: boolean }) => {
        emitMessageEvent({ type: "message:pinned", payload: data });
      },
    );

    socket.on("chatroom:updated", () => {
      dispatch(baseApi.util.invalidateTags(["chatroom"]));
    });

    socket.on(
      "typing:start",
      (data: { chatRoomId: string; userId: string }) => {
        dispatch(
          setTypingUser({
            chatRoomId: data.chatRoomId,
            userId: data.userId,
            isTyping: true,
          }),
        );
        const key = `${data.chatRoomId}:${data.userId}`;
        const existingTimer = typingTimersRef.current.get(key);
        if (existingTimer) clearTimeout(existingTimer);
        typingTimersRef.current.set(
          key,
          setTimeout(() => {
            dispatch(
              setTypingUser({
                chatRoomId: data.chatRoomId,
                userId: data.userId,
                isTyping: false,
              }),
            );
            typingTimersRef.current.delete(key);
          }, 4000),
        );
      },
    );

    socket.on(
      "typing:stop",
      (data: { chatRoomId: string; userId: string }) => {
        const key = `${data.chatRoomId}:${data.userId}`;
        const existingTimer = typingTimersRef.current.get(key);
        if (existingTimer) {
          clearTimeout(existingTimer);
          typingTimersRef.current.delete(key);
        }
        dispatch(
          setTypingUser({
            chatRoomId: data.chatRoomId,
            userId: data.userId,
            isTyping: false,
          }),
        );
      },
    );

    socket.on("friend:update", () => {
      dispatch(
        baseApi.util.invalidateTags(["friends", "friendRequests", "user"]),
      );
    });

    socket.on(
      "notification:new",
      (data: TNotificationItem & { unreadCount?: number }) => {
        if (typeof data.unreadCount === "number") {
          dispatch(setUnreadNotifications(data.unreadCount));
        }
        dispatch(baseApi.util.invalidateTags(["notifications"]));

        const prefs = userRef.current?.notificationPreferences;
        const soundEnabled = prefs?.soundEnabled ?? true;
        const browserEnabled = prefs?.browserNotifications ?? true;
        const previewEnabled = prefs?.messagePreview ?? true;

        const isViewingSameRoom =
          data.type === "message" &&
          data.chatRoomId &&
          data.chatRoomId === activeRoomRef.current &&
          typeof document !== "undefined" &&
          !document.hidden;

        if (!isViewingSameRoom) {
          if (soundEnabled) {
            if (data.type === "message") {
              playMessageSound();
            } else {
              playNotificationSound();
            }
          }

          if (
            browserEnabled &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            (document.hidden || data.chatRoomId !== activeRoomRef.current)
          ) {
            try {
              new Notification(data.title, {
                body: previewEnabled
                  ? data.body
                  : "You have a new notification",
              });
            } catch {
              // ignore notification error
            }
          }
        }
      },
    );

    // WebRTC Signaling Events
    socket.on(
      "call:incoming",
      (data: { call: TCallRecord; caller: TUser }) => {
        if (callStatusRef.current !== "idle") {
          socket.emit("call:reject", {
            callId: data.call.id,
            reason: "busy",
          });
          return;
        }

        setActiveCall({
          callId: data.call.id,
          callType: data.call.callType,
          chatRoomId: data.call.chatRoomId,
          direction: "incoming",
          peerUser: data.caller,
        });
        setPeerAudioEnabled(true);
        setPeerVideoEnabled(data.call.callType === "video");
        setCallStatus("incoming");

        const soundEnabled =
          userRef.current?.notificationPreferences?.soundEnabled ?? true;
        if (soundEnabled) {
          startRingtone("incoming");
        }

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted" &&
          document.hidden
        ) {
          try {
            new Notification(
              `Incoming ${data.call.callType} call`,
              { body: `${data.caller.name} is calling you` },
            );
          } catch {
            // ignore
          }
        }
      },
    );

    socket.on("call:accepted", async (data: { call: TCallRecord }) => {
      const current = activeCallRef.current;
      if (!current || current.callId !== data.call.id) return;

      stopRingtone();
      setCallStatus("connecting");

      // Caller initiates SDP Offer
      if (current.direction === "outgoing" && localStreamRef.current) {
        try {
          const pc = createPeerConnection(
            current.callId,
            current.peerUser.id,
            localStreamRef.current,
          );
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("call:offer", {
            callId: current.callId,
            targetUserId: current.peerUser.id,
            sdp: offer,
          });
        } catch (err) {
          console.error("Failed creating WebRTC offer:", err);
          msgApi.error("Failed to establish media connection");
          socket.emit("call:end", { callId: current.callId, reason: "failed" });
          cleanupMediaAndPeer();
        }
      }
    });

    socket.on(
      "call:offer",
      async (data: {
        callId: string;
        fromUserId: string;
        sdp: RTCSessionDescriptionInit;
      }) => {
        const current = activeCallRef.current;
        if (!current || current.callId !== data.callId) return;

        try {
          let pc = pcRef.current;
          if (!pc && localStreamRef.current) {
            pc = createPeerConnection(
              current.callId,
              current.peerUser.id,
              localStreamRef.current,
            );
          }
          if (!pc) return;

          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          await flushPendingIceCandidates(pc);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("call:answer", {
            callId: current.callId,
            targetUserId: data.fromUserId,
            sdp: answer,
          });
        } catch (err) {
          console.error("Error handling call offer:", err);
        }
      },
    );

    socket.on(
      "call:answer",
      async (data: {
        callId: string;
        fromUserId: string;
        sdp: RTCSessionDescriptionInit;
      }) => {
        const pc = pcRef.current;
        const current = activeCallRef.current;
        if (!pc || !current || current.callId !== data.callId) return;

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          await flushPendingIceCandidates(pc);
        } catch (err) {
          console.error("Error handling call answer:", err);
        }
      },
    );

    socket.on(
      "call:ice-candidate",
      async (data: {
        callId: string;
        candidate: RTCIceCandidateInit;
      }) => {
        const current = activeCallRef.current;
        if (!current || current.callId !== data.callId) return;

        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          } catch (err) {
            console.warn("Error adding ICE candidate:", err);
          }
        } else {
          pendingIceRef.current.push(data.candidate);
        }
      },
    );

    socket.on(
      "call:media-state",
      (data: {
        callId: string;
        audioEnabled: boolean;
        videoEnabled: boolean;
      }) => {
        if (activeCallRef.current?.callId !== data.callId) return;
        setPeerAudioEnabled(data.audioEnabled);
        setPeerVideoEnabled(data.videoEnabled);
      },
    );

    socket.on(
      "call:rejected",
      (data: { call: TCallRecord; reason?: string }) => {
        if (activeCallRef.current?.callId === data.call.id) {
          msgApi.info(
            data.reason === "busy"
              ? "User is busy on another call"
              : "Call was declined",
          );
          cleanupMediaAndPeer();
        }
        dispatch(baseApi.util.invalidateTags(["calls", "chatroom"]));
      },
    );

    socket.on("call:ended", (data: { call: TCallRecord; reason?: string }) => {
      if (activeCallRef.current?.callId === data.call.id) {
        if (data.reason === "no_answer") {
          msgApi.info("No answer");
        } else if (data.reason === "disconnected") {
          msgApi.info("Peer disconnected");
        }
        cleanupMediaAndPeer();
      }
      dispatch(baseApi.util.invalidateTags(["calls", "chatroom"]));
    });

    const timers = typingTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      cleanupMediaAndPeer();
      socket.io.off("reconnect_attempt");
      socket.io.off("reconnect");
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      setSocketState(null);
      setIsConnected(false);
    };
  }, [
    user?.id,
    dispatch,
    emitMessageEvent,
    cleanupMediaAndPeer,
    createPeerConnection,
    flushPendingIceCandidates,
    msgApi,
  ]);

  return (
    <SocketCallContext.Provider
      value={{
        socket: socketState,
        isConnected,
        subscribeMessageEvents,
        callStatus,
        activeCall,
        localStream,
        remoteStream,
        isMuted,
        isCameraOff,
        peerAudioEnabled,
        peerVideoEnabled,
        callDuration,
        availableCameras,
        startCall,
        acceptIncomingCall,
        rejectIncomingCall,
        endCurrentCall,
        toggleMute,
        toggleCamera,
        switchCamera,
      }}
    >
      {contextHolder}
      {children}
    </SocketCallContext.Provider>
  );
};

export const useSocketCall = () => {
  const ctx = useContext(SocketCallContext);
  if (!ctx) {
    throw new Error("useSocketCall must be used inside SocketCallProvider");
  }
  return ctx;
};
