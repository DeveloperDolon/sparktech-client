"use client";

import { useEffect, useState } from "react";
import { Image, Spin } from "antd";
import { getApiBaseUrl } from "@/app/store/api/fetchBaseQuery";

const blobUrlCache = new Map<string, string>();

interface AuthorizedImageProps {
  url: string;
  alt: string;
  width?: number | string;
  height?: number | string;
  className?: string;
}

export default function AuthorizedImage({
  url,
  alt,
  width = 220,
  height,
  className = "",
}: AuthorizedImageProps) {
  const [src, setSrc] = useState<string | null>(() => blobUrlCache.get(url) || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (blobUrlCache.has(url)) {
      setSrc(blobUrlCache.get(url)!);
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("accessToken")
            : null;
        const base = getApiBaseUrl().replace(/\/$/, "");
        const fullUrl = url.startsWith("http")
          ? url
          : `${base}${url.startsWith("/") ? url : `/${url}`}`;

        const res = await fetch(fullUrl, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error("Failed to load image");
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        blobUrlCache.set(url, objectUrl);
        if (!cancelled) {
          setSrc(objectUrl);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (failed) {
    return (
      <div className="px-3 py-2 bg-gray-100 rounded-lg text-xs text-gray-500">
        Image unavailable ({alt})
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className="flex items-center justify-center bg-gray-100 rounded-lg"
        style={{ width: typeof width === "number" ? width : 180, height: 120 }}
      >
        <Spin size="small" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={`rounded-xl object-cover ${className}`}
    />
  );
}
