-- 晴天小镇 联机后端（Supabase）
-- 在 Supabase 控制台的 SQL Editor 里整段运行一次即可；重复运行也安全。
--
-- 设计：所有表都开启行级安全且不建任何策略，浏览器不能直接读写表；
-- 游戏只通过下面这些 st_* 函数访问数据，每个函数都以当前登录玩家（auth.uid()）的身份做校验。

-- ============ 表 ============

create table if not exists public.st_players (
  id         uuid primary key references auth.users(id) on delete cascade,
  code       text not null unique,                 -- 6 位好友码
  mayor      text not null default '',             -- 镇长昵称
  town       text not null default '',             -- 小镇名字
  level      int  not null default 1,
  pop        int  not null default 0,
  stars      int  not null default 1,
  save       jsonb,                                -- 整个存档
  save_ts    bigint not null default 0,            -- 存档的客户端时间戳（毫秒）
  seen_at    timestamptz not null default now(),
  created_at timestamptz not null default now()
);
-- 2026-11-30 起（supabase/migrations/2026-11-30_sync_safety.sql）
alter table public.st_players add column if not exists rev       bigint not null default 0;   -- 云端存档的版本号，每次上传加 1
alter table public.st_players add column if not exists prev_save jsonb;                       -- 上一次上传前的存档
alter table public.st_players add column if not exists prev_ts   bigint;
alter table public.st_players add column if not exists prev_rev  bigint;

create table if not exists public.st_friends (
  a          uuid not null references public.st_players(id) on delete cascade,
  b          uuid not null references public.st_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);

-- 每对玩家每天的帮忙次数和送礼记录
create table if not exists public.st_daily (
  from_id uuid not null references public.st_players(id) on delete cascade,
  to_id   uuid not null references public.st_players(id) on delete cascade,
  day     date not null,
  helps   int  not null default 0,
  gifted  boolean not null default false,
  primary key (from_id, to_id, day)
);

-- 收件箱：别人帮的忙、送的礼，登录时一次性取走
create table if not exists public.st_inbox (
  id         bigint generated always as identity primary key,
  to_id      uuid not null references public.st_players(id) on delete cascade,
  from_id    uuid references public.st_players(id) on delete set null,
  kind       text not null check (kind in ('help', 'gift')),
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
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
create index if not exists st_inbox_to_idx on public.st_inbox (to_id);
create index if not exists st_players_seen_idx on public.st_players (seen_at desc);

alter table public.st_players enable row level security;
alter table public.st_friends enable row level security;
alter table public.st_daily   enable row level security;
alter table public.st_inbox   enable row level security;
alter table public.st_snapshots enable row level security;
revoke all on public.st_players, public.st_friends, public.st_daily, public.st_inbox, public.st_snapshots from anon, authenticated;

-- ============ 内部工具 ============

-- 游戏日按北京时间计算
create or replace function public.st_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Shanghai')::date
$$;

create or replace function public.st_uid() returns uuid
language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_signed_in'; end if;
  return u;
end $$;

create or replace function public.st_is_friend(p_a uuid, p_b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.st_friends where a = p_a and b = p_b)
$$;

create or replace function public.st_card(p public.st_players) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'mayor', p.mayor, 'town', p.town, 'level', p.level,
                            'pop', p.pop, 'stars', p.stars, 'seen_at', p.seen_at)
$$;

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

-- ============ 玩家 ============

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

create or replace function public.st_set_name(p_mayor text, p_town text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m text := btrim(coalesce(p_mayor, ''));
  t text := btrim(coalesce(p_town, ''));
begin
  if char_length(m) not between 1 and 12 or char_length(t) not between 1 and 12 then
    raise exception 'bad_name';
  end if;
  update public.st_players set mayor = m, town = t where id = public.st_uid();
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

-- ============ 好友 ============

create or replace function public.st_friends() returns jsonb
language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.st_card(p)
           || jsonb_build_object('helps', coalesce(d.helps, 0), 'gifted', coalesce(d.gifted, false))
           order by p.seen_at desc), '[]'::jsonb)
    from public.st_friends f
    join public.st_players p on p.id = f.b
    left join public.st_daily d on d.from_id = f.a and d.to_id = f.b and d.day = public.st_today()
   where f.a = public.st_uid()
$$;

