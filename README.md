# Utgiftskoll

Svensk budget- och utgiftsapp för dator och mobil. Följ månadsbudgeten, registrera pengar in och ut, bocka av betalda utgifter och räkna ut hur två personer ska dela kostnader.

**Webbapp:** https://summa-glada-raden.lovable.app

## Innehåll

- [Skapa ett GitHub-repository](#skapa-ett-github-repository)
- [Kom igång lokalt](#kom-igång-lokalt)
- [Funktioner och beräkningar](#funktioner-och-beräkningar)
- [Projektets struktur](#projektets-struktur)
- [Datalagring och molnkonto](#datalagring-och-molnkonto)
- [Säkerhet och integritet](#säkerhet-och-integritet)
- [Testning och kvalitet](#testning-och-kvalitet)
- [Publicering och mobilinstallation](#publicering-och-mobilinstallation)
- [Kända begränsningar](#kända-begränsningar)
- [Felsökning](#felsökning)

## Skapa ett GitHub-repository

Kopplingen görs av en ägare eller administratör i Lovable, inte genom appen eller chatten:

1. Öppna **Project settings → Git** i Lovable.
2. Välj GitHub och anslut ditt konto om det inte redan är anslutet.
3. Välj kontot eller organisationen där projektet ska ligga och slutför kopplingen.
4. Lovable skapar ett **nytt privat repository** med projektets kod. Skapa inte ett tomt repository i förväg: Git-synk kan inte koppla till ett redan existerande repository.
5. När kopplingen är klar kan du öppna repositoryt på GitHub, klona det eller välja **Code → Download ZIP**.

Om projektet redan är anslutet, kontrollera befintlig koppling i samma inställningar i stället för att koppla bort den. Återanslutning skapar ett nytt repository, inte en koppling till det gamla.

Synk gäller en vald branch i taget. Ändringar på andra brancher behöver slås ihop med den synkade branchen för att nå Lovable. Undvik force-push och omskrivning av publicerad historik. Kodsynk är inte samma sak som publicering av webbappen och flyttar inte databasdata eller användarkonton.

## Kom igång lokalt

### Förutsättningar

- Git för att klona repositoryt, eller en uppackad ZIP med källkoden.
- Bun för installation och kommandon; `bun.lock` finns för reproducerbar installation.
- Internet och tillgång till rätt Lovable Cloud-konfiguration för molnfunktionerna.
- För en native iOS-app: Mac, Xcode och lämplig Node-version för Capacitor 8; se [IOS.md](IOS.md).

### Installation

Kopiera kloningsadressen från ditt faktiska GitHub-repository:

```sh
git clone <adressen-från-GitHub>
cd <projektmappen>
bun install --frozen-lockfile
bun run dev
```

Öppna adressen som Vite skriver ut. Porten kan skilja sig mellan lokal körning och Lovables förhandsvisning.

### Miljöinställningar

Den anslutna Lovable-miljön tillhandahåller konfigurationen. Vid en fristående installation behöver motsvarande värden finnas i en lokal `.env` eller hos din hosting:

| Variabel | Användning |
| --- | --- |
| `VITE_SUPABASE_URL` | Molnanslutning i webbläsaren |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publik klientnyckel; tillgång begränsas av inloggning och databaspolicyer |
| `VITE_SUPABASE_PROJECT_ID` | Projektidentifierare för genererad integration |
| `SUPABASE_URL` | Motsvarande serverkonfiguration |
| `SUPABASE_PUBLISHABLE_KEY` | Publik nyckel för genererad serverintegration |
| `SUPABASE_PROJECT_ID` | Projektidentifierare på serversidan |

Variabelnamnen är tekniska identifierare för Lovable Cloud-integrationen. Hämta konfiguration från den egna projektmiljön; kopiera inte okända nycklar från andra projekt. Alla `VITE_*`-värden blir synliga för webbläsaren och får aldrig innehålla privata nycklar. Privata nycklar och databaslösenord ska inte läggas i källkoden. Projektet kräver inga banknycklar.

`LOVABLE_DB_MIGRATION_URL` förekommer i `drizzle.config.ts` för migrationsverktyget, inte för vanlig användning av appen. Lovable Clouds privilegierade nycklar och databaslösenord är inte tillgängliga för export; anta inte att de går att hämta ut.

**Viktigt:** Om lokal körning använder det befintliga molnprojektet används samma data som webbappen. Testa skrivningar med ett separat testkonto, aldrig med någon annans riktiga budget.

### Tillgängliga kommandon

| Kommando | Vad det gör |
| --- | --- |
| `bun run dev` | Startar lokal utveckling |
| `bun run build` | Bygger för publicering |
| `bun run build:dev` | Bygger i utvecklingsläge |
| `bun run preview` | Kör Vites förhandsvisning; ersätter inte kontroll i rätt hostingmiljö |
| `bun run lint` | Kör ESLint |
| `bun run format` | Formaterar projektets filer och ändrar dem på disk |
| `bun test src/lib/budget.test.ts` | Kör befintliga tester för betalningsberäkningar |

## Funktioner och beräkningar

### Månadsöversikt — `/`

- Välj månad och ange nettoinkomst och planerat sparande.
- Lägg till, redigera, kategorisera eller ta bort rader.
- Registrera utgifter och inkommande pengar i samma lista.
- Se budgetsumma, kategorifördelning, dagsbudget och jämförelse med tidigare månad.
- Bocka av betalda utgifter och filtrera på alla, betalda eller obetalda.
- Gör en utgift återkommande för kommande månader.

Snabbinmatningen tolkar exempelvis:

| Inmatning | Betydelse | Lagrat belopp |
| --- | --- | --- |
| `Böcker 300` | Utgift på 300 kr | `300` |
| `faktura-400` | Utgift på 400 kr | `400` |
| `Swish +1200` | Pengar in på 1 200 kr | `-1200` |

Internt är positiva belopp utgifter och negativa belopp pengar in. Äldre rader med kategorin `inkomst` tolkas också som pengar in. Ändra inte teckenkonventionen bara i ett formulär: beräkningar, historik och betalningsfilter behöver samma tolkning via `src/lib/budget.ts`.

```text
Nettoutgifter = summan av radernas tolkade belopp
Att leva på = nettoinkomst − nettoutgifter − planerat sparande
Dagsbudget = att leva på / antal kvarvarande dagar
```

Inkommande pengar minskar alltså nettoutgifterna och ökar det som finns kvar. Dagsbudgeten inkluderar dagens datum för aktuell månad, hela månadslängden för en framtida månad och visas inte som en division med noll för tidigare månader.

### Betalningsstatus

Status sparas i `expenses.is_paid` på **varje månadsrad**, inte på en återkommande mall. Nya rader börjar obetalda. Bara positiva utgiftsbelopp är räkningar; pengar in och tomma nollrader räknas inte med. Även en positiv rad i kategorin sparande räknas med, medan månadens separata sparfält inte är en utgiftsrad.

En bock förändrar inte budgetbeloppet. Gränssnittet uppdateras direkt, återställer status om sparandet misslyckas och läser därefter om utgiftslistan. Användaren kan ångra en bock. Ingen bankkontroll eller faktisk betalning sker.

### Fasta utgifter — `/fasta`

Hantera återkommande mallar med namn, belopp, kategori och aktiv status. När en månad saknar utgiftsrader kopieras aktiva mallar in. Malländringar uppdaterar inte automatiskt redan kopierade månadsrader. En ny månad kan också ärva inkomsten från den senaste tidigare registrerade månaden.

### Historik — `/historik`

Jämför sparade månader och deras inkomster, utgifter och återstående budget. Hämtningen är begränsad till de senaste 24 registrerade månaderna.

### Uträkning — `/utrakning`

Två namngivna personer kan lägga in betalningar och välja delad eller privat kostnad per rad. Fördelningen kan vara 50/50, 60/40, 70/30 eller en egen procentandel. Privata rader syns i personens summa men påverkar inte skulden mellan personerna.

```text
Delad summa = person A:s delade betalningar + person B:s delade betalningar
A:s förväntade andel = delad summa × A:s procent / 100
A:s balans = A:s delade betalningar − A:s förväntade andel
```

Positiv balans innebär att A ska få pengar av B; negativ balans innebär det omvända. Visat avräkningsbelopp avrundas till hela kronor. Kopiera-funktionen kopierar en betalningstext; den initierar inte en Swish-betalning. **Markera som betalt** nollställer uträkningens rader och behåller namnen; det finns ingen separat avräkningshistorik.

### Konto — `/auth`

Kontosidan hanterar inloggning och registrering. Månadsekonomi lagras per inloggad användare. Sessionshanteringen försöker återuppta uppdatering när appen kommer tillbaka i förgrunden eller nätet återkommer; utgångna eller återkallade sessioner kan fortfarande kräva ny inloggning.

## Projektets struktur

```text
src/
  routes/                 Sidor och gemensamt dokument skal
    __root.tsx            Gemensam layout, sidhuvud, typsnitt och meddelanden
    index.tsx             Månadsbudget och utgiftslista
    fasta.tsx             Återkommande utgifter
    historik.tsx          Månadshistorik
    utrakning.tsx         Delade utgifter och avräkning
    auth.tsx              Konto
  components/             Delade komponenter och UI-kontroller
  hooks/useAuth.tsx        Session och inloggningsstatus
  lib/budget.ts           Belopp, kategorier, datum och betalningssummering
  lib/budget-data.ts      Molnfrågor, ändringar och cachehantering
  lib/budget.test.ts      Automatiska tester för betalningsregler
  integrations/           Genererade moln- och inloggningsintegrationer
  styles.css              Designtokens, teman och rörelse
  router.tsx              TanStack Router
  routeTree.gen.ts         Genererad sidstruktur
  start.ts                Start-konfiguration och skydd för serveranrop
  server.ts               Serveringång och felhantering
public/                   Appikoner, manifest och robots.txt
supabase/migrations/      Historiska SQL-migrationer för molntabeller
drizzle/migrations/       Migration för månadsraders betalningsstatus
capacitor.config.ts       Inställningar för native iOS-skal
IOS.md                    iOS-instruktioner och begränsningar
AGENTS.md                 Tekniska regler för vidareutveckling
```

Teknik: React 19, TypeScript, TanStack Start/Router/Query, Vite, Tailwind CSS 4, Radix-baserade UI-komponenter, Lovable Cloud och Capacitor 8. Exakta versioner finns i `package.json` och `bun.lock`; använd dem i stället för att anta versioner från en äldre beskrivning.

Sidor hör hemma i `src/routes`, inte i en separat React Router-tabell. `routeTree.gen.ts` genereras automatiskt. Designtokens ligger i `src/styles.css`; behåll gemensamma färgroller, svenska texter och stöd för minskad rörelse. Genererade integrationer och miljöfiler bör hanteras via plattformens konfiguration, inte skrivas om godtyckligt.

## Datalagring och molnkonto

| Tabell | Innehåll |
| --- | --- |
| `profiles` | Användarprofil, e-post och visningsnamn |
| `budget_months` | Månad, nettoinkomst och planerat sparande; unik per användare och månad |
| `expenses` | Månadsrader, kategori, belopp, ordning och betalningsstatus |
| `recurring_expenses` | Aktiva/inaktiva återkommande mallar |
| `split_sheets` | En JSON-baserad uträkning per användare |

Tabellerna har Row Level Security (RLS) för åtkomst till den egna användarens rader. SQL-filerna beskriver historiska ändringar; de är inte en kopia av dagens innehåll. `drizzle/schema.ts` är tom och är därför inte en fullständig beskrivning av databasen.

**Flytt till en ny installation kräver mer än koden:** schema och behörigheter, dataexport, kontohantering, inloggningsinställningar och miljökonfiguration. Migrationer körs inte automatiskt bara för att filer laddas upp till GitHub. Applicera inte historiska migrationer igen på en befintlig databas utan att kontrollera migrationshistoriken. För en tom installation behöver både migrationsmapparna granskas, inklusive betalningsstatuskolumnen. En flytt av befintliga konton kräver en separat plan; denna dokumentation utlovar inte export av lösenord eller identiska sessioner.

Uträkning använder också webbläsarens `localStorage` med nyckeln `utgiftskoll:utrakning`, och sparandet samlas efter 400 ms. Inloggade användare kan synka uträkningen till molnet. Lokala ändringar skyddas mot ett sent första molnsvar, men det finns ingen fullständig konfliktlösning för samtidig redigering på två enheter. Den lokala nyckeln är inte kontoavgränsad: använd inte samma webbläsarprofil för flera personers känsliga uträkningar.

## Säkerhet och integritet

- Publik klientkonfiguration är inte ett lösenord; RLS och inloggning begränsar dataåtkomst.
- Lägg aldrig privata nycklar, sessionsdata, lösenord eller riktiga budgetexporter i ett repository.
- Använd privat repository om projektkonfiguration och affärslogik inte ska vara offentliga.
- Bevara ägarvillkor i databaspolicyer vid ändringar och testa med två separata konton.
- Serveranrop ska verifiera användaren och behålla CSRF-skyddet. Privilegierad åtkomst ska inte användas för vanliga användarfrågor.
- En backup av koden är inte en backup av molndata. Exportera data separat via Lovable Clouds databasfunktioner vid behov och förvara exporten säkert.
- Bankkoppling finns inte. Betalningsstatus är manuell och innebär inte att banken bekräftat en betalning.
- Ingen app kan utlovas vara riskfri; behåll beroenden uppdaterade och kontrollera ändringar före publicering.

## Testning och kvalitet

De befintliga automatiska testerna verifierar betalningssummering, undantag för inkomster och nollrader, ångrad bekräftelse och betalningsfilter. De är inte fullständig testtäckning av appen.

```sh
bun test src/lib/budget.test.ts
bun run lint
bun run build
```

Manuell kontroll före publicering:

1. Logga in med testkonto och välj en månad.
2. Ange inkomst 25 000 kr, sparande 2 000 kr, `Böcker 300` och `Swish +1200`: kvar ska bli **23 900 kr** utan andra rader.
3. Bocka av Böcker, ladda om och kontrollera bocken; ångra den och kontrollera oförändrad budget.
4. Kontrollera att inkomster inte visas som obetalda räkningar.
5. Lägg till en aktiv fast mall och öppna en tom månad; kontrollera att den kopieras och börjar obetald.
6. Prova två konton: den ena användaren får inte läsa eller ändra den andras data.
7. I Uträkning: A betalar 1 000 kr, B 0 kr, allt delat och 50/50; B ska betala A **500 kr**. En privat rad ska inte ändra avräkningen.
8. Kontrollera liten iPhone-skärm, tangentbord, långa kategorinamn, mörkt tema och minskad rörelse.
9. Kontrollera även publicerad miljö; lokal Node-körning verifierar inte alla skillnader i Workers-miljön.

## Publicering och mobilinstallation

Publicera eller uppdatera webbappen i Lovable när ändringarna är klara. GitHub-kopplingen publicerar inte i sig webbappen. För egen hosting behöver TanStack Starts serverdel och korrekt miljökonfiguration stödjas; det är inte en vanlig statisk HTML-export. Nuvarande konfiguration använder plattformens Vite-integration med Cloudflare som normalt byggmål.

På iPhone: öppna den publicerade adressen i Safari och välj **Dela → Lägg till på hemskärmen**. På Windows kan en kompatibel webbläsare erbjuda installation av webbappen. Manifest och ikoner finns i `public/`. Det finns ingen service worker för fullständig offlinefunktion.

Native iOS-skal är förberett med Capacitor men något färdigt Xcode-projekt eller signerad app ingår inte. Följ [IOS.md](IOS.md) för att skapa projektet på en Mac. Att hämta ett repository till iPhone installerar inte en native app.

## Kända begränsningar

- Molnbudgeten kräver nätverk; det finns ingen offlinekö för budgetändringar.
- Återkommande kopiering skyddas mot parallella anrop i samma körning, inte med en fullständig transaktion mellan flera enheter. Om alla rader raderas kan aktiva mallar kopieras in på nytt när den tomma månaden hämtas.
- Uträkningens molnsparande saknar fullständig versions- och konflikthantering samt bekräftelse på varje lyckad skrivning. Stängning innan sparfördröjningen löpt ut kan förlora senaste ändringen.
- Ingen automatisk bankmatchning, förfallodatumsbevakning eller faktisk Swish-integration ingår.
- Native signering, App Store/TestFlight, Mac och Apple-konto hanteras separat.

## Felsökning

| Problem | Kontrollera |
| --- | --- |
| Appen startar inte lokalt | Rätt verktygsversioner, `bun install --frozen-lockfile`, terminalens första fel och miljöinställningar |
| Inloggning fungerar inte | Nätverk, rätt molnprojekt och godkända adresser för inloggning/återlänkning |
| Fasta utgifter syns inte | Mallens aktiva status och om månaden redan innehåller utgiftsrader |
| Bocken går tillbaka | Sparandet misslyckades; kontrollera inloggning, nätverk, `is_paid` och åtkomstpolicyer |
| Ny ikon syns inte på iPhone | Kontrollera publicerad version; ta vid behov bort hemskärmsgenvägen och lägg till den igen |
| GitHub-ändring syns inte i Lovable | Kontrollera synkad branch och status i Project settings → Git; ändringar i andra brancher synkas inte automatiskt |
| GitHub visar nya filer men webbappen är gammal | Uppdatera publiceringen i Lovable; kod och publicerad webbapp är olika saker |

## Vidareutveckling och rättigheter

Läs `AGENTS.md` innan du ändrar arkitektur eller betalningslogik. Gör små ändringar, testa regler som påverkar pengar och verifiera verkliga användarflöden före publicering. En komplett källkodsleverans innehåller kod, ikoner, konfiguration och migrationsfiler, inte `node_modules`, byggresultat, privata nycklar eller användardata.

Ingen särskild öppen källkodslicens har lagts till. Ett publikt repository innebär inte automatiskt att andra får återanvända koden under en viss licens; välj licens uttryckligen om du vill dela projektet för vidare användning.
