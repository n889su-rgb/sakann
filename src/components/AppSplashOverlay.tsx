"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

export function AppSplashOverlay() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Hide native Android splash smoothly once webview is ready
    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => {});
    }

    // Show branded launch overlay once per session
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
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#4e2e6d] transition-opacity duration-400 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle radial mint glow */}
      <div className="absolute w-72 h-72 rounded-full bg-[#47ecb5]/15 blur-3xl pointer-events-none" />

      <div className="relative flex flex-col items-center gap-5 animate-in zoom-in-95 fade-in duration-300">
        <img
          src="/logo-full.png"
          alt="بَيْت | BAYT"
          className="w-52 sm:w-60 h-auto object-contain drop-shadow-[0_10px_25px_rgba(71,236,181,0.22)]"
        />

        <div className="flex flex-col items-center gap-2">
          <p className="text-xs sm:text-sm font-bold text-[#d6f0ee] tracking-wide">
            شقق مفروشة جاهزة للإيجار في السودان
          </p>
          <div className="w-24 h-1 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-[#47ecb5] rounded-full animate-pulse w-2/3 mx-auto" />
          </div>
        </div>
      </div>
    </div>
  );
}
