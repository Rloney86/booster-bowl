create schema if not exists basketball_private;
revoke all on schema basketball_private from public, anon, authenticated;
grant usage on schema basketball_private to authenticated;

create table public.basketball_games (
  id bigint generated always as identity primary key,
  season integer not null default 2026,
  sport text not null check (sport in ('boys','girls')),
  game_date date not null,
  tipoff timestamptz not null,
  away_team text not null,
  home_team text not null,
  source_url text not null,
  source_checked_on date not null,
  away_score integer,
  home_score integer,
  constraint basketball_distinct_teams check (away_team <> home_team),
  constraint basketball_final_scores check (
    (away_score is null and home_score is null) or
    (away_score is not null and home_score is not null and
     away_score >= 0 and home_score >= 0 and away_score <> home_score)
  )
);
create unique index basketball_game_identity on public.basketball_games
  (season,sport,game_date,least(away_team,home_team),greatest(away_team,home_team));
create index basketball_game_tipoff on public.basketball_games (season,sport,tipoff);
create table public.basketball_picks (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id bigint not null references public.basketball_games(id) on delete restrict,
  selected_side text not null check (selected_side in ('away','home')),
  primary key (user_id, game_id)
);
create index basketball_picks_game on public.basketball_picks(game_id);
alter table public.basketball_games enable row level security;
alter table public.basketball_picks enable row level security;
revoke all on public.basketball_games, public.basketball_picks from public, anon, authenticated;
grant select on public.basketball_games to anon, authenticated;
grant update (away_score,home_score) on public.basketball_games to authenticated;
grant select on public.basketball_picks to authenticated;
grant insert (user_id,game_id,selected_side), update (selected_side) on public.basketball_picks to authenticated;
create policy basketball_schedule_read on public.basketball_games for select to anon,authenticated using (true);
create policy basketball_admin_finalize on public.basketball_games for update to authenticated
  using ((select public.admin_is_authorized()) and away_score is null and tipoff <= clock_timestamp())
  with check ((select public.admin_is_authorized()) and away_score is not null and home_score is not null);
create policy basketball_own_picks on public.basketball_picks for select to authenticated
  using (user_id = (select auth.uid()));
create policy basketball_pick_insert on public.basketball_picks for insert to authenticated
  with check (user_id = (select auth.uid()) and
    exists (select 1 from public.players p where p.user_id = (select auth.uid())));
create policy basketball_pick_update on public.basketball_picks for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function basketball_private.enforce_tipoff() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g public.basketball_games%rowtype;
begin
  if auth.uid() is null or auth.uid() <> new.user_id then
    raise exception 'Sign in to save your own picks';
  end if;
  select * into g from public.basketball_games where id = new.game_id for share;
  if not found or g.tipoff <= clock_timestamp() or g.away_score is not null then
    raise exception 'Picks are locked for this game';
  end if;
  return new;
end;
$$;
revoke all on function basketball_private.enforce_tipoff() from public, anon, authenticated;
create trigger basketball_pick_deadline before insert or update on public.basketball_picks
for each row execute function basketball_private.enforce_tipoff();

create function public.save_basketball_pick(p_game_id bigint,p_side text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.basketball_picks(user_id,game_id,selected_side)
  values (auth.uid(),p_game_id,p_side)
  on conflict (user_id,game_id) do update set selected_side=excluded.selected_side;
$$;
revoke all on function public.save_basketball_pick(bigint,text) from public, anon, authenticated;
grant execute on function public.save_basketball_pick(bigint,text) to authenticated;

create function basketball_private.standings(p_sport text,p_season integer)
returns table(display_name text, booster_name text, correct bigint, graded bigint, total bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  select p.display_name,p.booster_name,
    count(*) filter (where (bp.selected_side='away' and g.away_score>g.home_score)
                        or (bp.selected_side='home' and g.home_score>g.away_score)),
    count(*) filter (where g.away_score is not null),
    count(*), bp.user_id = (select auth.uid())
  from public.basketball_picks bp
  join public.basketball_games g on g.id=bp.game_id
  join public.players p on p.user_id=bp.user_id
  where (select auth.uid()) is not null and g.sport=p_sport and g.season=p_season
  group by bp.user_id,p.display_name,p.booster_name
  order by 3 desc,4 asc,1 asc;
$$;
revoke all on function basketball_private.standings(text,integer) from public, anon, authenticated;
grant execute on function basketball_private.standings(text,integer) to authenticated;
create function public.get_basketball_standings(p_sport text,p_season integer default 2026)
returns table(display_name text, booster_name text, correct bigint, graded bigint, total bigint, is_me boolean)
language sql stable security invoker set search_path = '' as $$
  select * from basketball_private.standings(p_sport,p_season);
$$;
revoke all on function public.get_basketball_standings(text,integer) from public, anon, authenticated;
grant execute on function public.get_basketball_standings(text,integer) to authenticated;
