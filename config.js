// 联机配置。留空时游戏照常运行，好友列表里只有人机。
// 按 README「开启联机」一节建好 Supabase 项目后，把 Project URL 和 Publishable key（旧版叫 anon key）填进来。
// 这个 key 本来就是给浏览器公开用的；数据安全靠 supabase/schema.sql 里的权限规则保证。
window.SUNNY_CONFIG = {
  supabaseUrl: 'https://yedbxmsbbzeapmlsmepe.supabase.co',
  supabaseKey: 'sb_publishable_ZDXtKn2anRK5Li5h5T_HXQ_y0d36DLu',
};
