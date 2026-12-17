import {
  TAvailabilityStatus,
  TLoginUser,
  TNotificationPreferences,
  TSignUpUser,
} from "@/app/types";
import { baseApi } from "./baseApi";

const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    signup: builder.mutation({
      query: (payload: TSignUpUser) => ({
        url: "/user/register",
        method: "POST",
        body: payload,
      }),
    }),
    login: builder.mutation({
      query: (payload: TLoginUser) => ({
        url: "/user/login",
        method: "POST",
        body: payload,
      }),
      invalidatesTags: ["user", "chatroom", "friends", "notifications"],
    }),
    logoutUser: builder.mutation<unknown, void>({
      query: () => ({
        url: "/user/logout",
        method: "POST",
      }),
    }),
    me: builder.query({
      query: () => ({
        url: "/user/me",
        method: "GET",
      }),
      providesTags: ["user"],
    }),
    updateProfile: builder.mutation({
      query: (payload: {
        name?: string;
        username?: string;
        bio?: string;
        customStatus?: string;
        availability?: TAvailabilityStatus;
      }) => ({
        url: "/user/profile",
        method: "PATCH",
        body: payload,
      }),
      invalidatesTags: ["user"],
    }),
    uploadAvatar: builder.mutation({
      query: (formData: FormData) => ({
        url: "/user/avatar",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["user"],
    }),
    changePassword: builder.mutation({
      query: (payload: { currentPassword: string; newPassword: string }) => ({
        url: "/user/password",
        method: "PATCH",
        body: payload,
      }),
    }),
    updatePreferences: builder.mutation({
      query: (payload: Partial<TNotificationPreferences>) => ({
        url: "/user/preferences",
        method: "PATCH",
        body: payload,
      }),
      invalidatesTags: ["user"],
    }),
    forgotPassword: builder.mutation({
      query: (payload: { email: string }) => ({
        url: "/user/forgot-password",
        method: "POST",
        body: payload,
      }),
    }),
    verifyOtp: builder.mutation({
      query: (payload: { email: string; otp: string }) => ({
        url: "/user/verify-otp",
        method: "POST",
        body: payload,
      }),
    }),
    resetPassword: builder.mutation({
      query: (payload: {
        email: string;
        resetToken: string;
        newPassword: string;
      }) => ({
        url: "/user/reset-password",
        method: "POST",
        body: payload,
      }),
    }),
    searchUsers: builder.query({
      query: (q: string) => ({
        url: `/user/search?q=${encodeURIComponent(q)}`,
        method: "GET",
      }),
      providesTags: ["friends", "friendRequests"],
    }),
    onlineUsers: builder.query({
      query: () => ({
        url: "/user/online-users",
        method: "GET",
      }),
    }),
  }),
});

export const {
  useSignupMutation,
  useLoginMutation,
  useLogoutUserMutation,
  useMeQuery,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
  useChangePasswordMutation,
  useUpdatePreferencesMutation,
  useForgotPasswordMutation,
  useVerifyOtpMutation,
  useResetPasswordMutation,
  useSearchUsersQuery,
  useLazySearchUsersQuery,
  useOnlineUsersQuery,
} = authApi;
