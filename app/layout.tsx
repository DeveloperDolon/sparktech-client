import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Poppins } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: "300",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ChatFlow - Real-time Messaging",
    template: "%s | ChatFlow",
  },
  description:
    "ChatFlow is a fast, secure real-time chat app for instant messages, friends, notifications, and voice calls.",
  keywords: [
    "ChatFlow",
    "chat app",
    "real-time messaging",
    "instant messaging",
    "voice calls",
  ],
  authors: [{ name: "ChatFlow" }],
  creator: "ChatFlow",
  applicationName: "ChatFlow",
  category: "communication",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "ChatFlow",
    title: "ChatFlow - Real-time Messaging",
    description:
      "Connect with friends through fast, secure real-time messages and voice calls.",
    images: [
      {
        url: "/logo.png",
        width: 36,
        height: 36,
        alt: "ChatFlow",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "ChatFlow - Real-time Messaging",
    description:
      "Connect with friends through fast, secure real-time messages and voice calls.",
    images: ["/logo.png"],
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/logo.png",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#6D42D8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