create or replace function public.st_add_friend(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.st_uid(); p public.st_players;
begin
  select * into p from public.st_players where code = upper(btrim(coalesce(p_code, '')));
  if not found then raise exception 'code_not_found'; end if;
  if p.id = u then raise exception 'own_code'; end if;
  if (select count(*) from public.st_friends where a = u) >= 100
     or (select count(*) from public.st_friends where a = p.id) >= 100 then
    raise exception 'too_many_friends';
  end if;
  insert into public.st_friends (a, b) values (u, p.id), (p.id, u) on conflict do nothing;
  return public.st_card(p) || jsonb_build_object('helps', 0, 'gifted', false);
end $$;

create or replace function public.st_remove_friend(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.st_friends
   where (a = public.st_uid() and b = p_id) or (a = p_id and b = public.st_uid())
$$;

-- 最近上线、还不是好友的镇长，方便找人
create or replace function public.st_discover() returns jsonb
language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(c order by s desc), '[]'::jsonb) from (
    select public.st_card(p) || jsonb_build_object('code', p.code) as c, p.seen_at as s
      from public.st_players p
     where p.id <> public.st_uid() and p.mayor <> '' and p.save is not null
       and not public.st_is_friend(public.st_uid(), p.id)
     order by p.seen_at desc
     limit 8
  ) t
$$;

-- ============ 帮忙与送礼 ============

-- 帮好友一次忙，返回今天还能帮几次；次数用完返回 -1
create or replace function public.st_help(p_id uuid, p_cat text) returns int
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.st_uid(); h int;
begin
  if not public.st_is_friend(u, p_id) then raise exception 'not_friend'; end if;
  if p_cat not in ('house', 'shop', 'farm') then raise exception 'bad_cat'; end if;
  insert into public.st_daily (from_id, to_id, day, helps) values (u, p_id, public.st_today(), 1)
  on conflict (from_id, to_id, day) do update set helps = public.st_daily.helps + 1
  where public.st_daily.helps < 5
  returning helps into h;
  if h is null then return -1; end if;
  insert into public.st_inbox (to_id, from_id, kind, data) values (p_id, u, 'help', jsonb_build_object('cat', p_cat));
  return 5 - h;
end $$;

-- >>> 好友帮忙留在建筑上（2026-11-30，同 supabase/migrations/2026-11-30_help_tokens.sql）
-- 和 st_help 一样计数（同一行 st_daily，每天 5 次），再带上帮的是哪座建筑（p_obj 是对方存档里的建筑编号），
-- 收件箱里这条消息是 {cat, o}。新版游戏调用它；旧版缓存的游戏继续调用 st_help，照常有效。
create or replace function public.st_help_at(p_id uuid, p_cat text, p_obj int) returns int
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.st_uid(); h int;
begin
  if not public.st_is_friend(u, p_id) then raise exception 'not_friend'; end if;
  if p_cat not in ('house', 'shop', 'farm') then raise exception 'bad_cat'; end if;
  if p_obj is null or p_obj <= 0 then raise exception 'bad_obj'; end if;
  insert into public.st_daily (from_id, to_id, day, helps) values (u, p_id, public.st_today(), 1)
  on conflict (from_id, to_id, day) do update set helps = public.st_daily.helps + 1
  where public.st_daily.helps < 5
  returning helps into h;
  if h is null then return -1; end if;
  insert into public.st_inbox (to_id, from_id, kind, data)
  values (p_id, u, 'help', jsonb_build_object('cat', p_cat, 'o', p_obj));
  return 5 - h;
end $$;
revoke execute on function public.st_help_at(uuid, text, int) from public, anon;
grant execute on function public.st_help_at(uuid, text, int) to authenticated;
-- <<< 好友帮忙留在建筑上

-- 每天给每位好友送一份礼物；今天已经送过返回 false
create or replace function public.st_gift(p_id uuid, p_kind text, p_item text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.st_uid(); ok boolean;
begin
  if not public.st_is_friend(u, p_id) then raise exception 'not_friend'; end if;
  if p_kind not in ('energy', 'coins', 'goods', 'item') then raise exception 'bad_gift'; end if;
  if p_kind = 'item' and coalesce(p_item, '') not in ('tree', 'flowers', 'bench', 'sakura') then raise exception 'bad_gift'; end if;
  insert into public.st_daily (from_id, to_id, day, gifted) values (u, p_id, public.st_today(), true)
  on conflict (from_id, to_id, day) do update set gifted = true
  where not public.st_daily.gifted
  returning true into ok;
  if ok is null then return false; end if;
  insert into public.st_inbox (to_id, from_id, kind, data)
  values (p_id, u, 'gift', jsonb_build_object('k', p_kind) || case when p_kind = 'item' then jsonb_build_object('it', p_item) else '{}'::jsonb end);
  return true;
end $$;

-- 取走收件箱里的全部消息（取走即删除）。旧版游戏在用；新版游戏用下面的 st_poll + st_inbox_ack
create or replace function public.st_inbox() returns jsonb
language sql security definer set search_path = '' as $$
  with taken as (
    delete from public.st_inbox where to_id = public.st_uid()
    returning id, from_id, kind, data, created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'from', t.from_id, 'kind', t.kind, 'data', t.data,
                                               'at', (extract(epoch from t.created_at) * 1000)::bigint,
                                               'mayor', coalesce(p.mayor, ''), 'town', coalesce(p.town, ''))
                            order by t.id), '[]'::jsonb)
    from taken t left join public.st_players p on p.id = t.from_id
