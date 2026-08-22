import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Wallet } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Utgiftskoll — Håll koll på din ekonomi" },
      { name: "description", content: "Enkel svensk utgifts- och inkomsttracker. Lägg till utgifter, se totalsumma och hur mycket du har kvar att leva på." },
      { property: "og:title", content: "Utgiftskoll — Håll koll på din ekonomi" },
      { property: "og:description", content: "Enkel svensk utgifts- och inkomsttracker. Lägg till utgifter, se totalsumma och hur mycket du har kvar att leva på." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Expense = {
  id: string;
  name: string;
  amount: string;
};

type AppState = {
  income: string;
  savings: string;
  expenses: Expense[];
};

const STORAGE_KEY = "utgiftskoll-state-v1";

const initialExpense = (): Expense => ({
  id: crypto.randomUUID(),
  name: "",
  amount: "",
});

const defaultState: AppState = {
  income: "",
  savings: "",
  expenses: [initialExpense()],
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    maximumFractionDigits: 0,
  }).format(value);
}

function parseAmount(value: string): number {
  const cleaned = value.replace(/\s/g, "").replace(",", ".");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function Index() {
  const [income, setIncome] = useState<string>(defaultState.income);
  const [savings, setSavings] = useState<string>(defaultState.savings);
  const [expenses, setExpenses] = useState<Expense[]>(defaultState.expenses);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        setIncome(parsed.income ?? "");
        setSavings(parsed.savings ?? "");
        setExpenses(
          Array.isArray(parsed.expenses) && parsed.expenses.length > 0
            ? parsed.expenses
            : [initialExpense()],
        );
      }
    } catch {
      // ignore corrupt storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const state: AppState = { income, savings, expenses };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [income, savings, expenses, hydrated]);

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + parseAmount(e.amount), 0),
    [expenses],
  );

  const remaining = useMemo(
    () => parseAmount(income) - totalExpenses - parseAmount(savings),
    [income, totalExpenses, savings],
  );

  const updateExpense = (id: string, patch: Partial<Expense>) => {
    setExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    );
  };

  const addExpense = () => {
    setExpenses((prev) => [...prev, initialExpense()]);
  };

  const removeExpense = (id: string) => {
    setExpenses((prev) => {
      if (prev.length <= 1) {
        return [initialExpense()];
      }
      return prev.filter((e) => e.id !== id);
    });
  };

  const handleIncomeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const firstName = document.getElementById(`expense-name-${expenses[0]?.id}`);
      firstName?.focus();
    }
  };

  const handleExpenseKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (index === expenses.length - 1) {
        addExpense();
        // focus the new row's name input in the next tick
        setTimeout(() => {
          const inputs = document.querySelectorAll<HTMLInputElement>("[id^='expense-name-']");
          inputs[inputs.length - 1]?.focus();
        }, 0);
      } else {
        const next = document.getElementById(`expense-name-${expenses[index + 1]?.id}`);
        next?.focus();
      }
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-income text-income-foreground">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Utgiftskoll
            </h1>
            <p className="text-sm text-muted-foreground">
              Håll koll på din ekonomi
            </p>
          </div>
        </div>

        <Card className="border-income/20">
          <CardHeader className="pb-4">
            <CardTitle className="text-income">Inkomst netto</CardTitle>
          </CardHeader>
          <CardContent>
            <Label htmlFor="income" className="sr-only">
              Inkomst netto
            </Label>
            <Input
              id="income"
              type="text"
              inputMode="decimal"
              placeholder="t.ex. 25 000"
              value={income}
              onChange={(e) => setIncome(e.target.value)}
              onKeyDown={handleIncomeKeyDown}
              className="text-right text-lg"
            />
            <p className="mt-2 text-right text-2xl font-semibold text-income">
              {formatCurrency(parseAmount(income))}
            </p>
          </CardContent>
        </Card>

        <Card className="border-expense/20">
          <CardHeader className="pb-4">
            <CardTitle className="text-expense">Utgifter</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {expenses.map((expense, index) => (
              <div key={expense.id} className="flex items-end gap-2">
                <div className="flex-1">
                  <Label htmlFor={`expense-name-${expense.id}`} className="sr-only">
                    Utgift
                  </Label>
                  <Input
                    id={`expense-name-${expense.id}`}
                    type="text"
                    placeholder="Namn på utgift"
                    value={expense.name}
                    onChange={(e) =>
                      updateExpense(expense.id, { name: e.target.value })
                    }
                    onKeyDown={(e) => handleExpenseKeyDown(e, index)}
                  />
                </div>
                <div className="w-28 sm:w-36">
                  <Label htmlFor={`expense-amount-${expense.id}`} className="sr-only">
                    Summa
                  </Label>
                  <Input
                    id={`expense-amount-${expense.id}`}
                    type="text"
                    inputMode="decimal"
                    placeholder="kr"
                    value={expense.amount}
                    onChange={(e) =>
                      updateExpense(expense.id, { amount: e.target.value })
                    }
                    onKeyDown={(e) => handleExpenseKeyDown(e, index)}
                    className="text-right"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeExpense(expense.id)}
                  aria-label="Ta bort utgift"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={addExpense}
            >
              <Plus className="h-4 w-4" />
              Lägg till utgift
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Sammanfattning</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Totala utgifter</span>
              <span className="font-semibold text-expense">
                {formatCurrency(totalExpenses)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="savings" className="sr-only">
                Spara
              </Label>
              <span className="text-muted-foreground">Spara</span>
              <Input
                id="savings"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={savings}
                onChange={(e) => setSavings(e.target.value)}
                className="ml-auto w-28 text-right sm:w-36"
              />
            </div>
            <div className="flex items-center justify-between border-t pt-4">
              <span className="text-muted-foreground">Total summa</span>
              <span className="font-semibold">
                {formatCurrency(totalExpenses + parseAmount(savings))}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-remaining p-4 text-remaining-foreground">
              <span className="font-medium">Att leva på</span>
              <span className="text-2xl font-bold">
                {formatCurrency(remaining)}
              </span>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Dina siffror sparas automatiskt i den här webbläsaren.
        </p>
      </div>
    </div>
  );
}
