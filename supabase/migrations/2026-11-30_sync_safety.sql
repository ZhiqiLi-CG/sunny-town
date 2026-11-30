-- 晴天小镇 2026-11-30：存档同步安全
-- 已经建好的项目：在 Supabase 控制台的 SQL Editor 里把这一段整段运行一次。重复运行也安全；supabase/schema.sql 里已经包含这些内容。
--
-- 1. 每份云端存档有一个版本号 rev。新版游戏用 st_push_rev 上传，只有基于云端最新版本的存档才会被接受，
--    不再比较各台设备自己的时钟。旧版游戏用的 st_push 照常可用，也会让版本号加 1。
-- 2. 服务器端备份：每次上传前，旧存档存进 prev_save；每位玩家每天第一次上传前的存档存进 st_snapshots（保留最近 7 天）。
-- 3. st_poll 一次取回云端版本号、服务器时间和收件箱；收件箱的消息等存档上传成功后才由 st_inbox_ack 删除，
--    回包丢了也不会丢礼物。旧版游戏用的 st_inbox（取走即删除）照常可用。
-- 4. st_me 多返回 rev 和服务器时间 now（毫秒），st_town 多返回 rev。
-- 没运行这一段时，新版游戏会自动退回旧的同步方式（按 save_ts 识别版本）。

alter table public.st_players add column if not exists rev       bigint not null default 0;   -- 云端存档的版本号，每次上传加 1
alter table public.st_players add column if not exists prev_save jsonb;                       -- 上一次上传前的存档
alter table public.st_players add column if not exists prev_ts   bigint;
alter table public.st_players add column if not exists prev_rev  bigint;

-- 每位玩家每天第一次上传前的存档，保留最近 7 天，方便帮玩家找回。浏览器读不到这张表。
create table if not exists public.st_snapshots (
  id         uuid   not null references public.st_players(id) on delete cascade,
  day        date   not null,
  save       jsonb  not null,
  save_ts    bigint not null,
  rev        bigint not null,
  level      int    not null default 1,
  created_at timestamptz not null default now(),
  primary key (id, day)
);
alter table public.st_snapshots enable row level security;
revoke all on public.st_snapshots from anon, authenticated;

-- 服务器时间（毫秒）
create or replace function public.st_now_ms() returns bigint
language sql stable set search_path = '' as $$
  select (extract(epoch from now()) * 1000)::bigint
$$;

-- 上传前的备份：当天第一次上传前的存档进 st_snapshots，只留最近 7 天
create or replace function public.st_keep(p public.st_players) returns void
language plpgsql set search_path = '' as $$
declare n int;
begin
  if p.save is null then return; end if;
  insert into public.st_snapshots (id, day, save, save_ts, rev, level)
  values (p.id, public.st_today(), p.save, p.save_ts, p.rev, p.level)
  on conflict (id, day) do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    delete from public.st_snapshots s
     where s.id = p.id
       and s.day not in (select k.day from public.st_snapshots k where k.id = p.id order by k.day desc limit 7);
  end if;
end $$;

-- 登录后调用：没有档案就建一个，返回自己的信息（不含存档本体）
create or replace function public.st_me() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := public.st_uid();
  c text;
  p public.st_players;
begin
  select * into p from public.st_players where id = u;
  if not found then
    loop
      c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
              from generate_series(1, 6));
      begin
        insert into public.st_players (id, code) values (u, c) returning * into p;
        exit;
      exception when unique_violation then
        if exists (select 1 from public.st_players where id = u) then
          select * into p from public.st_players where id = u; exit;
        end if;
      end;
    end loop;
  else
    update public.st_players set seen_at = now() where id = u returning * into p;
  end if;
  return public.st_card(p) || jsonb_build_object('code', p.code, 'save_ts', p.save_ts,
                                                 'has_save', p.save is not null, 'rev', p.rev, 'now', public.st_now_ms());
end $$;

