-- NOVA: espacios y metas compartidos con la pareja o la familia. Solo AGREGA; no borra ni cambia nada de lo que ya existe.
-- Cómo funciona: la persona que crea el espacio es la dueña. Todo lo del espacio sigue guardado a nombre de la dueña
-- (así las llaves y las reglas de siempre se cumplen). La gente invitada ve todo lo del espacio y puede anotar gastos,
-- ingresos y aportes a las metas. «anotado_por» dice quién lo escribió. Solo la dueña invita, quita gente o borra el espacio.
-- Nadie ve nada de un espacio al que no pertenece: todo pasa por reglas de seguridad (RLS) de la base de datos.

-- 1) Personas del espacio (invitaciones y miembros). Se invita por correo; no hace falta que ya tenga cuenta.
create table if not exists public.fin_espacio_miembros (
  id bigint generated always as identity primary key,
  espacio_id bigint not null references public.fin_espacios(id) on delete cascade,
  email text not null check (char_length(email) between 5 and 254 and email = lower(btrim(email))),
  user_id uuid references auth.users(id) on delete cascade,
  nombre text check (nombre is null or char_length(nombre) <= 40),
  invitador_nombre text check (invitador_nombre is null or char_length(invitador_nombre) <= 40),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'activo')),
  creado_en timestamptz not null default now(),
  aceptado_en timestamptz,
  unique (espacio_id, email)
);
create index if not exists fin_espacio_miembros_user_idx on public.fin_espacio_miembros (user_id) where user_id is not null;
create index if not exists fin_espacio_miembros_email_idx on public.fin_espacio_miembros (email);
alter table public.fin_espacio_miembros enable row level security;
revoke all on public.fin_espacio_miembros from anon;
revoke all on public.fin_espacio_miembros from authenticated;
grant select, delete on public.fin_espacio_miembros to authenticated;

-- 2) Quién anotó cada cosa y a qué espacio pertenece cada meta.
alter table public.fin_movimientos add column if not exists anotado_por uuid;
alter table public.fin_metas add column if not exists espacio_id bigint;
alter table public.fin_metas add column if not exists anotado_por uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fin_metas_espacio_fk') then
    alter table public.fin_metas add constraint fin_metas_espacio_fk
      foreign key (espacio_id, user_id) references public.fin_espacios (id, user_id) on delete restrict;
  end if;
end $$;
create index if not exists fin_metas_espacio_idx on public.fin_metas (espacio_id) where espacio_id is not null;

-- 3) Aportes a una meta compartida (cada persona suma lo suyo; el total es la suma).
create table if not exists public.fin_metas_aportes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,   -- la dueña del espacio
  espacio_id bigint not null,
  meta_id bigint not null references public.fin_metas(id) on delete cascade,
  monto numeric not null check (monto > 0 and monto < 10000000000),
  fecha timestamptz not null default now(),
  nota text check (nota is null or char_length(nota) <= 200),
  anotado_por uuid,
  foreign key (espacio_id, user_id) references public.fin_espacios (id, user_id) on delete restrict
);
create index if not exists fin_metas_aportes_meta_idx on public.fin_metas_aportes (meta_id);
create index if not exists fin_metas_aportes_espacio_idx on public.fin_metas_aportes (espacio_id);
alter table public.fin_metas_aportes enable row level security;
revoke all on public.fin_metas_aportes from anon;
grant select, insert, update, delete on public.fin_metas_aportes to authenticated;

-- 4) Ayudas de seguridad. Corren con permisos de la base de datos (security definer) para no depender de las reglas de
--    otras tablas; solo contestan sí/no o devuelven números de espacio de quien las llama (auth.uid()).
create or replace function public.fin_espacios_donde_soy_miembro()
returns setof bigint language sql stable security definer set search_path = '' as $$
  select m.espacio_id from public.fin_espacio_miembros m where m.user_id = auth.uid() and m.estado = 'activo'
$$;
create or replace function public.fin_duenos_de_mis_espacios()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select e.user_id from public.fin_espacios e
  where e.id in (select m.espacio_id from public.fin_espacio_miembros m where m.user_id = auth.uid() and m.estado = 'activo')
