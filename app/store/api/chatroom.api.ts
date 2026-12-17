import { baseApi } from "./baseApi";

const chatroomApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createChatroom: builder.mutation({
      query: (payload: { userId: string }) => ({
        url: "/chatroom/create",
        method: "POST",
        body: payload,
      }),
      invalidatesTags: ["chatroom"],
    }),
    chatroomList: builder.query({
      query: (search?: string) => ({
        url: search
          ? `/chatroom/list?q=${encodeURIComponent(search)}`
          : "/chatroom/list",
        method: "GET",
      }),
      providesTags: ["chatroom"],
    }),
    getSingleChatroom: builder.query({
      query: (chatRoomId: string) => ({
        url: `/chatroom/${chatRoomId}`,
        method: "GET",
      }),
      providesTags: ["chatroom"],
    }),
    getChatroomMedia: builder.query({
      query: (chatRoomId: string) => ({
        url: `/chatroom/${chatRoomId}/media`,
        method: "GET",
      }),
      providesTags: ["messages"],
    }),
  }),
});

export const {
  useCreateChatroomMutation,
  useChatroomListQuery,
  useGetSingleChatroomQuery,
  useGetChatroomMediaQuery,
} = chatroomApi;
