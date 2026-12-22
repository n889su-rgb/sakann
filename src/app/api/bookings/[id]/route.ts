import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAndSendNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "يجب تسجيل الدخول أولاً" }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    }).catch(() => {});

    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: {
        property: {
          include: {
            images: { take: 1, orderBy: { sortOrder: "asc" } },
          },
        },
        tenant: { select: { id: true, name: true, phone: true, avatarUrl: true } },
        landlord: { select: { id: true, name: true, phone: true, avatarUrl: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            sender: { select: { id: true, name: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ success: false, error: "طلب الحجز غير موجود" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    if (booking.tenantId !== user.id && booking.landlordId !== user.id && !isAdmin) {
      return NextResponse.json({ success: false, error: "غير مصرح لك بالوصول لهذه المحادثة" }, { status: 403 });
    }

    // Mark incoming messages and related notifications as read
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

    return NextResponse.json({ success: true, booking });
  } catch (error: any) {
    console.error("GET Booking Detail Error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب تفاصيل الحجز" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "يجب تسجيل الدخول أولاً" }, { status: 401 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: {
        property: { select: { id: true, title: true } },
        tenant: { select: { id: true, name: true } },
        landlord: { select: { id: true, name: true } },
      },
    });

    if (!booking) {
      return NextResponse.json({ success: false, error: "طلب الحجز غير موجود" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    const isLandlord = booking.landlordId === user.id;
    const isTenant = booking.tenantId === user.id;

    if (!isLandlord && !isTenant && !isAdmin) {
      return NextResponse.json({ success: false, error: "غير مصرح لك" }, { status: 403 });
    }

    const { action, markPropertyRented, checkInDate, duration, notes } = await request.json();

    if (action === "APPROVE") {
      if (!isLandlord && !isAdmin) {
        return NextResponse.json({ success: false, error: "الموافقة متاحة للمالك فقط" }, { status: 403 });
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { status: "NEGOTIATING" },
      });

      await prisma.bookingMessage.create({
        data: {
          bookingId: booking.id,
          senderId: user.id,
          content: "✅ تمت الموافقة على طلب الحجز! يمكنكم التفاوض هنا والاتفاق على كافة التفاصيل.",
        },
      });

      await createAndSendNotification({
        userId: booking.tenantId,
        title: "تمت الموافقة على طلب حجزك! 🎉",
        body: `وافق ${booking.landlord.name} على طلبك لشقة "${booking.property.title}". ادخل الآن للتفاوض.`,
        type: "BOOKING",
        link: `/bookings/${booking.id}`,
        onlyPushIfOffline: false,
      });

      return NextResponse.json({ success: true, booking: updated });
    }

    if (action === "REJECT") {
      if (!isLandlord && !isAdmin) {
        return NextResponse.json({ success: false, error: "الرفض متاح للمالك فقط" }, { status: 403 });
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { status: "REJECTED" },
      });

      await createAndSendNotification({
        userId: booking.tenantId,
        title: "تحديث حول طلب الحجز",
        body: `نعتذر، تم رفض طلب الحجز لشقة "${booking.property.title}" من قِبل المالك.`,
        type: "BOOKING",
        link: `/bookings/${booking.id}`,
        onlyPushIfOffline: false,
      });

      return NextResponse.json({ success: true, booking: updated });
    }

    if (action === "CONFIRM") {
      if (!isLandlord && !isAdmin) {
        return NextResponse.json({ success: false, error: "تأكيد إتمام الحجز متاح للمالك فقط" }, { status: 403 });
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: "CONFIRMED",
          checkInDate: checkInDate || booking.checkInDate,
          duration: duration || booking.duration,
          notes: notes !== undefined ? notes : booking.notes,
        },
      });

      // Automatically mark property as unavailable / reserved (RENTED) upon booking confirmation
      await prisma.property.update({
        where: { id: booking.propertyId },
        data: { status: "RENTED" },
      });

      const detailsParts = [
        checkInDate ? `تاريخ الوصول: ${checkInDate}` : null,
        duration ? `المدة: ${duration}` : null,
      ].filter(Boolean);
      const summaryText = detailsParts.length > 0 ? ` (${detailsParts.join(" • ")})` : "";

      await prisma.bookingMessage.create({
        data: {
          bookingId: booking.id,
          senderId: user.id,
          content: `🤝 تم تأكيد إتمام الحجز بنجاح عبر منصة بَيْت!${summaryText}`,
        },
      });

      await createAndSendNotification({
        userId: booking.tenantId,
        title: "تم تأكيد حجزك بنجاح! 🤝",
        body: `ألف مبروك! تم تأكيد حجز شقة "${booking.property.title}" رسمياً.`,
        type: "BOOKING",
        link: `/bookings/${booking.id}`,
        onlyPushIfOffline: false,
      });

      return NextResponse.json({ success: true, booking: updated });
    }

    if (action === "CANCEL") {
      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { status: "CANCELLED" },
      });

      const otherUserId = isTenant ? booking.landlordId : booking.tenantId;
      await createAndSendNotification({
        userId: otherUserId,
        title: "تم إلغاء طلب الحجز",
        body: `تم إلغاء طلب الحجز لشقة "${booking.property.title}".`,
        type: "BOOKING",
        link: `/bookings/${booking.id}`,
        onlyPushIfOffline: false,
      });

      return NextResponse.json({ success: true, booking: updated });
    }

    return NextResponse.json({ success: false, error: "إجراء غير معروف" }, { status: 400 });
  } catch (error: any) {
    console.error("PATCH Booking Error:", error);
    return NextResponse.json({ success: false, error: "فشل تحديث حالة الحجز" }, { status: 500 });
  }
}
