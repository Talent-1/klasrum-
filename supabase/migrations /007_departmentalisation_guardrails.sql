-- KLASRUM MIGRATION 007 — Departmentalisation and minimum-subject guardrails
-- Additive safeguards for the already-installed 005/006 registration workflow.
-- Does not delete, rewrite, or recalculate existing score/result rows.

begin;

-- IMPORTANT: Do not normalise or constrain average_policies globally.
-- Policies may exist for legacy/junior levels and those must retain their
-- existing values and calculation behaviour. Migration 007 only validates
-- the policy for a class when that class is explicitly activated at/above
-- the school's departmentalisation_start_level.

-- A stored activation flag is effective only at/above the school's threshold.
create or replace function private.class_uses_individual_registration(p_school_id uuid,p_class_id uuid,p_session_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select x.registration_ready
    and sch.departmentalisation_start_level is not null
    and cl.level_order >= sch.departmentalisation_start_level
    from public.class_session_registration_settings x
    join public.classes cl on cl.school_id=x.school_id and cl.id=x.class_id
    join public.schools sch on sch.id=x.school_id
    where x.school_id=p_school_id and x.class_id=p_class_id and x.session_id=p_session_id),false);
$$;
revoke all on function private.class_uses_individual_registration(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function private.class_uses_individual_registration(uuid,uuid,uuid) to authenticated;

-- Activation is class-wide: every active student, across every department,
-- must have at least nine registrations and a valid average policy.
create or replace function private.validate_class_registration_setting()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_level integer; v_start integer; v_student_count integer; v_under_minimum integer; v_policy public.average_policies%rowtype;
begin
  if new.registration_ready then
    select cl.level_order,sch.departmentalisation_start_level into v_level,v_start
    from public.classes cl join public.schools sch on sch.id=cl.school_id
    where cl.school_id=new.school_id and cl.id=new.class_id;
    if v_start is null or v_level is null or v_level < v_start then
      raise exception 'Individual registration can only be activated at or above the school departmentalisation starting level.';
    end if;
    select count(*)::integer into v_student_count from public.students st
    where st.school_id=new.school_id and st.class_id=new.class_id and st.is_active;
    if v_student_count=0 then raise exception 'Cannot activate individual registration: this class has no active students.'; end if;
    select count(*)::integer into v_under_minimum from public.students st
    where st.school_id=new.school_id and st.class_id=new.class_id and st.is_active
      and (select count(*) from public.student_subject_registrations r where r.school_id=st.school_id
        and r.session_id=new.session_id and r.student_id=st.id and r.is_active) < 9;
    if v_under_minimum>0 then raise exception 'Cannot activate: % student(s) have fewer than the compulsory nine active subject registrations.',v_under_minimum; end if;
    select * into v_policy from public.average_policies ap
    where ap.school_id=new.school_id and ap.session_id=new.session_id and ap.level_order=v_level;
    if not found then raise exception 'Cannot activate: configure the average-subject policy for this class level and academic session first.'; end if;
    if v_policy.minimum_registered_subjects<>9 or (v_policy.subjects_to_count is not null and v_policy.subjects_to_count<9) then
      raise exception 'The average policy must count at least nine subjects and enforce exactly nine as the registration minimum.';
    end if;
    if v_policy.subjects_to_count is not null and exists (
      select 1 from public.students st
      where st.school_id=new.school_id and st.class_id=new.class_id and st.is_active
        and (select count(*) from public.student_subject_registrations r
             where r.school_id=st.school_id and r.session_id=new.session_id
               and r.student_id=st.id and r.is_active) < v_policy.subjects_to_count
    ) then
      raise exception 'Cannot activate: at least one student has fewer registered subjects than the configured average count.';
    end if;
    if new.activated_at is null then new.activated_at:=now(); end if;
    if new.activated_by is null then new.activated_by:=auth.uid(); end if;
  end if;
  if tg_op='UPDATE' and old.registration_ready and not new.registration_ready and exists (
    select 1 from public.result_publications rp join public.academic_terms t on t.school_id=rp.school_id and t.id=rp.term_id
    where rp.school_id=new.school_id and rp.class_id=new.class_id and t.session_id=new.session_id
  ) then raise exception 'Registration cannot be disabled for a session/class after a result has been published.'; end if;
  return new;
end;
$$;

-- Freeze the starting level once departmentalised classes or published results exist.
-- This prevents changing today's threshold from silently changing the workflow
-- used to interpret earlier sessions.
create or replace function private.guard_departmentalisation_start_level_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.departmentalisation_start_level is distinct from new.departmentalisation_start_level
     and (exists (select 1 from public.class_session_registration_settings x
                  where x.school_id=old.id and x.registration_ready)
          or exists (select 1 from public.result_publications rp where rp.school_id=old.id)) then
    raise exception 'The departmentalisation starting level is locked after class activation or result publication. Contact support if a structural correction is required.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_departmentalisation_start_level_change on public.schools;
create trigger trg_guard_departmentalisation_start_level_change
before update of departmentalisation_start_level on public.schools
for each row execute function private.guard_departmentalisation_start_level_change();

-- A class cannot be moved across the departmentalisation boundary after it has
-- been activated or published, because that would reinterpret historical data.
create or replace function private.guard_activated_class_level_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.level_order is distinct from new.level_order
     and (exists (select 1 from public.class_session_registration_settings x
                  where x.school_id=old.school_id and x.class_id=old.id and x.registration_ready)
          or exists (select 1 from public.result_publications rp
                     where rp.school_id=old.school_id and rp.class_id=old.id)) then
    raise exception 'The class level is locked after departmentalisation activation or result publication.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_activated_class_level_change on public.classes;
create trigger trg_guard_activated_class_level_change
before update of level_order on public.classes
for each row execute function private.guard_activated_class_level_change();

-- Prevent a post-activation change from taking a student below nine subjects.
create or replace function private.guard_active_class_registration_minimum()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_school uuid; v_session uuid; v_student uuid; v_class uuid; v_ready boolean; v_remaining integer; v_exclude_id uuid;
begin
  if tg_op='DELETE' then v_school:=old.school_id; v_session:=old.session_id; v_student:=old.student_id; v_exclude_id:=old.id;
  else v_school:=new.school_id; v_session:=new.session_id; v_student:=new.student_id; v_exclude_id:=new.id; end if;
  select st.class_id into v_class from public.students st where st.school_id=v_school and st.id=v_student;
  if v_class is null then if tg_op='DELETE' then return old; else return new; end if; end if;
  v_ready:=private.class_uses_individual_registration(v_school,v_class,v_session);
  if not v_ready then if tg_op='DELETE' then return old; else return new; end if; end if;
  if tg_op='UPDATE' and (old.student_id<>new.student_id or old.session_id<>new.session_id) then
    raise exception 'Student and session ownership cannot be changed on an active class registration.';
  end if;
  if (tg_op='DELETE' and old.is_active) or (tg_op='UPDATE' and old.is_active and not new.is_active) then
    select count(*)::integer into v_remaining from public.student_subject_registrations r
    where r.school_id=v_school and r.session_id=v_session and r.student_id=v_student and r.is_active
      and r.id <> v_exclude_id;
    if v_remaining<9 then raise exception 'This change would leave the student with fewer than nine active subject registrations.'; end if;
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
drop trigger if exists trg_guard_active_class_registration_minimum on public.student_subject_registrations;
create trigger trg_guard_active_class_registration_minimum before update or delete on public.student_subject_registrations
for each row execute function private.guard_active_class_registration_minimum();

commit;
