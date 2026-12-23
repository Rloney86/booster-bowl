create function public.admin_finalize_basketball_bulk(p_results jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare n integer; updated integer;
begin
  if not public.admin_is_authorized() then raise exception 'Admin access required'; end if;
  if p_results is null or jsonb_typeof(p_results) <> 'array' then raise exception 'Expected array'; end if;
  n := jsonb_array_length(p_results);
  if n < 1 or n > 100 then raise exception 'Enter 1 to 100 results'; end if;
  if exists (select 1 from jsonb_to_recordset(p_results) as r(id bigint,away_score integer,home_score integer)
    where id is null or away_score is null or home_score is null or away_score < 0 or home_score < 0 or away_score = home_score)
    or (select count(distinct id) from jsonb_to_recordset(p_results) as r(id bigint)) <> n then
    raise exception 'Invalid or duplicate result';
  end if;
  update public.basketball_games g set away_score=r.away_score,home_score=r.home_score
  from jsonb_to_recordset(p_results) as r(id bigint,away_score integer,home_score integer)
  where g.id=r.id and g.season=2026 and g.tipoff<=clock_timestamp() and g.away_score is null and g.home_score is null;
  get diagnostics updated = row_count;
  if updated <> n then raise exception 'A game was missing, not started, or already final; nothing saved'; end if;
  return updated;
end;
$$;
revoke all on function public.admin_finalize_basketball_bulk(jsonb) from public,anon,authenticated;
grant execute on function public.admin_finalize_basketball_bulk(jsonb) to authenticated;