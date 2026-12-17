import { baseApi } from "./baseApi";

const callApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getIceServers: builder.query({
      query: () => ({
        url: "/calls/ice-servers",
        method: "GET",
      }),
    }),
    getCallHistory: builder.query({
      query: ({ page = 1, limit = 30 }: { page?: number; limit?: number } = {}) => ({
        url: `/calls/history?page=${page}&limit=${limit}`,
        method: "GET",
      }),
      providesTags: ["calls"],
    }),
    getRoomCallHistory: builder.query({
      query: (chatRoomId: string) => ({
        url: `/calls/room/${chatRoomId}`,
        method: "GET",
      }),
      providesTags: ["calls"],
    }),
  }),
});

export const {
  useGetIceServersQuery,
  useGetCallHistoryQuery,
  useGetRoomCallHistoryQuery,
} = callApi;
