import { Link, useNavigate } from "@tanstack/react-router";
import { Wallet, LogOut, Repeat, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function AppHeader({ email }: { email?: string | null | undefined }) {
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    void navigate({ to: "/auth" });
  };

  return (
    <header className="flex flex-wrap items-center gap-3">
      <Link to="/" className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-income text-income-foreground">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Utgiftskoll</h1>
          {email ? (
            <p className="text-xs text-muted-foreground">{email}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Håll koll på din ekonomi</p>
          )}
        </div>
      </Link>

      <nav className="ml-auto flex items-center gap-1">
        <Button asChild variant="ghost" size="sm">
          <Link to="/fasta">
            <Repeat className="h-4 w-4" />
            <span className="hidden sm:inline">Fasta</span>
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/historik">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Historik</span>
          </Link>
        </Button>
        <Button variant="ghost" size="sm" onClick={signOut} aria-label="Logga ut">
          <LogOut className="h-4 w-4" />
        </Button>
      </nav>
    </header>
  );
}
