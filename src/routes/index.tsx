import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, Plus, Trash2, Wallet, Repeat, Circle, CircleCheck } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { AnimatedAmount } from "@/components/AnimatedNumber";
import { useAuth } from "@/hooks/useAuth";

import {
  useBudgetMutations,
  useExpenses,
  useMonth,
  useMonthHistory,
  useRecurring,
  useRecurringMutations,
  type Expense,
} from "@/lib/budget-data";
import {
  CATEGORIES,
  amountOf,
  paymentSummary,
  matchesPaymentFilter,
  type PaymentFilter,

  categoryOf,
  currentMonthKey,
  daysLeftInMonth,
  formatCurrency,
  formatMonthLabel,
  parseAmount,
  parseSignedAmount,
  formatSignedAmount,
  parseQuickEntry,
  shiftMonth,
} from "@/lib/budget";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Utgiftskoll — Håll koll på din ekonomi" },
      { name: "description", content: "Svensk budgetapp: lägg till utgifter, kategorisera, återkommande fasta kostnader och se hur mycket du har kvar att leva på — synkat mellan dator och mobil." },
      { property: "og:title", content: "Utgiftskoll — Håll koll på din ekonomi" },
      { property: "og:description", content: "Svensk budgetapp: lägg till utgifter, kategorisera, återkommande fasta kostnader och se hur mycket du har kvar att leva på." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Laddar…</p>
      </div>
    );
  }

  if (!user) return <Landing />;

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:py-10">
      <div className="stagger mx-auto max-w-xl space-y-6">
        <AppHeader email={user.email} />
        <BudgetApp />
      </div>
    </div>
  );
}

function Landing() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="stagger w-full max-w-md space-y-6 text-center">
        <div className="bg-sunset animate-pop mx-auto flex h-16 w-16 items-center justify-center rounded-3xl text-primary-foreground shadow-soft">
          <Wallet className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Utgiftskoll</h1>
          <p className="text-muted-foreground">
            Håll koll på inkomst, utgifter och hur mycket du har kvar att leva på — varje månad,
            synkat mellan dator och mobil.
          </p>
        </div>
        <ul className="mx-auto space-y-2 text-left text-sm text-muted-foreground">
          <li>• Återkommande fasta utgifter fylls i automatiskt varje ny månad</li>
          <li>• Kategorier visar vart pengarna faktiskt går</li>
          <li>• Dagsbudget för resten av månaden</li>
          <li>• Historik och jämförelse mot förra månaden</li>
        </ul>
        <Button asChild size="lg" className="w-full">
          <Link to="/auth">Kom igång</Link>
        </Button>
      </div>
    </div>
  );
}

