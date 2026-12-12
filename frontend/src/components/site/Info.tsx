import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MapPin, Phone } from "lucide-react";
import { apiGet } from "@/lib/api";
import { BARBERS, SERVICES, type ShopConfig, weekday } from "@/lib/booking";
import { cn } from "@/lib/utils";

const IMG = (id: string, w = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
const GALLERY = [
  { id: "photo-1553521041-d168abd31de3", alt: "Barbeiro com tesoura" },
  { id: "photo-1517832606299-7ae9b720a186", alt: "Corte com pente e tesoura" },
  { id: "photo-1532710093739-9470acff878f", alt: "Ritual de barba" },
  { id: "photo-1503792501406-2c40da09e1e2", alt: "Tesoura profissional" },
  { id: "photo-1546664278-c0a27e0cdc88", alt: "Ambiente de barbearia" },
  { id: "photo-1662039352486-aeca40b40c39", alt: "Cadeiras de barbeiro" },
];

const HOURS = [
  { label: "Segunda a sexta", days: [1, 2, 3, 4, 5], value: "09:00 – 13:00 · 15:00 – 20:00" },
  { label: "Sábado", days: [6], value: "09:00 – 16:00" },
  { label: "Domingo", days: [0], value: "Encerrado" },
];

function Block({ id, title, children, className }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} data-testid={`${id}-section`} className={cn("scroll-mt-6 border-t border-mist py-10", className)}>
      <h2 className="mb-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone">{title}</h2>
      {children}
    </section>
  );
}

function Row({ k, v, muted, testId }: { k: React.ReactNode; v: React.ReactNode; muted?: boolean; testId?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 border-b border-mist py-3 text-sm last:border-0", muted && "text-stone")} data-testid={testId}>
      <span>{k}</span>
      <span className="text-right tabular-nums">{v}</span>
    </div>
  );
}

export function Gallery() {
  const ref = useRef<HTMLDivElement>(null);
  const slide = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section id="galeria" data-testid="galeria-section" className="scroll-mt-6 pb-10">
      <div className="relative">
        <div ref={ref} className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-[6px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {GALLERY.map((g, i) => (
            <img
              key={g.id}
              src={IMG(g.id)}
              alt={g.alt}
              loading="lazy"
              data-testid={`gallery-image-${i + 1}`}
              className="aspect-[4/5] w-[62%] shrink-0 snap-start rounded-[6px] bg-mist object-cover grayscale sm:w-[48%]"
            />
          ))}
        </div>
        {[-1, 1].map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => slide(dir)}
            aria-label={dir < 0 ? "Fotografia anterior" : "Fotografia seguinte"}
            data-testid={`gallery-${dir < 0 ? "prev" : "next"}`}
            className={cn(
              "absolute top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-sm transition-colors hover:bg-mist",
              dir < 0 ? "left-2" : "right-2",
            )}
          >
            {dir < 0 ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-stone">Imagens ilustrativas. Fotografias da barbearia em breve.</p>
    </section>
  );
}

export function Team() {
  return (
    <Block id="equipa" title="Quem o atende">
      <div className="grid grid-cols-2 gap-3">
        {BARBERS.map((b) => (
          <article key={b.id} className="overflow-hidden rounded-[6px] border border-mist" data-testid={`team-member-${b.id}`}>
            <div className="flex aspect-[4/3] items-center justify-center bg-ink">
              <span className="text-6xl font-black text-white/15">{b.name[0]}</span>
            </div>
            <div className="px-3 py-3">
              <h3 className="text-sm font-semibold">{b.name}</h3>
              <p className="text-xs text-stone">Barbeiro</p>
            </div>
          </article>
        ))}
      </div>
    </Block>
  );
}

export function Location() {
  return (
    <Block id="localizacao" title="Onde fica">
      <div className="flex aspect-[2/1] flex-col items-center justify-center gap-2 rounded-[6px] bg-mist text-stone">
        <MapPin className="size-5" />
        <span className="text-xs">Mapa disponível em breve</span>
      </div>
      <p className="mt-4 text-sm font-medium" data-testid="location-address">Morada a anunciar</p>
    </Block>
  );
}

export function Hours() {
  const config = useQuery({ queryKey: ["config"], queryFn: () => apiGet<ShopConfig>("/config") });
  const live = config.data && !config.isError ? config.data : null;
  const today = live ? weekday(live.today) : null;
  return (
    <Block id="horario" title="Horário">
      {live && (
        <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold" data-testid="hours-open-status">
          <span className={cn("size-2 rounded-full", live.open_now ? "bg-forest" : "bg-stone")} />
          {live.open_now ? "Aberto agora" : "Encerrado agora"}
        </p>
      )}
      {HOURS.map((h) => (
        <Row
          key={h.label}
          testId={`hours-row-${h.days[0]}`}
          muted={h.value === "Encerrado"}
          k={
            <span className="flex items-center gap-2">
              {h.label}
              {today !== null && h.days.includes(today) && (
                <span className="rounded-[3px] bg-forest px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">Hoje</span>
              )}
            </span>
          }
          v={h.value}
        />
      ))}
      <p className="mt-3 text-xs text-stone">Pausa de almoço de segunda a sexta, das 13:00 às 15:00. Hora de Lisboa.</p>
    </Block>
  );
}

export function Services() {
  return (
    <Block id="servicos" title="Serviços">
      {SERVICES.map((s) => (
        <Row key={s.id} k={s.name} v={`${s.duration} min`} testId={`service-row-${s.id}`} />
      ))}
    </Block>
  );
}

export function Contacts() {
  return (
    <Block id="contacto" title="Contactos">
      <a
        href="tel:+351215505260"
        data-testid="contact-phone"
        className="flex h-12 items-center justify-center gap-2 rounded-[6px] border border-mist text-sm font-semibold tabular-nums transition-colors hover:border-ink"
      >
        <Phone className="size-4" /> 215 505 260
      </a>
    </Block>
  );
}

export function Footer() {
  return (
    <footer data-testid="site-footer" className="border-t border-mist pb-28 pt-8 text-center text-xs text-stone">
      <p>© {new Date().getFullYear()} Brother's Hood Barber Shop</p>
    </footer>
  );
}
