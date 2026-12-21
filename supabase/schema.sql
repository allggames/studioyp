-- Yuliana Protto Pilates Studio. Ejecutar una sola vez en el proyecto nuevo.
begin;
create schema if not exists yp_private;
revoke all on schema yp_private from public;
grant usage on schema yp_private to authenticated;

create table public.yp_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check (char_length(full_name) between 2 and 120),
 phone text check (char_length(phone) <= 50),
 created_at timestamptz not null default now()
);
create table public.yp_admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.yp_settings (
 id int primary key check(id=1), cancel_hours int not null default 6 check(cancel_hours between 0 and 72),
 credit_days int not null default 30 check(credit_days between 1 and 365)
);
insert into public.yp_settings(id) values(1);
create table public.yp_plans (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 100),
 price numeric(12,2) not null check(price>=0), weekly_classes int not null check(weekly_classes between 1 and 7),
 description text not null default '', active boolean not null default true
);
create table public.yp_slots (
 id uuid primary key default gen_random_uuid(), weekday int not null check(weekday between 1 and 7),
 start_time time not null, duration int not null default 50 check(duration between 15 and 120),
 capacity int not null check(capacity between 1 and 100),
 label text not null default 'Pilates Reformer', active boolean not null default true,
 unique(weekday,start_time)
);
create table public.yp_sessions (
 id uuid primary key default gen_random_uuid(), slot_id uuid not null references public.yp_slots(id),
 class_date date not null, starts_at timestamptz not null, capacity int not null check(capacity between 1 and 100),
 status text not null default 'scheduled' check(status in ('scheduled','cancelled')),
 unique(slot_id,class_date)
);
create table public.yp_enrollments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.yp_profiles(id) on delete cascade,
 slot_id uuid not null references public.yp_slots(id), active boolean not null default true,
 created_at timestamptz not null default now(), unique(user_id,slot_id)
);
create table public.yp_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.yp_profiles(id) on delete cascade,
 slot_id uuid not null references public.yp_slots(id),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
create unique index yp_pending_once on public.yp_requests(user_id,slot_id) where status='pending';
create table public.yp_bookings (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.yp_profiles(id) on delete cascade,
 session_id uuid not null references public.yp_sessions(id),
 kind text not null check(kind in ('fixed','makeup')),
 status text not null default 'booked' check(status in ('booked','cancelled','attended','absent')),
 cancel_reason text check(cancel_reason in ('student','removed')),
 created_at timestamptz not null default now()
);
create unique index yp_booking_unique on public.yp_bookings(user_id,session_id) where status<>'cancelled';
create table public.yp_credits (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.yp_profiles(id) on delete cascade,
 original_booking uuid not null unique references public.yp_bookings(id) on delete cascade,
 used_booking uuid unique references public.yp_bookings(id) on delete set null,
 expires_at timestamptz not null, created_at timestamptz not null default now()
);
create table public.yp_payments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.yp_profiles(id) on delete cascade,
 plan_id uuid references public.yp_plans(id), amount numeric(12,2) not null check(amount>=0),
 period text not null check(period ~ '^\d{4}-\d{2}$'), status text not null default 'pending' check(status in ('pending','paid')),
 paid_at timestamptz, created_at timestamptz not null default now()
);
create index on public.yp_bookings(session_id,status);
create index on public.yp_bookings(user_id);
create index on public.yp_enrollments(slot_id,active);
create index on public.yp_requests(user_id);
create index on public.yp_credits(user_id);
create index on public.yp_payments(user_id);
create index on public.yp_sessions(starts_at);

-- RLS: cada alumna accede únicamente a sus datos. Roles administrativos
-- gestionados desde SQL, nunca desde datos editables por la alumna.
create function yp_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.yp_admins where user_id=auth.uid());
$$;
revoke all on function yp_private.is_admin() from public;
grant execute on function yp_private.is_admin() to authenticated;

