import { Link } from "react-router-dom";
import Logo from "@/components/site/Logo";

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <Logo className="h-14 self-start" />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-stone">Área reservada</p>
          <h1 className="mt-5 text-5xl font-black uppercase leading-[0.95] tracking-tight">Gestão de marcações</h1>
        </div>
        <p className="text-xs text-stone">Acesso exclusivo à administração.</p>
      </div>
      <div className="flex flex-col items-center justify-center gap-8 px-4 py-12">
        <div className="rounded-[6px] bg-ink px-6 py-4 lg:hidden">
          <Logo className="h-12" />
        </div>
        {children}
        <Link to="/" data-testid="auth-back-home-link" className="text-xs uppercase tracking-[0.2em] text-stone transition-colors hover:text-ink">
          ← Voltar ao site
        </Link>
      </div>
    </div>
  );
}
