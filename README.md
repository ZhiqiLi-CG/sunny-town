# 晴天小镇

一款等距视角的网页城市经营小游戏。修路、盖房、种地、开店，把一片空地建成五星小镇，还能和朋友互相串门、帮忙、送礼。

游戏本体就是一个 `index.html`：不依赖框架，不需要构建，用浏览器打开就能玩，电脑和手机都支持。它可以安装到手机桌面，装好后没网也能玩。联机是可选功能，接上一个免费的 Supabase 项目就能开启，不需要自己架服务器。

![晴天小镇游戏截图](docs/screenshot.png)

**在线试玩：** https://zhiqili-cg.github.io/sunny-town/

## 玩法

- **修路盖房**：住宅和商店都要挨着马路。新建筑先搭成脚手架，点一次搭一层，每层消耗 1 点体力。体力会随时间恢复。
- **收租**：住宅定时产出房租，同时提供人口。人口不能超过上限，公园、诊所、学校、医院等公共设施可以提高上限。
- **种地供货**：在农田里种作物，成熟后收获，得到货物。作物从 2 分钟到 8 小时不等，长作物适合睡前种；成熟后至少能放 2 小时，再久就会枯萎。
- **开店**：商店用货物进货，卖完后收钱。小镇人口越多，卖得越快。
- **装饰**：树、花坛、喷泉等能给周围 2 格内的建筑加收益，总加成最多 60%。
- **扩地**：小镇周围的土地可以买下来，需要人口和金币同时达标。
- **星级与等级**：人口决定 1 到 5 星。经验用来升级，升级会解锁新的建筑和作物，最高 30 级。按每两小时上线一次的节奏，大约一周能到五星。
- **好友**：好友列表里有 6 位标着「人机」的老居民。他们每天会送礼物，偶尔也会来帮忙，所以没有真实好友也不会冷清。开启联机后，可以用 6 位好友码加真实的朋友。每天能去每位好友家帮 5 次忙，换取金币、经验和体力，也能每天给每位好友送一份礼物。礼物 7 天内不领就会过期。
- **任务**：24 个新手任务，一步步带你建成五星小镇。任务只看建筑种类，不要求必须盖某一座。

所有计时都按真实时间走，关掉页面后，房租、作物和商店照样在算。

## 本地运行

直接双击 `index.html` 就能玩。想测试「安装到桌面」和离线功能，需要用本地服务器打开：

```bash
python3 -m http.server 8000
# 然后在浏览器打开 http://localhost:8000
```

## 部署到 GitHub Pages

打开仓库的 Settings → Pages，Source 选 **Deploy from a branch**，分支选 `main`、目录选 `/ (root)`，然后保存。一两分钟后，就能在 `https://<用户名>.github.io/<仓库名>/` 打开游戏。

## 安装到桌面

- **安卓 / 电脑 Chrome / Edge**：打开「设置」，点「安装晴天小镇」。也可以用浏览器菜单里的「安装应用」。
- **iPhone / iPad**：在 Safari 里点「分享」，再选「添加到主屏幕」。

装好后会从桌面全屏打开。只要联网打开过一次，之后断网也能玩。发布新版本后，联网打开游戏会自动用上新版本。

## 开启联机（可选）

联机用的是 [Supabase](https://supabase.com)：它提供托管的 Postgres 数据库和登录服务，免费额度足够小游戏用，不用安装任何东西。

1. 在 supabase.com 注册，可以直接用 GitHub 账号登录。新建一个组织（Free 方案），再新建一个项目。Region 选离玩家近的，国内玩家建议选 Tokyo 或 Singapore。
2. 打开项目的 **SQL Editor**，把 [`supabase/schema.sql`](supabase/schema.sql) 的全部内容粘进去运行。重复运行也没关系。
3. 打开 **Authentication → Sign In / Providers**，开启 **Allow anonymous sign-ins**。玩家第一次打开游戏时会自动以游客身份登录，不用注册。
4. 打开 **Authentication → URL Configuration**，把 Site URL 和 Redirect URLs 都设成游戏地址，比如 `https://zhiqili-cg.github.io/sunny-town/`。绑定邮箱后，邮件里的链接会跳回这里。
5. 在 **Project Settings → API Keys** 里复制 Project URL 和 Publishable key（旧版界面叫 anon public key），填进 [`config.js`](config.js)，提交后推送。

开启后可以：

- 设置镇长昵称和小镇名字。
- 用好友码互加好友。
- 拜访真实朋友的小镇帮忙、送礼。
- 在「最近上线的镇长」里找人。
- 存档自动同步到云端。
- 绑定邮箱后，换设备也能接着玩。

几点说明：

- Publishable key 本来就是公开给浏览器用的，写在仓库里没问题。**Secret key（service_role key）千万不要放进仓库。**
- 数据表都开启了行级安全，而且没有任何直接访问策略。浏览器只能调用 `schema.sql` 里的几个函数：玩家只能改自己的存档，帮忙次数和送礼次数在服务器端限制，别人的存档在显示前会被清洗，名字一律当纯文本显示。
- 游戏规则在浏览器里执行，懂行的玩家可以改自己的金币。这对休闲游戏影响不大；如果要做排行榜，需要把结算挪到服务器。
- Supabase 免费项目连续一周没人访问会暂停，需要到控制台点一下恢复。自带的邮件服务每小时只能发几封；玩家多了以后，要在 Authentication → Emails 里配置自己的 SMTP。
- `config.js` 留空时，游戏完全离线运行，好友列表里只有人机。

## 存档

进度自动保存在浏览器的 localStorage 里。开启联机后，存档还会同步到云端。不联机时想换设备，在「设置」里导出存档码，到新设备上导入就行。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 整个游戏：画面、玩法、界面、联机逻辑 |
| `config.js` | 联机配置（Supabase 地址和公开 key），留空为单机 |
| `supabase/schema.sql` | 联机后端：数据表、权限和所有接口函数 |
| `sw.js`、`manifest.webmanifest`、`icons/` | 安装到桌面和离线运行 |
| `vendor/supabase.js` | [supabase-js](https://github.com/supabase/supabase-js) 2.119.0（MIT），只在开启联机时加载 |

## 技术说明

- 画面全部由代码在 Canvas 2D 上实时绘制，没有用到图片素材。
- 建筑先按遮挡关系做拓扑排序再绘制，大小建筑挨在一起时前后层次也不会画错。
- 手机上可以单指拖动、双指缩放；电脑上可以拖动、用滚轮缩放。

## 致谢

界面字体来自 Google Fonts：[站酷快乐体](https://fonts.google.com/specimen/ZCOOL+KuaiLe)、[Nunito](https://fonts.google.com/specimen/Nunito)、[Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC)，三者都使用 SIL Open Font License。联机功能使用 [supabase-js](https://github.com/supabase/supabase-js)（MIT）。

## 许可

[MIT](LICENSE)