do $$ declare t text; begin
 foreach t in array array['yp_profiles','yp_admins','yp_settings','yp_plans','yp_slots','yp_sessions','yp_enrollments','yp_requests','yp_bookings','yp_credits','yp_payments'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
 end loop;
end $$;
grant select on public.yp_plans,public.yp_slots to anon,authenticated;
grant select on public.yp_settings,public.yp_sessions,public.yp_admins,public.yp_profiles,public.yp_enrollments,public.yp_requests,public.yp_bookings,public.yp_credits,public.yp_payments to authenticated;
grant insert(full_name,phone,id) on public.yp_profiles to authenticated;
grant update(full_name,phone) on public.yp_profiles to authenticated;
grant insert(user_id,slot_id) on public.yp_requests to authenticated;
grant insert,update,delete on public.yp_plans to authenticated;
grant update on public.yp_settings,public.yp_payments,public.yp_bookings,public.yp_requests to authenticated;
grant insert on public.yp_payments to authenticated;
grant delete on public.yp_payments to authenticated;

create policy yp_admin_self on public.yp_admins for select to authenticated using(user_id=(select auth.uid()));
create policy yp_profile_read on public.yp_profiles for select to authenticated using(id=(select auth.uid()) or (select yp_private.is_admin()));
create policy yp_profile_add on public.yp_profiles for insert to authenticated with check(id=(select auth.uid()));
create policy yp_profile_edit on public.yp_profiles for update to authenticated using(id=(select auth.uid()) or (select yp_private.is_admin())) with check(id=(select auth.uid()) or (select yp_private.is_admin()));
create policy yp_slot_public on public.yp_slots for select to anon using(active);
create policy yp_slot_members on public.yp_slots for select to authenticated using(active or (select yp_private.is_admin()));
create policy yp_plan_public on public.yp_plans for select to anon using(active);
create policy yp_plan_members on public.yp_plans for select to authenticated using(active or (select yp_private.is_admin()));
create policy yp_plan_admin on public.yp_plans for all to authenticated using((select yp_private.is_admin())) with check((select yp_private.is_admin()));
create policy yp_setting_read on public.yp_settings for select to authenticated using(true);
create policy yp_setting_admin on public.yp_settings for update to authenticated using((select yp_private.is_admin())) with check((select yp_private.is_admin()));
create policy yp_session_members on public.yp_sessions for select to authenticated using(true);
create policy yp_enroll_read on public.yp_enrollments for select to authenticated using(user_id=(select auth.uid()) or (select yp_private.is_admin()));
create policy yp_request_read on public.yp_requests for select to authenticated using(user_id=(select auth.uid()) or (select yp_private.is_admin()));
create policy yp_request_add on public.yp_requests for insert to authenticated with check(user_id=(select auth.uid()) and status='pending');
create policy yp_request_admin on public.yp_requests for update to authenticated using((select yp_private.is_admin())) with check((select yp_private.is_admin()));
create policy yp_booking_read on public.yp_bookings for select to authenticated using(user_id=(select auth.uid()) or (select yp_private.is_admin()));
-- Marcar asistencia vía función, sin otorgar cambios directos al estado de reservas.
revoke update on public.yp_bookings from authenticated;
revoke update on public.yp_requests from authenticated;
create policy yp_credit_read on public.yp_credits for select to authenticated using(user_id=(select auth.uid()) or (select yp_private.is_admin()));
create policy yp_payment_read on public.yp_payments for select to authenticated using(user_id=(select auth.uid()) or (select yp_private.is_admin()));
create policy yp_payment_admin on public.yp_payments for all to authenticated using((select yp_private.is_admin())) with check((select yp_private.is_admin()));

-- Generación de sesiones y turnos recurrentes; serializar acciones desde la fila del horario.
create function yp_private.generate_slot(p_slot uuid) returns void language plpgsql security definer set search_path='' as $$
declare v public.yp_slots; d date; s uuid; today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
 select * into v from public.yp_slots where id=p_slot for update;
 if not found or not v.active then return; end if;
 for d in select generate_series(today,today+55,interval '1 day')::date loop
  if extract(isodow from d)=v.weekday and (d+v.start_time) at time zone 'America/Argentina/Buenos_Aires'>now() then
   insert into public.yp_sessions(slot_id,class_date,starts_at,capacity) values(v.id,d,(d+v.start_time) at time zone 'America/Argentina/Buenos_Aires',v.capacity)
   on conflict(slot_id,class_date) do nothing;
   select id into s from public.yp_sessions where slot_id=v.id and class_date=d and status='scheduled' for update;
   if s is not null then
    insert into public.yp_bookings(user_id,session_id,kind)
      select e.user_id,s,'fixed' from public.yp_enrollments e where e.slot_id=v.id and e.active
      and not exists(select 1 from public.yp_bookings b where b.user_id=e.user_id and b.session_id=s and b.cancel_reason is distinct from 'removed')
      on conflict do nothing;
   end if;
  end if;
 end loop;
end $$;
revoke all on function yp_private.generate_slot(uuid) from public,authenticated;

create function yp_private.refresh_agenda() returns void language plpgsql security definer set search_path='' as $$
declare v uuid; begin
 if auth.uid() is null then raise exception 'Iniciá sesión'; end if;
 for v in select id from public.yp_slots where active order by id loop perform yp_private.generate_slot(v); end loop;
end $$;

create function yp_private.create_slot(p_weekday int,p_start time,p_duration int,p_capacity int,p_label text) returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid; begin
 if not yp_private.is_admin() then raise exception 'Acceso denegado'; end if;
 insert into public.yp_slots(weekday,start_time,duration,capacity,label) values(p_weekday,p_start,p_duration,p_capacity,p_label) returning id into x;
 perform yp_private.generate_slot(x); return x;
end $$;

create function yp_private.assign_slot(p_user uuid,p_slot uuid) returns void language plpgsql security definer set search_path='' as $$
declare v public.yp_slots; s public.yp_sessions; begin
 if not yp_private.is_admin() then raise exception 'Acceso denegado'; end if;
 select * into v from public.yp_slots where id=p_slot and active for update;
 if not found then raise exception 'Horario no disponible'; end if;
 if exists(select 1 from public.yp_enrollments where slot_id=p_slot and user_id=p_user and active) then raise exception 'La alumna ya tiene este turno'; end if;
 if (select count(*) from public.yp_enrollments where slot_id=p_slot and active)>=v.capacity then raise exception 'El horario fijo está completo'; end if;
 for s in select * from public.yp_sessions where slot_id=p_slot and status='scheduled' and starts_at>now() order by id for update loop
   if (select count(*) from public.yp_bookings where session_id=s.id and status<>'cancelled')>=s.capacity
    and not exists(select 1 from public.yp_bookings where session_id=s.id and user_id=p_user and status<>'cancelled') then
      raise exception 'Hay recuperaciones que ocupan el cupo de una próxima clase';
   end if;
 end loop;
 insert into public.yp_enrollments(user_id,slot_id,active) values(p_user,p_slot,true) on conflict(user_id,slot_id) do update set active=true;
 perform yp_private.generate_slot(p_slot);
end $$;

create function yp_private.remove_slot(p_enrollment uuid) returns void language plpgsql security definer set search_path='' as $$
declare e public.yp_enrollments; begin
 if not yp_private.is_admin() then raise exception 'Acceso denegado'; end if;
 select * into e from public.yp_enrollments where id=p_enrollment;
 if not found then raise exception 'Turno inexistente'; end if;
 perform 1 from public.yp_slots where id=e.slot_id for update;
 update public.yp_enrollments set active=false where id=e.id;
 update public.yp_bookings b set status='cancelled',cancel_reason='removed' from public.yp_sessions s
 where b.session_id=s.id and s.slot_id=e.slot_id and s.starts_at>now() and b.user_id=e.user_id and b.kind='fixed' and b.status='booked';
end $$;

create function yp_private.review_request(p_request uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$
declare r public.yp_requests; begin
 if not yp_private.is_admin() then raise exception 'Acceso denegado'; end if;
 select * into r from public.yp_requests where id=p_request for update;
 if not found or r.status<>'pending' then raise exception 'La solicitud ya fue resuelta'; end if;
 if p_approve then perform yp_private.assign_slot(r.user_id,r.slot_id); end if;
 update public.yp_requests set status=case when p_approve then 'approved' else 'rejected' end where id=r.id;
end $$;

create function yp_private.cancel_booking(p_booking uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare b public.yp_bookings; s public.yp_sessions; cfg public.yp_settings; eligible boolean;
begin
 if auth.uid() is null then raise exception 'Iniciá sesión'; end if;
 select * into b from public.yp_bookings where id=p_booking and user_id=auth.uid();
 if not found then raise exception 'Reserva no encontrada'; end if;
 select * into s from public.yp_sessions where id=b.session_id for update;
 select * into b from public.yp_bookings where id=p_booking and user_id=auth.uid() for update;
 if b.status<>'booked' or s.starts_at<=now() or s.status<>'scheduled' then raise exception 'No se puede cancelar esta clase'; end if;
 select * into cfg from public.yp_settings where id=1;
 eligible:=s.starts_at>=now()+make_interval(hours=>cfg.cancel_hours);
 update public.yp_bookings set status='cancelled',cancel_reason='student' where id=b.id;
 if eligible and b.kind='fixed' then
  insert into public.yp_credits(user_id,original_booking,expires_at) values(b.user_id,b.id,s.starts_at+make_interval(days=>cfg.credit_days));
 elsif eligible and b.kind='makeup' then
  update public.yp_credits set used_booking=null where used_booking=b.id and expires_at>now();
 end if;
 return eligible;
end $$;

create function yp_private.reserve_makeup(p_session uuid,p_credit uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare s public.yp_sessions; c public.yp_credits; x uuid;
begin
 if auth.uid() is null then raise exception 'Iniciá sesión'; end if;
 select * into s from public.yp_sessions where id=p_session for update;
 if not found or s.status<>'scheduled' or s.starts_at<=now() then raise exception 'Clase no disponible'; end if;
 select * into c from public.yp_credits where id=p_credit and user_id=auth.uid() for update;
 if not found or c.used_booking is not null or c.expires_at<s.starts_at then raise exception 'Crédito no disponible para esa fecha'; end if;
 if (select count(*) from public.yp_bookings where session_id=s.id and status<>'cancelled')>=s.capacity then raise exception 'No hay cupos disponibles'; end if;
 if exists(select 1 from public.yp_bookings where session_id=s.id and user_id=auth.uid() and status<>'cancelled') then raise exception 'Ya tenés esa clase'; end if;
 insert into public.yp_bookings(user_id,session_id,kind) values(auth.uid(),s.id,'makeup') returning id into x;
 update public.yp_credits set used_booking=x where id=c.id; return x;
end $$;

create function yp_private.mark_attendance(p_booking uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not yp_private.is_admin() then raise exception 'Acceso denegado'; end if;
 if p_status not in ('booked','attended','absent') then raise exception 'Estado no permitido'; end if;
 update public.yp_bookings set status=p_status where id=p_booking and status in ('booked','attended','absent')
 and exists(select 1 from public.yp_sessions s where s.id=session_id and s.starts_at<=now());
 if not found then raise exception 'Reserva no disponible o clase aún no iniciada'; end if;
end $$;

-- Disponibilidad sin divulgar identidades ni datos personales.
create function yp_private.session_availability() returns table(session_id uuid,remaining int) language sql stable security definer set search_path='' as $$
 select s.id,greatest(0,s.capacity-count(b.id)::int)
 from public.yp_sessions s left join public.yp_bookings b on b.session_id=s.id and b.status<>'cancelled'
 where auth.uid() is not null and s.status='scheduled' and s.starts_at>now() group by s.id,s.capacity;
$$;
create function yp_private.slot_availability() returns table(slot_id uuid,remaining int) language sql stable security definer set search_path='' as $$
 select s.id,greatest(0,s.capacity-count(e.id)::int)
 from public.yp_slots s left join public.yp_enrollments e on e.slot_id=s.id and e.active
 where auth.uid() is not null and s.active group by s.id,s.capacity;
$$;

-- Las funciones privilegiadas viven fuera de los esquemas expuestos; wrappers invoker.
create function public.yp_refresh_agenda() returns void language sql security invoker set search_path='' as $$select yp_private.refresh_agenda()$$;
create function public.yp_create_slot(p_weekday int,p_start time,p_duration int,p_capacity int,p_label text) returns uuid language sql security invoker set search_path='' as $$select yp_private.create_slot(p_weekday,p_start,p_duration,p_capacity,p_label)$$;
create function public.yp_assign_slot(p_user uuid,p_slot uuid) returns void language sql security invoker set search_path='' as $$select yp_private.assign_slot(p_user,p_slot)$$;
create function public.yp_remove_slot(p_enrollment uuid) returns void language sql security invoker set search_path='' as $$select yp_private.remove_slot(p_enrollment)$$;
create function public.yp_review_request(p_request uuid,p_approve boolean) returns void language sql security invoker set search_path='' as $$select yp_private.review_request(p_request,p_approve)$$;
create function public.yp_cancel_booking(p_booking uuid) returns boolean language sql security invoker set search_path='' as $$select yp_private.cancel_booking(p_booking)$$;
create function public.yp_reserve_makeup(p_session uuid,p_credit uuid) returns uuid language sql security invoker set search_path='' as $$select yp_private.reserve_makeup(p_session,p_credit)$$;
create function public.yp_mark_attendance(p_booking uuid,p_status text) returns void language sql security invoker set search_path='' as $$select yp_private.mark_attendance(p_booking,p_status)$$;
create function public.yp_session_availability() returns table(session_id uuid,remaining int) language sql stable security invoker set search_path='' as $$select * from yp_private.session_availability()$$;
create function public.yp_slot_availability() returns table(slot_id uuid,remaining int) language sql stable security invoker set search_path='' as $$select * from yp_private.slot_availability()$$;
do $$ declare f record; begin
 for f in select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) args
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where (n.nspname='public' and p.proname like 'yp_%') or (n.nspname='yp_private' and p.proname not in ('generate_slot','is_admin'))
 loop
 execute format('revoke all on function %I.%I(%s) from public,anon,authenticated',f.nspname,f.proname,f.args);
 execute format('grant execute on function %I.%I(%s) to authenticated',f.nspname,f.proname,f.args);
 end loop;
end $$;
commit;
-- Alta de primera administradora: registrarse en la web, confirmar correo y ejecutar
-- en SQL Editor reemplazando por su correo exacto:
-- insert into public.yp_admins(user_id) select id from auth.users where email='correo-de-administracion';
