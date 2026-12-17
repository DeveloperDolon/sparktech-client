import {
  BaseQueryApi,
  FetchArgs,
  fetchBaseQuery,
} from "@reduxjs/toolkit/query";

export const getApiBaseUrl = () =>
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3005";

export const resolveMediaUrl = (url?: string | null) => {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("blob:")) {
    return url;
  }
  const base = getApiBaseUrl().replace(/\/$/, "");
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${base}${path}`;
};

const rawBaseQuery = fetchBaseQuery({
  baseUrl: getApiBaseUrl(),
  credentials: "include",
  prepareHeaders: (headers, { arg }) => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken")
        : null;

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const body = typeof arg === "object" && arg !== null && "body" in arg ? arg.body : undefined;
    if (!(body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    return headers;
  },
});

export const baseQueryWithAuth = async (
  args: string | FetchArgs,
  api: BaseQueryApi,
  extraOptions: object,
) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result?.error?.status === 401 || result?.error?.data === "Unauthorized") {
    const refreshResult = await rawBaseQuery(
      { url: "/user/refresh-token", method: "POST" },
      api,
      extraOptions,
    );

    const newAccessToken = (
      refreshResult?.data as { data?: { accessToken?: string } } | undefined
    )?.data?.accessToken;

    if (newAccessToken && typeof window !== "undefined") {
      localStorage.setItem("accessToken", newAccessToken);
      result = await rawBaseQuery(args, api, extraOptions);
    } else if (typeof window !== "undefined") {
      localStorage.removeItem("accessToken");
      document.cookie = "auth_present=; path=/; max-age=0";
      const currentPath = window.location.pathname;
      if (
        currentPath !== "/login" &&
        currentPath !== "/signup" &&
        currentPath !== "/forget-password" &&
        currentPath !== "/"
      ) {
        window.location.href = "/login";
      }
    }
  }

  return result;
};
