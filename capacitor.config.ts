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
      launchShowDuration: 3000,
      launchAutoHide: false,
      backgroundColor: "#47ecb5",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
  },
};

export default config;
