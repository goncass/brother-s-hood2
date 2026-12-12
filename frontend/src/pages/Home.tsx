import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import Logo from "@/components/site/Logo";
import Booking from "@/components/site/Booking";
import { Contacts, Footer, Gallery, Hours, Location, Services, Team } from "@/components/site/Info";
import { scrollToId } from "@/lib/booking";

const NAV = [
  { id: "galeria", label: "Galeria" },
  { id: "equipa", label: "Equipa" },
  { id: "horario", label: "Horário" },
  { id: "contacto", label: "Contactos" },
];

export default function Home() {
  // The floating "Marcar já" appears once the booking card has scrolled out of view.
  const [showCta, setShowCta] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowCta(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-ink">
      {/* Header band */}
      <header data-testid="site-header" className="bg-ink px-5 pb-24 pt-10 text-center text-white">
        <h1 className="sr-only">Brother's Hood Barber Shop — Marcação online</h1>
        <Logo className="mx-auto h-16 sm:h-20" />
        <p className="mt-4 text-sm text-mist/80" data-testid="hero-tagline">Marque o seu horário online, em poucos segundos.</p>
        <nav className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Principal">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => scrollToId(n.id)}
              data-testid={`nav-link-${n.id}`}
              className="text-[11px] font-medium uppercase tracking-[0.18em] text-stone transition-colors hover:text-white"
            >
              {n.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto -mt-16 max-w-[560px] px-4">
        <section id="marcacao" data-testid="booking-section" className="scroll-mt-4 rounded-[8px] border border-mist bg-white">
          <Booking />
        </section>

        <button
          type="button"
          onClick={() => scrollToId("galeria")}
          data-testid="see-more-button"
          className="mx-auto mt-10 flex flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone transition-colors hover:text-ink"
        >
          Ver mais
          <ChevronDown className="size-4 animate-bounce [animation-duration:2s]" />
        </button>

        <div className="mt-16">
          <Gallery />
          <Team />
          <Location />
          <Hours />
          <Services />
          <Contacts />
          <Footer />
        </div>
      </main>

      <button
        type="button"
        onClick={() => scrollToId("marcacao")}
        data-testid="floating-book-button"
        aria-hidden={!showCta}
        tabIndex={showCta ? 0 : -1}
        className={`fixed bottom-6 left-1/2 z-40 h-12 -translate-x-1/2 rounded-[6px] bg-forest px-8 text-sm font-semibold text-white transition-[opacity,transform] duration-200 hover:bg-ink ${
          showCta ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        Marcar já
      </button>
      <Toaster position="bottom-right" />
    </div>
  );
}
