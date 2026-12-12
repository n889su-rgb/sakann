import { prisma } from "@/lib/prisma";

interface SendNotificationInput {
  userId: string;
  title: string;
  body: string;
  type?: "BOOKING" | "CHAT" | "SYSTEM";
  link?: string;
  /**
   * When true (e.g. for chat messages), only triggers an external background push
   * if the recipient has not been active in the last 20 seconds (meaning they exited the app or chat).
   */
  onlyPushIfOffline?: boolean;
}

/**
 * Creates an in-app notification in PostgreSQL and dispatches a background push
 * notification (Firebase FCM) to all registered devices of the user.
 */
export async function createAndSendNotification({
  userId,
  title,
  body,
  type = "BOOKING",
  link = "/bookings",
  onlyPushIfOffline = false,
}: SendNotificationInput) {
  try {
    // 1. Always save in-app notification so unread badges & notification center work immediately
    const notification = await prisma.notification.create({
      data: {
        userId,
        title,
        body,
        type,
        link,
      },
    });

    // 2. Check if user is offline/backgrounded when onlyPushIfOffline is requested
    if (onlyPushIfOffline) {
      const targetUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { lastActiveAt: true },
      });

      if (targetUser?.lastActiveAt) {
        const diffMs = Date.now() - new Date(targetUser.lastActiveAt).getTime();
        if (diffMs < 20 * 1000) {
          // User is currently active inside the app/chat; skip external push
          return { notification, pushed: 0, skippedOnline: true };
        }
      }
    }

    // 3. Fetch registered device tokens for FCM background push
    const devices = await prisma.deviceToken.findMany({
      where: { userId },
      select: { token: true, platform: true },
    });

    if (devices.length === 0) {
      return { notification, pushed: 0 };
    }

    const fcmServerKey = process.env.FCM_SERVER_KEY;
    if (!fcmServerKey) {
      // FCM not configured yet (Stage 2 mobile setup); log for visibility
      console.log(`[BAYT PUSH QUEUED] To user ${userId} (${devices.length} devices): ${title} - ${body}`);
      return { notification, pushed: 0, pendingFcmConfig: true };
    }

    let sentCount = 0;
    for (const device of devices) {
      try {
        const res = await fetch("https://fcm.googleapis.com/fcm/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `key=${fcmServerKey}`,
          },
          body: JSON.stringify({
            to: device.token,
            priority: "high",
            notification: {
              title,
              body,
              sound: "default",
            },
            data: {
              type,
              link,
              title,
              body,
            },
          }),
        });
        if (res.ok) sentCount++;
      } catch (err) {
        console.error("[BAYT PUSH ERROR]", err);
      }
    }

    return { notification, pushed: sentCount };
  } catch (error) {
    console.error("Notification Error:", error);
    return null;
  }
}
