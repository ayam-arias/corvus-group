-- Aula de Corvus Group. Comparte el proyecto de Supabase con otra aula: todo lleva el prefijo corvus_ y no modifica nada existente.
create schema corvus_privado;
create table public.corvus_perfiles(
  id uuid primary key references auth.users on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 60),
  rol text not null check (rol in ('alumno','relator')),
  creado timestamptz not null default now());
create table public.corvus_progreso(
  user_id uuid not null default auth.uid() references public.corvus_perfiles on delete cascade,
  modulo text not null check (modulo in ('preparacion.html','modulo-1.html','modulo-2.html','modulo-3.html','modulo-4.html','modulo-5.html','practica.html')),
  puntaje numeric(4,3) check (puntaje between 0 and 1),
  actualizado timestamptz not null default now(),
  primary key(user_id,modulo));
create table public.corvus_avisos(
  id bigint generated always as identity primary key,
  texto text not null check (char_length(btrim(texto)) between 1 and 300),
  autor uuid default auth.uid() references public.corvus_perfiles on delete set null,
  creado timestamptz not null default now());
create index on public.corvus_avisos(autor);
-- contenido de los módulos: solo lo leen las cuentas del curso y solo lo escribe la función
create table public.corvus_paginas(archivo text primary key, html text not null, actualizado timestamptz not null default now());
-- hash de los códigos; solo los lee la función. "carga" permite subir contenido con scripts/subir-contenido.mjs
create table public.corvus_codigos(hash text primary key, rol text not null check (rol in ('alumno','relator','carga')));

create function corvus_privado.es_relator() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.corvus_perfiles where id=(select auth.uid()) and rol='relator') $$;
create function corvus_privado.tiene_perfil() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.corvus_perfiles where id=(select auth.uid())) $$;
revoke all on function corvus_privado.es_relator(), corvus_privado.tiene_perfil() from public;
grant usage on schema corvus_privado to authenticated;
grant execute on function corvus_privado.es_relator(), corvus_privado.tiene_perfil() to authenticated;

-- conserva el mejor puntaje
create function corvus_privado.mejor_puntaje() returns trigger language plpgsql set search_path='' as
$$ begin new.puntaje:=greatest(old.puntaje,new.puntaje); new.actualizado:=now(); return new; end $$;
create trigger mejor_puntaje before update on public.corvus_progreso for each row execute function corvus_privado.mejor_puntaje();

alter table public.corvus_perfiles enable row level security;
alter table public.corvus_progreso enable row level security;
alter table public.corvus_avisos enable row level security;
alter table public.corvus_paginas enable row level security;
alter table public.corvus_codigos enable row level security;
revoke all on public.corvus_perfiles, public.corvus_progreso, public.corvus_avisos, public.corvus_paginas, public.corvus_codigos from anon, authenticated;
grant select on public.corvus_perfiles, public.corvus_paginas to authenticated;
grant select, insert(modulo,puntaje), update(modulo,puntaje) on public.corvus_progreso to authenticated;
grant select, delete, insert(texto) on public.corvus_avisos to authenticated;
grant all on public.corvus_perfiles, public.corvus_progreso, public.corvus_avisos, public.corvus_paginas, public.corvus_codigos to service_role;

create policy ver on public.corvus_perfiles for select to authenticated using (id=(select auth.uid()) or (select corvus_privado.es_relator()));
create policy ver on public.corvus_progreso for select to authenticated using (user_id=(select auth.uid()) or (select corvus_privado.es_relator()));
create policy crear on public.corvus_progreso for insert to authenticated with check (user_id=(select auth.uid()));
create policy mejorar on public.corvus_progreso for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy ver on public.corvus_avisos for select to authenticated using ((select corvus_privado.tiene_perfil()));
create policy publicar on public.corvus_avisos for insert to authenticated with check ((select corvus_privado.es_relator()));
create policy borrar on public.corvus_avisos for delete to authenticated using ((select corvus_privado.es_relator()));
create policy ver on public.corvus_paginas for select to authenticated using ((select corvus_privado.tiene_perfil()));

insert into storage.buckets(id,name,public) values ('corvus-material','corvus-material',false);
create policy "corvus ver material" on storage.objects for select to authenticated using (bucket_id='corvus-material' and (select corvus_privado.tiene_perfil()));
