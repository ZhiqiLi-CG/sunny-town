-- 晴天小镇：好友帮忙留在建筑上（2026-11-30）
-- 已经部署过联机的，在 Supabase 控制台的 SQL Editor 里把这个文件整段运行一次。重复运行也安全；新部署直接运行
-- schema.sql 就行（里面已经包含这一段）。
--
-- 只新增一个函数 st_help_at，不改表、不改旧函数：
--   运行之前：新版游戏找不到 st_help_at，会自动改用旧的 st_help。帮忙照常计数，主人照旧在礼物箱收到金币。
--   运行之后：帮忙带上建筑编号，主人小镇里被帮的那座建筑上会出现帮忙的好友头像，点它就能用上。
--   旧版缓存的游戏一直调用 st_help，前后都照常有效；两个函数共用每天 5 次的次数。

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

-- 让接口马上认出新函数（Supabase 通常会自己刷新，这句保险）
notify pgrst, 'reload schema';
