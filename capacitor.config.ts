import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.lovable.utgiftskoll",
  appName: "Utgiftskoll",
  // Appen laddas från den publicerade webbappen, så du slipper bygga om
  // native-projektet varje gång något ändras.
  webDir: "dist",
  server: {
    url: "https://summa-glada-raden.lovable.app",
    cleartext: false,
  },
  ios: {
    contentInset: "always",
    backgroundColor: "#fff7f0",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#ff6b35",
      showSpinner: false,
    },
  },
};

export default config;
