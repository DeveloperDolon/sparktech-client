"use client";

import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import ChatList from "./ChatList";
import ChatBox from "./ChatBox";
import MediaBox from "./MediaBox";
import FriendsPanel from "./_components/FriendsPanel";
import CallHistoryPanel from "./_components/CallHistoryPanel";
import NotificationsPanel from "./_components/NotificationsPanel";

const ChatPage = () => {
  const activeTab = useSelector((state: RootState) => state.chat.activeTab);
  const mobileView = useSelector((state: RootState) => state.chat.mobileView);

  if (activeTab === "friends") {
    return <FriendsPanel />;
  }

  if (activeTab === "calls") {
    return <CallHistoryPanel />;
  }

  if (activeTab === "notifications") {
    return <NotificationsPanel />;
  }

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Sidebar / Chat List */}
      <div
        id="chat_list"
        className={`h-full w-full lg:w-[330px] xl:w-[350px] flex-shrink-0 ${
          mobileView === "list" ? "block" : "hidden lg:block"
        }`}
      >
        <ChatList />
      </div>

      {/* Main Conversation */}
      <div
        id="chat_box"
        className={`h-full flex-1 min-w-0 ${
          mobileView === "chat" ? "block" : "hidden lg:block"
        }`}
      >
        <ChatBox />
      </div>

      {/* Shared Media / Files / Links Panel */}
      <div className="hidden xl:block w-[290px] 2xl:w-[330px] flex-shrink-0 h-full">
        <MediaBox height="100%" />
      </div>
    </div>
  );
};

export default ChatPage;
