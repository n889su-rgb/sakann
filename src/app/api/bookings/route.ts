import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { stripHtmlTags } from "@/lib/sanitize";
import { createAndSendNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "يجب تسجيل الدخول أولاً" }, { status: 401 });
    }

    // Update active heartbeat
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    }).catch(() => {});

    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope");
    const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

    const whereClause =
      scope === "admin" && isAdmin
        ? {}
        : {
            OR: [{ tenantId: user.id }, { landlordId: user.id }],
          };

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      orderBy: { updatedAt: "desc" },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            city: true,
            district: true,
            price: true,
            currency: true,
            status: true,
            images: { take: 1, orderBy: { sortOrder: "asc" } },
          },
        },
        tenant: { select: { id: true, name: true, phone: true, avatarUrl: true } },
        landlord: { select: { id: true, name: true, phone: true, avatarUrl: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    // Count unread messages per booking for current user
    const bookingIds = bookings.map((b) => b.id);
    const unreadCountsRaw =
      bookingIds.length > 0
        ? await prisma.bookingMessage.groupBy({
            by: ["bookingId"],
            where: {
              bookingId: { in: bookingIds },
              senderId: { not: user.id },
              isRead: false,
            },
            _count: { id: true },
          })
        : [];

    const unreadMap = new Map<string, number>();
    for (const row of unreadCountsRaw) {
      unreadMap.set(row.bookingId, row._count.id);
    }

    const enriched = bookings.map((b) => ({
      ...b,
      unreadCount: unreadMap.get(b.id) || 0,
      lastMessage: b.messages[0] || null,
    }));

    return NextResponse.json({ success: true, bookings: enriched });
  } catch (error: any) {
    console.error("GET Bookings Error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب الحجوزات" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "يجب تسجيل الدخول لإرسال طلب حجز" }, { status: 401 });
    }

    const body = await request.json();
    const { propertyId, checkInDate, duration, proposedPrice, notes } = body;

    if (!propertyId) {
      return NextResponse.json({ success: false, error: "معرف العقار مطلوب" }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, title: true, landlordId: true, status: true, price: true },
    });

    if (!property) {
      return NextResponse.json({ success: false, error: "العقار غير موجود" }, { status: 404 });
    }

    if (property.landlordId === user.id) {
      return NextResponse.json({ success: false, error: "لا يمكنك طلب حجز عقارك الخاص" }, { status: 400 });
    }

    // Reuse active booking if tenant already has one pending/negotiating for this property
    const existing = await prisma.booking.findFirst({
      where: {
        propertyId,
        tenantId: user.id,
        status: { in: ["PENDING", "NEGOTIATING"] },
      },
    });

    if (existing) {
      return NextResponse.json({
        success: true,
        booking: existing,
        alreadyExists: true,
      });
    }

    const safeNotes = notes ? stripHtmlTags(String(notes).trim()) : null;
    const safeCheckIn = checkInDate ? stripHtmlTags(String(checkInDate).trim()) : null;
    const safeDuration = duration ? stripHtmlTags(String(duration).trim()) : null;

    const booking = await prisma.booking.create({
      data: {
        propertyId: property.id,
        tenantId: user.id,
        landlordId: property.landlordId,
        checkInDate: safeCheckIn,
        duration: safeDuration,
        proposedPrice: proposedPrice ? Number(proposedPrice) : null,
        notes: safeNotes,
        status: "PENDING",
      },
    });

    // Notify landlord immediately (in-app + background push)
    await createAndSendNotification({
      userId: property.landlordId,
      title: "طلب حجز جديد لشقتك 🏠",
      body: `طلب ${user.name} حجز "${property.title}"${safeDuration ? ` لمدة ${safeDuration}` : ""}. اضغط للموافقة والتفاوض.`,
      type: "BOOKING",
      link: `/bookings/${booking.id}`,
      onlyPushIfOffline: false,
    });

    return NextResponse.json({
      success: true,
      booking,
      message: "تم إرسال طلب الحجز للمالك بنجاح! سيصلك إشعار فور موافقته.",
    });
  } catch (error: any) {
    console.error("POST Booking Error:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ أثناء إرسال طلب الحجز" }, { status: 500 });
  }
}
