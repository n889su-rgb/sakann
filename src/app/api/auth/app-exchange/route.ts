import { NextResponse } from "next/server";
import { verifyToken, COOKIE_NAME } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const { token } = await request.json();
    if (!token || typeof token !== "string") {
      return NextResponse.json({ success: false, error: "Invalid token" }, { status: 400 });
    }

    const payload = await verifyToken(token);
    if (!payload?.userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    const isHttps = process.env.NODE_ENV === "production" || request.headers.get("x-forwarded-proto") === "https";

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("App Exchange Error:", error);
    return NextResponse.json({ success: false, error: "Failed to exchange session" }, { status: 500 });
  }
}
