import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, ArrowRight, Copy, Check, Users, User, Cloud } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { AnimatedAmount } from "@/components/AnimatedNumber";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency, parseAmount, parseQuickEntry } from "@/lib/budget";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/utrakning")({
  head: () => ({
    meta: [
      { title: "Uträkning — dela utgifter | Utgiftskoll" },
      {
        name: "description",
        content: "Fyll i två personers utgifter och se direkt vem som ska betala vem hur mycket.",
      },
      { property: "og:title", content: "Uträkning — dela utgifter | Utgiftskoll" },
      {
        property: "og:description",
        content: "Fyll i två personers utgifter och se direkt vem som ska betala vem hur mycket.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UtrakningPage,
});

type Row = { id: string; name: string; amount: string; shared: boolean };
type Side = { person: string; rows: Row[] };
type Sheet = { a: Side; b: Side; shareA: number };

const newRow = (): Row => ({
  id: Math.random().toString(36).slice(2),
  name: "",
  amount: "",
  shared: true,
});

const initialSide = (person: string): Side => ({
  person,
  rows: [newRow(), newRow(), newRow()],
});

const STORAGE_KEY = "utgiftskoll:utrakning";
const SPLITS = [50, 60, 70];

function normalizeSide(side: unknown, fallback: Side): Side {
  const s = side as Partial<Side> | undefined;
  if (!s?.rows?.length) return fallback;
  return {
    person: typeof s.person === "string" ? s.person : "",
    rows: s.rows.map((r) => ({
      id: r?.id ?? Math.random().toString(36).slice(2),
      name: r?.name ?? "",
      amount: r?.amount ?? "",
      shared: r?.shared !== false,
    })),
  };
}

function UtrakningPage() {
  const { user } = useAuth();
  const [a, setA] = useState<Side>(() => initialSide(""));
  const [b, setB] = useState<Side>(() => initialSide(""));
  const [shareA, setShareA] = useState(50);
  const [hydrated, setHydrated] = useState(false);
  const [synced, setSynced] = useState(false);
  const [copied, setCopied] = useState(false);

  const apply = useCallback((sheet: Partial<Sheet> | null | undefined) => {
    if (!sheet) return;
    setA((prev) => normalizeSide(sheet.a, prev));
    setB((prev) => normalizeSide(sheet.b, prev));
    if (typeof sheet.shareA === "number") setShareA(sheet.shareA);
  }, []);

  // Sätts så fort användaren ändrat något — då får molnsvaret inte skriva över.
  const dirty = useRef(false);

  // 1) Lokal data först (snabbt), 2) sedan molnet om man är inloggad.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) apply(JSON.parse(raw) as Sheet);
    } catch {
      /* ignorera trasig data */
    }
    setHydrated(true);
  }, [apply]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      const { data } = await supabase
        .from("split_sheets")
        .select("data")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      // Har man hunnit skriva medan hämtningen pågick vinner den lokala datan.
      if (data?.data && !dirty.current) apply(data.data as unknown as Sheet);
      setSynced(true);
    })();
    return () => {
      active = false;
    };
  }, [user, apply]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const sheet: Sheet = { a, b, shareA };
    // Debounca både localStorage och molnet så inget synkront I/O sker per tangenttryck.
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sheet));
      } catch {
        /* full/blockerad lagring */
      }
      if (!user || !synced) return;
      void supabase
        .from("split_sheets")
        .upsert({ user_id: user.id, data: sheet as never }, { onConflict: "user_id" });
    }, 400);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [a, b, shareA, hydrated, user, synced]);


  const sum = (side: Side, only?: "shared" | "private") =>
    side.rows
      .filter((r) => (only === "shared" ? r.shared : only === "private" ? !r.shared : true))
      .reduce((s, r) => s + parseAmount(r.amount), 0);

  const totalA = sum(a);
  const totalB = sum(b);
  const sharedA = sum(a, "shared");
  const sharedB = sum(b, "shared");
  const privateA = sum(a, "private");
  const privateB = sum(b, "private");
  const sharedTotal = sharedA + sharedB;

  const nameA = a.person.trim() || "Person 1";
  const nameB = b.person.trim() || "Person 2";

  const expectedA = (sharedTotal * shareA) / 100;
  const balanceA = sharedA - expectedA; // > 0 => A har betalat för mycket
  const diff = Math.round(Math.abs(balanceA));
  const creditor = balanceA > 0 ? nameA : nameB;
  const debtor = balanceA > 0 ? nameB : nameA;
  const swishText = `${debtor} → ${creditor}: ${formatCurrency(diff)} (delat ${shareA}/${100 - shareA} av ${formatCurrency(sharedTotal)})`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(swishText);
      setCopied(true);
      toast.success("Kopierat!");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Kunde inte kopiera");
    }
  };

  const markPaid = () => {
    setA(initialSide(a.person));
    setB(initialSide(b.person));
    toast.success("Markerat som betalt — uträkningen är nollställd");
  };

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:py-10">
      <div className="stagger mx-auto max-w-xl space-y-6">
        <AppHeader email={user?.email} />

        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Uträkning</h2>
          <p className="text-sm text-muted-foreground">
            Fyll i vad var och en har betalat — vi räknar ut vem som ska få pengar tillbaka.
          </p>
        </div>

        <Card className="card-motion animate-rise shadow-soft">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Fördelning</CardTitle>
            <CardDescription>Hur mycket av de delade utgifterna ska {nameA} stå för?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {SPLITS.map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={shareA === s ? "default" : "outline"}
                  className="press"
                  onClick={() => setShareA(s)}
                >
                  {s}/{100 - s}
                </Button>
              ))}
              <Input
                value={String(shareA)}
                onChange={(e) => {
                  const n = Math.max(0, Math.min(100, Math.round(parseAmount(e.target.value))));
                  setShareA(n);
                }}
                inputMode="numeric"
                aria-label="Egen andel i procent"
                className="h-9 text-center"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {nameA} {shareA}% · {nameB} {100 - shareA}%
            </p>
          </CardContent>
        </Card>

        <PersonTable side={a} total={totalA} privateSum={privateA} onChange={setA} placeholder="t.ex. Mimmi" />
        <PersonTable side={b} total={totalB} privateSum={privateB} onChange={setB} placeholder="t.ex. Alexander" />

        <Card className="card-motion animate-rise shadow-soft">
          <CardHeader>
            <CardTitle>Summering</CardTitle>
            <CardDescription>
              Bara delade rader räknas in i skulden. Privata rader (
              <User className="inline h-3 w-3" />) hoppas över.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border p-3">
                <p className="truncate text-xs text-muted-foreground">{nameA}</p>
                <AnimatedAmount className="block text-xl font-bold tabular" value={totalA} format={formatCurrency} />
                <p className="text-[11px] text-muted-foreground">Delat: {formatCurrency(sharedA)}</p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="truncate text-xs text-muted-foreground">{nameB}</p>
                <AnimatedAmount className="block text-xl font-bold tabular" value={totalB} format={formatCurrency} />
                <p className="text-[11px] text-muted-foreground">Delat: {formatCurrency(sharedB)}</p>
              </div>
            </div>

            <div className="bg-remaining-gradient animate-pop rounded-2xl p-4 text-primary-foreground shadow-soft">
              <p className="text-xs opacity-90">Resultat</p>
              <p className="text-lg font-semibold leading-snug">
                {diff === 0
                  ? "Ni är kvitt — ingen är skyldig den andra något."
                  : `${creditor} ska få ${formatCurrency(diff)} av ${debtor}.`}
              </p>
              {diff > 0 ? (
                <p className="mt-1 flex flex-wrap items-center gap-1 text-xs opacity-90">
                  {debtor}
                  <ArrowRight className="h-3 w-3" />
                  {creditor}
                  <span className="ml-1">
                    (delat {formatCurrency(sharedTotal)} · {nameA} {formatCurrency(expectedA)} / {nameB}{" "}
                    {formatCurrency(sharedTotal - expectedA)})
                  </span>
                </p>
              ) : null}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="outline" className="press w-full" onClick={copy} disabled={diff === 0}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                Kopiera Swish-text
              </Button>
              <Button variant="outline" className="press w-full" onClick={markPaid}>
                Markera som betalt
              </Button>
            </div>

            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Cloud className="h-3 w-3" />
              {user
                ? synced
                  ? "Sparas i molnet — samma uträkning på alla dina enheter."
                  : "Synkar…"
                : "Sparas lokalt. Logga in för synk mellan enheter."}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PersonTable({
  side,
  total,
  privateSum,
  onChange,
  placeholder,
}: {
  side: Side;
  total: number;
  privateSum: number;
  onChange: (s: Side) => void;
  placeholder: string;
}) {
  const [quick, setQuick] = useState("");

  const setRow = (id: string, patch: Partial<Row>) =>
    onChange({ ...side, rows: side.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  const addRow = () => onChange({ ...side, rows: [...side.rows, newRow()] });

  const removeRow = (id: string) => {
    const rows = side.rows.filter((r) => r.id !== id);
    onChange({ ...side, rows: rows.length ? rows : [newRow()] });
  };

  const addQuick = () => {
    const parsed = parseQuickEntry(quick);
    if (!parsed) {
      if (quick.trim()) toast.error('Skriv t.ex. "Mat 350"');
      return;
    }
    const empty = side.rows.find((r) => !r.name.trim() && !r.amount.trim());
    const filled: Row = {
      id: empty?.id ?? Math.random().toString(36).slice(2),
      name: parsed.name,
      amount: String(Math.abs(parsed.amount)),
      shared: true,
    };
    onChange({
      ...side,
      rows: empty ? side.rows.map((r) => (r.id === empty.id ? filled : r)) : [...side.rows, filled],
    });
    setQuick("");
  };

  return (
    <Card className="card-motion animate-rise shadow-soft">
      <CardHeader className="space-y-2 pb-3">
        <Input
          value={side.person}
          onChange={(e) => onChange({ ...side, person: e.target.value })}
          placeholder={placeholder}
          aria-label="Namn"
          className="h-11 text-lg font-semibold"
        />
        <div className="flex gap-2">
          <Input
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addQuick();
              }
            }}
            placeholder='Snabbt: "Mat 350"'
            aria-label="Snabbinmatning"
            className="h-10 flex-1"
          />
          <Button variant="secondary" className="press h-10" onClick={addQuick}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {side.rows.map((row) => (
          <div key={row.id} className="animate-rise flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className={cn("press shrink-0", row.shared ? "text-primary" : "text-muted-foreground")}
              aria-label={row.shared ? "Delad utgift — tryck för privat" : "Privat utgift — tryck för delad"}
              title={row.shared ? "Delas" : "Bara min"}
              onClick={() => setRow(row.id, { shared: !row.shared })}
            >
              {row.shared ? <Users className="h-4 w-4" /> : <User className="h-4 w-4" />}
            </Button>
            <Input
              value={row.name}
              onChange={(e) => setRow(row.id, { name: e.target.value })}
              placeholder="Vad?"
              className="h-11 flex-1"
              aria-label="Beskrivning"
            />
            <Input
              value={row.amount}
              onChange={(e) => setRow(row.id, { amount: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addRow();
                }
              }}
              inputMode="decimal"
              placeholder="kr"
              className={cn("h-11 w-24 text-right", !row.shared && "text-muted-foreground")}
              aria-label="Belopp"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ta bort rad"
              className="press shrink-0 text-muted-foreground hover:text-destructive"
              onClick={() => removeRow(row.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}

        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <Button variant="outline" size="sm" className="press" onClick={addRow}>
            <Plus className="h-4 w-4" />
            Lägg till rad
          </Button>
          <div className="text-right">
            <span className="text-lg font-bold tabular">{formatCurrency(total)}</span>
            {privateSum > 0 ? (
              <p className="text-[11px] text-muted-foreground">varav privat {formatCurrency(privateSum)}</p>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
