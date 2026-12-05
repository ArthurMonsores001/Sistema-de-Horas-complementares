-- Heartbeat do keepalive: gera escrita real para o projeto nao ser pausado por inatividade.
-- Rodar no Supabase Dashboard > SQL Editor ANTES de o workflow novo chegar na main.

create table if not exists public.keepalive_heartbeat (
  id boolean primary key default true check (id),  -- no maximo uma linha
  last_ping timestamptz not null default now()
);

-- RLS ligado e sem policy: ninguem acessa a tabela direto pela API.
alter table public.keepalive_heartbeat enable row level security;
revoke all on table public.keepalive_heartbeat from anon, authenticated;

-- Unico caminho de escrita. Sem parametros, e grava no maximo 1 vez por minuto.
create or replace function public.keepalive_ping()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.keepalive_heartbeat as h (id, last_ping)
  values (true, now())
  on conflict (id) do update set last_ping = excluded.last_ping
  where h.last_ping < now() - interval '1 minute';
$$;

revoke all on function public.keepalive_ping() from public;
grant execute on function public.keepalive_ping() to anon;