$$;
create or replace function public.fin_soy_dueno_del_espacio(p_espacio bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fin_espacios e where e.id = p_espacio and e.user_id = auth.uid())
$$;
-- ¿Puedo anotar este movimiento? Soy miembro activo del espacio, la cuenta es de ese espacio y la categoría es de su dueña.
create or replace function public.fin_puede_anotar(p_espacio bigint, p_dueno uuid, p_cuenta bigint, p_categoria bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_espacio is not null
    and exists (select 1 from public.fin_espacio_miembros m join public.fin_espacios e on e.id = m.espacio_id
                where m.espacio_id = p_espacio and m.user_id = auth.uid() and m.estado = 'activo' and e.user_id = p_dueno)
    and exists (select 1 from public.fin_cuentas c where c.id = p_cuenta and c.user_id = p_dueno and c.espacio_id = p_espacio)
    and (p_categoria is null or exists (select 1 from public.fin_categorias k where k.id = p_categoria and k.user_id = p_dueno))
$$;
-- ¿Puedo aportar a esta meta? Soy miembro activo del espacio al que pertenece la meta.
create or replace function public.fin_puede_aportar(p_meta bigint, p_espacio bigint, p_dueno uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fin_espacio_miembros m join public.fin_espacios e on e.id = m.espacio_id
                 where m.espacio_id = p_espacio and m.user_id = auth.uid() and m.estado = 'activo' and e.user_id = p_dueno)
    and exists (select 1 from public.fin_metas t where t.id = p_meta and t.user_id = p_dueno and t.espacio_id = p_espacio)
$$;
revoke all on function public.fin_espacios_donde_soy_miembro() from public, anon;
revoke all on function public.fin_duenos_de_mis_espacios() from public, anon;
revoke all on function public.fin_soy_dueno_del_espacio(bigint) from public, anon;
revoke all on function public.fin_puede_anotar(bigint, uuid, bigint, bigint) from public, anon;
revoke all on function public.fin_puede_aportar(bigint, bigint, uuid) from public, anon;
grant execute on function public.fin_espacios_donde_soy_miembro() to authenticated;
grant execute on function public.fin_duenos_de_mis_espacios() to authenticated;
grant execute on function public.fin_soy_dueno_del_espacio(bigint) to authenticated;
grant execute on function public.fin_puede_anotar(bigint, uuid, bigint, bigint) to authenticated;
grant execute on function public.fin_puede_aportar(bigint, bigint, uuid) to authenticated;

-- 5) Invitar y responder. Se hacen con funciones para que nadie pueda inventar ni cambiar una invitación a mano.
create or replace function public.fin_invitar_a_espacio(p_espacio bigint, p_email text, p_mi_nombre text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_mio text := lower(coalesce(auth.jwt() ->> 'email', '')); v_id bigint;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión.'; end if;
  if not public.fin_soy_dueno_del_espacio(p_espacio) then raise exception 'Solo quien creó el espacio puede invitar.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then raise exception 'Escribe un correo válido.'; end if;
  if v_email = v_mio then raise exception 'Ese es tu propio correo.'; end if;
  if (select count(*) from public.fin_espacio_miembros where espacio_id = p_espacio) >= 5 then raise exception 'Un espacio puede tener hasta 5 personas invitadas.'; end if;
  insert into public.fin_espacio_miembros (espacio_id, email, invitador_nombre)
  values (p_espacio, v_email, nullif(left(btrim(coalesce(p_mi_nombre, '')), 40), ''))
  on conflict (espacio_id, email) do update set invitador_nombre = coalesce(excluded.invitador_nombre, public.fin_espacio_miembros.invitador_nombre)
  returning id into v_id;
  return v_id;
end $$;
create or replace function public.fin_responder_invitacion(p_id bigint, p_aceptar boolean, p_nombre text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_mio text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión.'; end if;
  if not exists (select 1 from public.fin_espacio_miembros where id = p_id and email = v_mio and estado = 'pendiente') then
    raise exception 'Esa invitación ya no existe.';
  end if;
  if p_aceptar then
    update public.fin_espacio_miembros
       set user_id = auth.uid(), estado = 'activo', aceptado_en = now(),
           nombre = coalesce(nullif(left(btrim(coalesce(p_nombre, '')), 40), ''), split_part(v_mio, '@', 1))
     where id = p_id and email = v_mio and estado = 'pendiente';
  else
    delete from public.fin_espacio_miembros where id = p_id and email = v_mio and estado = 'pendiente';
  end if;
end $$;
revoke all on function public.fin_invitar_a_espacio(bigint, text, text) from public, anon;
revoke all on function public.fin_responder_invitacion(bigint, boolean, text) from public, anon;
grant execute on function public.fin_invitar_a_espacio(bigint, text, text) to authenticated;
grant execute on function public.fin_responder_invitacion(bigint, boolean, text) to authenticated;

-- 6) Quién anotó: lo pone la base de datos (nadie puede decir que otra persona lo anotó) y no se puede cambiar después.
create or replace function public.fin_marcar_anotado_por()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.anotado_por := auth.uid(); end if;
  else
    new.anotado_por := old.anotado_por;
  end if;
  return new;
end $$;
create or replace trigger fin_anotado_por_movimientos before insert or update on public.fin_movimientos for each row execute function public.fin_marcar_anotado_por();
create or replace trigger fin_anotado_por_metas before insert or update on public.fin_metas for each row execute function public.fin_marcar_anotado_por();
create or replace trigger fin_anotado_por_aportes before insert or update on public.fin_metas_aportes for each row execute function public.fin_marcar_anotado_por();

-- 7) Reglas de seguridad. Se SUMAN a las que ya existen («propios …» siguen igual): una fila se permite si cualquiera
--    de las reglas la permite, así que lo que cada quien ya podía hacer con lo suyo no cambia.
-- Personas del espacio: las ve la dueña, quien es parte del espacio y quien tiene una invitación pendiente a su correo.
create policy "ver personas del espacio" on public.fin_espacio_miembros for select to authenticated
  using (
    public.fin_soy_dueno_del_espacio(espacio_id)
    or espacio_id in (select public.fin_espacios_donde_soy_miembro())
    or user_id = (select auth.uid())
    or (estado = 'pendiente' and email = lower(coalesce((select auth.jwt() ->> 'email'), '')))
  );
