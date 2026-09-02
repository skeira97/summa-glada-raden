import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, ArrowRight } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { AnimatedAmount } from "@/components/AnimatedNumber";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, parseAmount } from "@/lib/budget";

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

type Row = { id: string; name: string; amount: string };
type Side = { person: string; rows: Row[] };

const newRow = (): Row => ({
  id: Math.random().toString(36).slice(2),
  name: "",
  amount: "",
});

const initialSide = (person: string): Side => ({
  person,
  rows: [newRow(), newRow(), newRow()],
});

const STORAGE_KEY = "utgiftskoll:utrakning";

function UtrakningPage() {
  const { user } = useAuth();
  const [a, setA] = useState<Side>(() => initialSide(""));
  const [b, setB] = useState<Side>(() => initialSide(""));
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { a: Side; b: Side };
        if (parsed.a?.rows?.length) setA(parsed.a);
        if (parsed.b?.rows?.length) setB(parsed.b);
      }
    } catch {
      /* ignorera trasig data */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a, b }));
  }, [a, b, hydrated]);

  const totalA = a.rows.reduce((s, r) => s + parseAmount(r.amount), 0);
  const totalB = b.rows.reduce((s, r) => s + parseAmount(r.amount), 0);
  const nameA = a.person.trim() || "Person 1";
  const nameB = b.person.trim() || "Person 2";
  const diff = Math.abs(totalA - totalB) / 2;

  const reset = () => {
    setA(initialSide(a.person));
    setB(initialSide(b.person));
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

        <PersonTable side={a} total={totalA} onChange={setA} placeholder="t.ex. Mimmi" />
        <PersonTable side={b} total={totalB} onChange={setB} placeholder="t.ex. Alexander" />

        <Card className="card-motion animate-rise shadow-soft">
          <CardHeader>
            <CardTitle>Summering</CardTitle>
            <CardDescription>Så jämnas kostnaderna ut mellan er.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border p-3">
                <p className="truncate text-xs text-muted-foreground">{nameA}</p>
                <AnimatedAmount className="block text-xl font-bold tabular" value={totalA} format={formatCurrency} />
              </div>
              <div className="rounded-xl border p-3">
                <p className="truncate text-xs text-muted-foreground">{nameB}</p>
                <AnimatedAmount className="block text-xl font-bold tabular" value={totalB} format={formatCurrency} />
              </div>
            </div>

            <div className="bg-remaining-gradient animate-pop rounded-2xl p-4 text-primary-foreground shadow-soft">
              <p className="text-xs opacity-90">Resultat</p>
              <p className="text-lg font-semibold leading-snug">
                {diff === 0
                  ? "Ni är kvitt — ingen är skyldig den andra något."
                  : totalA > totalB
                    ? `${nameA} ska få ${formatCurrency(diff)} av ${nameB}.`
                    : `${nameB} ska få ${formatCurrency(diff)} av ${nameA}.`}
              </p>
              {diff > 0 ? (
                <p className="mt-1 flex items-center gap-1 text-xs opacity-90">
                  {totalA > totalB ? nameB : nameA}
                  <ArrowRight className="h-3 w-3" />
                  {totalA > totalB ? nameA : nameB}
                  <span className="ml-1">
                    (total {formatCurrency(totalA + totalB)}, {formatCurrency((totalA + totalB) / 2)} var)
                  </span>
                </p>
              ) : null}
            </div>

            <Button variant="outline" className="w-full" onClick={reset}>
              Rensa alla belopp
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PersonTable({
  side,
  total,
  onChange,
  placeholder,
}: {
  side: Side;
  total: number;
  onChange: (s: Side) => void;
  placeholder: string;
}) {
  const setRow = (id: string, patch: Partial<Row>) =>
    onChange({ ...side, rows: side.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  const addRow = () => onChange({ ...side, rows: [...side.rows, newRow()] });

  const removeRow = (id: string) => {
    const rows = side.rows.filter((r) => r.id !== id);
    onChange({ ...side, rows: rows.length ? rows : [newRow()] });
  };

  return (
    <Card className="card-motion animate-rise shadow-soft">
      <CardHeader className="pb-3">
        <Input
          value={side.person}
          onChange={(e) => onChange({ ...side, person: e.target.value })}
          placeholder={placeholder}
          aria-label="Namn"
          className="h-11 text-lg font-semibold"
        />
      </CardHeader>
      <CardContent className="space-y-2">
        {side.rows.map((row) => (
          <div key={row.id} className="animate-rise flex items-center gap-2">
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
              className="h-11 w-28 text-right"
              aria-label="Belopp"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ta bort rad"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => removeRow(row.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}

        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onClick={addRow}>
            <Plus className="h-4 w-4" />
            Lägg till rad
          </Button>
          <span className="text-lg font-bold">{formatCurrency(total)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