-- 旧版游戏的上传（还缓存在玩家设备上的旧页面在用）：只接受时间戳不早于云端的存档，否则返回 false。
-- 现在也会备份旧存档、让版本号加 1，新版游戏就能看出云端变了。
create or replace function public.st_push(p_save jsonb, p_ts bigint, p_level int, p_pop int, p_stars int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare p public.st_players;
begin
  if p_save is null or jsonb_typeof(p_save) <> 'object' or pg_column_size(p_save) > 600000 then
    raise exception 'bad_save';
  end if;
  select * into p from public.st_players where id = public.st_uid() for update;
  if not found or p.save_ts > p_ts then return false; end if;
  perform public.st_keep(p);
  update public.st_players
     set prev_save = save, prev_ts = save_ts, prev_rev = rev,
         save = p_save, save_ts = p_ts, rev = rev + 1, seen_at = now(),
         level = greatest(1, least(coalesce(p_level, 1), 999)),
         pop   = greatest(0, least(coalesce(p_pop, 0), 1000000)),
         stars = greatest(1, least(coalesce(p_stars, 1), 5))
   where id = p.id;
  return true;
end $$;

-- 新版游戏的上传。p_base 是这份存档所基于的云端版本号；云端在那之后被别的设备改过，就不覆盖，
-- 返回 ok=false 和云端现在的版本号，由游戏决定读取云端的，还是问玩家用哪一座。save_ts 用服务器时间。
create or replace function public.st_push_rev(p_save jsonb, p_base bigint, p_level int, p_pop int, p_stars int)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.st_players; t bigint;
begin
  if p_save is null or jsonb_typeof(p_save) <> 'object' or pg_column_size(p_save) > 600000 then
    raise exception 'bad_save';
  end if;
  select * into p from public.st_players where id = public.st_uid() for update;
  if not found then raise exception 'no_player'; end if;
  if p.rev is distinct from p_base then
    return jsonb_build_object('ok', false, 'rev', p.rev, 'save_ts', p.save_ts, 'now', public.st_now_ms());
  end if;
  t := greatest(p.save_ts + 1, public.st_now_ms());
  perform public.st_keep(p);
  update public.st_players
     set prev_save = save, prev_ts = save_ts, prev_rev = rev,
         save = p_save, save_ts = t, rev = rev + 1, seen_at = now(),
         level = greatest(1, least(coalesce(p_level, 1), 999)),
         pop   = greatest(0, least(coalesce(p_pop, 0), 1000000)),
         stars = greatest(1, least(coalesce(p_stars, 1), 5))
   where id = p.id;
  return jsonb_build_object('ok', true, 'rev', p.rev + 1, 'save_ts', t, 'now', public.st_now_ms());
end $$;

-- 读取一座小镇（自己的或别人的）
create or replace function public.st_town(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.st_players; u uuid := public.st_uid();
begin
  select * into p from public.st_players where id = p_id;
  if not found then return null; end if;
  return public.st_card(p) || jsonb_build_object('save', p.save, 'save_ts', p.save_ts, 'rev', p.rev,
         'friend', public.st_is_friend(u, p_id));
end $$;

-- 新版游戏每半分钟一次：云端版本号、服务器时间和收件箱（不删除，见 st_inbox_ack）
create or replace function public.st_poll() returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('rev', p.rev, 'save_ts', p.save_ts, 'now', public.st_now_ms(),
    'inbox', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'from', i.from_id, 'kind', i.kind, 'data', i.data,
                                          'at', (extract(epoch from i.created_at) * 1000)::bigint,
                                          'mayor', coalesce(f.mayor, ''), 'town', coalesce(f.town, ''))
                       order by i.id)
        from (select * from public.st_inbox x where x.to_id = p.id order by x.id limit 100) i
        left join public.st_players f on f.id = i.from_id), '[]'::jsonb))
    from public.st_players p
   where p.id = public.st_uid()
$$;

-- 存档上传成功后，删掉已经收进存档的消息；p_ids 是消息 id 的数组，返回删掉了几条
create or replace function public.st_inbox_ack(p_ids jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if p_ids is null or jsonb_typeof(p_ids) <> 'array' then return 0; end if;
  delete from public.st_inbox
   where to_id = public.st_uid()
     and id in (select t.v::bigint from jsonb_array_elements_text(p_ids) as t(v) where t.v ~ '^[0-9]{1,18}$');
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.st_now_ms(), public.st_keep(public.st_players) from public, anon, authenticated;
revoke execute on function public.st_push_rev(jsonb, bigint, int, int, int), public.st_poll(), public.st_inbox_ack(jsonb) from public, anon;
grant execute on function public.st_push_rev(jsonb, bigint, int, int, int), public.st_poll(), public.st_inbox_ack(jsonb) to authenticated;

-- 让接口马上认出新函数
notify pgrst, 'reload schema';
