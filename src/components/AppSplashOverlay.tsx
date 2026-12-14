"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

export function AppSplashOverlay() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => {});
    }

    if (sessionStorage.getItem("bayt_splash_shown")) return;
    sessionStorage.setItem("bayt_splash_shown", "1");

    setVisible(true);
    const fadeTimer = setTimeout(() => setFading(true), 1200);
    const hideTimer = setTimeout(() => setVisible(false), 1600);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#47ecb5] transition-opacity duration-400 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="relative flex flex-col items-center gap-5 animate-in zoom-in-95 fade-in duration-300">
        <img
          src="/logo-full.png"
          alt="بَيْت | BAYT"
          className="w-52 sm:w-60 h-auto object-contain drop-shadow-md"
        />

        <div className="flex flex-col items-center gap-2">
          <p className="text-xs sm:text-sm font-extrabold text-[#4e2e6d] tracking-wide">
            شقق مفروشة جاهزة للإيجار في السودان
          </p>
          <div className="w-24 h-1 rounded-full bg-[#4e2e6d]/20 overflow-hidden">
            <div className="h-full bg-[#4e2e6d] rounded-full animate-pulse w-2/3 mx-auto" />
          </div>
        </div>
      </div>
    </div>
  );
}
