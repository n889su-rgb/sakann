import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "يجب تسجيل الدخول" }, { status: 401 });
    }

    const { token, platform } = await request.json();
    if (!token || typeof token !== "string") {
      return NextResponse.json({ success: false, error: "Token is required" }, { status: 400 });
    }

    await prisma.deviceToken.upsert({
      where: { token },
      update: {
        userId: user.id,
        platform: platform || "android",
        updatedAt: new Date(),
      },
      create: {
        userId: user.id,
        token,
        platform: platform || "android",
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Register Token Error:", error);
    return NextResponse.json({ success: false, error: "فشل تسجيل رمز الإشعارات" }, { status: 500 });
  }
}
