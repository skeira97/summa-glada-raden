import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { useRecurring, useRecurringMutations } from "@/lib/budget-data";
import { CATEGORIES, formatCurrency, parseAmount } from "@/lib/budget";

export const Route = createFileRoute("/fasta")({
  head: () => ({
    meta: [
      { title: "Fasta utgifter — Utgiftskoll" },
      { name: "description", content: "Hantera dina återkommande fasta utgifter så de fylls i automatiskt varje ny månad." },
      { property: "og:title", content: "Fasta utgifter — Utgiftskoll" },
      { property: "og:description", content: "Hantera dina återkommande fasta utgifter så de fylls i automatiskt varje ny månad." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FastaPage,
});

function FastaPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:py-10">
      <div className="stagger mx-auto max-w-xl space-y-6">
        <AppHeader email={user?.email} />
        {user ? <RecurringManager /> : null}
      </div>
    </div>
  );
}

function RecurringManager() {
  const { data: items = [], isLoading } = useRecurring();
  const { add, update, remove } = useRecurringMutations();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("boende");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    add.mutate({ name: name.trim(), amount: parseAmount(amount), category });
    setName("");
    setAmount("");
  };

  const total = items
    .filter((i) => i.active)
    .reduce((sum, i) => sum + Number(i.amount), 0);

  return (
    <Card className="card-motion animate-rise shadow-soft">
      <CardHeader>
        <CardTitle>Fasta utgifter</CardTitle>
        <CardDescription>
          Dessa läggs in automatiskt när en ny månad skapas. Stäng av en rad för att pausa den.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Laddar…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Inga fasta utgifter än. Lägg till din hyra, ditt mobilabonnemang och liknande nedan.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-2 rounded-lg border p-2">
                <Switch
                  checked={item.active}
                  onCheckedChange={(v) => update.mutate({ id: item.id, patch: { active: v } })}
                  aria-label={`Aktivera ${item.name}`}
                />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-medium ${item.active ? "" : "text-muted-foreground line-through"}`}>
                    {item.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {CATEGORIES.find((c) => c.id === item.category)?.label ?? "Övrigt"}
                  </p>
                </div>
                <span className="text-sm font-semibold">{formatCurrency(Number(item.amount))}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Ta bort"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => remove.mutate(item.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t pt-3 text-sm">
          <span className="text-muted-foreground">Summa aktiva fasta utgifter</span>
          <span className="font-semibold text-expense">{formatCurrency(total)}</span>
        </div>

        <form onSubmit={submit} className="space-y-2 border-t pt-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <Label htmlFor="rec-name" className="sr-only">Namn</Label>
              <Input id="rec-name" placeholder="t.ex. Hyra" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="w-28">
              <Label htmlFor="rec-amount" className="sr-only">Belopp</Label>
              <Input id="rec-amount" inputMode="decimal" placeholder="kr" className="text-right" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Lägg till
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
