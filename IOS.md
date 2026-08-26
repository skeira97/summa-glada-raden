# Kör Utgiftskoll som en riktig iOS-app

Appen är förberedd med Capacitor. Du behöver en Mac med Xcode.

1. Exportera projektet till GitHub (knappen uppe till höger i Lovable) och klona det lokalt.
2. Installera beroenden:
   ```bash
   npm install
   ```
3. Lägg till iOS-plattformen (görs en gång):
   ```bash
   npx cap add ios
   ```
4. Bygg webbdelen och synka:
   ```bash
   npm run build
   npx cap sync ios
   ```
5. Öppna i Xcode och kör på simulator eller din iPhone:
   ```bash
   npx cap open ios
   ```
   I Xcode: välj din enhet, sätt ditt Apple-team under *Signing & Capabilities* och tryck ▶.

## Bra att veta

- `capacitor.config.ts` pekar på den publicerade webbadressen, så appen får dina senaste
  ändringar utan att du behöver bygga om i Xcode. Vill du köra helt lokalt/offline:
  ta bort `server.url` ur configen, kör `npm run build` och sedan `npx cap sync ios`.
- Vill du testa mot din lokala dev-server istället: sätt
  `server.url` till `http://<din-dators-ip>:8080` och `cleartext: true`.
- Appikon och splash: byt bilderna i `ios/App/App/Assets.xcassets`.