function BudgetApp() {
  const [month, setMonth] = useState<string>(currentMonthKey());
  const { data: monthRow, isLoading: monthLoading } = useMonth(month, true);
  const { data: expenses = [] } = useExpenses(monthRow?.id);
  const { data: history = [] } = useMonthHistory();
  const { data: recurring = [] } = useRecurring();
  const { updateMonth, addExpense, updateExpense, removeExpense, setPayment } = useBudgetMutations(
    month,
    monthRow?.id,
  );
  const { add: addRecurring } = useRecurringMutations();

  const [income, setIncome] = useState("");
  const [savings, setSavings] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");
  const payments = useMemo(() => paymentSummary(expenses), [expenses]);
  const visibleExpenses = useMemo(() => expenses.filter((row) => matchesPaymentFilter(row, paymentFilter)), [expenses, paymentFilter]);

  // Synka fälten bara när man byter månad — annars kan en refetch skriva över
  // det man håller på att skriva in.
  useEffect(() => {
    if (!monthRow) return;
    setIncome(monthRow.income ? String(Number(monthRow.income)) : "");
    setSavings(monthRow.savings ? String(Number(monthRow.savings)) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthRow?.id]);

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + amountOf(e), 0),
    [expenses],
  );
  const moneyIn = useMemo(
    () => expenses.reduce((sum, e) => sum + Math.max(0, -amountOf(e)), 0),
    [expenses],
  );
  const savingsNum = parseAmount(savings);
  const incomeNum = parseAmount(income);
  const remaining = incomeNum - totalExpenses - savingsNum;

  const daysLeft = daysLeftInMonth(month);
  const perDay = daysLeft > 0 ? remaining / daysLeft : 0;

  const prevMonthRow = history.find((h) => h.month === shiftMonth(month, -1));
  const prevSpent = prevMonthRow
    ? (prevMonthRow.expenses ?? []).reduce((s, e) => s + amountOf(e), 0)
    : null;
  const diffVsPrev = prevSpent === null ? null : totalExpenses - prevSpent;

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + amountOf(e));
    }
    return [...map.entries()]
      .map(([id, amount]) => ({ ...categoryOf(id), amount }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [expenses]);

  // Nämnare för stapeln: summan av de positiva kategorierna. totalExpenses kan
  // vara 0 eller negativt när pengar in överstiger utgifterna.
  const categoryTotal = useMemo(
    () => byCategory.reduce((s, c) => s + c.amount, 0) || 1,
    [byCategory],
  );


  const [quick, setQuick] = useState("");
  const [quickCategory, setQuickCategory] = useState("ovrigt");

  const submitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickEntry(quick);
    const name = parsed?.name ?? quick.trim();
    if (!name) return;
    addExpense.mutate({
      name,
      amount: parsed?.amount ?? 0,
      category: quickCategory,
      sortOrder: expenses.length,
    });
    setQuick("");
  };



  const savedNames = new Set(recurring.map((r) => r.name.toLowerCase()));

  return (
    <>
      {/* Månadsväljare */}
      <div className="card-motion flex items-center justify-between rounded-xl border bg-card p-2">
        <Button variant="ghost" size="icon" aria-label="Föregående månad" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div key={month} className="animate-month text-center">
          <p className="font-semibold">{formatMonthLabel(month)}</p>
          {daysLeft > 0 ? (
            <p className="text-xs text-muted-foreground">{daysLeft} dagar kvar</p>
          ) : (
            <p className="text-xs text-muted-foreground">Avslutad månad</p>
          )}
        </div>

        <Button variant="ghost" size="icon" aria-label="Nästa månad" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {monthLoading ? (
        <p className="text-sm text-muted-foreground">Laddar månad…</p>
      ) : (
        <>
          <Card className="card-motion animate-rise border-income/25 shadow-soft">
            <CardHeader className="pb-3">
              <CardTitle className="text-income">Inkomst netto</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="tabular text-right text-4xl font-bold tracking-tight text-income">
                <AnimatedAmount value={incomeNum} format={formatCurrency} />
              </p>

              <Label htmlFor="income" className="sr-only">Inkomst netto</Label>
              <Input
                id="income"
                inputMode="decimal"
                placeholder="t.ex. 25 000"
                value={income}
                onChange={(e) => setIncome(e.target.value)}
                onBlur={() => updateMonth.mutate({ income: parseAmount(income) })}
                className="mt-3 h-12 text-right text-lg"
              />
            </CardContent>
          </Card>

          <Card className="card-motion animate-rise border-expense/25 shadow-soft">
            <CardHeader className="pb-3">
              <CardTitle className="text-expense">Utgifter</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3 border-b pb-4">
                <div>
                  <p className="text-xs text-muted-foreground">Kvar att betala</p>
                  <AnimatedAmount value={payments.unpaid} format={formatCurrency} className="tabular block text-xl font-bold text-expense" />
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Redan betalt</p>
                  <AnimatedAmount value={payments.paid} format={formatCurrency} className="tabular block text-xl font-bold text-income" />
                </div>
                <p className="col-span-2 text-xs text-muted-foreground" aria-live="polite">{payments.paidCount} av {payments.count} utgifter betalda</p>
              </div>
              <Tabs value={paymentFilter} onValueChange={(value) => {
                if (value === "all" || value === "unpaid" || value === "paid") setPaymentFilter(value);
              }}>
                <TabsList className="grid h-11 w-full grid-cols-3" aria-label="Betalningsfilter">
                  <TabsTrigger value="all">Alla</TabsTrigger>
                  <TabsTrigger value="unpaid">Obetalda</TabsTrigger>
                  <TabsTrigger value="paid">Betalda</TabsTrigger>
                </TabsList>
              </Tabs>
              {visibleExpenses.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">{paymentFilter === "unpaid" && payments.count > 0 ? "Allt är betalt för månaden!" : paymentFilter === "paid" ? "Inga betalda utgifter ännu." : "Inga utgifter att visa."}</p> : null}
              {visibleExpenses.map((expense) => (
                <ExpenseRow
                  key={expense.id}
                  expense={expense}
                  paymentPending={setPayment.isPending}
                  onTogglePaid={() => setPayment.mutate({ id: expense.id, isPaid: !expense.is_paid })}
                  isRecurring={savedNames.has(expense.name.toLowerCase())}
                  onSave={(patch) => updateExpense.mutate({ id: expense.id, patch })}
                  onRemove={() => removeExpense.mutate(expense.id)}
                  onMakeRecurring={() =>
                    addRecurring.mutate({
                      name: expense.name,
                      amount: Number(expense.amount),
                      category: expense.category,
                    })
                  }
                />
              ))}

              <form onSubmit={submitQuick} className="space-y-2 border-t pt-3">
                <Label htmlFor="quick" className="text-xs text-muted-foreground">
                  Skriv ”Mat 1200” för utgift eller ”Swish +1200” för pengar in
                </Label>

                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <Input
                    id="quick"
                    placeholder="Mat 1200"
                    value={quick}
                    onChange={(e) => setQuick(e.target.value)}
                    className="h-12"
                  />
                  <Button type="submit" size="icon" aria-label="Lägg till utgift" className="h-12 w-12">
                    <Plus className="h-5 w-5" />
                  </Button>
                  <Select value={quickCategory} onValueChange={setQuickCategory}>
                    <SelectTrigger className="col-span-2 h-11" aria-label="Kategori för ny utgift">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </form>
            </CardContent>
          </Card>

          {byCategory.length > 0 ? (
            <Card className="card-motion animate-rise">
              <CardHeader className="pb-4">
                <CardTitle>Vart pengarna går</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                  {byCategory.map((c) => (
                    <div
                      key={c.id}
                      className="bar-grow"
                      style={{
                        width: `${(c.amount / categoryTotal) * 100}%`,
                        backgroundColor: c.color,
                      }}
                    />
                  ))}
                </div>
                <ul className="stagger space-y-1.5">
                  {byCategory.map((c) => (
                    <li key={c.id} className="animate-rise flex items-center gap-2 text-sm">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      <span>{c.label}</span>
                      <span className="ml-auto font-medium">{formatCurrency(c.amount)}</span>
                      <span className="w-12 text-right text-xs text-muted-foreground">
                        {Math.round((c.amount / categoryTotal) * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          <Card className="card-motion animate-rise">
            <CardHeader className="pb-4">
              <CardTitle>Sammanfattning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Totala utgifter</span>
                <AnimatedAmount
                  value={totalExpenses}
                  format={formatCurrency}
                  className="tabular text-2xl font-bold text-expense"
                />

              </div>

              {moneyIn > 0 ? (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Varav pengar in</span>
                  <span className="font-semibold text-income">+{formatCurrency(moneyIn)}</span>
                </div>
              ) : null}


              {diffVsPrev !== null ? (
                <p className="text-xs text-muted-foreground">
                  {diffVsPrev === 0
                    ? "Samma som förra månaden."
                    : diffVsPrev > 0
                      ? `${formatCurrency(diffVsPrev)} mer än förra månaden.`
                      : `${formatCurrency(Math.abs(diffVsPrev))} mindre än förra månaden.`}
                </p>
              ) : null}

              <div className="flex items-center gap-2">
                <Label htmlFor="savings" className="sr-only">Spara</Label>
                <span className="text-muted-foreground">Spara</span>
                <Input
                  id="savings"
                  inputMode="decimal"
                  placeholder="0"
                  value={savings}
                  onChange={(e) => setSavings(e.target.value)}
                  onBlur={() => updateMonth.mutate({ savings: parseAmount(savings) })}
                  className="ml-auto h-11 w-28 text-right sm:w-36"
                />
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <span className="text-muted-foreground">Total summa</span>
                <AnimatedAmount
                  value={totalExpenses + savingsNum}
                  format={formatCurrency}
                  className="tabular text-lg font-semibold"
                />
              </div>

              <div className="bg-remaining-gradient animate-pop rounded-2xl p-5 text-remaining-foreground shadow-soft">
                <span className="text-sm font-medium uppercase tracking-wide opacity-90">
                  Att leva på
                </span>
                <p className="tabular mt-1 text-4xl font-bold tracking-tight">
                  <AnimatedAmount value={remaining} format={formatCurrency} />
                </p>

                {daysLeft > 0 ? (
                  <p className="mt-2 text-sm opacity-90">
                    ≈ {formatCurrency(perDay)} per dag i {daysLeft} dagar
                  </p>
                ) : null}
              </div>

              {incomeNum > 0 && remaining < 0 ? (
                <p className="text-sm font-medium text-expense">
                  Du ligger över din inkomst denna månad. Se över dina största kategorier.
                </p>
              ) : null}
              {incomeNum > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Du gör av med {Math.round(((totalExpenses + savingsNum) / incomeNum) * 100)}% av
                  din inkomst.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}

function ExpenseRow({
  expense,
  paymentPending,
  onTogglePaid,
  isRecurring,
  onSave,
  onRemove,
  onMakeRecurring,
}: {
  expense: Expense;
  paymentPending: boolean;
  onTogglePaid: () => void;
  isRecurring: boolean;
  onSave: (patch: Partial<Expense>) => void;
  onRemove: () => void;
  onMakeRecurring: () => void;
}) {
  const [name, setName] = useState(expense.name);
  const [amount, setAmount] = useState(formatSignedAmount(Number(expense.amount)));
  const isIncome = amountOf(expense) < 0;

  useEffect(() => {
    setName(expense.name);
    setAmount(formatSignedAmount(Number(expense.amount)));
  }, [expense.id, expense.name, expense.amount]);

  return (
    <div className="card-motion animate-rise space-y-2 rounded-2xl border bg-card p-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
        {amountOf(expense) > 0 ? <Button
          variant="ghost"
          size="icon"
          aria-label={expense.is_paid ? `Markera ${expense.name} som obetald` : `Markera ${expense.name} som betald`}
          title={expense.is_paid ? "Betald – tryck för att ångra" : "Markera som betald"}
          aria-pressed={expense.is_paid}
          disabled={paymentPending}
          onClick={onTogglePaid}
          className={cn("h-11 w-11 shrink-0", expense.is_paid ? "text-income" : "text-muted-foreground")}
        >
          {expense.is_paid ? <CircleCheck className="h-6 w-6" /> : <Circle className="h-6 w-6" />}
        </Button> : <span
          className="h-9 w-2 shrink-0 rounded-full"
          style={{
            backgroundColor: isIncome ? "var(--income)" : categoryOf(expense.category).color,
          }}
          aria-hidden
        />}
        <Input
          aria-label="Namn på utgift"
          placeholder="Namn på utgift"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name !== expense.name && onSave({ name })}

          className="h-11 font-medium"
        />
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <Input
          aria-label="Summa"
          inputMode="text"
          placeholder="kr"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onBlur={() =>
            parseSignedAmount(amount) !== Number(expense.amount) &&
            onSave({ amount: parseSignedAmount(amount) })
          }
          className={cn(
            "h-11 min-w-[3.5rem] max-w-[6rem] field-sizing-content text-right text-base font-semibold",
            isIncome && "text-income",
          )}
        />

        <Select value={expense.category} onValueChange={(v) => onSave({ category: v })}>
          <SelectTrigger
            className="h-11 w-full min-w-0 text-xs sm:text-sm [&>span]:line-clamp-none [&>span]:truncate"
            aria-label="Kategori"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Spara som fast utgift"
            title="Spara som fast utgift"
            disabled={isRecurring || !expense.name}
            onClick={onMakeRecurring}
            className={cn(
              "h-10 w-10 shrink-0 sm:h-11 sm:w-11",
              isRecurring ? "text-income" : "text-muted-foreground",
            )}
          >
            <Repeat className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Ta bort utgift"
            onClick={onRemove}
            className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive sm:h-11 sm:w-11"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
