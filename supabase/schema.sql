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
create index if not exists st_inbox_to_idx on public.st_inbox (to_id);
create index if not exists st_players_seen_idx on public.st_players (seen_at desc);

alter table public.st_players enable row level security;
alter table public.st_friends enable row level security;
alter table public.st_daily   enable row level security;
alter table public.st_inbox   enable row level security;
revoke all on public.st_players, public.st_friends, public.st_daily, public.st_inbox from anon, authenticated;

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
                                                 'has_save', p.save is not null);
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

-- 上传存档。只接受比云端更新的存档，否则返回 false（说明别的设备有更新的进度）
create or replace function public.st_push(p_save jsonb, p_ts bigint, p_level int, p_pop int, p_stars int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if jsonb_typeof(p_save) <> 'object' or pg_column_size(p_save) > 600000 then
    raise exception 'bad_save';
  end if;
  update public.st_players
     set save = p_save, save_ts = p_ts, seen_at = now(),
         level = greatest(1, least(coalesce(p_level, 1), 999)),
         pop   = greatest(0, least(coalesce(p_pop, 0), 1000000)),
         stars = greatest(1, least(coalesce(p_stars, 1), 5))
   where id = public.st_uid() and save_ts <= p_ts;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- 读取一座小镇（自己的或别人的）
create or replace function public.st_town(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.st_players; u uuid := public.st_uid();
begin
  select * into p from public.st_players where id = p_id;
  if not found then return null; end if;
  return public.st_card(p) || jsonb_build_object('save', p.save, 'save_ts', p.save_ts,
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

-- 取走收件箱里的全部消息（取走即删除）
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
  public.st_today(), public.st_uid(), public.st_is_friend(uuid, uuid), public.st_card(public.st_players)
from public, anon, authenticated;
revoke execute on function
  public.st_me(), public.st_set_name(text, text), public.st_push(jsonb, bigint, int, int, int),
  public.st_town(uuid), public.st_friends(), public.st_add_friend(text), public.st_remove_friend(uuid),
  public.st_discover(), public.st_help(uuid, text), public.st_gift(uuid, text, text), public.st_inbox()
from public, anon;
grant execute on function
  public.st_me(), public.st_set_name(text, text), public.st_push(jsonb, bigint, int, int, int),
  public.st_town(uuid), public.st_friends(), public.st_add_friend(text), public.st_remove_friend(uuid),
  public.st_discover(), public.st_help(uuid, text), public.st_gift(uuid, text, text), public.st_inbox()
to authenticated;
revoke execute on function public.st_send_feedback(text, text, text, jsonb) from public, anon;
grant execute on function public.st_send_feedback(text, text, text, jsonb) to authenticated;
