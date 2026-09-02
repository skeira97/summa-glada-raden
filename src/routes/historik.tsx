import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { useMonthHistory } from "@/lib/budget-data";
import { formatCurrency, formatMonthLabel } from "@/lib/budget";
import { TrendingDown, TrendingUp } from "lucide-react";
import { AnimatedAmount } from "@/components/AnimatedNumber";

export const Route = createFileRoute("/historik")({
  head: () => ({
    meta: [
      { title: "Historik — Utgiftskoll" },
      { name: "description", content: "Jämför dina månader: inkomst, utgifter och hur mycket du hade kvar att leva på." },
      { property: "og:title", content: "Historik — Utgiftskoll" },
      { property: "og:description", content: "Jämför dina månader: inkomst, utgifter och hur mycket du hade kvar att leva på." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistorikPage,
});

function HistorikPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:py-10">
      <div className="stagger mx-auto max-w-xl space-y-6">
        <AppHeader email={user?.email} />
        {user ? <History /> : null}
      </div>
    </div>
  );
}

function History() {
  const { data: months = [], isLoading } = useMonthHistory();

  const rows = useMemo(
    () =>
      months.map((m) => {
        const spent = (m.expenses ?? []).reduce((s, e) => s + Number(e.amount), 0);
        return {
          id: m.id,
          month: m.month,
          income: Number(m.income),
          savings: Number(m.savings),
          spent,
          left: Number(m.income) - spent - Number(m.savings),
        };
      }),
    [months],
  );

  const max = Math.max(1, ...rows.map((r) => Math.max(r.income, r.spent)));
  const avgLeft = rows.length
    ? rows.reduce((s, r) => s + r.left, 0) / rows.length
    : 0;

  return (
    <>
      <Card className="card-motion animate-rise shadow-soft">
        <CardHeader>
          <CardTitle>Historik</CardTitle>
          <CardDescription>Dina senaste månader, nyast först.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Laddar…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ingen historik än.</p>
          ) : (
            <>
              <div className="animate-pop flex items-center justify-between rounded-lg bg-muted p-3 text-sm">
                <span className="text-muted-foreground">Snitt kvar att leva på</span>
                <AnimatedAmount className="font-semibold tabular" value={avgLeft} format={formatCurrency} />
              </div>
              <ul className="stagger space-y-4">
                {rows.map((r, i) => {
                  const prev = rows[i + 1];
                  const diff = prev ? r.spent - prev.spent : 0;
                  return (
                    <li key={r.id} className="animate-rise space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="font-medium">{formatMonthLabel(r.month)}</span>
                        <span className="text-sm font-semibold tabular text-remaining">
                          {formatCurrency(r.left)} kvar
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 rounded-full bg-muted">
                          <div
                            className="bar-grow h-2 rounded-full bg-income"
                            style={{ width: `${(r.income / max) * 100}%` }}
                          />
                        </div>
                        <div className="h-2 rounded-full bg-muted">
                          <div
                            className="bar-grow h-2 rounded-full bg-expense"
                            style={{ width: `${(r.spent / max) * 100}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>Inkomst {formatCurrency(r.income)}</span>
                        <span>Utgifter {formatCurrency(r.spent)}</span>
                        {prev ? (
                          <span className={`ml-auto flex items-center gap-1 ${diff > 0 ? "text-expense" : "text-income"}`}>
                            {diff > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {formatCurrency(Math.abs(diff))} mot förra
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