-- Quitar a alguien (la dueña) o salirse (la propia persona).
create policy "quitar o salir del espacio" on public.fin_espacio_miembros for delete to authenticated
  using (public.fin_soy_dueno_del_espacio(espacio_id) or user_id = (select auth.uid()));

-- Lo que ve quien es parte de un espacio compartido (solo lectura de la base; anotar va aparte).
create policy "ver espacios compartidos" on public.fin_espacios for select to authenticated
  using (id in (select public.fin_espacios_donde_soy_miembro()));
create policy "ver cuentas de espacios compartidos" on public.fin_cuentas for select to authenticated
  using (espacio_id is not null and espacio_id in (select public.fin_espacios_donde_soy_miembro()));
create policy "ver movimientos de espacios compartidos" on public.fin_movimientos for select to authenticated
  using (espacio_id is not null and espacio_id in (select public.fin_espacios_donde_soy_miembro()));
create policy "ver metas de espacios compartidos" on public.fin_metas for select to authenticated
  using (espacio_id is not null and espacio_id in (select public.fin_espacios_donde_soy_miembro()));
create policy "ver categorias de espacios compartidos" on public.fin_categorias for select to authenticated
  using (user_id in (select public.fin_duenos_de_mis_espacios()));
create policy "ver aportes de espacios compartidos" on public.fin_metas_aportes for select to authenticated
  using (espacio_id in (select public.fin_espacios_donde_soy_miembro()));

-- Anotar: quien es parte del espacio agrega movimientos y aportes, y corrige o borra solo lo que ella misma anotó.
create policy "anotar en espacios compartidos" on public.fin_movimientos for insert to authenticated
  with check (public.fin_puede_anotar(espacio_id, user_id, cuenta_id, categoria_id) and transferencia is null);
create policy "corregir lo anotado en espacios compartidos" on public.fin_movimientos for update to authenticated
  using (espacio_id is not null and anotado_por = (select auth.uid()) and espacio_id in (select public.fin_espacios_donde_soy_miembro()))
  with check (public.fin_puede_anotar(espacio_id, user_id, cuenta_id, categoria_id) and transferencia is null);
create policy "borrar lo anotado en espacios compartidos" on public.fin_movimientos for delete to authenticated
  using (espacio_id is not null and anotado_por = (select auth.uid()) and espacio_id in (select public.fin_espacios_donde_soy_miembro()));

-- Aportes: la dueña tiene control total de lo suyo; las personas invitadas agregan y borran los suyos.
create policy "propios aportes" on public.fin_metas_aportes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "aportar a metas compartidas" on public.fin_metas_aportes for insert to authenticated
  with check (public.fin_puede_aportar(meta_id, espacio_id, user_id));
create policy "borrar mis aportes compartidos" on public.fin_metas_aportes for delete to authenticated
  using (anotado_por = (select auth.uid()) and espacio_id in (select public.fin_espacios_donde_soy_miembro()));
