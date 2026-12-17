"use client";

import { Input } from "antd";
import { useMemo, useState } from "react";

const EMOJI_CATEGORIES: Record<string, { label: string; emojis: string[] }> = {
  frequent: {
    label: "Smileys & Reactions",
    emojis: [
      "😀", "😃", "😄", "😁", "😅", "😂", "🤣", "😊", "😇", "🙂",
      "😉", "😍", "🥰", "😘", "😋", "😛", "😜", "🤪", "🤨", "🧐",
      "🤓", "😎", "🥳", "🤩", "😏", "😒", "😞", "😔", "😟", "😕",
      "🙁", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠",
      "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "🤗",
      "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑", "😬", "🙄", "😴",
    ],
  },
  gestures: {
    label: "Gestures & Hearts",
    emojis: [
      "👍", "👎", "👏", "🙌", "👐", "🤝", "🙏", "✌️", "🤞", "🤟",
      "🤘", "👌", "🤌", "🤏", "👈", "👉", "👆", "👇", "☝️", "✋",
      "👋", "💪", "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍",
      "💔", "❤️‍🔥", "💕", "💖", "💯", "🔥", "✨", "⭐", "🎉", "🎊",
    ],
  },
  objects: {
    label: "Objects & Symbols",
    emojis: [
      "📱", "💻", "📷", "🎥", "📞", "🎧", "🎤", "🎵", "🎶", "📎",
      "📄", "📁", "📅", "⏰", "🔔", "🔒", "🔑", "💡", "🚀", "⚡",
      "☕", "🍕", "🍔", "🎂", "🍻", "🥂", "🏆", "🎯", "✅", "❌",
      "⚠️", "❓", "❗", "💬", "👀", "🌟", "🌈", "☀️", "🌙", "❄️",
    ],
  },
};

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥"];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

export default function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const [activeCat, setActiveCat] = useState<string>("frequent");
  const [search, setSearch] = useState("");

  const displayedEmojis = useMemo(() => {
    if (!search.trim()) {
      return EMOJI_CATEGORIES[activeCat]?.emojis || [];
    }
    return Object.values(EMOJI_CATEGORIES).flatMap((c) => c.emojis);
  }, [activeCat, search]);

  return (
    <div className="w-[290px] bg-white rounded-xl p-2">
      <Input
        size="small"
        placeholder="Filter emojis..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        allowClear
        className="mb-2"
      />
      {!search.trim() && (
        <div className="flex gap-1 mb-2 border-b border-gray-100 pb-1.5">
          {Object.entries(EMOJI_CATEGORIES).map(([key, cat]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCat(key)}
              className={`text-xs px-2 py-1 rounded-md cursor-pointer transition-colors ${
                activeCat === key
                  ? "bg-[#6D42D8]/10 text-[#6D42D8] font-semibold"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              {cat.label.split(" ")[0]}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-8 gap-1 max-h-[190px] overflow-y-auto">
        {displayedEmojis.map((emoji, idx) => (
          <button
            key={`${emoji}-${idx}`}
            type="button"
            onClick={() => onSelect(emoji)}
            className="text-xl h-8 w-8 flex items-center justify-center rounded-md hover:bg-gray-100 cursor-pointer transition-transform hover:scale-110"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
