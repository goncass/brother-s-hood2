import { cn } from "@/lib/utils";

// Official Brother's Hood logo (white + green on transparent) — place it on a dark (#111111) surface.
export const LOGO_URL =
  "https://customer-assets-v7afamib.emergentagent.net/job_bh-barbershop--9swzkorx/artifacts/b09e1d6b4e356fb1_brothers_hood_vetorizado.webp";

export default function Logo({ className }: { className?: string }) {
  return (
    <img
      src={LOGO_URL}
      alt="Brother's Hood Barber Shop"
      data-testid="brand-logo"
      width={2000}
      height={640}
      className={cn("h-10 w-auto select-none", className)}
      draggable={false}
    />
  );
}
