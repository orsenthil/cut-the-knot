import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ai.coolmaths.app",
  appName: "coolmaths",
  webDir: "www",
  ios: {
    contentInset: "automatic",
    preferredContentMode: "recommended",
    allowsLinkPreview: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
    },
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ["apple.com", "google.com", "github.com"],
    },
  },
};

export default config;
