import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { ApiError, apiGet, apiPost, errorMessage } from "@/lib/api";
import {
  BARBERS,
  SERVICES,
  addDays,
  formatDateLong,
  isoToDate,
  weekday,
  type Appointment,
  type AppointmentCreate,
  type Availability,
  type ShopConfig,
} from "@/lib/booking";
import { cn } from "@/lib/utils";

const ANY = "any";

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone">{children}</p>;
}

const tile =
  "rounded-[6px] border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";
const tileIdle = "border-mist bg-white text-ink hover:border-ink";
const tileActive = "border-ink bg-ink text-white";
const fieldCls =
  "h-12 w-full rounded-[6px] border border-mist bg-white px-4 text-[15px] text-ink outline-none transition-colors placeholder:text-stone focus:border-ink";

function short(iso: string, opt: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("pt-PT", { ...opt, timeZone: "UTC" }).format(isoToDate(iso)).replace(".", "");
}

export default function Booking() {
  const qc = useQueryClient();
  const [week, setWeek] = useState(0);
  const [date, setDate] = useState("");
  const [barberId, setBarberId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState("");
  const [result, setResult] = useState<Appointment | null>(null);

  const config = useQuery({ queryKey: ["config"], queryFn: () => apiGet<ShopConfig>("/config") });
  const cfg = config.data && !config.isError ? config.data : null;
  const ready = Boolean(date && barberId && serviceId);
  const availability = useQuery({
    queryKey: ["availability", serviceId, barberId, date],
    queryFn: () => apiGet<Availability>(`/availability?service_id=${serviceId}&barber_id=${barberId}&date=${date}`),
    enabled: ready,
    refetchInterval: 60_000,
  });

  const service = SERVICES.find((s) => s.id === serviceId);
  const totalDays = cfg ? Math.round((isoToDate(cfg.max_date).getTime() - isoToDate(cfg.today).getTime()) / 86_400_000) + 1 : 0;
  const lastWeek = Math.max(0, Math.ceil(totalDays / 7) - 1);
  const days = cfg
    ? Array.from({ length: 7 }, (_, i) => week * 7 + i).filter((i) => i < totalDays).map((i) => addDays(cfg.today, i))
    : [];

  const book = useMutation({
    mutationFn: (body: AppointmentCreate) => apiPost<Appointment>("/appointments", body),
    onSuccess: (appt) => {
      setResult(appt);
      qc.invalidateQueries({ queryKey: ["availability"] });
      toast.success("Marcação confirmada", { description: `Referência ${appt.code}` });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        setTime("");
        qc.invalidateQueries({ queryKey: ["availability"] });
      }
      const msg = errorMessage(err);
      setFormError(msg);
      toast.error(msg);
    },
  });

  const choose = (setter: (v: string) => void, v: string) => {
    setter(v);
    setTime("");
    setFormError("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!ready || !time) return setFormError("Escolha dia, barbeiro, serviço e hora.");
    if (name.trim().length < 2) return setFormError("Introduza o seu nome.");
    if (phone.replace(/\D/g, "").length < 9) return setFormError("Introduza um telefone válido.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setFormError("Introduza um e-mail válido.");
    book.mutate({ service_id: serviceId, barber_id: barberId, date, time, name: name.trim(), phone: phone.trim(), email: email.trim() });
  };

  const reset = () => {
    setResult(null);
    setDate("");
    setBarberId("");
    setServiceId("");
    setTime("");
    setName("");
    setPhone("");
    setEmail("");
    setFormError("");
  };

  if (result) {
    return (
      <div data-testid="booking-success" className="bh-fade-up p-6 sm:p-8">
        <div className="flex size-11 items-center justify-center rounded-[6px] bg-forest text-white">
          <Check className="size-5" />
        </div>
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone">Marcação confirmada</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">Obrigado, {result.name.split(" ")[0]}.</h2>
        <p className="mt-2 text-sm leading-relaxed text-stone">A sua marcação ficou registada. Guarde a referência abaixo.</p>
        <dl className="mt-6 divide-y divide-mist border-y border-mist">
          {[
            ["Referência", result.code],
            ["Serviço", `${result.service_name} · ${result.duration} min`],
            ["Barbeiro", result.barber_name],
            ["Dia", formatDateLong(result.date)],
            ["Hora", `${result.time} – ${result.end_time}`],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 py-3 text-sm">
              <dt className="text-stone">{k}</dt>
              <dd className="text-right font-semibold first-letter:uppercase" data-testid={`booking-success-${k.toLowerCase()}`}>{v}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={reset}
          data-testid="booking-new-button"
          className="mt-6 h-12 w-full rounded-[6px] border border-ink text-sm font-semibold transition-colors hover:bg-ink hover:text-white"
        >
          Fazer nova marcação
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate data-testid="booking-form" className="space-y-8 p-5 sm:p-6">
      {/* 1 · Dia */}
      <div>
        <Label>Escolha o dia</Label>
        {config.isError ? (
          <p className="rounded-[6px] border border-mist p-4 text-sm text-stone" data-testid="booking-unavailable">
            A marcação online está temporariamente indisponível. Tente novamente dentro de momentos.
          </p>
        ) : !cfg ? (
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-[76px] animate-pulse rounded-[6px] bg-mist/60" />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                disabled={week === 0}
                onClick={() => setWeek((w) => w - 1)}
                aria-label="Semana anterior"
                data-testid="booking-week-prev"
                className="flex size-9 items-center justify-center rounded-[6px] border border-mist transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-30"
              >
                <ArrowLeft className="size-4" />
              </button>
              <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-stone" data-testid="booking-week-label">
                {days.length > 0 && `${short(days[0], { day: "numeric", month: "short" })} – ${short(days[days.length - 1], { day: "numeric", month: "short" })}`}
              </span>
              <button
                type="button"
                disabled={week >= lastWeek}
                onClick={() => setWeek((w) => w + 1)}
                aria-label="Semana seguinte"
                data-testid="booking-week-next"
                className="flex size-9 items-center justify-center rounded-[6px] border border-mist transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-30"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2 min-[420px]:grid-cols-7" data-testid="booking-date-list">
              {days.map((d) => {
                const closed = weekday(d) === 0;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={closed}
                    aria-pressed={date === d}
                    onClick={() => choose(setDate, d)}
                    data-testid={`booking-date-${d}`}
                    title={closed ? "Encerrado" : undefined}
                    className={cn(
                      tile,
                      "flex h-[76px] flex-col items-center justify-center",
                      closed ? "cursor-not-allowed border-mist bg-white text-stone/50" : date === d ? tileActive : tileIdle,
                    )}
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wider">{short(d, { weekday: "short" }).slice(0, 3)}</span>
                    <span className="text-lg font-bold tabular-nums leading-tight">{isoToDate(d).getUTCDate()}</span>
                    <span className="text-[10px] uppercase tracking-wider opacity-70">{closed ? "Fecho" : short(d, { month: "short" })}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* 2 · Barbeiro */}
      {date && (
        <div className="bh-fade-up">
          <Label>Escolha o barbeiro</Label>
          <div className="grid grid-cols-2 gap-3">
            {BARBERS.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={barberId === b.id}
                onClick={() => choose(setBarberId, b.id)}
                data-testid={`booking-barber-${b.id}`}
                className={cn(tile, "overflow-hidden text-left", barberId === b.id ? "border-ink ring-1 ring-ink" : "border-mist hover:border-ink")}
              >
                <span className="relative flex aspect-[4/3] items-center justify-center bg-ink">
                  <span className="text-5xl font-black text-white/15">{b.name[0]}</span>
                  {barberId === b.id && (
                    <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-[4px] bg-forest text-white">
                      <Check className="size-3.5" />
                    </span>
                  )}
                </span>
                <span className="block px-3 py-3">
                  <span className="block text-sm font-semibold">{b.name}</span>
                  <span className="block text-xs text-stone">Barbeiro</span>
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={barberId === ANY}
            onClick={() => choose(setBarberId, ANY)}
            data-testid="booking-barber-any"
            className={cn(tile, "mt-3 h-11 w-full text-sm font-medium", barberId === ANY ? tileActive : tileIdle)}
          >
            Sem preferência
          </button>
        </div>
      )}

      {/* 3 · Serviço */}
      {date && barberId && (
        <div className="bh-fade-up">
          <Label>Escolha o serviço</Label>
          <div className="space-y-2">
            {SERVICES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={serviceId === s.id}
                onClick={() => choose(setServiceId, s.id)}
                data-testid={`booking-service-${s.id}`}
                className={cn(tile, "flex h-14 w-full items-center justify-between px-4 text-left", serviceId === s.id ? tileActive : tileIdle)}
              >
                <span className="text-sm font-semibold">{s.name}</span>
                <span className={cn("text-xs tabular-nums", serviceId === s.id ? "text-mist" : "text-stone")}>{s.duration} min</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4 · Hora */}
      {ready && (
        <div className="bh-fade-up">
          <Label>Escolha a hora</Label>
          {availability.isPending ? (
            <div className="flex items-center gap-2 py-4 text-sm text-stone"><Loader2 className="size-4 animate-spin" /> A carregar horários…</div>
          ) : availability.isError ? (
            <p className="rounded-[6px] border border-mist p-4 text-sm text-stone" data-testid="booking-times-error">
              {errorMessage(availability.error, "Não foi possível carregar os horários.")}
            </p>
          ) : availability.data.closed || !availability.data.slots.some((s) => s.available) ? (
            <p className="rounded-[6px] border border-mist p-4 text-sm text-stone" data-testid="booking-times-empty">
              {availability.data.closed ? "A barbearia está encerrada neste dia." : "Sem horários livres neste dia. Experimente outro dia ou barbeiro."}
            </p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" data-testid="booking-time-grid">
              {availability.data.slots.filter((s) => s.available).map((s) => (
                <button
                  key={s.time}
                  type="button"
                  aria-pressed={time === s.time}
                  onClick={() => {
                    setTime(s.time);
                    setFormError("");
                  }}
                  data-testid={`booking-time-${s.time.replace(":", "")}`}
                  className={cn(tile, "h-11 text-sm font-semibold tabular-nums", time === s.time ? tileActive : tileIdle)}
                >
                  {s.time}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5 · Dados */}
      {ready && time && (
        <div className="bh-fade-up">
          <Label>Os seus dados</Label>
          <div className="space-y-3">
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Nome" aria-label="Nome" className={fieldCls} data-testid="booking-name-input" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="Telefone" aria-label="Telefone" className={fieldCls} data-testid="booking-phone-input" />
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="E-mail" aria-label="E-mail" className={fieldCls} data-testid="booking-email-input" />
          </div>
          <div className="mt-5 rounded-[6px] bg-mist/50 p-4 text-sm" data-testid="booking-summary">
            <p className="font-semibold">{service?.name} · {service?.duration} min</p>
            <p className="mt-1 text-stone first-letter:uppercase">
              {formatDateLong(date)}, {time} · {barberId === ANY ? "Sem preferência" : BARBERS.find((b) => b.id === barberId)?.name}
            </p>
          </div>
          {formError && <p className="mt-4 text-sm font-medium text-ink" role="alert" data-testid="booking-error">{formError}</p>}
          <button
            type="submit"
            disabled={book.isPending}
            data-testid="booking-submit-button"
            className="mt-5 inline-flex h-13 w-full items-center justify-center gap-2 rounded-[6px] bg-forest text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink disabled:opacity-60"
          >
            {book.isPending && <Loader2 className="size-4 animate-spin" />}
            Confirmar marcação
          </button>
        </div>
      )}
    </form>
  );
}
