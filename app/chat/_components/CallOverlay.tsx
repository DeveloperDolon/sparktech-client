"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Tooltip } from "antd";
import {
  AudioMutedOutlined,
  AudioOutlined,
  CompressOutlined,
  ExpandOutlined,
  PhoneOutlined,
  PictureOutlined,
  RetweetOutlined,
  VideoCameraAddOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { useSocketCall } from "@/app/_contexts/SocketCallContext";
import { formatCallDuration } from "@/app/utils/formatTo12HourTime";
import UserAvatar from "./UserAvatar";

export default function CallOverlay() {
  const {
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
    acceptIncomingCall,
    rejectIncomingCall,
    endCurrentCall,
    toggleMute,
    toggleCamera,
    switchCamera,
  } = useSocketCall();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callStatus, isCameraOff]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callStatus, peerVideoEnabled]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  if (callStatus === "idle" || !activeCall) return null;

  const isVideoCall = activeCall.callType === "video";

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen errors
    }
  };

  const handlePictureInPicture = async () => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await videoEl.requestPictureInPicture();
      }
    } catch {
      // ignore PiP errors
    }
  };

  const statusText = (() => {
    if (callStatus === "calling") return "Calling...";
    if (callStatus === "ringing") return "Ringing...";
    if (callStatus === "incoming")
      return isVideoCall ? "Incoming Video Call" : "Incoming Audio Call";
    if (callStatus === "connecting") return "Connecting...";
    if (callStatus === "reconnecting") return "Reconnecting...";
    if (callStatus === "connected") return formatCallDuration(callDuration);
    return "";
  })();

  // Incoming Call Modal
  if (callStatus === "incoming") {
    return (
      <div className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-gradient-to-b from-[#1e1b2e] to-[#13111c] text-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl border border-white/10">
          <div className="relative inline-flex items-center justify-center mb-5">
            <span className="absolute w-28 h-28 rounded-full bg-[#6D42D8]/30 animate-ping" />
            <UserAvatar user={activeCall.peerUser} size={88} showStatus={false} />
          </div>

          <h3 className="text-2xl font-semibold">{activeCall.peerUser.name}</h3>
          <p className="text-sm text-purple-300 mt-1 flex items-center justify-center gap-2">
            {isVideoCall ? <VideoCameraOutlined /> : <PhoneOutlined />}
            {statusText}
          </p>

          <div className="flex items-center justify-center gap-8 mt-8">
            <div className="flex flex-col items-center gap-2">
              <Button
                shape="circle"
                size="large"
                danger
                type="primary"
                onClick={rejectIncomingCall}
                style={{ width: 60, height: 60, fontSize: 22 }}
                icon={<PhoneOutlined rotate={135} />}
              />
              <span className="text-xs text-gray-300">Decline</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <Button
                shape="circle"
                size="large"
                type="primary"
                onClick={acceptIncomingCall}
                style={{
                  width: 60,
                  height: 60,
                  fontSize: 22,
                  background: "#22c55e",
                  borderColor: "#22c55e",
                }}
                icon={isVideoCall ? <VideoCameraOutlined /> : <PhoneOutlined />}
              />
              <span className="text-xs text-gray-300">Accept</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[1000] h-[100dvh] w-screen bg-[#0f0e17] text-white overflow-hidden select-none"
    >
      {/* Hidden audio element ensures audio playback even when video is off */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Main Media Area (always constrained to viewport) */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        {isVideoCall ? (
          <>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`absolute inset-0 w-full h-full object-cover ${
                !remoteStream || !peerVideoEnabled || callStatus !== "connected"
                  ? "hidden"
                  : "block"
              }`}
            />

            {(!remoteStream || !peerVideoEnabled || callStatus !== "connected") && (
              <div className="relative z-10 flex flex-col items-center gap-4 px-4 text-center">
                <UserAvatar
                  user={activeCall.peerUser}
                  size={120}
                  showStatus={false}
                />
                <p className="text-lg font-medium">{activeCall.peerUser.name}</p>
                <p className="text-sm text-gray-400">
                  {callStatus === "connected" && !peerVideoEnabled
                    ? "Camera is turned off"
                    : statusText}
                </p>
              </div>
            )}

            {/* Local Preview PiP (positioned cleanly above bottom controls) */}
            <div className="absolute bottom-28 right-4 sm:right-6 z-20 w-28 h-40 sm:w-44 sm:h-60 rounded-2xl overflow-hidden bg-gray-900 border-2 border-white/25 shadow-2xl">
              {!isCameraOff && localStream ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-xs text-gray-400 gap-1">
                  <VideoCameraAddOutlined className="text-2xl" />
                  <span>Camera Off</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="relative z-10 flex flex-col items-center justify-center gap-5 px-4 text-center">
            <div className="relative flex items-center justify-center">
              {callStatus !== "connected" && (
                <span className="absolute w-36 h-36 rounded-full bg-[#6D42D8]/30 animate-ping" />
              )}
              <UserAvatar
                user={activeCall.peerUser}
                size={128}
                showStatus={false}
              />
            </div>
            <div>
              <h2 className="text-2xl font-semibold">
                {activeCall.peerUser.name}
              </h2>
              <p className="text-purple-300 mt-1 text-base">{statusText}</p>
            </div>
          </div>
        )}
      </div>

      {/* Top Bar */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 sm:px-6 py-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <div className="flex items-center gap-3">
          <UserAvatar user={activeCall.peerUser} size={42} showStatus={false} />
          <div>
            <h4 className="font-semibold text-base leading-tight">
              {activeCall.peerUser.name}
            </h4>
            <div className="flex items-center gap-2 text-xs text-gray-300">
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  callStatus === "connected"
                    ? "bg-green-400"
                    : callStatus === "reconnecting"
                      ? "bg-amber-400 animate-pulse"
                      : "bg-purple-400 animate-pulse"
                }`}
              />
              <span>{statusText}</span>
              {!peerAudioEnabled && (
                <span className="bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full">
                  Muted
                </span>
              )}
            </div>
          </div>
        </div>

        {isVideoCall && (
          <div className="flex items-center gap-2">
            {availableCameras.length > 1 && (
              <Tooltip title="Switch camera">
                <Button
                  shape="circle"
                  ghost
                  onClick={switchCamera}
                  icon={<RetweetOutlined />}
                />
              </Tooltip>
            )}
            <Tooltip title="Picture-in-Picture">
              <Button
                shape="circle"
                ghost
                onClick={handlePictureInPicture}
                icon={<PictureOutlined />}
              />
            </Tooltip>
            <Tooltip title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}>
              <Button
                shape="circle"
                ghost
                onClick={handleToggleFullscreen}
                icon={isFullscreen ? <CompressOutlined /> : <ExpandOutlined />}
              />
            </Tooltip>
          </div>
        )}
      </div>

      {/* Bottom Controls (always pinned at bottom of viewport) */}
      <div className="absolute bottom-0 inset-x-0 z-30 flex items-center justify-center gap-5 sm:gap-7 py-5 pb-6 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
        <div className="flex flex-col items-center gap-1.5">
          <Tooltip title={isMuted ? "Unmute microphone" : "Mute microphone"}>
            <Button
              shape="circle"
              size="large"
              onClick={toggleMute}
              style={{
                width: 54,
                height: 54,
                fontSize: 22,
                background: isMuted ? "#ef4444" : "rgba(255,255,255,0.18)",
                borderColor: "transparent",
                color: "white",
              }}
              icon={isMuted ? <AudioMutedOutlined /> : <AudioOutlined />}
            />
          </Tooltip>
          <span className="text-[11px] text-gray-200">
            {isMuted ? "Unmute" : "Mute"}
          </span>
        </div>

        {isVideoCall && (
          <div className="flex flex-col items-center gap-1.5">
            <Tooltip title={isCameraOff ? "Turn camera on" : "Turn camera off"}>
              <Button
                shape="circle"
                size="large"
                onClick={toggleCamera}
                style={{
                  width: 54,
                  height: 54,
                  fontSize: 22,
                  background: isCameraOff ? "#ef4444" : "rgba(255,255,255,0.18)",
                  borderColor: "transparent",
                  color: "white",
                }}
                icon={<VideoCameraOutlined />}
              />
            </Tooltip>
            <span className="text-[11px] text-gray-200">
              {isCameraOff ? "Start Video" : "Stop Video"}
            </span>
          </div>
        )}

        {isVideoCall && availableCameras.length > 1 && (
          <div className="flex flex-col items-center gap-1.5">
            <Tooltip title="Switch camera">
              <Button
                shape="circle"
                size="large"
                onClick={switchCamera}
                style={{
                  width: 54,
                  height: 54,
                  fontSize: 22,
                  background: "rgba(255,255,255,0.18)",
                  borderColor: "transparent",
                  color: "white",
                }}
                icon={<RetweetOutlined />}
              />
            </Tooltip>
            <span className="text-[11px] text-gray-200">Flip</span>
          </div>
        )}

        <div className="flex flex-col items-center gap-1.5">
          <Tooltip title="End call">
            <Button
              shape="circle"
              size="large"
              danger
              type="primary"
              onClick={() => endCurrentCall("hangup")}
              style={{ width: 58, height: 58, fontSize: 22 }}
              icon={<PhoneOutlined rotate={135} />}
            />
          </Tooltip>
          <span className="text-[11px] text-gray-200">End</span>
        </div>
      </div>
    </div>
  );
}
