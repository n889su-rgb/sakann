"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";

export function NativePushListener() {
  const router = useRouter();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;

    // 1. Handle Deep-Link Return from Google OAuth (app.bayt.sudan://auth-callback)
    App.addListener("appUrlOpen", async ({ url }) => {
      if (!url || !url.startsWith("app.bayt.sudan://auth-callback")) return;
      try {
        await Browser.close().catch(() => {});
        const parsed = new URL(url);
        const token = parsed.searchParams.get("token");
        const target = parsed.searchParams.get("target") || "/";

        if (token) {
          const res = await fetch("/api/auth/app-exchange", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          });
          if (res.ok) {
            window.location.href = target;
          }
        }
      } catch (err) {
        console.error("Deep link auth error:", err);
      }
    });

    // 2. Initialize Native Push Notifications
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
      App.removeAllListeners().catch(() => {});
    };
  }, [router]);

  return null;
}
