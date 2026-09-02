import { Link, useNavigate } from "@tanstack/react-router";
import { Wallet, LogOut, Repeat, BarChart3, Calculator } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";

export function AppHeader({ email }: { email?: string | null | undefined }) {
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    void navigate({ to: "/auth" });
  };

  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:flex-wrap">
      <Link to="/" className="press flex min-w-0 items-center gap-3">
        <div className="bg-sunset animate-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-primary-foreground shadow-soft">
          <Wallet className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-foreground">Utgiftskoll</h1>
          <p className="truncate text-xs text-muted-foreground">
            {email ? email : "Håll koll på din ekonomi"}
          </p>
        </div>
      </Link>

      <nav className="flex items-center gap-1 sm:ml-auto [&_a]:press [&_button]:press">
        <Button asChild variant="ghost" size="sm">
          <Link to="/fasta">
            <Repeat className="h-4 w-4" />
            <span className="hidden sm:inline">Fasta</span>
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/utrakning">
            <Calculator className="h-4 w-4" />
            <span className="hidden sm:inline">Uträkning</span>
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/historik">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Historik</span>
          </Link>
        </Button>

        <ThemeToggle />
        <Button variant="ghost" size="sm" onClick={signOut} aria-label="Logga ut">
          <LogOut className="h-4 w-4" />
        </Button>
      </nav>
    </header>
  );
}
