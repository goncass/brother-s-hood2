# Brother's Hood Barber Shop — SPEC

pt-PT, single-page marketing site + online booking + minimal admin.

## Homepage (/) sections
Layout modelled on dgradbarbershop.pt (booking-first, narrow column ~560px): black header band (wordmark, tagline, anchor nav) → overlapping booking card (Dia → Barbeiro incl. "Sem preferência" → Serviço → Hora → Dados → Confirmar) → "Ver mais" → Galeria carousel · Quem o atende · Onde fica (placeholder) · Horário · Serviços · Contactos (tel 215 505 260) · Footer (no admin link). Floating "Marcar já" button after scroll.
barber_id "any" = Sem preferência: availability = any barber free; booking assigns the least-busy free barber.
Logo: temporary text wordmark (`components/site/Logo.tsx`) until official file is supplied.

## Business rules (backend/lib/schedule.py)
- Services: cabelo 60, barba 30, barba-cabelo 60 (no prices). Barbers: pedro, ruben (independent schedules).
- Hours (Europe/Lisbon): Mon–Fri 09:00–13:00 & 15:00–20:00; Sat 09:00–16:00; Sun closed.
- Slots every 30 min; whole service must fit inside one window (no lunch crossing / past closing); no past times; up to 60 days ahead.

## API (all under /api)
- GET /config — services, barbers, today, max_date, open_now
- GET /availability?service_id&barber_id&date — slots [{time, available}], closed flag
- POST /appointments — 201 Appointment (code BH-XXXXXX); 422 validation; 409 conflict
- GET /me, GET /admin/appointments?when=upcoming|past|all&barber_id&status (admin), POST /admin/appointments/{id}/cancel (admin), GET /users, PATCH /users/{id}/role (admin)

## Data
- appointments (id unique, status confirmed|cancelled, soft-cancel)
- slot_locks: one doc per occupied 30-min block, UNIQUE (barber_id,date,time) → atomic anti-double-booking; deleted on cancel to free the slot.
- users: user_id, role (admin|member), email.

## Auth
Emergent-managed Clerk (EMAIL + PASSWORD only, no Google; UI localized ptPT via @clerk/localizations) only on /admin (inline <SignIn routing="hash">, no public link). SIGN-UP IS CLOSED: withSignUp={false}, transferable={false}, footer "Sign up" hidden — unknown emails get "Couldn't find your account".
Access = allowlist ADMIN_EMAIL (comma-separated env/Secret, currently goncal2003@gmail.com), re-checked on every request against the account's verified emails (lib/authz.py). On backend startup ensure_admin_accounts() creates a Clerk account for each allowlisted email that doesn't have one. No in-app role management (/users endpoints removed). Non-allowlisted signed-in users get 403 / "Sem acesso" + sign-out.
To add/remove an admin: edit ADMIN_EMAIL and restart backend.
