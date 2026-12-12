// Hand-written mirrors of backend/models/booking.py — keep in sync.
export interface Service { id: string; name: string; duration: number }
export interface Barber { id: string; name: string }

export interface ShopConfig {
  services: Service[];
  barbers: Barber[];
  today: string;
  max_date: string;
  open_now: boolean;
  timezone: string;
}

export interface Slot { time: string; available: boolean }

export interface Availability {
  date: string;
  barber_id: string;
  service_id: string;
  closed: boolean;
  slots: Slot[];
}

export interface AppointmentCreate {
  service_id: string;
  barber_id: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
}

export interface Appointment {
  id: string;
  code: string;
  service_id: string;
  service_name: string;
  duration: number;
  barber_id: string;
  barber_name: string;
  date: string;
  time: string;
  end_time: string;
  name: string;
  phone: string;
  email: string;
  status: "confirmed" | "cancelled";
  created_at: string;
  cancelled_at: string | null;
}

export interface Me { user_id: string; role: string }

// Static business data (also served by /api/config) so the homepage renders without a backend.
export const SERVICES: Service[] = [
  { id: "cabelo", name: "Cabelo", duration: 60 },
  { id: "barba", name: "Barba", duration: 30 },
  { id: "barba-cabelo", name: "Barba + Cabelo", duration: 60 },
];
export const BARBERS: Barber[] = [
  { id: "pedro", name: "Pedro" },
  { id: "ruben", name: "Ruben" },
];
export const HOURS: { label: string; days: number[]; value: string }[] = [
  { label: "Segunda a Sexta", days: [1, 2, 3, 4, 5], value: "09:00 – 13:00 · 15:00 – 20:00" },
  { label: "Sábado", days: [6], value: "09:00 – 16:00" },
  { label: "Domingo", days: [0], value: "Encerrado" },
];

/** "YYYY-MM-DD" → Date at UTC midnight (calendar-day arithmetic without timezone drift). */
export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, n: number): string {
  const d = isoToDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekday(iso: string): number {
  return isoToDate(iso).getUTCDay();
}

export function formatDateLong(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(isoToDate(iso));
}

export function formatDateShort(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })
    .format(isoToDate(iso));
}

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
