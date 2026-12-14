import { prisma } from "@/lib/prisma";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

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

function getFirebaseMessaging() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawJson) return null;

  try {
    if (!getApps().length) {
      const serviceAccount = JSON.parse(rawJson);
      initializeApp({
        credential: cert(serviceAccount),
      });
    }
    return getMessaging();
  } catch (err) {
    console.error("[BAYT FIREBASE INIT ERROR]", err);
    return null;
  }
}

/**
 * Creates an in-app notification in PostgreSQL and dispatches a background push
 * notification (Firebase FCM v1) to all registered devices of the user.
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

    const messaging = getFirebaseMessaging();
    if (!messaging) {
      console.log(`[BAYT PUSH QUEUED] To user ${userId} (${devices.length} devices): ${title} - ${body}`);
      return { notification, pushed: 0, pendingFcmConfig: true };
    }

    let sentCount = 0;
    const tokens = devices.map((d) => d.token);

    try {
      const res = await messaging.sendEachForMulticast({
        tokens,
        notification: {
          title,
          body,
          imageUrl: "https://sakann.vercel.app/logo.png",
        },
        data: {
          type,
          link,
          title,
          body,
        },
        android: {
          priority: "high",
          notification: {
            icon: "ic_stat_bayt",
            color: "#47ecb5",
            imageUrl: "https://sakann.vercel.app/logo.png",
            sound: "default",
            channelId: "bayt_notifications",
          },
        },
      });
      sentCount = res.successCount;

      // Clean up invalid/expired tokens automatically
      if (res.failureCount > 0) {
        const invalidTokens: string[] = [];
        res.responses.forEach((resp, idx: number) => {
          if (!resp.success && resp.error?.code === "messaging/registration-token-not-registered") {
            invalidTokens.push(tokens[idx]);
          }
        });
        if (invalidTokens.length > 0) {
          await prisma.deviceToken.deleteMany({
            where: { token: { in: invalidTokens } },
          });
        }
      }
    } catch (err) {
      console.error("[BAYT FCM MULTICAST ERROR]", err);
    }

    return { notification, pushed: sentCount };
  } catch (error) {
    console.error("Notification Error:", error);
    return null;
  }
}
