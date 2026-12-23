
create table public.winter_contests (
 id text primary key, sport text not null check (sport in ('track-and-field','wrestling','swimming')),
 season integer not null, title text not null, division text not null check (division in ('Boys','Girls')),
 closes_at timestamptz not null, source_url text not null,
 choices text[] not null check (cardinality(choices)>=2 and array_position(choices,null) is null),
 status text not null default 'open' check (status in ('open','final','void')),
 winner_choice text, result_url text,
 check ((status='final' and winner_choice is not null and winner_choice=any(choices) and result_url is not null) or (status<>'final' and winner_choice is null))
);
create table public.winter_picks (
 user_id uuid not null references auth.users(id) on delete cascade,
 contest_id text not null references public.winter_contests(id) on delete restrict,
 selected_choice text not null,
 primary key(user_id,contest_id)
);
create index winter_picks_contest_idx on public.winter_picks(contest_id);
create index winter_contests_sport_season_idx on public.winter_contests(sport,season);
alter table public.winter_contests enable row level security;
alter table public.winter_picks enable row level security;
revoke all on public.winter_contests,public.winter_picks from public,anon,authenticated;
grant select on public.winter_contests to anon,authenticated;
grant select,insert on public.winter_picks to authenticated;
grant update(selected_choice) on public.winter_picks to authenticated;
create policy winter_public_contests on public.winter_contests for select to anon,authenticated using (true);
create policy winter_own_picks on public.winter_picks for select to authenticated using ((select auth.uid())=user_id);
create policy winter_insert_pick on public.winter_picks for insert to authenticated with check (
 (select auth.uid())=user_id and exists(select 1 from public.players p where p.user_id=(select auth.uid()))
 and exists(select 1 from public.winter_contests c where c.id=contest_id and c.status='open' and c.closes_at>clock_timestamp() and selected_choice=any(c.choices))
);
create policy winter_update_pick on public.winter_picks for update to authenticated using (
 (select auth.uid())=user_id and exists(select 1 from public.winter_contests c where c.id=contest_id and c.status='open' and c.closes_at>clock_timestamp())
) with check (
 (select auth.uid())=user_id and exists(select 1 from public.players p where p.user_id=(select auth.uid()))
 and exists(select 1 from public.winter_contests c where c.id=contest_id and c.status='open' and c.closes_at>clock_timestamp() and selected_choice=any(c.choices))
);
create function public.save_winter_pick(p_contest_id text,p_choice text) returns void
 language sql security invoker set search_path='' as $$
 insert into public.winter_picks(user_id,contest_id,selected_choice) values(auth.uid(),p_contest_id,p_choice)
 on conflict(user_id,contest_id) do update set selected_choice=excluded.selected_choice;
 $$;
revoke all on function public.save_winter_pick(text,text) from public,anon,authenticated;
grant execute on function public.save_winter_pick(text,text) to authenticated;
create schema winter_private;
revoke all on schema winter_private from public,anon,authenticated;
grant usage on schema winter_private to authenticated;
create function winter_private.standings(p_sport text,p_season integer)
 returns table(display_name text,booster_name text,correct bigint,graded bigint,is_me boolean)
 language sql stable security definer set search_path='' as $$
 select coalesce(p.display_name,'Player'),coalesce(p.booster_name,'Unaffiliated'),
 count(*) filter(where w.selected_choice=c.winner_choice),count(*),w.user_id=auth.uid()
 from public.winter_picks w join public.winter_contests c on c.id=w.contest_id
 join lateral (select x.display_name,x.booster_name from public.players x where x.user_id=w.user_id order by x.created_at,x.id limit 1) p on true
 where auth.uid() is not null and c.sport=p_sport and c.season=p_season and c.status='final'
 group by w.user_id,p.display_name,p.booster_name
 order by count(*) filter(where w.selected_choice=c.winner_choice) desc,count(*) asc,p.display_name
 $$;
revoke all on function winter_private.standings(text,integer) from public,anon,authenticated;
grant execute on function winter_private.standings(text,integer) to authenticated;
create function public.get_winter_standings(p_sport text,p_season integer default 2026)
 returns table(display_name text,booster_name text,correct bigint,graded bigint,is_me boolean)
 language sql stable security invoker set search_path='' as $$
 select * from winter_private.standings(p_sport,p_season);
 $$;
revoke all on function public.get_winter_standings(text,integer) from public,anon,authenticated;
grant execute on function public.get_winter_standings(text,integer) to authenticated;
insert into public.winter_contests(id,sport,season,title,division,closes_at,source_url,choices) values
('bay-rivers-boys','track-and-field',2026,'Bay Rivers District Indoor Championships — team champion','Boys','2027-01-28T00:00:00-05:00','https://va.milesplit.com/meets/791484-bay-rivers-district-indoor-tf-championships-2027/teams',array['Bruton','Gloucester','Grafton','Jamestown','Lafayette','New Kent','Poquoson','Smithfield','Tabb','Warhill','York','Another team']),
('bay-rivers-girls','track-and-field',2026,'Bay Rivers District Indoor Championships — team champion','Girls','2027-01-28T00:00:00-05:00','https://va.milesplit.com/meets/791484-bay-rivers-district-indoor-tf-championships-2027/teams',array['Bruton','Gloucester','Grafton','Jamestown','Lafayette','New Kent','Poquoson','Smithfield','Tabb','Warhill','York','Another team']),
('rural-retreat-boys','wrestling',2026,'Rural Retreat Invitational — team champion','Boys','2027-01-16T00:00:00-05:00','https://www.flowrestling.org/events/16383042-rural-retreat-invitational/teams',array['Galax','Richlands','Rural Retreat','Tazewell','Another team']),
('lady-cavs-girls','wrestling',2026,'Lady Cavs Invitational — team champion','Girls','2027-01-09T00:00:00-05:00','https://www.flowrestling.org/events/16394152-1st-annual-lady-cavs-invitational/teams',array['Caroline','Colonial Forge','Deep Creek','Eastern View','Floyd E. Kellam','James Monroe','North Stafford','Northumberland','Oakton','Petersburg','Potomac Falls','Riverbend','Stafford','Another team']),
('western-albemarle-boys','swimming',2026,'Western Albemarle vs. Albemarle — team winner','Boys','2027-01-26T00:00:00-05:00','https://www.wahsswimanddive.com/meets.html',array['Western Albemarle','Albemarle','Another team']),
('western-albemarle-girls','swimming',2026,'Western Albemarle vs. Albemarle — team winner','Girls','2027-01-26T00:00:00-05:00','https://www.wahsswimanddive.com/meets.html',array['Western Albemarle','Albemarle','Another team']);
