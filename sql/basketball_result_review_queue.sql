create table public.basketball_result_review (
 id bigint generated always as identity primary key,
 game_id bigint not null references public.basketball_games(id),
 sport text not null check (sport in ('boys','girls')),
 game_date date not null,
 away_team text not null,
 home_team text not null,
 away_score integer not null check(away_score between 0 and 250),
 home_score integer not null check(home_score between 0 and 250 and home_score<>away_score),
 source_url text not null check(length(source_url)<=2048 and source_url ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}([/?#][^[:space:]]*)?$'),
 evidence_note text not null check(length(btrim(evidence_note)) between 1 and 500),
 created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_at timestamptz,
 reviewed_by uuid,
 review_note text check(length(review_note)<=500),
 unique(game_id,away_score,home_score,source_url)
);
alter table public.basketball_result_review enable row level security;
revoke all on public.basketball_result_review from public,anon,authenticated;
grant select on public.basketball_result_review to authenticated;
create policy basketball_review_admin_read on public.basketball_result_review for select to authenticated using ((select public.admin_is_authorized()));
create index basketball_review_pending_idx on public.basketball_result_review(created_at desc) where status='pending';

create function basketball_private.review_result(p_id bigint,p_action text,p_note text)
returns text language plpgsql security definer set search_path='' as $$
declare c public.basketball_result_review; g public.basketball_games; note text;
begin
 if auth.uid() is null or public.admin_is_authorized() is not true then raise exception 'Admin access required' using errcode='42501'; end if;
 if p_action is null or p_action not in ('approve','reject') then raise exception 'Invalid action'; end if;
 note:=nullif(btrim(coalesce(p_note,'')),'');
 if length(coalesce(note,''))>500 or (p_action='reject' and note is null) then raise exception 'Enter a rejection reason (maximum 500 characters)'; end if;
 select * into c from public.basketball_result_review where id=p_id;
 if not found then raise exception 'Candidate not found'; end if;
 select * into g from public.basketball_games where id=c.game_id for update;
 select * into c from public.basketball_result_review where id=p_id for update;
 if c.status<>'pending' then raise exception 'Already reviewed'; end if;
 if p_action='approve' then
  if g.id is null or g.season<>2026 or g.sport<>c.sport or g.game_date<>c.game_date or g.away_team<>c.away_team or g.home_team<>c.home_team or g.tipoff>clock_timestamp() or g.away_score is not null or g.home_score is not null then raise exception 'Game changed, not started, or already final; reject stale candidate'; end if;
  update public.basketball_games set away_score=c.away_score,home_score=c.home_score,source_url=c.source_url,source_checked_on=(clock_timestamp() at time zone 'America/New_York')::date where id=g.id;
  update public.basketball_result_review set status='rejected',reviewed_at=clock_timestamp(),reviewed_by=auth.uid(),review_note='Superseded by another approved candidate' where game_id=g.id and status='pending' and id<>p_id;
 end if;
 update public.basketball_result_review set status=case when p_action='approve' then 'approved' else 'rejected' end,reviewed_at=clock_timestamp(),reviewed_by=auth.uid(),review_note=note where id=p_id;
 return case when p_action='approve' then 'approved' else 'rejected' end;
end $$;
revoke all on function basketball_private.review_result(bigint,text,text) from public,anon,authenticated;
grant execute on function basketball_private.review_result(bigint,text,text) to authenticated;
create function public.admin_review_basketball_result(p_id bigint,p_action text,p_note text default null)
returns text language sql security invoker set search_path='' as $$ select basketball_private.review_result(p_id,p_action,p_note); $$;
revoke all on function public.admin_review_basketball_result(bigint,text,text) from public,anon,authenticated;
grant execute on function public.admin_review_basketball_result(bigint,text,text) to authenticated;
