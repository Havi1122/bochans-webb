-- Bevakningen hos Lediq. Körs av arbetsflödet "Sätt upp bevakningen" (.github/workflows/bevakning.yml), och tål att köras igen.
-- Tabellerna nås bara med service role-nyckeln: av funktionen bevakning och av utskicket i scripts/bevaka.mjs.
-- Ingen annan läser eller skriver, därför har tabellerna radsäkerhet påslagen men inga regler.

create extension if not exists pgcrypto;

-- En rad per bevakning. Avslut raderar raden. Obekräftade rader raderas efter 30 dagar av utskicket.
create table if not exists public.bevakning (
  id uuid primary key default gen_random_uuid(),
  epost text not null check (length(epost) between 3 and 254),
  kriterier jsonb not null default '{}'::jsonb,
  token text not null unique,
  skapad timestamptz not null default now(),
  bekraftad timestamptz,
  senast_skickad timestamptz
);
create index if not exists bevakning_epost on public.bevakning (epost);

-- Vilka annonser varje bevakning redan har fått mejl om, så att ingen får samma lägenhet två gånger.
create table if not exists public.skickat (
  bevakning uuid not null references public.bevakning (id) on delete cascade,
  annons text not null,
  skickad timestamptz not null default now(),
  primary key (bevakning, annons)
);

-- Anmälningsförsök per avsändare, som skydd mot spam. Ip-adressen sparas bara som en saltad kontrollsumma, och raderna rensas efter två dygn.
create table if not exists public.forsok (
  ip text not null,
  t timestamptz not null default now()
);
create index if not exists forsok_ip_t on public.forsok (ip, t);

alter table public.bevakning enable row level security;
alter table public.skickat enable row level security;
alter table public.forsok enable row level security;
