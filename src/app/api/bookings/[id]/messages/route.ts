import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { stripHtmlTags } from "@/lib/sanitize";
import { createAndSendNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    // Heartbeat: marks user as active inside the app/chat
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    }).catch(() => {});

    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      select: { id: true, tenantId: true, landlordId: true, status: true },
    });

    if (!booking) {
      return NextResponse.json({ success: false, error: "المحادثة غير موجودة" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    if (booking.tenantId !== user.id && booking.landlordId !== user.id && !isAdmin) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 403 });
    }

    await Promise.all([
      prisma.bookingMessage.updateMany({
        where: {
          bookingId: booking.id,
          senderId: { not: user.id },
          isRead: false,
        },
        data: { isRead: true },
      }),
      prisma.notification.updateMany({
        where: {
          userId: user.id,
          link: `/bookings/${booking.id}`,
          isRead: false,
        },
        data: { isRead: true },
      }),
    ]);

    const messages = await prisma.bookingMessage.findMany({
      where: { bookingId: booking.id },
      orderBy: { createdAt: "asc" },
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ success: true, messages, status: booking.status });
  } catch (error: any) {
    console.error("GET Messages Error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب الرسائل" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: {
        property: { select: { title: true } },
      },
    });

    if (!booking) {
      return NextResponse.json({ success: false, error: "طلب الحجز غير موجود" }, { status: 404 });
    }

    if (booking.tenantId !== user.id && booking.landlordId !== user.id) {
      return NextResponse.json({ success: false, error: "غير مصرح لك بإرسال رسائل هنا" }, { status: 403 });
    }

    if (booking.status === "REJECTED" || booking.status === "CANCELLED") {
      return NextResponse.json({ success: false, error: "تم إغلاق هذا الحجز ولا يمكن إرسال رسائل جديدة" }, { status: 400 });
    }

    const { content } = await request.json();
    const safeContent = stripHtmlTags(String(content || "").trim());
    if (!safeContent) {
      return NextResponse.json({ success: false, error: "لا يمكن إرسال رسالة فارغة" }, { status: 400 });
    }

    const message = await prisma.bookingMessage.create({
      data: {
        bookingId: booking.id,
        senderId: user.id,
        content: safeContent,
      },
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    await prisma.booking.update({
      where: { id: booking.id },
      data: { updatedAt: new Date() },
    });

    // Update sender activity
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    }).catch(() => {});

    // Send background push notification to recipient if they exited the app or are inactive
    const recipientId = booking.tenantId === user.id ? booking.landlordId : booking.tenantId;
    const preview = safeContent.length > 70 ? `${safeContent.slice(0, 70)}...` : safeContent;

    await createAndSendNotification({
      userId: recipientId,
      title: `رسالة جديدة من ${user.name} 💬`,
      body: `${booking.property.title}: ${preview}`,
      type: "CHAT",
      link: `/bookings/${booking.id}`,
      onlyPushIfOffline: true,
    });

    return NextResponse.json({ success: true, message });
  } catch (error: any) {
    console.error("POST Message Error:", error);
    return NextResponse.json({ success: false, error: "فشل إرسال الرسالة" }, { status: 500 });
  }
}
