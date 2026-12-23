
alter table public.winter_contests add column actual_winner text, add column result_note text, add column result_version integer not null default 0;
create table winter_private.result_audit (
 id bigint generated always as identity primary key,
 contest_id text not null references public.winter_contests(id),
 actor uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 before_result jsonb not null,
 after_result jsonb not null
);
alter table winter_private.result_audit enable row level security;
revoke all on winter_private.result_audit from public,anon,authenticated;
create index winter_result_audit_contest_idx on winter_private.result_audit(contest_id);
create function winter_private.record_result(p_id text,p_version integer,p_action text,p_winner text,p_actual text,p_source text,p_note text)
returns public.winter_contests
language plpgsql security definer set search_path='' as $$
declare oldrow public.winter_contests; newrow public.winter_contests; source text; note text; actual text;
begin
 if auth.uid() is null or public.admin_is_authorized() is not true then
   raise exception 'Admin access required' using errcode='42501';
 end if;
 if p_action is null or p_action not in ('final','void') then raise exception 'Invalid result action'; end if;
 source:=btrim(coalesce(p_source,'')); note:=nullif(btrim(coalesce(p_note,'')),''); actual:=nullif(btrim(coalesce(p_actual,'')),'');
 if length(source)>2048 or source !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}([/?#][^[:space:]]*)?$' then raise exception 'Enter a valid HTTPS source URL'; end if;
 if length(coalesce(note,''))>500 or length(coalesce(actual,''))>200 then raise exception 'Result notes or winner name too long'; end if;
 select * into oldrow from public.winter_contests where id=p_id for update;
 if not found then raise exception 'Contest not found'; end if;
 if p_version is distinct from oldrow.result_version then raise exception 'Result changed since you loaded it. Refresh first.'; end if;
 if oldrow.status<>'open' and note is null then raise exception 'Correction reason required'; end if;
 if p_action='final' then
   if clock_timestamp() < (((oldrow.closes_at at time zone 'America/New_York')::date + 1)::timestamp at time zone 'America/New_York') then raise exception 'Final results cannot be entered before the event day ends'; end if;
   if p_winner is null or not (p_winner=any(oldrow.choices)) then raise exception 'Choose a listed winning option'; end if;
   if p_winner='Another team' then
     if actual is null or actual=any(oldrow.choices) then raise exception 'Enter the actual unlisted winning team'; end if;
   else actual:=p_winner; end if;
 else
   if note is null then raise exception 'Enter the cancellation or tie reason'; end if;
   p_winner:=null; actual:=null;
 end if;
 update public.winter_contests set status=p_action,winner_choice=p_winner,actual_winner=actual,result_url=source,result_note=note,result_version=oldrow.result_version+1 where id=p_id returning * into newrow;
 insert into winter_private.result_audit(contest_id,actor,before_result,after_result) values(p_id,auth.uid(),
 jsonb_build_object('status',oldrow.status,'winner',oldrow.winner_choice,'actual',oldrow.actual_winner,'source',oldrow.result_url,'note',oldrow.result_note,'version',oldrow.result_version),
 jsonb_build_object('status',newrow.status,'winner',newrow.winner_choice,'actual',newrow.actual_winner,'source',newrow.result_url,'note',newrow.result_note,'version',newrow.result_version));
 return newrow;
end $$;
revoke all on function winter_private.record_result(text,integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function winter_private.record_result(text,integer,text,text,text,text,text) to authenticated;
create function public.admin_record_winter_result(p_id text,p_version integer,p_action text,p_winner text,p_actual text,p_source text,p_note text)
returns public.winter_contests language sql security invoker set search_path='' as $$
 select winter_private.record_result(p_id,p_version,p_action,p_winner,p_actual,p_source,p_note);
$$;
revoke all on function public.admin_record_winter_result(text,integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.admin_record_winter_result(text,integer,text,text,text,text,text) to authenticated;
