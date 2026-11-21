-- Rode DEPOIS do schema.sql. Troque SEU_EMAIL pelo email com que criou a sua conta.
create table plans(
  id uuid primary key default gen_random_uuid(),
  name text not null, price numeric not null default 0, trial_days int default 0,
  features text, active boolean default true, created_at timestamptz default now());
create table admins(email text primary key);
alter table businesses add column plan_id uuid references plans on delete set null;
alter table plans enable row level security;
alter table admins enable row level security;
create function is_admin() returns boolean language sql security definer set search_path = public as
 $$ select exists(select 1 from admins where email = auth.jwt()->>'email') $$;
create policy "plans public read" on plans for select using (true);
create policy "plans admin write" on plans for all using (is_admin()) with check (is_admin());
create policy "admin update businesses" on businesses for update using (is_admin());
create policy "admin read bookings" on bookings for select using (is_admin());
insert into plans(name,price,trial_days,features) values
 ('Grátis',0,7,'7 dias com tudo'),('Básico',15000,0,'1 profissional'),('Pro',35000,0,'Equipa ilimitada');
insert into admins(email) values ('SEU_EMAIL');
