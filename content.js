/* 晴天小镇 · 游戏内容
   建筑、作物、人机好友、任务，以及火车站、码头、油井的买卖和升级数值都在这里。
   加新内容一般只改这个文件，字段含义和步骤见 docs/扩展指南.md。
   这里只放数据：建筑的画法在 index.html 的 DRAW 表里，固定设施的行为在 FACILITIES 表里。 */
window.SUNNY_CONTENT = (() => {

// 建造面板的分类（键是 TYPES 里的 cat）
const CAT = {house:'住宅',shop:'商业',farm:'农业',public:'公共',fixed:'设施',decor:'装饰',landmark:'地标',inv:'仓库',road:'道路',special:'市政',wild:'荒地'};

// 所有建筑和地物。普通建筑写 art（外观参数）就能画出来；特殊造型写 draw: '名字'，并在 index.html 的 DRAW 表里登记画法。
const TYPES = {
  station:{name:'火车站',cat:'fixed',w:3,h:3,draw:'station',hz:44,fx:[25,18],need:{lv:6,coins:3000},xp:60},
  harbor:{name:'码头',cat:'fixed',w:3,h:3,draw:'harbor',hz:46,fx:[42,25],need:{lv:8,coins:6000},xp:80},
  oilrig:{name:'海上油井',cat:'fixed',w:2,h:2,draw:'oilrig',hz:80,fx:[46,39],need:{lv:15,coins:20000},xp:150},
  bridge:{name:'跨江大桥',cat:'fixed',w:3,h:1,draw:'bridge',hz:22,fx:[0,0],need:{lv:12,coins:30000},xp:200},
  hall:{name:'小镇会馆',cat:'special',w:2,h:2,cap:50,art:{wall:'#F3E6CC',roof:'#5C8DB8',H:30,floors:2,roofType:'flat',tower:true}},
  road:{name:'道路',cat:'road',w:1,h:1,cost:10,lv:1,flat:true},
  wild:{name:'野树',cat:'wild',w:1,h:1,draw:'wild',hz:34,clear:{coins:5,xp:2}},
  rock:{name:'石头',cat:'wild',w:1,h:1,draw:'rock',hz:14,clear:{coins:12,xp:2}},
  // 住宅
  cabin:{name:'木板屋',cat:'house',w:2,h:2,cost:100,lv:1,steps:2,pop:6,rent:25,time:300,xp:6,art:{wall:'#E8C28C',roof:'#C2553A',H:18,roofType:'gable',roofH:15,wood:true}},
  brick:{name:'砖瓦房',cat:'house',w:2,h:2,cost:350,lv:2,steps:3,pop:12,rent:70,time:900,xp:12,art:{wall:'#D98B68',roof:'#6B4E3D',H:22,roofType:'pyramid',roofH:16,chimney:true}},
  row:{name:'联排小楼',cat:'house',w:2,h:2,cost:600,lv:3,steps:3,pop:16,rent:100,time:1200,xp:16,art:{wall:'#EAD7B8',roof:'#8E3B2F',H:26,floors:2,roofType:'gable',roofH:14}},
  cottage:{name:'小洋楼',cat:'house',w:2,h:2,cost:1000,lv:4,steps:4,pop:22,rent:200,time:1800,xp:25,art:{wall:'#F4EEDF',roof:'#3F7FA8',H:36,floors:2,roofType:'gable',roofH:15}},
  apartment:{name:'公寓楼',cat:'house',w:2,h:2,cost:2800,lv:6,steps:5,pop:40,rent:470,time:3600,xp:45,art:{wall:'#E8D3B2',roof:'#8C7B6A',H:58,floors:4,roofType:'flat'}},
  villa:{name:'花园别墅',cat:'house',w:3,h:3,cost:7000,lv:8,steps:6,pop:60,rent:1350,time:7200,xp:80,art:{wall:'#FFFDF8',roof:'#2F6B5A',H:36,floors:2,roofType:'pyramid',roofH:22,garden:true,m:0.55}},
  tower:{name:'高层住宅',cat:'house',w:3,h:3,cost:16000,lv:11,steps:7,pop:130,rent:3600,time:14400,xp:150,art:{wall:'#CBD7E0',roof:'#56636E',H:112,floors:8,roofType:'flat',m:0.42,glass:true}},
  seaview:{name:'海景公寓',cat:'house',w:3,h:3,cost:26000,lv:14,steps:8,pop:200,rent:5400,time:21600,xp:220,art:{wall:'#E3F0F6',roof:'#3F7FA8',H:96,floors:7,roofType:'flat',m:0.4,glass:true,balcony:true}},
  // 商业
  breakfast:{name:'早餐铺',cat:'shop',w:2,h:2,cost:200,lv:1,steps:2,goods:10,income:55,time:600,xp:8,art:{wall:'#FCE8C4',roof:'#E0703E',H:20,roofType:'gable',roofH:12,awning:'#E0703E'}},
  grocery:{name:'杂货店',cat:'shop',w:2,h:2,cost:600,lv:2,steps:3,goods:25,income:155,time:1800,xp:14,art:{wall:'#DCEBCF',roof:'#7FA36A',H:22,roofType:'flat',awning:'#4C9E44',sign:'#2F6B3A'}},
  tea:{name:'奶茶店',cat:'shop',w:2,h:2,cost:1000,lv:3,steps:3,goods:30,income:200,time:2700,xp:18,art:{wall:'#FFF0DE',roof:'#E58FA8',H:20,roofType:'flat',awning:'#E58FA8',sign:'#C9577A'}},
  bakery:{name:'面包房',cat:'shop',w:2,h:2,cost:1500,lv:3,steps:3,goods:40,income:290,time:3600,xp:24,art:{wall:'#F6D6AE',roof:'#9C5B3B',H:22,roofType:'pyramid',roofH:14,awning:'#C9473A',chimney:true}},
  florist:{name:'花店',cat:'shop',w:2,h:2,cost:3000,lv:5,steps:4,goods:60,income:505,time:7200,xp:36,art:{wall:'#FBE2E9',roof:'#C9839C',H:24,roofType:'flat',awning:'#E06C9F',sign:'#A94A72',pots:true}},
  bookstore:{name:'书店',cat:'shop',w:2,h:2,cost:4000,lv:6,steps:4,goods:70,income:640,time:9000,xp:40,art:{wall:'#E6DCC8',roof:'#4F6E58',H:24,roofType:'gable',roofH:12,awning:'#4F6E58',chimney:true}},
  inn:{name:'小旅馆',cat:'shop',w:3,h:3,cost:6000,lv:7,steps:5,goods:100,income:990,time:14400,xp:60,art:{wall:'#EFDFC2',roof:'#4D6E9C',H:48,floors:3,roofType:'gable',roofH:18,awning:'#4D6E9C',m:0.35}},
  cafe:{name:'咖啡馆',cat:'shop',w:2,h:2,cost:9000,lv:9,steps:5,goods:120,income:1300,time:16200,xp:70,art:{wall:'#C8A07A',roof:'#4A3426',H:22,roofType:'flat',awning:'#3B2B22',sign:'#3B2B22',pots:true}},
  cinema:{name:'电影院',cat:'shop',w:3,h:3,cost:14000,lv:10,steps:6,goods:160,income:2070,time:21600,xp:110,art:{wall:'#3F4B6C',roof:'#2D3550',H:42,roofType:'flat',awning:'#E8B52F',sign:'#E8B52F',m:0.3,marquee:true}},
  mall:{name:'百货大楼',cat:'shop',w:3,h:3,cost:32000,lv:13,steps:7,goods:300,income:4320,time:28800,xp:200,art:{wall:'#E4E9EE',roof:'#9AA6B0',H:64,floors:4,roofType:'flat',awning:'#D65A35',sign:'#D65A35',m:0.25,glass:true}},
  arcade:{name:'游乐中心',cat:'shop',w:3,h:3,cost:40000,lv:15,steps:8,goods:400,income:6400,time:36000,xp:260,art:{wall:'#6C55C9',roof:'#3F2F8A',H:40,roofType:'flat',awning:'#F4B21F',sign:'#F4B21F',m:0.3,marquee:true}},
  // 农业
  farm:{name:'农田',cat:'farm',w:2,h:2,cost:50,lv:1,draw:'farm',hz:16,xp:2},
  // 公共
  park:{name:'街心公园',cat:'public',w:2,h:2,cost:300,lv:1,steps:2,cap:40,xp:10,draw:'park',hz:30},
  clinic:{name:'社区诊所',cat:'public',w:2,h:2,cost:1200,lv:3,steps:3,cap:80,xp:25,svc:'health',R:4,beds:3,art:{wall:'#FFFFFF',roof:'#D8E2E6',H:26,roofType:'flat',cross:true}},
  police:{name:'派出所',cat:'public',w:2,h:2,cost:1500,lv:4,steps:3,cap:60,xp:25,svc:'safety',R:5,art:{wall:'#EEF2F6',roof:'#2F4F7F',H:26,roofType:'flat',door:'#2F4F7F',siren:true}},
  school:{name:'小学',cat:'public',w:3,h:3,cost:2500,lv:4,steps:4,cap:150,xp:40,svc:'edu',R:5,art:{wall:'#F2C879',roof:'#B4483A',H:32,floors:2,roofType:'gable',roofH:16,flag:true,m:0.3}},
  fire:{name:'消防站',cat:'public',w:2,h:2,cost:3500,lv:6,steps:4,cap:160,xp:50,svc:'fire',R:6,art:{wall:'#D64A3A',roof:'#9E2F25',H:28,roofType:'flat',garage:true}},
  library:{name:'图书馆',cat:'public',w:2,h:2,cost:6000,lv:8,steps:5,cap:220,xp:70,svc:'edu',R:6,art:{wall:'#ECE4D2',roof:'#5D6F80',H:30,roofType:'pyramid',roofH:14,columns:true}},
  hospital:{name:'医院',cat:'public',w:3,h:3,cost:12000,lv:10,steps:6,cap:400,xp:110,svc:'health',R:7,beds:8,art:{wall:'#FFFFFF',roof:'#C9D5DB',H:66,floors:5,roofType:'flat',cross:true,m:0.3}},
  stadium:{name:'体育馆',cat:'public',w:3,h:3,cost:25000,lv:12,steps:7,cap:700,xp:180,draw:'stadium',hz:34},
  // 地标：全镇加成，每样只能建一座
  clocktower:{name:'钟楼',cat:'landmark',w:2,h:2,cost:20000,lv:10,steps:6,xp:100,town:5,unique:true,draw:'clocktower',hz:112},
  ferris:{name:'摩天轮',cat:'landmark',w:3,h:3,cost:60000,lv:16,steps:8,xp:200,town:8,unique:true,draw:'ferris',hz:122},
  // 装饰
  tree:{name:'小树',cat:'decor',w:1,h:1,cost:20,lv:1,bonus:1,xp:1,draw:'tree',hz:34},
  flowers:{name:'花坛',cat:'decor',w:1,h:1,cost:60,lv:1,bonus:2,xp:2,draw:'flowers',hz:12},
  bench:{name:'长椅',cat:'decor',w:1,h:1,cost:80,lv:2,bonus:2,xp:2,draw:'bench',hz:14},
  lamp:{name:'路灯',cat:'decor',w:1,h:1,cost:120,lv:3,bonus:2,xp:3,draw:'lamp',hz:36},
  windmill:{name:'小风车',cat:'decor',w:1,h:1,cost:300,lv:4,bonus:3,xp:4,draw:'windmill',hz:44},
  fountain:{name:'喷泉',cat:'decor',w:2,h:2,cost:900,lv:4,bonus:5,xp:10,draw:'fountain',hz:30},
  sakura:{name:'樱花树',cat:'decor',w:1,h:1,cost:400,lv:5,bonus:3,xp:5,draw:'sakura',hz:36},
  pond:{name:'荷花池',cat:'decor',w:2,h:2,cost:1200,lv:6,bonus:6,xp:10,draw:'pond',hz:8},
  statue:{name:'铜像',cat:'decor',w:1,h:1,cost:1500,lv:7,bonus:4,xp:12,draw:'statue',hz:40},
  gazebo:{name:'凉亭',cat:'decor',w:2,h:2,cost:2500,lv:9,bonus:7,xp:20,draw:'gazebo',hz:40},
};
const CROPS = {
  lettuce:{name:'生菜',lv:1,cost:5,t:120,goods:6,xp:1,col:'#9BD96A'},
  wheat:{name:'小麦',lv:1,cost:15,t:600,goods:20,xp:2,col:'#E7C55A'},
  corn:{name:'玉米',lv:2,cost:30,t:1800,goods:45,xp:3,col:'#F2CF3E'},
  strawberry:{name:'草莓',lv:4,cost:60,t:3600,goods:80,xp:5,col:'#E2434B'},
  pumpkin:{name:'南瓜',lv:6,cost:120,t:14400,goods:220,xp:9,col:'#F08A2C'},
  grape:{name:'葡萄',lv:8,cost:250,t:28800,goods:400,xp:15,col:'#7B4FB8'},
};
const NEIGHBORS = [
  {id:'lin', name:'林小满', town:'青石镇', lv:6,  seed:1103, col:'#4C9E44'},
  {id:'zhen',name:'阿珍',   town:'柚子湾', lv:11, seed:2207, col:'#E0703E'},
  {id:'zhou',name:'老周',   town:'风车坡', lv:4,  seed:3301, col:'#3F7FA8'},
  {id:'mi',  name:'米乐',   town:'云朵村', lv:14, seed:4409, col:'#7A5BD6'},
  {id:'dou', name:'豆豆',   town:'栗子屯', lv:2,  seed:5507, col:'#C98E10'},
  {id:'lu',  name:'白露',   town:'海风岬', lv:9,  seed:6619, col:'#D6547A'},
];

// 任务按顺序完成。p(g) 返回当前进度，达到 g 就能领奖；g.S 是存档，g.countBuilt(T=>...) 数建好的建筑，g.pop() 是人口。
// 注意：只往末尾加任务。中间插入会让老存档的任务进度错位（需要在 index.html 的 migrate 里换算）。
const QUESTS = [
  {t:'修路', d:'点下方“道路”，在空地上再铺 3 格路。', g:3, p:g=>g.S.stats.roads, r:{coins:50,xp:10}},
  {t:'第一户人家', d:'在“建造 · 住宅”里买一座房子（木板屋最便宜），放在路边，然后点击工地施工。', g:1, p:g=>g.countBuilt(T=>T.cat==='house'), r:{coins:100,xp:15}},
  {t:'收房租', d:'房子上冒出金币时，点一下就能收租。', g:1, p:g=>g.S.stats.rent, r:{coins:60,xp:10}},
  {t:'开垦农田', d:'在“建造 · 农业”里买一块农田。', g:1, p:g=>g.countBuilt(T=>T.cat==='farm'), r:{coins:40,xp:10}},
  {t:'播种', d:'点击空农田，种下生菜或小麦。', g:1, p:g=>g.S.stats.plant, r:{coins:30,xp:8}},
  {t:'丰收', d:'作物成熟后点击收获，得到货物。', g:1, p:g=>g.S.stats.harvest, r:{coins:40,xp:10,energy:3}},
  {t:'开一家店', d:'建好一家商店（早餐铺最便宜）。商店也要挨着道路。', g:1, p:g=>g.countBuilt(T=>T.cat==='shop'), r:{coins:120,xp:15}},
  {t:'进货', d:'点击冒出货箱的商店，用货物进货。', g:1, p:g=>g.S.stats.stock, r:{coins:40,xp:8}},
  {t:'开张大吉', d:'商店把货卖完后，点击收钱。', g:1, p:g=>g.S.stats.shop, r:{coins:80,xp:12}},
  {t:'绿化', d:'放 2 个装饰，比如小树。装饰会让附近 2 格内的住宅和商店多赚钱。', g:2, p:g=>g.countBuilt(T=>T.cat==='decor'), r:{coins:40,xp:8}},
  {t:'串门', d:'点“好友”去拜访一位好友（人机也行），帮他们 1 次忙。', g:1, p:g=>g.S.stats.help, r:{coins:60,xp:10,energy:5}},
  {t:'公共设施', d:'建一座公共设施（街心公园最便宜）。公共设施会提高人口上限。', g:1, p:g=>g.countBuilt(T=>T.cat==='public'), r:{coins:100,xp:15}},
  {t:'小镇初具规模', d:'让人口达到 60。', g:60, p:g=>g.pop(), r:{coins:200,xp:25}},
  {t:'开荒', d:'清理 3 处野树或石头（每次 1 体力）。', g:3, p:g=>g.S.stats.clear, r:{coins:60,xp:12}},
  {t:'步步高升', d:'升到 4 级。', g:4, p:g=>g.S.level, r:{coins:300,xp:0,energy:5}},
  {t:'拓荒', d:'点“扩地”，买下一块相邻的土地。', g:1, p:g=>g.S.stats.expand, r:{coins:300,xp:30}},
  {t:'守护小镇', d:'建一座派出所。它覆盖的建筑不会来小偷，收入也更高。', g:1, p:g=>g.countBuilt(T=>T.svc==='safety'), r:{coins:300,xp:30}},
  {t:'商业街', d:'拥有 3 家已建好的商店。', g:3, p:g=>g.countBuilt(T=>T.cat==='shop'), r:{coins:300,xp:30}},
  {t:'救死扶伤', d:'建好诊所后，居民生病时房子上会冒出红十字，点一下送去救治。', g:1, p:g=>g.S.stats.heal, r:{coins:300,xp:30}},
  {t:'二星小镇', d:'人口达到 120。', g:120, p:g=>g.pop(), r:{coins:500,xp:40}},
  {t:'中坚力量', d:'升到 7 级。', g:7, p:g=>g.S.level, r:{coins:800,xp:0,energy:8}},
  {t:'火车进站', d:'买下小镇西边铁路旁的那块地，修复老火车站，完成一趟买货或卖货。', g:1, p:g=>g.S.stats.train, r:{coins:1000,xp:60}},
  {t:'三星小镇', d:'人口达到 350。', g:350, p:g=>g.pop(), r:{coins:1500,xp:80}},
  {t:'繁华街区', d:'拥有 6 家已建好的商店。', g:6, p:g=>g.countBuilt(T=>T.cat==='shop'), r:{coins:2000,xp:100}},
  {t:'镇长之路', d:'升到 10 级。', g:10, p:g=>g.S.level, r:{coins:3000,xp:0,energy:10}},
  {t:'四星小镇', d:'人口达到 800。', g:800, p:g=>g.pop(), r:{coins:6000,xp:200}},
  {t:'五星小镇', d:'人口达到 1600。', g:1600, p:g=>g.pop(), r:{coins:15000,xp:400}},
  {t:'扬帆起航', d:'把小镇扩到南边海湾，修复旧码头，派船出海运一次货。', g:1, p:g=>g.S.stats.ship, r:{coins:5000,xp:300}},
  {t:'跨江大桥', d:'把小镇扩到江边，修复跨江大桥，打开江对岸的新区。', g:1, p:g=>g.S.stats.built.bridge||0, r:{coins:15000,xp:400}},
  {t:'海上油井', d:'修复近海的油井，完成一次采油。', g:1, p:g=>g.S.stats.oil, r:{coins:20000,xp:500}},
  {t:'城市地标', d:'建一座钟楼，全镇收入 +5%。', g:1, p:g=>g.countBuilt(T=>T.cat==='landmark'), r:{coins:8000,xp:300}},
  {t:'海景生活', d:'建一座海景公寓。', g:1, p:g=>g.S.stats.built.seaview||0, r:{coins:10000,xp:400}},
  {t:'欢乐小镇', d:'建一座摩天轮。', g:1, p:g=>g.S.stats.built.ferris||0, r:{coins:20000,xp:500}},
];

// 固定设施修好以后：可以买几列火车/几艘船、跑哪些车次和航线、油井订单和升级价格
const TRAIN_BUY = [{lv:6,coins:0},{lv:9,coins:5000},{lv:12,coins:12000}];
const SHIP_BUY = [{lv:8,coins:0},{lv:11,coins:8000},{lv:14,coins:18000}];
const ROUTES = {near:{name:'邻岛',t:1800,cost:150,goods:90}, mid:{name:'港湾城',t:7200,cost:500,goods:360}, far:{name:'大陆',t:28800,cost:1600,goods:1300}};
const TRADES = {s1:{sell:100,coins:220,t:900}, s2:{sell:400,coins:950,t:1800}, b1:{buy:80,cost:260,t:900}, b2:{buy:300,cost:900,t:1800}, b3:{buy:1000,cost:2800,t:3600}};
const OIL_JOBS = {j4:{t:14400,goods:500}, j8:{t:28800,goods:900}, j16:{t:57600,goods:1600}};
const OIL_UP = [null, null, {lv:17,coins:15000}, {lv:20,coins:35000}, {lv:24,coins:80000}];   // cost to reach level 2..4

return {CAT, TYPES, CROPS, NEIGHBORS, QUESTS, TRAIN_BUY, SHIP_BUY, ROUTES, TRADES, OIL_JOBS, OIL_UP};
})();
