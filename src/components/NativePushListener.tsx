"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

export function NativePushListener() {
  const router = useRouter();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;

    const initPush = async () => {
      try {
        let permStatus = await PushNotifications.checkPermissions();
        if (permStatus.receive === "prompt") {
          permStatus = await PushNotifications.requestPermissions();
        }
        if (permStatus.receive !== "granted") {
          return;
        }

        await PushNotifications.register();

        PushNotifications.addListener("registration", async (token) => {
          if (cancelled || !token?.value) return;
          try {
            await fetch("/api/notifications/register-token", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                token: token.value,
                platform: Capacitor.getPlatform(),
              }),
            });
          } catch (err) {
            console.error("Failed to register device push token:", err);
          }
        });

        PushNotifications.addListener("pushNotificationActionPerformed", (notification) => {
          const link = notification?.notification?.data?.link;
          if (link && typeof link === "string") {
            router.push(link);
          }
        });
      } catch (err) {
        console.error("Native Push init error:", err);
      }
    };

    initPush();

    return () => {
      cancelled = true;
      PushNotifications.removeAllListeners().catch(() => {});
    };
  }, [router]);

  return null;
}
