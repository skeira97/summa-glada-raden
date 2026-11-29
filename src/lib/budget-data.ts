import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type BudgetMonth = {
  id: string;
  month: string;
  income: number;
  savings: number;
};

export type Expense = {
  id: string;
  month_id: string;
  name: string;
  amount: number;
  category: string;
  sort_order: number;
  is_paid: boolean;
};

export type RecurringExpense = {
  id: string;
  name: string;
  amount: number;
  category: string;
  active: boolean;
};

async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Inte inloggad");
  return data.user.id;
}

/** Guard against two parallel seeds (StrictMode/dubbelmontering) för samma månad. */
const seeding = new Set<string>();

/** Seed active recurring expenses into a month that has none yet. */
async function seedRecurring(userId: string, monthId: string) {
  if (seeding.has(monthId)) return;
  seeding.add(monthId);
  try {
    const existing = await supabase
      .from("expenses")
      .select("id")
      .eq("month_id", monthId)
      .limit(1);
    if (existing.error || existing.data?.length) return;

    const recurring = await supabase
      .from("recurring_expenses")
      .select("name, amount, category")
      .eq("active", true);
    if (!recurring.data?.length) return;

    await supabase.from("expenses").insert(
      recurring.data.map((r, i) => ({
        user_id: userId,
        month_id: monthId,
        name: r.name,
        amount: r.amount,
        category: r.category,
        sort_order: i,
      })),
    );
  } finally {
    seeding.delete(monthId);
  }
}


/** Fetch the month row, creating it (and seeding recurring expenses) if missing. */
export function useMonth(monthKey: string, enabled: boolean) {
  return useQuery({
    queryKey: ["month", monthKey],
    enabled,
    queryFn: async (): Promise<BudgetMonth> => {
      const userId = await requireUserId();
      const existing = await supabase
        .from("budget_months")
        .select("id, month, income, savings")
        .eq("month", monthKey)
        .maybeSingle();
      if (existing.error) throw existing.error;
      if (existing.data) {
        await seedRecurring(userId, existing.data.id);
        return existing.data as BudgetMonth;
      }
      // upsert i stället för insert: unik-constraint (user_id, month) gör detta
      // säkert även om två anrop hinner race:a vid snabb månadsnavigering.
      const created = await supabase
        .from("budget_months")
        .upsert({ user_id: userId, month: monthKey }, { onConflict: "user_id,month" })
        .select("id, month, income, savings")
        .single();
      if (created.error) throw created.error;


      // Carry over income from the previous month and seed active fixed costs.
      const prev = await supabase
        .from("budget_months")
        .select("income")
        .lt("month", monthKey)
        .order("month", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (prev.data?.income) {
        await supabase
          .from("budget_months")
          .update({ income: prev.data.income })
          .eq("id", created.data.id);
        created.data.income = prev.data.income;
      }

      await seedRecurring(userId, created.data.id);

      return created.data as BudgetMonth;
    },
  });
}

export function useExpenses(monthId: string | undefined) {
  return useQuery({
    queryKey: ["expenses", monthId],
    enabled: Boolean(monthId),
    queryFn: async (): Promise<Expense[]> => {
      if (!monthId) return [];
      const { data, error } = await supabase
        .from("expenses")
        .select("id, month_id, name, amount, category, sort_order, is_paid")
        .eq("month_id", monthId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Expense[];
    },
  });
}

export function useRecurring() {
  return useQuery({
    queryKey: ["recurring"],
    queryFn: async (): Promise<RecurringExpense[]> => {
      const { data, error } = await supabase
        .from("recurring_expenses")
        .select("id, name, amount, category, active")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as RecurringExpense[];
    },
  });
}

export function useMonthHistory() {
  return useQuery({
    queryKey: ["month-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("budget_months")
        .select("id, month, income, savings, expenses(amount, category)")
        .order("month", { ascending: false })
        .limit(24);
      if (error) throw error;
      return (data ?? []) as Array<
        BudgetMonth & { expenses: { amount: number; category: string }[] }
      >;
    },
  });
}

export function useBudgetMutations(monthKey: string, monthId: string | undefined) {
  const qc = useQueryClient();
  // Utgiftsändringar rör inte budget_months-raden, så "month" invalideras bara
  // av updateMonth — annars skrivs inkomst-/sparfälten över av en refetch mitt i skrivandet.
  const invalidateExpenses = () => {
    void qc.invalidateQueries({ queryKey: ["expenses", monthId] });
    void qc.invalidateQueries({ queryKey: ["month-history"] });
  };
  const invalidateMonth = () => {
    void qc.invalidateQueries({ queryKey: ["month", monthKey] });
    void qc.invalidateQueries({ queryKey: ["month-history"] });
  };


  const updateMonth = useMutation({
    mutationFn: async (patch: Partial<Pick<BudgetMonth, "income" | "savings">>) => {
      const { error } = await supabase.from("budget_months").update(patch).eq("id", monthId!);
      if (error) throw error;
    },
    onSuccess: invalidateMonth,
  });

  const addExpense = useMutation({
    mutationFn: async (input: { name: string; amount: number; category: string; sortOrder: number }) => {
      const userId = await requireUserId();
      const { data, error } = await supabase
        .from("expenses")
        .insert({
          user_id: userId,
          month_id: monthId!,
          name: input.name,
          amount: input.amount,
          category: input.category,
          sort_order: input.sortOrder,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidateExpenses,
  });

  const updateExpense = useMutation({
    mutationFn: async (input: { id: string; patch: Partial<Expense> }) => {
      const { error } = await supabase.from("expenses").update(input.patch).eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: invalidateExpenses,
  });

  const removeExpense = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidateExpenses,
  });

  const setPayment = useMutation({
    mutationFn: async (input: { id: string; isPaid: boolean }) => {
      if (!monthId) throw new Error("Ingen månad vald");
      const userId = await requireUserId();
      const { error, data } = await supabase.from("expenses")
        .update({ is_paid: input.isPaid })
        .eq("id", input.id).eq("month_id", monthId).eq("user_id", userId)
        .select("id").single();
      if (error) throw error;
      return data;
    },
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ["expenses", monthId] });
      const previous = qc.getQueryData<Expense[]>(["expenses", monthId]);
      qc.setQueryData<Expense[]>(["expenses", monthId], (rows) =>
        rows?.map((row) => row.id === input.id ? { ...row, is_paid: input.isPaid } : row));
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) qc.setQueryData(["expenses", monthId], context.previous);
      toast.error("Betalningsstatus kunde inte sparas. Försök igen.");
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ["expenses", monthId] }),
  });

  return { updateMonth, addExpense, updateExpense, removeExpense, setPayment };
}

export function useRecurringMutations() {
  const qc = useQueryClient();
  const invalidate = () => void qc.invalidateQueries({ queryKey: ["recurring"] });

  const add = useMutation({
    mutationFn: async (input: { name: string; amount: number; category: string }) => {
      const userId = await requireUserId();
      const { error } = await supabase.from("recurring_expenses").insert({ ...input, user_id: userId });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async (input: { id: string; patch: Partial<RecurringExpense> }) => {
      const { error } = await supabase
        .from("recurring_expenses")
        .update(input.patch)
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("recurring_expenses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return { add, update, remove };
}
