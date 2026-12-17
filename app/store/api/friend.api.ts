import { baseApi } from "./baseApi";

const friendApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFriends: builder.query({
      query: () => ({
        url: "/friends",
        method: "GET",
      }),
      providesTags: ["friends"],
    }),
    getFriendRequests: builder.query({
      query: () => ({
        url: "/friends/requests",
        method: "GET",
      }),
      providesTags: ["friendRequests"],
    }),
    sendFriendRequest: builder.mutation({
      query: (receiverId: string) => ({
        url: "/friends/request",
        method: "POST",
        body: { receiverId },
      }),
      invalidatesTags: ["friendRequests", "friends", "user"],
    }),
    acceptFriendRequest: builder.mutation({
      query: (requestId: string) => ({
        url: `/friends/request/${requestId}/accept`,
        method: "POST",
      }),
      invalidatesTags: ["friendRequests", "friends", "user"],
    }),
    rejectFriendRequest: builder.mutation({
      query: (requestId: string) => ({
        url: `/friends/request/${requestId}/reject`,
        method: "POST",
      }),
      invalidatesTags: ["friendRequests", "user"],
    }),
    cancelFriendRequest: builder.mutation({
      query: (requestId: string) => ({
        url: `/friends/request/${requestId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["friendRequests", "user"],
    }),
    removeFriend: builder.mutation({
      query: (friendId: string) => ({
        url: `/friends/${friendId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["friends", "user"],
    }),
  }),
});

export const {
  useGetFriendsQuery,
  useGetFriendRequestsQuery,
  useSendFriendRequestMutation,
  useAcceptFriendRequestMutation,
  useRejectFriendRequestMutation,
  useCancelFriendRequestMutation,
  useRemoveFriendMutation,
} = friendApi;
