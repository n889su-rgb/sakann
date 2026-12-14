import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.bayt.sudan",
  appName: "بَيْت | BAYT",
  webDir: "public",
  server: {
    url: "https://sakann.vercel.app",
    cleartext: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: "#4e2e6d",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
  },
};

export default config;
