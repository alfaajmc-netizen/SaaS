-- Cole isto no Supabase > SQL Editor > Run
create table businesses(
  id uuid primary key default gen_random_uuid(),
  owner uuid references auth.users not null,
  slug text unique not null, type text not null, name text not null,
  city text, whatsapp text, hours text, created_at timestamptz default now());
create table services(
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses on delete cascade not null,
  name text not null, price numeric default 0, duration int default 0,
  description text, image_url text);
create table bookings(
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses on delete cascade not null,
  customer text not null, phone text, service text, price numeric default 0,
  scheduled_at timestamptz not null, status text not null, address text, payment text,
  created_at timestamptz default now());
alter table businesses enable row level security;
alter table services enable row level security;
alter table bookings enable row level security;
-- cada dono só vê e edita o SEU negócio (multi-tenant)
create policy "pub read" on businesses for select using (true);
create policy "own insert" on businesses for insert with check (owner = auth.uid());
create policy "own update" on businesses for update using (owner = auth.uid());
create policy "pub read" on services for select using (true);
create policy "own all" on services for all using (exists(select 1 from businesses b where b.id=business_id and b.owner=auth.uid()));
-- qualquer cliente pode marcar, mas só o dono lê/edita
create policy "anyone book" on bookings for insert with check (true);
create policy "own read" on bookings for select using (exists(select 1 from businesses b where b.id=business_id and b.owner=auth.uid()));
create policy "own update" on bookings for update using (exists(select 1 from businesses b where b.id=business_id and b.owner=auth.uid()));
create policy "own delete" on bookings for delete using (exists(select 1 from businesses b where b.id=business_id and b.owner=auth.uid()));
