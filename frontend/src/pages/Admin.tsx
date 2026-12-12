import { useState } from "react";
import { Link } from "react-router-dom";
import { Show, SignIn, UserButton, useAuth, useClerk } from "@clerk/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Logo from "@/components/site/Logo";
import { AuthLayout } from "@/pages/Auth";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { BARBERS, formatDateShort, type Appointment, type Me } from "@/lib/booking";
import { cn } from "@/lib/utils";

type When = "upcoming" | "past" | "all";
const WHEN_LABELS: Record<When, string> = { upcoming: "Próximas", past: "Anteriores", all: "Todas" };
const BARBER_LABELS: Record<string, string> = { all: "Todos os barbeiros", pedro: "Pedro", ruben: "Ruben" };
const STATUS_LABELS: Record<string, string> = { all: "Todos os estados", confirmed: "Confirmadas", cancelled: "Canceladas" };

function useToken() {
  const { getToken, userId } = useAuth();
  return { getToken, userId };
}

function Appointments() {
  const { getToken, userId } = useToken();
  const qc = useQueryClient();
  const [when, setWhen] = useState<When>("upcoming");
  const [barber, setBarber] = useState("all");
  const [status, setStatus] = useState("all");
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  const params = new URLSearchParams({ when });
  if (barber !== "all") params.set("barber_id", barber);
  if (status !== "all") params.set("status", status);

  const list = useQuery({
    queryKey: ["admin-appointments", userId, when, barber, status],
    queryFn: async () => apiGet<Appointment[]>(`/admin/appointments?${params.toString()}`, await getToken()),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => apiPost<Appointment>(`/admin/appointments/${id}/cancel`, undefined, await getToken()),
    onSuccess: (a) => {
      toast.success("Marcação cancelada", { description: `${a.name} · ${formatDateShort(a.date)} ${a.time}` });
      setToCancel(null);
      qc.invalidateQueries({ queryKey: ["admin-appointments"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-mist pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex border border-ink" role="tablist">
          {(Object.keys(WHEN_LABELS) as When[]).map((w) => (
            <button
              key={w}
              type="button"
              role="tab"
              aria-selected={when === w}
              onClick={() => setWhen(w)}
              data-testid={`admin-filter-${w}`}
              className={cn(
                "h-10 flex-1 px-5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors sm:flex-none",
                when === w ? "bg-ink text-white" : "text-ink hover:bg-mist",
              )}
            >
              {WHEN_LABELS[w]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Select value={barber} onValueChange={(v: string) => setBarber(v)}>
            <SelectTrigger className="h-10 min-w-44 rounded-none" data-testid="admin-barber-filter">
              <SelectValue>{(v) => BARBER_LABELS[v as string]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os barbeiros</SelectItem>
              {BARBERS.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(v: string) => setStatus(v)}>
            <SelectTrigger className="h-10 min-w-44 rounded-none" data-testid="admin-status-filter">
              <SelectValue>{(v) => STATUS_LABELS[v as string]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os estados</SelectItem>
              <SelectItem value="confirmed">Confirmadas</SelectItem>
              <SelectItem value="cancelled">Canceladas</SelectItem>
            </SelectContent>
          </Select>
          <button
            type="button"
            onClick={() => list.refetch()}
            data-testid="admin-refresh-button"
            aria-label="Atualizar"
            className="inline-flex size-10 items-center justify-center border border-mist transition-colors hover:border-ink"
          >
            <RefreshCw className={cn("size-4", list.isFetching && "animate-spin")} />
          </button>
        </div>
      </div>

      {list.isPending ? (
        <div className="flex items-center gap-3 py-16 text-sm text-stone"><Loader2 className="size-4 animate-spin" /> A carregar…</div>
      ) : list.isError ? (
        <p className="py-16 text-sm text-stone" data-testid="admin-list-error">{errorMessage(list.error, "Não foi possível carregar as marcações.")}</p>
      ) : list.data.length === 0 ? (
        <p className="py-16 text-sm text-stone" data-testid="admin-empty">Sem marcações para os filtros selecionados.</p>
      ) : (
        <>
          <p className="py-4 text-xs text-stone" data-testid="admin-count">{list.data.length} marcação(ões)</p>
          <Table data-testid="admin-appointments-table">
            <TableHeader>
              <TableRow className="border-ink">
                {["Data", "Hora", "Serviço", "Barbeiro", "Cliente", "Referência", "Estado", ""].map((h) => (
                  <TableHead key={h} className="text-[10px] font-semibold uppercase tracking-[0.2em] text-stone">{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.map((a) => (
                <TableRow key={a.id} data-testid={`admin-row-${a.code}`} className="border-mist">
                  <TableCell className="font-medium tabular-nums">{formatDateShort(a.date)}</TableCell>
                  <TableCell className="tabular-nums">{a.time}–{a.end_time}</TableCell>
                  <TableCell>{a.service_name}</TableCell>
                  <TableCell>{a.barber_name}</TableCell>
                  <TableCell>
                    <p className="font-medium">{a.name}</p>
                    <p className="text-xs text-stone">{a.phone} · {a.email}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{a.code}</TableCell>
                  <TableCell>
                    <span
                      data-testid={`admin-status-${a.code}`}
                      className={cn(
                        "inline-block px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.15em]",
                        a.status === "confirmed" ? "bg-forest text-white" : "bg-mist text-stone",
                      )}
                    >
                      {a.status === "confirmed" ? "Confirmada" : "Cancelada"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {a.status === "confirmed" && (
                      <button
                        type="button"
                        onClick={() => setToCancel(a)}
                        data-testid={`admin-cancel-${a.code}`}
                        className="h-9 border border-ink px-4 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors hover:bg-ink hover:text-white"
                      >
                        Cancelar
                      </button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}

      <Dialog open={toCancel !== null} onOpenChange={(o) => !o && setToCancel(null)}>
        <DialogContent className="rounded-none" data-testid="admin-cancel-dialog">
          <DialogHeader>
            <DialogTitle>Cancelar marcação?</DialogTitle>
            <DialogDescription>
              {toCancel && `${toCancel.name} · ${toCancel.service_name} com ${toCancel.barber_name} · ${formatDateShort(toCancel.date)} às ${toCancel.time}. O horário volta a ficar disponível.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              data-testid="admin-cancel-dismiss"
              className="h-10 border border-mist px-5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors hover:border-ink"
            >
              Manter
            </DialogClose>
            <button
              type="button"
              disabled={cancel.isPending}
              onClick={() => toCancel && cancel.mutate(toCancel.id)}
              data-testid="admin-cancel-confirm"
              className="inline-flex h-10 items-center gap-2 bg-ink px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-forest disabled:opacity-60"
            >
              {cancel.isPending && <Loader2 className="size-3.5 animate-spin" />}
              Cancelar marcação
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminContent() {
  const { getToken, userId } = useToken();
  const { signOut } = useClerk();
  const me = useQuery({
    queryKey: ["me", userId],
    queryFn: async () => apiGet<Me>("/me", await getToken()),
  });

  if (me.isPending) return <div className="flex items-center gap-3 py-24 text-sm text-stone"><Loader2 className="size-4 animate-spin" /> A verificar acesso…</div>;
  if (me.isError) return <p className="py-24 text-sm text-stone" data-testid="admin-me-error">{errorMessage(me.error, "Não foi possível verificar o acesso.")}</p>;
  if (me.data.role !== "admin")
    return (
      <div className="max-w-lg py-24" data-testid="admin-no-access">
        <h2 className="text-3xl font-black uppercase tracking-tight">Sem acesso</h2>
        <p className="mt-4 text-sm leading-relaxed text-stone">
          Esta conta não está autorizada a aceder às marcações.
        </p>
        <button
          type="button"
          onClick={() => signOut({ redirectUrl: "/admin" })}
          data-testid="admin-no-access-signout"
          className="mt-8 h-11 border border-ink px-5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors hover:bg-ink hover:text-white"
        >
          Terminar sessão
        </button>
      </div>
    );

  return (
    <div>
      <div className="py-12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-stone">Administração</p>
        <h1 className="mt-3 text-4xl font-black uppercase tracking-tight sm:text-5xl">Marcações</h1>
      </div>
      <Appointments />
    </div>
  );
}

export default function Admin() {
  return (
    <>
      <Show when="signed-out">
        {/* Login lives on /admin itself (hash routing keeps the URL), nothing on the public site links here. */}
        <AuthLayout>
          <SignIn
            routing="hash"
            forceRedirectUrl="/admin"
            withSignUp={false}
            transferable={false}
            signUpUrl="/admin"
            appearance={{ elements: { footerAction: { display: "none" } } }}
          />
        </AuthLayout>
      </Show>
      <Show when="signed-in">
        <AdminShell />
      </Show>
    </>
  );
}

function AdminShell() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-white/10 bg-ink">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6 lg:px-10">
          <Link to="/" data-testid="admin-logo-link"><Logo /></Link>
          <div className="flex items-center gap-6">
            <Link to="/" data-testid="admin-back-site-link" className="hidden text-[11px] uppercase tracking-[0.2em] text-mist/80 transition-colors hover:text-white sm:inline">
              Ver site
            </Link>
            <Show when="signed-in">
              <UserButton />
            </Show>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 pb-24 lg:px-10">
        <AdminContent />
      </main>
      <Toaster position="bottom-right" />
    </div>
  );
}