$$;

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

-- ============ 玩家建议 ============

-- 游戏里「建议」按钮发来的意见。浏览器读不到这张表，只有你在 Supabase 控制台的 Table Editor 里能看。
create table if not exists public.st_feedback (
  id         bigint generated always as identity primary key,
  player     uuid references auth.users(id) on delete set null,
  kind       text not null check (kind in ('idea', 'bug', 'art', 'other')),   -- 玩法建议 / 遇到问题 / 画面 / 其他
  body       text not null,
  contact    text not null default '',                                        -- 玩家自愿留的联系方式
  info       jsonb not null default '{}'::jsonb,                              -- 等级、人口、屏幕、浏览器，方便定位问题
  created_at timestamptz not null default now()
);
create index if not exists st_feedback_time_idx on public.st_feedback (created_at desc);
alter table public.st_feedback enable row level security;
revoke all on public.st_feedback from anon, authenticated;

-- 发一条建议；每人 24 小时内最多 10 条，超出返回 false（客户端会留到明天再发）
create or replace function public.st_send_feedback(p_kind text, p_body text, p_contact text default '', p_info jsonb default '{}'::jsonb)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.st_uid(); b text := btrim(coalesce(p_body, '')); n int;
begin
  if p_kind not in ('idea', 'bug', 'art', 'other') then raise exception 'bad_kind'; end if;
  if char_length(b) < 2 then raise exception 'too_short'; end if;
  select count(*) into n from public.st_feedback where player = u and created_at > now() - interval '24 hours';
  if n >= 10 then return false; end if;
  insert into public.st_feedback (player, kind, body, contact, info)
  values (u, p_kind, left(b, 1000), left(btrim(coalesce(p_contact, '')), 100),
          case when jsonb_typeof(p_info) = 'object' and length(p_info::text) <= 2000 then p_info else '{}'::jsonb end);
  return true;
end $$;

-- ============ 权限 ============

-- Supabase 默认会把 public 里的新函数开放给 anon / authenticated，这里收紧：
-- 内部工具函数谁都不能直接调用，接口函数只给已登录玩家（匿名登录也算）。
revoke execute on function
  public.st_today(), public.st_uid(), public.st_is_friend(uuid, uuid), public.st_card(public.st_players),
  public.st_now_ms(), public.st_keep(public.st_players)
from public, anon, authenticated;
revoke execute on function
  public.st_me(), public.st_set_name(text, text), public.st_push(jsonb, bigint, int, int, int),
  public.st_town(uuid), public.st_friends(), public.st_add_friend(text), public.st_remove_friend(uuid),
  public.st_discover(), public.st_help(uuid, text), public.st_gift(uuid, text, text), public.st_inbox(),
  public.st_push_rev(jsonb, bigint, int, int, int), public.st_poll(), public.st_inbox_ack(jsonb)
from public, anon;
grant execute on function
  public.st_me(), public.st_set_name(text, text), public.st_push(jsonb, bigint, int, int, int),
  public.st_town(uuid), public.st_friends(), public.st_add_friend(text), public.st_remove_friend(uuid),
  public.st_discover(), public.st_help(uuid, text), public.st_gift(uuid, text, text), public.st_inbox(),
  public.st_push_rev(jsonb, bigint, int, int, int), public.st_poll(), public.st_inbox_ack(jsonb)
to authenticated;
revoke execute on function public.st_send_feedback(text, text, text, jsonb) from public, anon;
grant execute on function public.st_send_feedback(text, text, text, jsonb) to authenticated;

-- 让接口马上认出新函数
notify pgrst, 'reload schema';
