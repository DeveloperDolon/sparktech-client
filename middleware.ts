import { NextRequest, NextResponse } from "next/server";

const protectedRoutes = ["/chat"];
const authRoutes = ["/login", "/signup"];

export default function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isProtected = protectedRoutes.some((r) => path.startsWith(r));
  const isAuthRoute = authRoutes.includes(path);

  const hasAuth =
    Boolean(req.cookies.get("auth_present")?.value) ||
    Boolean(req.cookies.get("accessToken")?.value);

  if (isProtected && !hasAuth) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  if (isAuthRoute && hasAuth) {
    return NextResponse.redirect(new URL("/chat", req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/chat/:path*", "/login", "/signup"],
};
