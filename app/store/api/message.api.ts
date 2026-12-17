import { TMessageAttachment } from "@/app/types";
import { baseApi } from "./baseApi";
import { getApiBaseUrl } from "./fetchBaseQuery";

const messageApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMessages: builder.query({
      query: ({
        chatRoomId,
        page = 1,
        limit = 30,
        before,
      }: {
        chatRoomId: string;
        page?: number;
        limit?: number;
        before?: string;
      }) => ({
        url: `/messages/${chatRoomId}?page=${page}&limit=${limit}${
          before ? `&before=${encodeURIComponent(before)}` : ""
        }`,
        method: "GET",
      }),
      providesTags: ["messages"],
    }),
    searchMessages: builder.query({
      query: ({ chatRoomId, q }: { chatRoomId: string; q: string }) => ({
        url: `/messages/${chatRoomId}/search?q=${encodeURIComponent(q)}`,
        method: "GET",
      }),
    }),
    sendMessageRest: builder.mutation({
      query: ({
        chatRoomId,
        ...body
      }: {
        chatRoomId: string;
        content?: string;
        receiverId?: string;
        attachmentIds?: string[];
        replyTo?: string | null;
      }) => ({
        url: `/messages/${chatRoomId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["chatroom", "messages"],
    }),
    markConversationRead: builder.mutation({
      query: (chatRoomId: string) => ({
        url: `/messages/${chatRoomId}/read`,
        method: "POST",
      }),
      invalidatesTags: ["chatroom"],
    }),
    editMessage: builder.mutation({
      query: ({ messageId, content }: { messageId: string; content: string }) => ({
        url: `/messages/${messageId}`,
        method: "PATCH",
        body: { content },
      }),
      invalidatesTags: ["chatroom"],
    }),
    deleteMessage: builder.mutation({
      query: ({
        messageId,
        mode = "everyone",
      }: {
        messageId: string;
        mode?: "everyone" | "me";
      }) => ({
        url: `/messages/${messageId}?mode=${mode}`,
        method: "DELETE",
      }),
      invalidatesTags: ["chatroom"],
    }),
    toggleReaction: builder.mutation({
      query: ({ messageId, emoji }: { messageId: string; emoji: string }) => ({
        url: `/messages/${messageId}/reaction`,
        method: "POST",
        body: { emoji },
      }),
    }),
    togglePinMessage: builder.mutation({
      query: (messageId: string) => ({
        url: `/messages/${messageId}/pin`,
        method: "POST",
      }),
    }),
  }),
});

export const uploadAttachmentsWithProgress = (
  files: File[],
  chatRoomId: string,
  onProgress?: (percent: number) => void,
): Promise<TMessageAttachment[]> => {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("chatRoomId", chatRoomId);
    files.forEach((file) => formData.append("files", file));

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${getApiBaseUrl()}/files/upload`);
    xhr.withCredentials = true;

    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken")
        : null;
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && res?.data) {
          resolve(res.data);
        } else {
          reject(new Error(res?.message || "Upload failed"));
        }
      } catch {
        reject(new Error("Upload failed"));
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading files"));
    xhr.send(formData);
  });
};

export const downloadAuthorizedFile = async (
  url: string,
  fileName: string,
) => {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const base = getApiBaseUrl().replace(/\/$/, "");
  const fullUrl = url.startsWith("http")
    ? url
    : `${base}${url.startsWith("/") ? url : `/${url}`}?download=true`;

  const response = await fetch(fullUrl, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    throw new Error("Failed to download file");
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
};

export const {
  useLazyGetMessagesQuery,
  useLazySearchMessagesQuery,
  useSendMessageRestMutation,
  useMarkConversationReadMutation,
  useEditMessageMutation,
  useDeleteMessageMutation,
  useToggleReactionMutation,
  useTogglePinMessageMutation,
} = messageApi;
