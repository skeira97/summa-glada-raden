# Kör Utgiftskoll som en riktig iOS-app

Appen är förberedd med Capacitor. Du behöver en Mac med Xcode.

1. Anslut projektet via **Project settings → Git** i Lovable och klona det skapade GitHub-repositoryt på din Mac. Se [README.md](README.md) för kopplingen och lokal konfiguration.
2. Installera beroenden:
   ```bash
    bun install --frozen-lockfile
   ```
3. Lägg till iOS-plattformen (görs en gång):
   ```bash
   npx cap add ios
   ```
4. Nuvarande inställning laddar den publicerade webbappen. Synka iOS-projektet:
   ```bash
   npx cap sync ios
   ```
5. Öppna i Xcode och kör på simulator eller din iPhone:
   ```bash
   npx cap open ios
   ```
   I Xcode: välj din enhet, sätt ditt Apple-team under *Signing & Capabilities* och tryck ▶.

## Bra att veta

- `capacitor.config.ts` pekar på den publicerade webbadressen, så appen får dina senaste
  ändringar när de har publicerats utan att du behöver bygga om i Xcode. Internet krävs.
- `webDir: "dist"` är inte i sig en färdig offlineleverans. Appen använder TanStack Start
  med serverdel och molndata; att bara ta bort `server.url` och kopiera ett byggresultat
  skapar inte en fungerande offlineapp. En fristående paketering behöver utredas separat.
- Om Capacitor klagar på saknad webbfil vid synk: se Capacitors krav för en lokal
  bootstrap i `webDir`. Lägg inte hela serverbygget i den mappen och anta att det är
  en statisk mobilapp. Native-filerna är inte genererade eller provkörda i detta repository.
- Vill du testa mot din lokala dev-server istället: sätt
  `server.url` till `http://<din-dators-ip>:8080` och `cleartext: true`.
- Appikon och splash: byt bilderna i `ios/App/App/Assets.xcassets`.
- Använd Node-versionen som Capacitor 8 kräver och aktuell kompatibel Xcode-version.
- För distribution via TestFlight eller App Store krävs Apple Developer-medlemskap,
  signering och Apples granskning. En ZIP från GitHub kan inte installeras direkt på iPhone.
