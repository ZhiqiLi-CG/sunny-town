/* 晴天小镇 · 游戏内容
   建筑、作物、人机好友、任务，以及火车站、码头、油井的买卖和升级数值都在这里。
   加新内容一般只改这个文件，字段含义和步骤见 docs/扩展指南.md。
   这里只放数据：建筑的画法在 index.html 的 DRAW 表里，固定设施的行为在 FACILITIES 表里。 */
window.SUNNY_CONTENT = (() => {

// 建造面板的分类（键是 TYPES 里的 cat）
const CAT = {house:'住宅',shop:'商业',farm:'农业',public:'公共',fixed:'设施',decor:'装饰',fest:'节日',landmark:'地标',inv:'仓库',road:'道路',special:'市政',wild:'荒地'};

// 所有建筑和地物。普通建筑写 art（外观参数）就能画出来；特殊造型写 draw: '名字'，并在 index.html 的 DRAW 表里登记画法。
const TYPES = {
  station:{name:'火车站',cat:'fixed',w:3,h:3,draw:'station',hz:72,fx:[25,18],need:{lv:6,coins:3000},xp:60},
  harbor:{name:'码头',cat:'fixed',w:3,h:3,draw:'harbor',hz:46,fx:[42,25],need:{lv:8,mats:{steel:5,rope:5,helmet:5,container:5,chart:5}},xp:80},
  oilrig:{name:'海上油井',cat:'fixed',w:2,h:2,draw:'oilrig',hz:80,fx:[46,39],need:{lv:15,coins:20000},xp:150},
  bridge:{name:'跨江大桥',cat:'fixed',w:3,h:1,draw:'bridge',hz:22,fx:[0,0],need:{lv:12,coins:30000},xp:200},
  hall:{name:'小镇会馆',cat:'special',w:2,h:2,cap:50,art:{wall:'#F3E6CC',roof:'#5C8DB8',H:30,floors:2,roofType:'flat',tower:true}},
  luckytree:{name:'幸运花树',cat:'special',w:3,h:3,draw:'luckytree',hz:195,keep:true},   // 一年四季都在的抽奖花树，不能拆，可以搬
  road:{name:'马路',cat:'road',w:1,h:1,cost:10,lv:1,flat:true},
  // 人行道：比马路便宜、没有车。住宅和商店挨着一条连到马路的人行道也能收钱；存档里 v 是样式（styles 的下标）
  path:{name:'人行道',cat:'road',w:1,h:1,cost:4,lv:1,flat:true,styles:['石板路','红砖路','木栈道']},
  wild:{name:'野树',cat:'wild',w:1,h:1,draw:'wild',hz:34,clear:{coins:5,xp:2}},
  rock:{name:'石头',cat:'wild',w:1,h:1,draw:'rock',hz:14,clear:{coins:12,xp:2}},
  // 住宅
  cabin:{name:'木板屋',cat:'house',low:true,w:2,h:2,cost:100,lv:1,steps:2,pop:6,rent:25,time:300,xp:6,art:{wall:'#E8C28C',roof:'#C2553A',H:20,roofType:'gable',roofH:15,tex:'wood',shutters:'#4C9E44',trim:'#FFF8EC',fence:true,m:0.24}},
  bungalow:{name:'小平房',cat:'house',low:true,w:2,h:2,cost:250,lv:2,steps:2,pop:9,rent:45,time:600,xp:9,art:{wall:'#F3E3C3',roof:'#4F8A5B',H:20,roofType:'pyramid',roofH:13,shutters:'#3F7FA8',chimney:true,fence:true,m:0.24}},
  brick:{name:'砖瓦房',cat:'house',low:true,w:2,h:2,cost:350,lv:2,steps:3,pop:12,rent:70,time:900,xp:12,art:{wall:'#C9734F',roof:'#5A4A42',H:24,roofType:'pyramid',roofH:16,chimney:true,tex:'brick',trim:'#F7EFE3',fence:true,m:0.22}},
  beachhut:{name:'海边小屋',cat:'house',low:true,w:2,h:2,cost:500,lv:3,steps:3,pop:12,rent:90,time:1200,xp:14,art:{wall:'#BFE6F0',roof:'#F4F1E8',H:20,roofType:'gableF',roofH:14,tex:'wood',trim:'#FFFFFF',shutters:'#3F9FD6',roofs:['#FFFFFF','#F7D96B','#F08A8A','#7CC6E8','#9EDBC0'],walls:['#BFE6F0','#FFE3A8','#F9C9D4','#CDEFD9','#E3DAF7','#FFFFFF'],m:0.26}},
  row:{name:'联排小楼',cat:'house',low:true,w:2,h:2,cost:600,lv:3,steps:3,pop:16,rent:100,time:1200,xp:16,art:{deco:'row',wall:'#EAD7B8',roof:'#8E3B2F',H:32,floors:2,roofType:'gable',roofH:14,shutters:'#8E3B2F',dormer:true,m:0.2}},
  cottage:{name:'小洋楼',cat:'house',low:true,w:2,h:2,cost:1000,lv:4,steps:4,pop:22,rent:280,time:1800,xp:25,art:{wall:'#F4EEDF',roof:'#3F7FA8',H:38,floors:2,roofType:'gable',roofH:15,shutters:'#3F7FA8',dormer:true,fence:true,m:0.2}},
  farmhouse:{name:'田园农舍',cat:'house',low:true,w:2,h:2,cost:1500,lv:5,steps:4,pop:26,rent:350,time:2400,xp:28,art:{wall:'#F2E6CF',roof:'#8E3B2F',H:24,roofType:'gambrel',roofH:20,tex:'wood',shutters:'#4C9E44',trim:'#FFFFFF',fence:true,m:0.2}},
  duplex:{name:'双拼小楼',cat:'house',low:true,w:2,h:2,cost:1800,lv:5,steps:4,pop:30,rent:420,time:2700,xp:32,art:{deco:'duplex',wall:'#E9E1F2',roof:'#6B5B95',H:38,floors:2,roofType:'gable',roofH:14,balcony:true,shutters:'#6B5B95',chimney:true,m:0.2}},
  chalet:{name:'山间木屋',cat:'house',low:true,w:2,h:2,cost:4000,lv:7,steps:5,pop:40,rent:1300,time:5400,xp:50,art:{wall:'#B97A4A',roof:'#4F6E58',H:36,floors:2,roofType:'gableF',roofH:24,tex:'wood',trim:'#FFF8EC',balcony:true,shutters:'#7A3B2E',chimney:true,walls:['#B97A4A','#9C6B43','#C98E5C','#A0704A'],m:0.2}},
  brownstone:{name:'红砖排楼',cat:'house',w:2,h:2,cost:4200,lv:7,steps:5,pop:52,rent:640,time:4200,xp:55,art:{deco:'brownstone',wall:'#B5614A',roof:'#3E4A5A',H:60,floors:4,roofType:'mansard',roofH:16,tex:'brick',trim:'#F7EFE3',door:'#2F4F3F',chimney:true,walls:['#B5614A','#A0523E','#C07A5A','#8E4A3A','#B86F55'],m:0.2}},
  apartment:{name:'公寓楼',cat:'house',w:2,h:2,cost:2800,lv:6,steps:5,pop:40,rent:470,time:3600,xp:45,art:{deco:'apartment',wall:'#E8D3B2',roof:'#8C7B6A',H:60,floors:4,roofType:'flat',balcony:true,crowns:['none'],rooftop:'none',walls:['#E8D3B2','#F1E6D6','#E3E9EF','#F2DCD2','#E6EEDF','#F4EBC9'],yard:'plaza'}},
  villa:{name:'花园别墅',cat:'house',low:true,w:3,h:3,cost:7000,lv:8,steps:6,pop:60,rent:2700,time:7200,xp:80,hz:62,art:{paint:'villa',wall:'#FFFDF8',roof:'#C2553A',H:38,roofH:17,trim:'#FFFFFF',walls:['#FFFDF8','#FBF1DE','#F6E7CF','#FDF5EC','#F3E9DD'],roofs:['#C2553A','#B5482F','#D0683F','#A8442E','#C9643A'],m:0.55,yard:'lawn',fence:true}},
  courtyard:{name:'四合院',cat:'house',low:true,w:3,h:3,cost:9000,lv:9,steps:6,pop:70,rent:3000,time:7200,xp:90,draw:'courtyard',hz:42},
  mansion:{name:'庄园大宅',cat:'house',low:true,w:3,h:3,cost:20000,lv:12,steps:7,pop:100,rent:6000,time:14400,xp:170,hz:74,art:{paint:'mansion',wall:'#F6EEDC',roof:'#7A3B2E',H:44,shutters:'#7A3B2E',trim:'#FFFFFF',door:'#2F4F3F',walls:['#F6EEDC','#FBF6EC','#F1E4CC','#E9E6E0','#F4E3D6'],roofs:['#7A3B2E','#4A5560','#5B4438','#3F4B3A','#6B3A2E'],m:0.5,yard:'lawn'}},
  tower:{name:'高层住宅',cat:'house',w:3,h:3,cost:16000,lv:11,steps:7,pop:130,rent:3600,time:14400,xp:150,hz:140,art:{wall:'#EBDCC8',roof:'#6B7A86',H:112,floors:8,roofType:'flat',m:0.42,bays:true,crown:'frame',crowns:['frame','frame','setback','frame','band','frame'],yard:'plaza'}},
  seaview:{name:'海景公寓',cat:'house',w:3,h:3,cost:26000,lv:14,steps:8,pop:200,rent:5400,time:21600,xp:220,art:{wall:'#E3F0F6',roof:'#3F7FA8',H:96,floors:7,roofType:'flat',m:0.4,glass:true,balcony:'wave',rooftop:'garden',yard:'plaza'}},
  glasstower:{name:'玻璃大厦',cat:'house',w:3,h:3,cost:45000,lv:17,steps:9,pop:270,rent:8200,time:28800,xp:300,hz:172,art:{wall:'#8DBAD4',roof:'#3E5566',H:128,floors:10,roofType:'flat',m:0.45,glass:true,curtain:true,crown:'slant',crowns:['slant'],walls:['#8DBAD4','#7FB4C4','#97B2CC','#86AEC8','#9CC2D2'],yard:'plaza'}},
  condo:{name:'阶梯公寓',cat:'house',w:3,h:3,cost:70000,lv:20,steps:10,pop:360,rent:11500,time:28800,xp:380,art:{deco:'condo',wall:'#F1ECE2',roof:'#3F7FA8',H:120,floors:9,roofType:'flat',m:0.36,balcony:true,dense:true,crowns:['none'],rooftop:'garden',yard:'plaza'}},
  turret:{name:'尖塔洋房',cat:'house',low:true,w:2,h:2,cost:2600,lv:6,steps:5,pop:34,rent:560,time:3000,xp:42,art:{wall:'#F7E7EF',roof:'#5B6FA8',H:36,floors:2,roofType:'gable',roofH:14,turret:true,shutters:'#5B6FA8',trim:'#FFFFFF',fence:true,walls:['#F7E7EF','#E6F0F8','#FFF1D6','#E6F3E0','#EEE5F7','#FFFFFF'],m:0.2}},
  modern:{name:'现代别墅',cat:'house',low:true,w:3,h:3,cost:30000,lv:15,steps:8,pop:130,rent:8200,time:18000,xp:240,art:{wall:'#F7F6F2',roof:'#4A4F57',H:36,floors:2,roofType:'flat',stack:'modern',glass:true,bigwin:true,yard:'pool',walls:['#F7F6F2','#EDEAE4','#F2EEE6','#E9EEF1'],m:0.42}},
  twin:{name:'双子公寓',cat:'house',w:3,h:3,cost:56000,lv:18,steps:9,pop:310,rent:9800,time:28800,xp:330,art:{wall:'#E4ECF2',roof:'#3F5F7A',H:132,floors:10,roofType:'flat',stack:'twin',glass:true,dense:true,balcony:true,m:0.3,yard:'plaza'}},
  skytower:{name:'云顶大厦',cat:'house',w:3,h:3,cost:100000,lv:22,steps:11,pop:460,rent:15500,time:32400,xp:460,hz:200,art:{wall:'#EBE1CC',roof:'#8C7B66',H:150,floors:12,roofType:'flat',crown:'deco',crowns:['deco'],tex:'fins',dense:true,trimCol:'#E2B24E',m:0.4,yard:'plaza'}},
  aframe:{name:'三角木屋',cat:'house',low:true,w:2,h:2,cost:550,lv:3,steps:3,pop:13,rent:95,time:1200,xp:15,hz:70,art:{paint:'aframe',wall:'#D9A66B',roof:'#4F6E58',H:54,trim:'#FFF6E6',roofs:['#4F6E58','#3E4A57','#9A3B2E','#6A5442','#2F5E7A'],walls:['#D9A66B','#C98E5C','#E2B884','#B9855A'],m:0.26}},
  stilt:{name:'竹楼',cat:'house',low:true,w:2,h:2,cost:1200,lv:4,steps:4,pop:20,rent:300,time:1800,xp:26,hz:62,art:{paint:'stilt',wall:'#DCC18A',roof:'#C9A35E',roofs:['#C9A35E','#6E6A64','#B8925A','#8A5A3E','#BC9A5A'],walls:['#DCC18A','#D2B57A','#E2CA96'],m:0.2}},
  tudor:{name:'木筋小屋',cat:'house',low:true,w:2,h:2,cost:1700,lv:5,steps:4,pop:28,rent:400,time:2600,xp:30,hz:62,art:{wall:'#F3EAD6',roof:'#5B4438',H:34,floors:2,roofType:'gable',roofH:22,timber:'#4A3426',plinth:'#BCA88C',trim:'#4A3426',chimney:true,roofs:['#5B4438','#4A5560','#6B3A2E','#3F4B3A','#7A5A3A'],walls:['#F3EAD6','#F6E7C7','#EFE6DA','#F4E1CF'],m:0.22}},
  watertown:{name:'水乡人家',cat:'house',low:true,w:2,h:2,cost:2700,lv:6,steps:5,pop:32,rent:560,time:3000,xp:43,hz:62,art:{paint:'watertown',wall:'#F6F3EC',roof:'#4B5058',H:38,roofH:15,trim:'#6B4A33',walls:['#F6F3EC','#F2EEE4','#F8F5EF','#EFEBE2'],roofs:['#4B5058','#454A52','#53575E'],m:0.2}},
  aegean:{name:'地中海白屋',cat:'house',low:true,w:2,h:2,cost:5200,lv:8,steps:5,pop:44,rent:1500,time:6000,xp:60,hz:66,art:{paint:'aegean',wall:'#FBFAF6',roof:'#2F6FB5',H:22,roofs:['#2F6FB5','#2A86C8','#3D5FB0','#1F7FA6','#4A8FD0'],m:0.22}},
  canal:{name:'运河彩屋',cat:'house',w:2,h:2,cost:6500,lv:10,steps:6,pop:66,rent:920,time:5400,xp:75,hz:92,art:{paint:'canal',wall:'#8E3B2F',roof:'#4A4F57',roofs:['#4A4F57','#5B3A32','#3E4650'],H:60,yard:'paved',m:0.16}},
  terrace:{name:'退台花园楼',cat:'house',w:3,h:3,cost:18000,lv:12,steps:7,pop:150,rent:4000,time:14400,xp:165,hz:108,art:{wall:'#F0E2CC',roof:'#CDBB9F',H:94,floors:7,roofType:'flat',stack:'terrace',tiers:3,balcony:true,m:0.34,yard:'plaza'}},
  tulou:{name:'土楼',cat:'house',w:3,h:3,cost:22000,lv:13,steps:8,pop:170,rent:4800,time:18000,xp:190,hz:76,art:{paint:'tulou',wall:'#D8B78A',roof:'#5A5D62',H:47,trim:'#7A4A30',walls:['#D8B78A','#CFAE80','#DDBF94','#C9A578'],roofs:['#5A5D62','#55524E','#61646A'],m:0.12}},
  greentower:{name:'垂直森林',cat:'house',w:3,h:3,cost:38000,lv:16,steps:9,pop:240,rent:7200,time:25200,xp:270,hz:140,art:{wall:'#E4E2DC',roof:'#5E6A66',H:124,floors:10,roofType:'flat',forest:true,glass:true,crowns:['garden','setback','garden','garden'],rooftop:'garden',m:0.42,yard:'plaza'}},
  curvetower:{name:'流线大厦',cat:'house',w:3,h:3,cost:85000,lv:21,steps:10,pop:410,rent:13500,time:30600,xp:420,hz:188,art:{paint:'curvetower',wall:'#86B6D2',roof:'#5E6A73',H:150,floors:13,walls:['#86B6D2','#7FC0C4','#9DB8CC','#8CAFC8','#A3BFD0'],yard:'plaza',m:0.4}},
  // 商业
  breakfast:{name:'早餐铺',cat:'shop',w:2,h:2,cost:200,lv:1,steps:2,goods:10,income:55,time:600,xp:8,art:{roofProp:'egg',wall:'#FCE8C4',roof:'#E0703E',H:26,roofType:'gable',roofH:12,awning:'#E0703E',logo:'bread',props:'tables'}},
  fruit:{name:'水果店',cat:'shop',w:2,h:2,cost:450,lv:2,steps:2,goods:18,income:120,time:1500,xp:10,art:{roofProp:'fruit',wall:'#FFF4D6',roof:'#6BAA3C',H:26,roofType:'flat',awning:'#6BAA3C',sign:'#4C8F2E',logo:'fruit',props:'crates'}},
  icecream:{name:'冰淇淋店',cat:'shop',w:2,h:2,cost:900,lv:3,steps:3,goods:26,income:180,time:2400,xp:16,art:{wall:'#E4F6EE',roof:'#9EDBC0',H:26,roofType:'flat',awning:'#F06C9B',sign:'#C9577A',logo:'cone',roofProp:'cone',props:'tables'}},
  grocery:{name:'杂货店',cat:'shop',w:2,h:2,cost:600,lv:2,steps:3,goods:25,income:155,time:1800,xp:14,art:{roofProp:'bag',wall:'#DCEBCF',roof:'#7FA36A',H:26,roofType:'flat',awning:'#4C9E44',sign:'#2F6B3A',logo:'cart',props:'crates'}},
  tea:{name:'奶茶店',cat:'shop',w:2,h:2,cost:1000,lv:3,steps:3,goods:30,income:200,time:2700,xp:18,art:{roofProp:'tea',wall:'#FFF0DE',roof:'#E58FA8',H:26,roofType:'flat',awning:'#E58FA8',sign:'#C9577A',logo:'tea',props:'tables'}},
  pharmacy:{name:'药店',cat:'shop',w:2,h:2,cost:1600,lv:4,steps:3,goods:36,income:270,time:3300,xp:20,art:{roofProp:'pill',wall:'#F2F8F2',roof:'#5DAA6A',H:28,roofType:'flat',awning:'#3E9B5A',sign:'#2E8B57',logo:'cross',pots:true}},
  dessert:{name:'甜品店',cat:'shop',w:2,h:2,cost:1300,lv:4,steps:3,goods:34,income:250,time:3300,xp:20,art:{wall:'#FFE4EC',roof:'#F28DB2',H:26,roofType:'flat',roofProp:'cake',awning:'#F28DB2',logo:'cake',props:'tables',pots:true}},
  bakery:{name:'面包房',cat:'shop',w:2,h:2,cost:1500,lv:3,steps:3,goods:40,income:290,time:3600,xp:24,art:{roofProp:'croissant',wall:'#F6D6AE',roof:'#9C5B3B',H:26,roofType:'pyramid',roofH:14,awning:'#C9473A',logo:'bread',tex:'brick'}},
  burger:{name:'汉堡店',cat:'shop',w:2,h:2,cost:2200,lv:5,steps:3,goods:48,income:400,time:5400,xp:28,art:{roofProp:'burger',wall:'#FFE9B8',roof:'#D6452F',H:28,roofType:'flat',awning:'#D6452F',sign:'#F4B21F',logo:'burger',props:'tables'}},
  donut:{name:'甜甜圈店',cat:'shop',w:2,h:2,cost:2600,lv:5,steps:4,goods:52,income:440,time:6000,xp:30,art:{wall:'#FFF1E0',roof:'#F49AC1',H:26,roofType:'flat',awning:'#E58FA8',sign:'#B0485A',logo:'donut',roofProp:'donut',props:'tables'}},
  pizza:{name:'披萨店',cat:'shop',w:2,h:2,cost:3300,lv:6,steps:4,goods:62,income:560,time:7200,xp:36,art:{roofProp:'pizza',wall:'#F7E3CC',roof:'#3E7B3A',H:28,roofType:'gable',roofH:12,awning:'#3E7B3A',logo:'pizza',tex:'brick'}},
  noodle:{name:'面馆',cat:'shop',w:2,h:2,cost:3600,lv:6,steps:4,goods:66,income:600,time:8400,xp:38,art:{roofProp:'noodle',wall:'#FBEBD3',roof:'#B4483A',H:28,roofType:'gable',roofH:13,awning:'#C9302C',sign:'#8E2A22',logo:'bowl',props:'tables',lanterns:true}},
  florist:{name:'花店',cat:'shop',w:2,h:2,cost:3000,lv:5,steps:4,goods:60,income:505,time:7200,xp:36,art:{roofProp:'bouquet',wall:'#FBE2E9',roof:'#C9839C',H:26,roofType:'flat',awning:'#E06C9F',sign:'#A94A72',pots:true,logo:'flower',props:'flowers'}},
  bookstore:{name:'书店',cat:'shop',w:2,h:2,cost:4000,lv:6,steps:4,goods:70,income:640,time:9000,xp:40,art:{roofProp:'books',wall:'#E6DCC8',roof:'#4F6E58',H:30,roofType:'gable',roofH:12,awning:'#4F6E58',logo:'book',props:'bench'}},
  boutique:{name:'服装店',cat:'shop',w:2,h:2,cost:6500,lv:8,steps:4,goods:90,income:960,time:12600,xp:52,art:{roofProp:'dress',wall:'#F2F2F4',roof:'#2D2D3A',H:36,floors:2,roofType:'flat',awning:'#2D2D3A',sign:'#C9A24A',logo:'bag',glass:true}},
  toy:{name:'玩具店',cat:'shop',w:2,h:2,cost:7000,lv:8,steps:5,goods:96,income:1050,time:13500,xp:55,art:{wall:'#FFF6D6',roof:'#3F9FD6',H:28,roofType:'flat',awning:'#F4B21F',sign:'#3F7FA8',logo:'ball',roofProp:'ball',pots:true}},
  pet:{name:'宠物店',cat:'shop',w:2,h:2,cost:8000,lv:9,steps:5,goods:110,income:1180,time:14400,xp:62,art:{roofProp:'cat',wall:'#EAF1FB',roof:'#7A5BD6',H:28,roofType:'gable',roofH:12,awning:'#7A5BD6',sign:'#5A3FA8',logo:'paw',props:'bench'}},
  inn:{name:'小旅馆',cat:'shop',w:3,h:3,cost:6000,lv:7,steps:5,goods:100,income:990,time:14400,xp:60,art:{deco:'inn',wall:'#EFDFC2',roof:'#4D6E9C',H:50,floors:3,roofType:'gable',roofH:18,awning:'#4D6E9C',m:0.35,logo:'bed',balcony:true,shutters:'#4D6E9C',chimney:true,dormer:true,walls:['#EFDFC2','#F4E6D2','#E6EDF2','#F3E1DC','#E8F0E0']}},
  gasstation:{name:'加油站',cat:'shop',w:2,h:2,cost:4200,lv:7,steps:4,goods:70,income:620,time:9000,xp:40,draw:'gasstation',hz:40},
  cafe:{name:'咖啡馆',cat:'shop',w:2,h:2,cost:9000,lv:9,steps:5,goods:120,income:1300,time:16200,xp:70,art:{roofProp:'cup',wall:'#C8A07A',roof:'#4A3426',H:28,roofType:'flat',awning:'#3B2B22',sign:'#3B2B22',pots:true,logo:'cup',props:'tables'}},
  electro:{name:'电器城',cat:'shop',w:3,h:3,cost:11000,lv:10,steps:6,goods:140,income:1700,time:18000,xp:90,art:{deco:'electro',roofProp:'tv',walls:['#DDE6EE','#E6E9EC','#D3E0EA','#EEF0F2'],wall:'#DDE6EE',roof:'#3F7FA8',H:34,roofType:'flat',awning:'#3F7FA8',logo:'tv',m:0.3,glass:true,yard:'parking'}},
  cinema:{name:'电影院',cat:'shop',w:3,h:3,cost:14000,lv:10,steps:6,goods:160,income:2070,time:21600,xp:110,art:{deco:'cinema',roofProp:'film',walls:['#3F4B6C','#5A2E3E','#2F4A48','#4A3A6A','#3A3F55'],wall:'#3F4B6C',roof:'#2D3550',H:42,roofType:'flat',awning:'#E8B52F',sign:'#E8B52F',m:0.3,marquee:true,yard:'parking'}},
  market:{name:'超市',cat:'shop',w:3,h:3,cost:20000,lv:12,steps:6,goods:220,income:3100,time:25200,xp:150,art:{deco:'market',walls:['#F3F1E8','#FFF8EC','#EEF3F5','#F6EFE6'],wall:'#F3F1E8',roof:'#C9473A',H:30,roofType:'flat',awning:'#C9473A',logo:'cart',roofProp:'cart',m:0.28,yard:'parking'}},
  bowling:{name:'保龄球馆',cat:'shop',w:3,h:3,cost:26000,lv:13,steps:7,goods:260,income:3600,time:25200,xp:180,draw:'bowling',hz:96},
  mall:{name:'百货大楼',cat:'shop',w:3,h:3,cost:32000,lv:13,steps:7,goods:300,income:4320,time:28800,xp:200,art:{roofProp:'bags',crowns:['band','garden','band'],wall:'#E4E9EE',roof:'#9AA6B0',H:64,floors:4,roofType:'flat',awning:'#D65A35',sign:'#D65A35',m:0.25,glass:true,logo:'bag',yard:'parking'}},
  arcade:{name:'游乐中心',cat:'shop',w:3,h:3,cost:40000,lv:15,steps:8,goods:400,income:6400,time:36000,xp:260,art:{deco:'arcade',walls:['#6C55C9','#4F5BD5','#B8508A','#3A93AE','#7A4FC9'],wall:'#6C55C9',roof:'#3F2F8A',H:40,roofType:'flat',awning:'#F4B21F',sign:'#F4B21F',logo:'game',roofProp:'game',m:0.3,marquee:true,yard:'parking'}},
  ktv:{name:'KTV',cat:'shop',w:3,h:3,cost:36000,lv:14,steps:7,goods:330,income:5200,time:32400,xp:230,art:{deco:'ktv',walls:['#3B2F6B','#2A2F55','#4A2350','#24344F'],wall:'#3B2F6B',roof:'#2A214F',H:44,floors:2,roofType:'flat',awning:'#F06C9B',sign:'#F06C9B',m:0.3,marquee:true,roofProp:'mic',yard:'parking'}},
  hotel:{name:'大酒店',cat:'shop',w:3,h:3,cost:52000,lv:16,steps:9,goods:420,income:7400,time:39600,xp:320,art:{deco:'hotel',wall:'#E9E2D0',roof:'#7A5B4A',H:96,floors:7,roofType:'flat',awning:'#7A5B4A',logo:'star',m:0.35,balcony:true,yard:'plaza',flag:true,crowns:['band','garden','pool','band','garden'],walls:['#E9E2D0','#EFE8DA','#E2E6EA','#F0E4DC','#E6E0D2']}},
  dumpling:{name:'包子铺',cat:'shop',w:2,h:2,cost:800,lv:3,steps:3,goods:24,income:165,time:2100,xp:15,art:{wall:'#FFF3E0',roof:'#C9473A',H:26,roofType:'flat',roofProp:'bun',awning:'#C9302C',sign:'#8E2A22',logo:'bun',lanterns:true,props:'tables'}},
  barber:{name:'理发店',cat:'shop',w:2,h:2,cost:1400,lv:4,steps:3,goods:34,income:260,time:3300,xp:20,art:{wall:'#EEF4FA',roof:'#3F6FB5',H:26,roofType:'flat',roofProp:'scissors',awning:'#3F6FB5',sign:'#D23A3A',logo:'scissors',pole:true,pots:true}},
  optician:{name:'眼镜店',cat:'shop',w:2,h:2,cost:5000,lv:7,steps:4,goods:80,income:760,time:10800,xp:45,art:{wall:'#F1F6F4',roof:'#2F8F86',H:28,roofType:'flat',roofProp:'glasses',awning:'#2F8F86',sign:'#1F5F5A',logo:'glasses',glass:true,props:'bench'}},
  music:{name:'乐器行',cat:'shop',w:2,h:2,cost:10000,lv:11,steps:5,goods:130,income:1450,time:17100,xp:78,art:{wall:'#F4E9D8',roof:'#6B3F2A',H:38,floors:2,roofType:'flat',roofProp:'guitar',awning:'#B0482E',sign:'#3B2B22',logo:'note',pots:true}},
  teahouse:{name:'茶楼',cat:'shop',w:3,h:3,cost:58000,lv:17,steps:8,goods:440,income:8000,time:41400,xp:330,draw:'teahouse',hz:92},
  stationery:{name:'文具店',cat:'shop',w:2,h:2,cost:1100,lv:3,steps:3,goods:31,income:210,time:2800,xp:18,art:{roofProp:'pencil',wall:'#FFF8E6',roof:'#3F9FD6',H:26,roofType:'flat',awning:'#F4B21F',sign:'#3F7FA8',logo:'pencil',pots:true}},
  laundry:{name:'洗衣店',cat:'shop',w:2,h:2,cost:1500,lv:4,steps:3,goods:36,income:275,time:3600,xp:21,art:{roofProp:'washer',wall:'#EAF6FB',roof:'#7FC6E4',H:26,roofType:'flat',awning:'#3FA3D6',sign:'#2F7FB0',logo:'shirt',props:'bench'}},
  bbq:{name:'烧烤店',cat:'shop',w:2,h:2,cost:2400,lv:5,steps:4,goods:50,income:420,time:5700,xp:29,art:{roofProp:'skewer',wall:'#F6E3CF',roof:'#5A4038',H:26,roofType:'flat',awning:'#D6452F',sign:'#3B2B22',logo:'skewer',lanterns:true,props:'stools'}},
  shoes:{name:'鞋店',cat:'shop',w:2,h:2,cost:3800,lv:6,steps:4,goods:68,income:620,time:8700,xp:39,art:{roofProp:'shoe',wall:'#F3F1EC',roof:'#E8763A',H:28,roofType:'flat',awning:'#E8763A',sign:'#2F4F7F',logo:'shoe',glass:true,props:'bench'}},
  photo:{name:'照相馆',cat:'shop',w:2,h:2,cost:6800,lv:8,steps:4,goods:93,income:1000,time:13000,xp:54,art:{roofProp:'camera',wall:'#EDE6F4',roof:'#5B4A8A',H:36,floors:2,roofType:'flat',awning:'#5B4A8A',sign:'#2D2D3A',logo:'camera',pots:true,shutters:'#5B4A8A'}},
  hotpot:{name:'火锅店',cat:'shop',w:2,h:2,cost:9500,lv:10,steps:5,goods:125,income:1380,time:16800,xp:74,art:{roofProp:'hotpot',wall:'#FBEBD8',roof:'#B4302A',H:36,floors:2,roofType:'flat',awning:'#C9302C',sign:'#8E2A22',logo:'hotpot',lanterns:true,props:'tables'}},
  sushi:{name:'寿司店',cat:'shop',w:2,h:2,cost:12000,lv:12,steps:6,goods:150,income:1750,time:19800,xp:90,art:{roofProp:'sushi',wall:'#F4EBDD',roof:'#2F4058',H:28,roofType:'flat',awning:'#2F4058',sign:'#2F4058',logo:'fish',noren:'#2F4058',tex:'wood',pots:true}},
  phone:{name:'手机店',cat:'shop',w:2,h:2,cost:16000,lv:14,steps:6,goods:180,income:2250,time:23400,xp:115,art:{roofProp:'phone',wall:'#EEF2F6',roof:'#3B3F4A',H:30,roofType:'flat',awning:'#7A5BD6',sign:'#3B3F4A',logo:'phone',glass:true}},
  gym:{name:'健身房',cat:'shop',w:3,h:3,cost:64000,lv:18,steps:9,goods:460,income:8700,time:43200,xp:350,draw:'gym',hz:80},
  foodcourt:{name:'美食城',cat:'shop',w:3,h:3,cost:78000,lv:20,steps:10,goods:520,income:10200,time:46800,xp:410,draw:'foodcourt',hz:94},
  // 农业
  farm:{name:'农田',cat:'farm',w:2,h:2,cost:50,lv:1,draw:'farm',hz:16,xp:2},
  // 农产建筑：要施工，建好后不用播种，每 every 秒自己产出 make 货物，最多攒 hold 批；攒满就停下等着收，不会坏。
  // product 农产的名字；icon 头顶气泡里的图标（index.html 的 MAKE_ICONS）；chore 去好友家帮忙时做的事（还会带回一篮农产）。
  coop:{name:'鸡舍',cat:'farm',w:2,h:2,cost:1500,lv:4,steps:3,xp:18,make:8,every:900,hold:8,product:'鸡蛋',icon:'egg',chore:'喂了鸡',draw:'coop',hz:46},
  apiary:{name:'蜂场',cat:'farm',w:2,h:2,cost:3000,lv:6,steps:4,xp:28,make:25,every:3600,hold:6,product:'蜂蜜',icon:'honey',chore:'照看了蜂箱',draw:'apiary',hz:36},
  vegehouse:{name:'温室',cat:'farm',w:2,h:2,cost:6000,lv:8,steps:4,xp:40,make:18,every:1800,hold:6,product:'蔬菜',icon:'veg',chore:'给温室通了风',draw:'vegehouse',hz:38},
  orchard:{name:'果园',cat:'farm',w:3,h:3,cost:10000,lv:10,steps:5,xp:60,make:110,every:7200,hold:5,product:'苹果',icon:'apple',chore:'给果树剪了枝',draw:'orchard',hz:50},
  mushroom:{name:'蘑菇棚',cat:'farm',w:2,h:2,cost:9000,lv:12,steps:5,xp:55,make:60,every:7200,hold:4,product:'蘑菇',icon:'shroom',chore:'给蘑菇棚洒了水',draw:'mushroom',hz:44},
  fishpond:{name:'鱼塘',cat:'farm',w:3,h:3,cost:18000,lv:14,steps:6,xp:100,make:80,every:3600,hold:4,product:'鲜鱼',icon:'fish',chore:'喂了鱼',draw:'fishpond',hz:44},
  dairy:{name:'牧场',cat:'farm',w:3,h:3,cost:32000,lv:16,steps:7,xp:160,make:180,every:7200,hold:4,product:'牛奶',icon:'milk',chore:'给奶牛添了草料',draw:'dairy',hz:74},
  // 公共。派出所、诊所、医院可以升级：up 里每一项是下一级（lv 几级可升、coins 金币、steps 施工次数、xp 经验，以及升级后的 R 覆盖、beds 病床、cap 人口上限），
  // lvArt 是对应等级的外观改动（楼更高、更多层等），等级越高样子越气派。
  park:{name:'街心公园',cat:'public',w:2,h:2,cost:300,lv:1,steps:2,cap:40,xp:10,draw:'park',hz:44},
  clinic:{name:'社区诊所',cat:'public',w:2,h:2,cost:1200,lv:3,steps:3,cap:80,xp:25,svc:'health',R:4,beds:3,art:{wall:'#FFFFFF',roof:'#D8E2E6',H:26,roofType:'flat',cross:true},
    up:[{lv:7,coins:3000,steps:3,xp:40,R:5,beds:5,cap:110}],
    lvArt:[{H:40,floors:2,canopy:'#4FA36B'}]},
  post:{name:'邮局',cat:'public',w:2,h:2,cost:900,lv:3,steps:3,cap:70,xp:22,art:{wall:'#E8F1E8',roof:'#2E8B57',H:28,roofType:'gable',roofH:12,door:'#2E8B57',shutters:'#2E8B57',flag:true}},
  kindergarten:{name:'幼儿园',cat:'public',w:2,h:2,cost:2200,lv:5,steps:4,cap:110,xp:32,svc:'edu',R:4,art:{wall:'#FFE9A8',roof:'#E8513E',H:24,roofType:'gableF',roofH:14,shutters:'#3F9FD6',door:'#3F9FD6',trim:'#FFFFFF',fence:true,yard:'lawn',walls:['#FFE9A8','#CDEFD9','#F9D3DE','#D6E6FA'],roofs:['#E8513E','#3F9FD6','#4C9E44','#F4B21F']}},
  police:{name:'派出所',cat:'public',w:2,h:2,cost:1500,lv:4,steps:3,cap:60,xp:25,svc:'safety',R:5,art:{wall:'#EEF2F6',roof:'#2F4F7F',H:26,roofType:'flat',door:'#2F4F7F',siren:true},
    up:[{lv:8,coins:4000,steps:4,xp:60,R:6,cap:90},{lv:14,coins:12000,steps:6,xp:150,R:7,cap:130}],
    lvArt:[{H:40,floors:2,flag:true,canopy:'#2F4F7F'},{H:56,floors:3,flag:true,canopy:'#2F4F7F',mast:true}]},
  school:{name:'小学',cat:'public',w:3,h:3,cost:2500,lv:4,steps:4,cap:150,xp:40,svc:'edu',R:5,art:{wall:'#F2C879',roof:'#B4483A',H:32,floors:2,roofType:'gable',roofH:16,flag:true,m:0.3}},
  fire:{name:'消防站',cat:'public',w:2,h:2,cost:3500,lv:6,steps:4,cap:160,xp:50,svc:'fire',R:6,hz:80,art:{wall:'#D64A3A',roof:'#9E2F25',H:28,roofType:'flat',garage:true,belltower:'back',tex:'brick',trim:'#F7EFE3'}},
  library:{name:'图书馆',cat:'public',w:2,h:2,cost:6000,lv:8,steps:5,cap:220,xp:70,svc:'edu',R:6,hz:76,art:{wall:'#ECE4D2',roof:'#5D6F80',H:32,roofType:'hip',roofH:14,columns:true,pediment:true,logo:'book',dome:'#6FA3A0',domeR:0.3}},
  bank:{name:'银行',cat:'public',w:2,h:2,cost:8000,lv:9,steps:5,cap:240,xp:80,art:{wall:'#EDE7DA',roof:'#6B7B8C',H:34,roofType:'flat',columns:true,pediment:true,logo:'coin',flag:true}},
  hospital:{name:'医院',cat:'public',w:3,h:3,cost:12000,lv:10,steps:6,cap:400,xp:110,svc:'health',R:7,beds:8,art:{wall:'#FFFFFF',roof:'#C9D5DB',H:66,floors:5,roofType:'flat',cross:true,m:0.3},
    up:[{lv:12,coins:10000,steps:5,xp:120,R:8,beds:11,cap:480},{lv:16,coins:24000,steps:7,xp:260,R:9,beds:15,cap:580}],
    lvArt:[{H:82,floors:6,stripe:'#3F9FD6',crown:'band'},{H:98,floors:7,stripe:'#3F9FD6',crown:'none',rooftop:'helipad'}]},
  observatory:{name:'天文台',cat:'public',w:2,h:2,cost:10000,lv:11,steps:5,cap:260,xp:90,svc:'edu',R:6,draw:'observatory',hz:62},
  museum:{name:'博物馆',cat:'public',w:3,h:3,cost:18000,lv:13,steps:7,cap:520,xp:150,hz:100,art:{wall:'#EEE6D6',roof:'#B9AE9A',H:40,roofType:'flat',columns:true,pediment:true,dome:'#5E9AA8',domeR:0.52,banners:['#B0485A','#3F7FA8'],m:0.35,yard:'plaza'}},
  aquarium:{name:'水族馆',cat:'public',w:3,h:3,cost:24000,lv:14,steps:7,cap:600,xp:170,draw:'aquarium',hz:64},
  university:{name:'大学',cat:'public',w:3,h:3,cost:30000,lv:15,steps:8,cap:650,xp:200,svc:'edu',R:8,art:{wall:'#C9734F',roof:'#3E4A5A',H:50,floors:3,roofType:'gable',roofH:16,tex:'brick',m:0.3,dormer:true,flag:true,yard:'plaza'}},
  stadium:{name:'体育馆',cat:'public',w:3,h:3,cost:25000,lv:12,steps:7,cap:700,xp:180,draw:'stadium',hz:72},
  chapel:{name:'婚礼礼堂',cat:'public',w:2,h:2,cost:4800,lv:7,steps:5,cap:190,xp:58,hz:96,art:{wall:'#FFFDF8',roof:'#E58FA8',H:30,roofType:'gableF',roofH:16,belltower:'front',trim:'#FFFFFF',door:'#B0485A',shutters:'#E58FA8',yard:'lawn',fence:true,m:0.22}},
  science:{name:'科技馆',cat:'public',w:3,h:3,cost:32000,lv:16,steps:8,cap:760,xp:220,svc:'edu',R:7,draw:'science',hz:86},
  greenhouse:{name:'植物温室',cat:'public',w:3,h:3,cost:9000,lv:9,steps:5,cap:300,xp:85,draw:'greenhouse',hz:76},
  busterminal:{name:'公交总站',cat:'public',w:3,h:3,cost:15000,lv:11,steps:6,cap:440,xp:120,draw:'busterminal',hz:64},
  gallery:{name:'美术馆',cat:'public',w:2,h:2,cost:13000,lv:12,steps:6,cap:340,xp:110,draw:'gallery',hz:56},
  zoo:{name:'动物园',cat:'public',w:3,h:3,cost:28000,lv:15,steps:7,cap:680,xp:195,draw:'zoo',hz:72},
  natatorium:{name:'游泳馆',cat:'public',w:3,h:3,cost:38000,lv:17,steps:8,cap:840,xp:250,draw:'natatorium',hz:62},
  concerthall:{name:'音乐厅',cat:'public',w:3,h:3,cost:48000,lv:19,steps:9,cap:1000,xp:290,draw:'concerthall',hz:100},
  // 探险营地：派探险队去远方的地区（见下面的 EXPEDITION）。expd:true 是营地；全镇一座（unique），不能拆、可以搬（keep），人机好友的小镇里没有
  camp:{name:'探险营地',cat:'public',expd:true,unique:true,keep:true,w:3,h:3,cost:12000,lv:11,steps:6,cap:100,xp:120,draw:'camp',hz:92},
  // 地标：全镇加成，每样只能建一座
  clocktower:{name:'钟楼',cat:'landmark',w:2,h:2,cost:20000,lv:10,steps:6,xp:100,town:5,unique:true,draw:'clocktower',hz:150},
  ferris:{name:'摩天轮',cat:'landmark',w:3,h:3,cost:60000,lv:16,steps:8,xp:200,town:8,unique:true,draw:'ferris',hz:138},
  lighthouse:{name:'灯塔',cat:'landmark',w:2,h:2,cost:14000,lv:8,steps:6,xp:90,town:4,unique:true,draw:'lighthouse',hz:112},
  pagoda:{name:'宝塔',cat:'landmark',w:2,h:2,cost:26000,lv:12,steps:7,xp:130,town:5,unique:true,draw:'pagoda',hz:136},
  tvtower:{name:'电视塔',cat:'landmark',w:2,h:2,cost:42000,lv:14,steps:8,xp:170,town:6,unique:true,draw:'tvtower',hz:142},
  coaster:{name:'过山车',cat:'landmark',w:3,h:3,cost:80000,lv:18,steps:9,xp:240,town:9,unique:true,draw:'coaster',hz:104},
  sungate:{name:'晴天门',cat:'landmark',w:3,h:3,cost:18000,lv:11,steps:7,xp:120,town:4,unique:true,draw:'sungate',hz:108},
  musicfountain:{name:'音乐喷泉',cat:'landmark',w:3,h:3,cost:34000,lv:13,steps:7,xp:150,town:5,unique:true,draw:'musicfountain',hz:84},
  balloonfest:{name:'热气球节',cat:'landmark',w:3,h:3,cost:44000,lv:15,steps:8,xp:185,town:6,unique:true,draw:'balloonfest',hz:146},
  skygarden:{name:'空中花园',cat:'landmark',w:3,h:3,cost:75000,lv:19,steps:9,xp:260,town:8,unique:true,draw:'skygarden',hz:130},
  waterpark:{name:'水上乐园',cat:'landmark',w:3,h:3,cost:100000,lv:21,steps:10,xp:320,town:9,unique:true,draw:'waterpark',hz:90},
  // 装饰
  tree:{name:'小树',cat:'decor',w:1,h:1,cost:20,lv:1,bonus:1,xp:1,draw:'tree',hz:34},
  pine:{name:'松树',cat:'decor',w:1,h:1,cost:30,lv:1,bonus:1,xp:1,draw:'pine',hz:42},
  hedge:{name:'绿篱',cat:'decor',w:1,h:1,cost:25,lv:1,bonus:1,xp:1,draw:'hedge',hz:12},
  flowers:{name:'花坛',cat:'decor',w:1,h:1,cost:60,lv:1,bonus:2,xp:2,draw:'flowers',hz:16},
  flowerbed:{name:'花圃',cat:'decor',w:1,h:1,cost:90,lv:2,bonus:2,xp:2,draw:'flowerbed',hz:8},
  mailbox:{name:'邮筒',cat:'decor',w:1,h:1,cost:60,lv:2,bonus:1,xp:1,draw:'mailbox',hz:30},
  bench:{name:'长椅',cat:'decor',w:1,h:1,cost:80,lv:2,bonus:2,xp:2,draw:'bench',hz:14},
  maple:{name:'枫树',cat:'decor',w:1,h:1,cost:120,lv:3,bonus:2,xp:2,draw:'maple',hz:36},
  picnic:{name:'野餐桌',cat:'decor',w:1,h:1,cost:150,lv:3,bonus:2,xp:2,draw:'picnic',hz:12},
  flagpole:{name:'旗杆',cat:'decor',w:1,h:1,cost:200,lv:3,bonus:2,xp:3,draw:'flagpole',hz:46},
  lamp:{name:'路灯',cat:'decor',w:1,h:1,cost:120,lv:3,bonus:2,xp:3,draw:'lamp',hz:48},
  parasol:{name:'遮阳伞',cat:'decor',w:1,h:1,cost:220,lv:4,bonus:2,xp:3,draw:'parasol',hz:36},
  swing:{name:'秋千',cat:'decor',w:1,h:1,cost:350,lv:4,bonus:3,xp:4,draw:'swing',hz:32},
  windmill:{name:'小风车',cat:'decor',w:1,h:1,cost:300,lv:4,bonus:3,xp:4,draw:'windmill',hz:44},
  fountain:{name:'喷泉',cat:'decor',w:2,h:2,cost:900,lv:4,bonus:5,xp:10,draw:'fountain',hz:30},
  sakura:{name:'樱花树',cat:'decor',w:1,h:1,cost:400,lv:5,bonus:3,xp:5,draw:'sakura',hz:36},
  palm:{name:'椰子树',cat:'decor',w:1,h:1,cost:300,lv:5,bonus:3,xp:4,draw:'palm',hz:42},
  phonebooth:{name:'电话亭',cat:'decor',w:1,h:1,cost:400,lv:5,bonus:3,xp:5,draw:'phonebooth',hz:38},
  slide:{name:'滑梯',cat:'decor',w:1,h:1,cost:600,lv:6,bonus:4,xp:6,draw:'slide',hz:24},
  topiary:{name:'造型树',cat:'decor',w:1,h:1,cost:500,lv:6,bonus:3,xp:5,draw:'topiary',hz:38},
  pond:{name:'荷花池',cat:'decor',w:2,h:2,cost:1200,lv:6,bonus:6,xp:10,draw:'pond',hz:8},
  statue:{name:'铜像',cat:'decor',w:1,h:1,cost:1500,lv:7,bonus:4,xp:12,draw:'statue',hz:48},
  arch:{name:'花拱门',cat:'decor',w:1,h:1,cost:900,lv:7,bonus:4,xp:8,draw:'arch',hz:42},
  gazebo:{name:'凉亭',cat:'decor',w:2,h:2,cost:2500,lv:9,bonus:7,xp:20,draw:'gazebo',hz:70},
  balloon:{name:'热气球',cat:'decor',w:2,h:2,cost:3000,lv:10,bonus:8,xp:25,draw:'balloon',hz:100},
  fence:{name:'白篱笆',cat:'decor',w:1,h:1,cost:40,lv:1,bonus:1,xp:1,draw:'fence',hz:16},
  birdbath:{name:'小鸟水盆',cat:'decor',w:1,h:1,cost:180,lv:3,bonus:2,xp:2,draw:'birdbath',hz:38},
  flowercart:{name:'鲜花推车',cat:'decor',w:1,h:1,cost:200,lv:3,bonus:2,xp:3,draw:'flowercart',hz:32},
  sandcastle:{name:'沙堡',cat:'decor',w:1,h:1,cost:160,lv:3,bonus:2,xp:2,draw:'sandcastle',hz:32},
  seesaw:{name:'跷跷板',cat:'decor',w:1,h:1,cost:300,lv:4,bonus:3,xp:4,draw:'seesaw',hz:22},
  icecart:{name:'冰淇淋车',cat:'decor',w:1,h:1,cost:380,lv:4,bonus:3,xp:4,draw:'icecart',hz:54},
  busstop:{name:'公交站',cat:'decor',w:1,h:1,cost:450,lv:5,bonus:3,xp:5,draw:'busstop',hz:34},
  lanterns:{name:'红灯笼架',cat:'decor',w:1,h:1,cost:500,lv:5,bonus:3,xp:5,draw:'lanterns',hz:36},
  streetclock:{name:'街钟',cat:'decor',w:1,h:1,cost:700,lv:6,bonus:3,xp:6,draw:'streetclock',hz:64},
  court:{name:'篮球场',cat:'decor',w:2,h:2,cost:1500,lv:7,bonus:5,xp:12,draw:'court',hz:32},
  sculpture:{name:'彩色雕塑',cat:'decor',w:1,h:1,cost:1200,lv:8,bonus:4,xp:10,draw:'sculpture',hz:42},
  tierfountain:{name:'三层喷泉',cat:'decor',w:2,h:2,cost:1800,lv:8,bonus:6,xp:15,draw:'tierfountain',hz:70},
  carousel:{name:'旋转木马',cat:'decor',w:2,h:2,cost:2800,lv:9,bonus:7,xp:20,draw:'carousel',hz:82},
  maze:{name:'树篱迷宫',cat:'decor',w:3,h:3,cost:4000,lv:11,bonus:8,xp:30,draw:'maze',hz:14},
  hydrant:{name:'消防栓',cat:'decor',w:1,h:1,cost:50,lv:2,bonus:1,xp:1,draw:'hydrant',hz:22},
  flowerurn:{name:'石雕花盆',cat:'decor',w:1,h:1,cost:140,lv:3,bonus:2,xp:2,draw:'flowerurn',hz:40},
  bikerack:{name:'自行车架',cat:'decor',w:1,h:1,cost:170,lv:3,bonus:2,xp:2,draw:'bikerack',hz:20},
  twinlamp:{name:'欧式灯柱',cat:'decor',w:1,h:1,cost:280,lv:4,bonus:2,xp:3,draw:'twinlamp',hz:50},
  rosewall:{name:'玫瑰花墙',cat:'decor',w:1,h:1,cost:380,lv:4,bonus:3,xp:4,draw:'rosewall',hz:34},
  kiosk:{name:'报刊亭',cat:'decor',w:1,h:1,cost:460,lv:5,bonus:3,xp:5,draw:'kiosk',hz:46},
  rosegarden:{name:'玫瑰园',cat:'decor',w:2,h:2,cost:1300,lv:6,bonus:6,xp:10,draw:'rosegarden',hz:46},
  playfort:{name:'游乐城堡',cat:'decor',w:2,h:2,cost:1700,lv:7,bonus:6,xp:13,draw:'playfort',hz:70},
  flowerclock:{name:'花钟',cat:'decor',w:2,h:2,cost:1900,lv:8,bonus:6,xp:15,draw:'flowerclock',hz:30},
  topiaryzoo:{name:'动物绿雕',cat:'decor',w:2,h:2,cost:2000,lv:8,bonus:6,xp:15,draw:'topiaryzoo',hz:56},
  rockery:{name:'假山瀑布',cat:'decor',w:2,h:2,cost:2400,lv:9,bonus:7,xp:18,draw:'rockery',hz:84},
  pergola:{name:'紫藤花廊',cat:'decor',w:2,h:2,cost:3000,lv:10,bonus:8,xp:24,draw:'pergola',hz:44},
  grandfountain:{name:'喷泉广场',cat:'decor',w:3,h:3,cost:5200,lv:12,bonus:9,xp:38,draw:'grandfountain',hz:60},
  lakepavilion:{name:'湖心亭',cat:'decor',w:3,h:3,cost:6000,lv:13,bonus:10,xp:45,draw:'lakepavilion',hz:60},
  // 稀有建筑：买不到，只能集齐一套收藏兑换（见下面的 COLLECTIONS）
  mill:{name:'风车磨坊',cat:'decor',rare:true,w:2,h:2,bonus:10,xp:0,draw:'mill',hz:118},
  candyhouse:{name:'糖果屋',cat:'decor',rare:true,w:2,h:2,bonus:10,xp:0,draw:'candyhouse',hz:76},
  treehouse:{name:'树屋',cat:'decor',rare:true,w:2,h:2,bonus:10,xp:0,draw:'treehouse',hz:135},
  mermaid:{name:'人鱼喷泉',cat:'decor',rare:true,w:2,h:2,bonus:10,xp:0,draw:'mermaid',hz:95},
  castle:{name:'童话城堡',cat:'decor',rare:true,w:3,h:3,bonus:14,xp:0,draw:'castle',hz:146},
  blossomarch:{name:'花影秋千',cat:'decor',rare:true,w:2,h:2,bonus:10,lv:1,xp:0,draw:'blossomarch',hz:80},
  wishwell:{name:'许愿井',cat:'decor',rare:true,w:2,h:2,bonus:10,lv:1,xp:0,draw:'wishwell',hz:70},
  // 探险稀有建筑：集齐一个地区的探险收藏兑换（COLLECTIONS 里 from:'explore' 的几套），一个地区一座，3×3，样子像地标
  icepalace:{name:'冰晶宫',cat:'decor',rare:true,w:3,h:3,bonus:12,xp:0,draw:'icepalace',hz:124},
  cascade:{name:'雨林瀑布',cat:'decor',rare:true,w:3,h:3,bonus:12,xp:0,draw:'cascade',hz:104},
  moonspring:{name:'月泉楼',cat:'decor',rare:true,w:3,h:3,bonus:13,xp:0,draw:'moonspring',hz:104},
  pirateship:{name:'海盗船屋',cat:'decor',rare:true,w:3,h:3,bonus:14,xp:0,draw:'pirateship',hz:120},
  sundial:{name:'古城日晷',cat:'decor',rare:true,w:3,h:3,bonus:15,xp:0,draw:'sundial',hz:96},
  // 徽章册限定装饰：买不到，只能在徽章册的「兑换」里用徽章点换（价格见下面的 BADGE_SHOP）；badge:true 让它们不算进「稀世珍藏」徽章
  sunbuddy:{name:'小晴雕像',cat:'decor',rare:true,badge:true,w:1,h:1,bonus:5,lv:1,xp:0,draw:'sunbuddy',hz:60},
  medalclock:{name:'金徽花钟',cat:'decor',rare:true,badge:true,w:2,h:2,bonus:10,lv:1,xp:0,draw:'medalclock',hz:40},
  podium:{name:'领奖台',cat:'decor',rare:true,badge:true,w:2,h:2,bonus:10,lv:1,xp:0,draw:'podium',hz:70},
  trophyfount:{name:'奖杯喷泉',cat:'decor',rare:true,badge:true,w:2,h:2,bonus:12,lv:1,xp:0,draw:'trophyfount',hz:92},
  // 签到日历限定装饰：一个月签满 28 天得一座（见下面的 WHEEL.sign）；sign:true 让它不算进「稀世珍藏」徽章。门后的花跟着月份换
  moongate:{name:'满月门',cat:'decor',rare:true,sign:true,w:2,h:2,bonus:8,lv:1,xp:0,draw:'moongate',hz:84},
  // 节日装饰：fest 是所属的套装（见下面的 FESTIVALS）。全年都能买，在建造面板的「节日」页；节日前后当季时打折
  springgate:{name:'新春牌楼',cat:'decor',fest:'spring',w:3,h:3,cost:6800,lv:10,bonus:10,xp:40,draw:'springgate',hz:96},
  dragonlantern:{name:'龙灯',cat:'decor',fest:'spring',w:2,h:2,cost:2600,lv:7,bonus:7,xp:20,draw:'dragonlantern',hz:64},
  liondance:{name:'醒狮',cat:'decor',fest:'spring',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'liondance',hz:40},
  plumlantern:{name:'红梅灯笼',cat:'decor',fest:'spring',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'plumlantern',hz:46},
  firecracker:{name:'鞭炮',cat:'decor',fest:'spring',w:1,h:1,cost:400,lv:3,bonus:3,xp:4,draw:'firecracker',hz:62},
  magpiebridge:{name:'鹊桥',cat:'decor',fest:'love',w:3,h:3,cost:6800,lv:10,bonus:10,xp:40,draw:'magpiebridge',hz:56},
  heartarch:{name:'心形花门',cat:'decor',fest:'love',w:2,h:2,cost:2600,lv:7,bonus:7,xp:20,draw:'heartarch',hz:80},
  heartballoon:{name:'爱心气球',cat:'decor',fest:'love',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'heartballoon',hz:72},
  lovebear:{name:'抱心小熊',cat:'decor',fest:'love',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'lovebear',hz:46},
  lovebench:{name:'爱心长椅',cat:'decor',fest:'love',w:1,h:1,cost:400,lv:3,bonus:3,xp:4,draw:'lovebench',hz:32},
  dragonboat:{name:'龙舟池',cat:'decor',fest:'duanwu',w:3,h:3,cost:6800,lv:10,bonus:10,xp:40,draw:'dragonboat',hz:44},
  zongzistall:{name:'粽子铺',cat:'decor',fest:'duanwu',w:2,h:2,cost:2600,lv:7,bonus:7,xp:20,draw:'zongzistall',hz:62},
  sachettree:{name:'香囊树',cat:'decor',fest:'duanwu',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'sachettree',hz:46},
  dragondrum:{name:'龙舟鼓',cat:'decor',fest:'duanwu',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'dragondrum',hz:38},
  bigzongzi:{name:'大粽子',cat:'decor',fest:'duanwu',w:1,h:1,cost:400,lv:3,bonus:3,xp:4,draw:'bigzongzi',hz:32},
  moonterrace:{name:'赏月台',cat:'decor',fest:'midautumn',w:3,h:3,cost:6800,lv:10,bonus:10,xp:40,draw:'moonterrace',hz:100},
  mooncakestall:{name:'月饼摊',cat:'decor',fest:'midautumn',w:2,h:2,cost:2600,lv:7,bonus:7,xp:20,draw:'mooncakestall',hz:72},
  rabbitlantern:{name:'兔子灯',cat:'decor',fest:'midautumn',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'rabbitlantern',hz:42},
  osmanthus:{name:'桂花树',cat:'decor',fest:'midautumn',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'osmanthus',hz:44},
  bigmooncake:{name:'大月饼',cat:'decor',fest:'midautumn',w:1,h:1,cost:400,lv:3,bonus:3,xp:4,draw:'bigmooncake',hz:36},
  hauntedhouse:{name:'南瓜鬼屋',cat:'decor',fest:'halloween',w:3,h:3,cost:6800,lv:10,bonus:10,xp:40,draw:'hauntedhouse',hz:102},
  candystall:{name:'糖果摊',cat:'decor',fest:'halloween',w:2,h:2,cost:2600,lv:7,bonus:7,xp:20,draw:'candystall',hz:62},
  ghostie:{name:'小幽灵',cat:'decor',fest:'halloween',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'ghostie',hz:46},
  witchpot:{name:'魔法锅',cat:'decor',fest:'halloween',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'witchpot',hz:34},
  pumpkins:{name:'南瓜灯',cat:'decor',fest:'halloween',w:1,h:1,cost:400,lv:3,bonus:3,xp:4,draw:'pumpkins',hz:28},
  xmastree:{name:'圣诞大树',cat:'decor',fest:'xmas',w:3,h:3,cost:6800,lv:10,bonus:10,xp:40,draw:'xmastree',hz:136},
  sleigh:{name:'驯鹿雪橇',cat:'decor',fest:'xmas',w:2,h:2,cost:2600,lv:7,bonus:7,xp:20,draw:'sleigh',hz:50},
  snowman:{name:'雪人',cat:'decor',fest:'xmas',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'snowman',hz:52},
  candycane:{name:'糖果拐杖门',cat:'decor',fest:'xmas',w:1,h:1,cost:700,lv:5,bonus:4,xp:6,draw:'candycane',hz:46},
  giftpile:{name:'礼物堆',cat:'decor',fest:'xmas',w:1,h:1,cost:400,lv:3,bonus:3,xp:4,draw:'giftpile',hz:28},
  // 节日活动的大奖：买不到，只能在那个节日的活动里用活动币兑换（见下面的 EVENTS）。evt 是所属的节日；不算进「稀世珍藏」徽章
  zoumadeng:{name:'走马灯',cat:'decor',rare:true,evt:'spring',w:2,h:2,bonus:12,lv:1,xp:0,draw:'zoumadeng',hz:104},
  redthread:{name:'月老红线树',cat:'decor',rare:true,evt:'love',w:2,h:2,bonus:12,lv:1,xp:0,draw:'redthread',hz:108},
  zongzisteamer:{name:'粽香蒸笼',cat:'decor',rare:true,evt:'duanwu',w:2,h:2,bonus:12,lv:1,xp:0,draw:'zongzisteamer',hz:98},
  jaderabbit:{name:'捣药玉兔',cat:'decor',rare:true,evt:'midautumn',w:2,h:2,bonus:12,lv:1,xp:0,draw:'jaderabbit',hz:100},
  pumpkincoach:{name:'南瓜马车',cat:'decor',rare:true,evt:'halloween',w:2,h:2,bonus:12,lv:1,xp:0,draw:'pumpkincoach',hz:90},
  snowglobe:{name:'雪花水晶球',cat:'decor',rare:true,evt:'xmas',w:2,h:2,bonus:12,lv:1,xp:0,draw:'snowglobe',hz:94},
};
// 节日装饰套装。when 是节日那天：'MM-DD' 公历，'L:MM-DD' 农历（游戏用浏览器自带的农历换算成公历）。
// 节日前 pre 天到节日后 post 天「当季」：这一套排在「节日」页最前面、按 FEST_OFF 打折，人机好友送的装饰礼物也换成这一套的 1×1 小件。
// 不在季时照常能买，不会锁住。tip 是查不到农历时显示的说明。
const FESTIVALS = {
  spring:{name:'新春', when:['L:01-01'], pre:7, post:15, tip:'小年到元宵'},
  love:{name:'七夕·情人节', when:['02-14','L:07-07'], pre:6, post:1, tip:'情人节、七夕前一周'},
  duanwu:{name:'端午', when:['L:05-05'], pre:6, post:2, tip:'端午前一周'},
  midautumn:{name:'中秋', when:['L:08-15'], pre:9, post:3, tip:'中秋前后'},
  halloween:{name:'万圣节', when:['10-31'], pre:9, post:1, tip:'10 月下旬'},
  xmas:{name:'圣诞', when:['12-25'], pre:14, post:7, tip:'12 月中旬到元旦'},
};
const FEST_OFF = 0.8;   // 当季价格：8 折
// 节日活动（右边的「活动」按钮）。每个节日当季（FESTIVALS 的 pre～post 那几天）办一场活动；两个节日的当季重叠时，先开始的那场
// 办完，后一场接着办（剩下不到 minDays 天就不办）。节日之间每个月办一场「小镇集市」（一段不到 7 天的并进下一段）。
//   lv 几级开放；drop 每种事掉 1 个活动币的机会（rent 收租、shop 商店收钱、harvest 收获作物和农产、trade 火车货船运货、help 帮好友）；
//   cap 每天前几个按 drop 掉，之后的机会乘 slow（软上限：不会突然掉不了，只是慢下来）；rate 活动结束时剩下的每个活动币换几金币。
//   price(装饰原价)：兑换处里这个节日的装饰要几个活动币；big 是大奖的价格，每场活动只能换 1 座。
//   chain：活动任务，一步完成才开下一步。k 是数什么（rent shop harvest help 同上，tok 捡到几个活动币，swap 在兑换处换几次，
//   decor 镇上摆着几件这个节日的装饰），n 是目标，tok 是奖励的活动币，r 是另外的小奖励（和转盘奖品一样写）。
//   集市：cap 是它自己的每日上限，stock 是每场轮换的几件不当季的节日装饰，extra 是体力、抽奖券这类小东西（lim 每场最多换几次）。
// 只往后加；改了 chain 的顺序，正在进行的活动的进度会对不上。
const EV_STEPS = [   // 每一步的奖励，第几步就用第几项
  {tok:5, r:{k:'coins', n:lv=>100+lv*20}}, {tok:8, r:{k:'goods', n:lv=>20+lv*5}}, {tok:10, r:{k:'energy', n:10}},
  {tok:12, r:{k:'ticket', n:1}}, {tok:30, r:{k:'coins', n:lv=>300+lv*60}}];
const evChain = steps => steps.map((s,i)=>({...EV_STEPS[i], ...s}));
const EVENTS = {
  lv:3, cap:25, slow:0.1, rate:10, minDays:3, big:150,
  drop:{rent:0.2, shop:0.25, harvest:0.25, trade:0.5, help:0.5},
  price:c => c<=400 ? 20 : c<=1000 ? 30 : c<=3000 ? 60 : 100,
  fest:{
    spring:{name:'新春庙会', tok:'红包', col:'#D8402F', big:'zoumadeng', chain:evChain([
      {t:'扫尘', d:'收房租 {n} 次', k:'rent', n:10}, {t:'备年货', d:'收获作物或农产 {n} 次', k:'harvest', n:10},
      {t:'拜年', d:'去好友家帮忙 {n} 次', k:'help', n:5}, {t:'挂灯笼', d:'镇上摆 {n} 件新春装饰', k:'decor', n:1},
      {t:'红红火火', d:'再捡到 {n} 个红包', k:'tok', n:50}])},
    love:{name:'玫瑰花信', tok:'玫瑰', col:'#D94F86', big:'redthread', chain:evChain([
      {t:'写情书', d:'商店收钱 {n} 次', k:'shop', n:8}, {t:'采玫瑰', d:'收获作物或农产 {n} 次', k:'harvest', n:10},
      {t:'送祝福', d:'去好友家帮忙 {n} 次', k:'help', n:5}, {t:'结同心', d:'在兑换处换 {n} 件东西', k:'swap', n:1},
      {t:'花好月圆', d:'再捡到 {n} 朵玫瑰', k:'tok', n:50}])},
    duanwu:{name:'端午龙舟会', tok:'粽子', col:'#2F8F55', big:'zongzisteamer', chain:evChain([
      {t:'包粽子', d:'收获作物或农产 {n} 次', k:'harvest', n:10}, {t:'挂艾草', d:'收房租 {n} 次', k:'rent', n:10},
      {t:'划龙舟', d:'去好友家帮忙 {n} 次', k:'help', n:5}, {t:'系五彩绳', d:'镇上摆 {n} 件端午装饰', k:'decor', n:1},
      {t:'端午安康', d:'再捡到 {n} 个粽子', k:'tok', n:50}])},
    midautumn:{name:'中秋赏月会', tok:'月饼', col:'#C98A1C', big:'jaderabbit', chain:evChain([
      {t:'做月饼', d:'商店收钱 {n} 次', k:'shop', n:8}, {t:'折桂花', d:'收获作物或农产 {n} 次', k:'harvest', n:10},
      {t:'团圆饭', d:'收房租 {n} 次', k:'rent', n:10}, {t:'送月饼', d:'去好友家帮忙 {n} 次', k:'help', n:5},
      {t:'花好月圆', d:'再捡到 {n} 个月饼', k:'tok', n:50}])},
    halloween:{name:'万圣南瓜夜', tok:'糖果', col:'#E0761F', big:'pumpkincoach', chain:evChain([
      {t:'刻南瓜', d:'收获作物或农产 {n} 次', k:'harvest', n:10}, {t:'讨糖果', d:'去好友家帮忙 {n} 次', k:'help', n:5},
      {t:'扮鬼脸', d:'商店收钱 {n} 次', k:'shop', n:8}, {t:'布置鬼屋', d:'镇上摆 {n} 件万圣节装饰', k:'decor', n:1},
      {t:'不给糖就捣蛋', d:'再捡到 {n} 颗糖果', k:'tok', n:50}])},
    xmas:{name:'圣诞雪夜', tok:'铃铛', col:'#C8323A', big:'snowglobe', chain:evChain([
      {t:'挂袜子', d:'收房租 {n} 次', k:'rent', n:10}, {t:'烤姜饼', d:'商店收钱 {n} 次', k:'shop', n:8},
      {t:'送礼物', d:'去好友家帮忙 {n} 次', k:'help', n:5}, {t:'装饰圣诞树', d:'在兑换处换 {n} 件东西', k:'swap', n:1},
      {t:'平安夜', d:'再捡到 {n} 个铃铛', k:'tok', n:50}])},
  },
  market:{name:'小镇集市', tok:'印章', col:'#2E9C8F', cap:15, stock:3, chain:[
    {t:'赶集', d:'收房租 {n} 次', k:'rent', n:8, tok:4, r:{k:'coins', n:lv=>80+lv*15}},
    {t:'摆摊', d:'商店收钱 {n} 次', k:'shop', n:6, tok:6, r:{k:'energy', n:8}},
    {t:'逛早市', d:'收获作物或农产 {n} 次', k:'harvest', n:8, tok:8, r:{k:'goods', n:lv=>15+lv*4}},
    {t:'集满一页', d:'再盖到 {n} 个印章', k:'tok', n:30, tok:12, r:{k:'ticket', n:1}}],
    extra:[{k:'energy', n:10, p:15, lim:5}, {k:'ticket', n:1, p:40, lim:2}]},
};
// 作物按成熟时间排列（选种子的面板也按这个分组）。t 秒成熟，从种下算起 max(3t, t+2 小时) 后枯萎。
const CROPS = {
  lettuce:{name:'生菜',lv:1,cost:5,t:120,goods:6,xp:1,col:'#9BD96A'},
  radish:{name:'小萝卜',lv:2,cost:10,t:300,goods:12,xp:1,col:'#E5486E'},
  wheat:{name:'小麦',lv:1,cost:15,t:600,goods:20,xp:2,col:'#E7C55A'},
  eggplant:{name:'茄子',lv:9,cost:20,t:900,goods:32,xp:3,col:'#6B3A9E'},
  carrot:{name:'胡萝卜',lv:3,cost:25,t:1200,goods:36,xp:3,col:'#F07F22'},
  corn:{name:'玉米',lv:2,cost:30,t:1800,goods:45,xp:3,col:'#F2CF3E'},
  tomato:{name:'番茄',lv:7,cost:45,t:2700,goods:70,xp:4,col:'#E8452F'},
  strawberry:{name:'草莓',lv:4,cost:60,t:3600,goods:80,xp:5,col:'#E2434B'},
  blueberry:{name:'蓝莓',lv:14,cost:75,t:5400,goods:125,xp:7,col:'#4766CC'},
  potato:{name:'土豆',lv:3,cost:85,t:7200,goods:140,xp:7,col:'#D9AE6E'},
  sunflower:{name:'向日葵',lv:5,cost:110,t:10800,goods:195,xp:8,col:'#F7C431'},
  pumpkin:{name:'南瓜',lv:6,cost:120,t:14400,goods:220,xp:9,col:'#F08A2C'},
  pineapple:{name:'菠萝',lv:19,cost:180,t:18000,goods:320,xp:13,col:'#F2B530'},
  watermelon:{name:'西瓜',lv:10,cost:200,t:21600,goods:350,xp:13,col:'#3E9640'},
  grape:{name:'葡萄',lv:8,cost:250,t:28800,goods:400,xp:15,col:'#7B4FB8'},
  cotton:{name:'棉花',lv:17,cost:300,t:36000,goods:550,xp:18,col:'#F4F1EA'},
  rice:{name:'水稻',lv:12,cost:320,t:43200,goods:600,xp:20,col:'#E9C96A'},
  tea:{name:'茶叶',lv:15,cost:550,t:86400,goods:1050,xp:28,col:'#7CC24A'},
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
  {t:'开垦农田', d:'在“建造 · 农业”里买一块农田。', g:1, p:g=>g.countBuilt(T=>T.cat==='farm'&&!T.make), r:{coins:40,xp:10}},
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
  {t:'守护小镇', d:'建一座派出所。它覆盖的建筑不会来小偷，收入也更高；路上出现小偷时，点他就能抓住。', g:1, p:g=>g.countBuilt(T=>T.svc==='safety'), r:{coins:300,xp:30}},
  {t:'商业街', d:'拥有 3 家已建好的商店。', g:3, p:g=>g.countBuilt(T=>T.cat==='shop'), r:{coins:300,xp:30}},
  {t:'救死扶伤', d:'建好诊所后，路上会有头顶红十字的病人，点他送去救治。', g:1, p:g=>g.S.stats.heal, r:{coins:300,xp:30}},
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
  {t:'金字招牌', d:'同一家商店累计卖完 8 次，它就会升到 2 星：挂上彩灯，收入 +15%。', g:1, p:g=>g.S.stats.star2||0, r:{coins:800,xp:60}},
  {t:'收藏家', d:'做事时会捡到收藏品。点底部「收藏」看看，集齐任意一套就能兑换一座稀有建筑。', g:1, p:g=>g.S.stats.col||0, r:{coins:1500,xp:80,energy:10}},
  {t:'警力升级', d:'点开派出所，把它升到 2 级：覆盖更大，还能抓 2 级的窃贼。', g:2, p:g=>Math.max(0,...g.S.objs.filter(o=>o.t==='police').map(o=>o.lv||1)), r:{coins:3000,xp:150,energy:5}},
  {t:'妙手回春', d:'把诊所或医院升到 2 级，救治一位 2 级以上的病人（发烧或骨折）。', g:2, p:g=>g.S.stats.healMax||0, r:{coins:4000,xp:200}},
  {t:'鸡鸣农家', d:'在“建造 · 农业”里建一座鸡舍。农产建筑不用播种，自己会产货物，头上冒出图标时点一下就能收。', g:1, p:g=>g.countBuilt(T=>!!T.make), r:{coins:800,xp:60}},
  {t:'自产自销', d:'从鸡舍、蜂场这些农产建筑收 10 次农产。', g:10, p:g=>g.S.stats.make||0, r:{coins:2000,xp:120,energy:5}},
  {t:'田园牧场', d:'拥有 4 种不同的农产建筑，比如鸡舍、蜂场、温室和果园。', g:4, p:g=>Object.keys(TYPES).filter(k=>TYPES[k].make&&g.countBuilt((T,o)=>o.t===k)).length, r:{coins:8000,xp:300,energy:10}},
  {t:'铺一段人行道', d:'点「道路」，选一种人行道，从马路边铺出 3 格。连到马路的人行道旁边，住宅和商店也能收钱，居民也爱在上面散步。', g:3, p:g=>g.linkedPaths(), r:{coins:1500,xp:80}},
  {t:'收租车', d:'点底部「收租车」，把地图上的方框挪到房子和商店多的地方，点「出发」：方框里能收的房租、店钱、庄稼和农产一次收齐。', g:1, p:g=>g.S.stats.cart||0, r:{coins:1000,xp:60,energy:5}},
  {t:'抓贼大作战', d:'点开派出所，玩一局「抓贼大作战」：点或划过街上的小偷抓住他们，别拍到路人。一局拿到 300 分。', g:300, p:g=>(g.S.chase&&g.S.chase.best)||0, r:{coins:2000,xp:100}},
  {t:'整装出发', d:'11 级起，在「建造 · 公共」里建一座探险营地，派探险队去雪山走一趟，等他们回来点营地收下。', g:1, p:g=>g.S.stats.expd||0, r:{coins:3000,xp:150,energy:10}},
  {t:'满载而归', d:'集齐一个地区的 5 件探险收藏，在营地或「收藏」里换一座那个地区的稀有建筑。', g:1, p:g=>Object.keys(COLLECTIONS).filter(k=>COLLECTIONS[k].from==='explore').reduce((a,k)=>a+((g.S.colDone||{})[k]||0),0), r:{coins:8000,xp:300,energy:10}},
];

// 玩法指南（右下角「玩法」按钮）。每页一组要点；{coin} {goods} {bolt} 会换成游戏里的金币、货物、体力图标。
const GUIDE = [
  {k:'start', name:'入门', items:[
    '<b>一句话玩法</b>：种地收货物 → 商店用货物进货，卖完收金币 → 用金币盖住宅，居民住进来交房租、人口变多 → 人口越多，商店卖得越快、小镇星级越高 → 人口到上限了就建公共设施提高上限 → 钱够了扩地，把小镇做大。',
    '<b>四样东西</b>：金币 {coin} 来自房租和商店，用来盖房、开店、买种子、扩地；货物 {goods} 来自农田（以后还有码头、油井），只用来给商店进货；人口来自住宅，决定星级和能不能扩地，但不能超过公共设施给的上限；体力 {bolt} 施工和清理荒地时用，会自己慢慢恢复。',
    '<b>马路和人行道</b>：住宅和商店至少要有一边挨着马路，或者挨着一条连到马路的人行道，才能收钱；农田、公共设施和装饰不用。人行道要一格接一格连到马路上才算通，单独一段不算。',
    '<b>看地图</b>：按住拖动地图，滚轮或双指缩放；右下角的小房子按钮回到小镇中心。',
    '<b>跟着任务走</b>：左上角是当前任务，照着做就能一步步学会，每完成一个都有奖励。',
    '<b>修路</b>：点底部「道路」，先选马路（每格 10 金币，有车跑）或人行道（每格 4 金币，石板路、红砖路、木栈道三种样子），在自己的空地上点一下铺一格，按住拖动可以连续铺。',
    '<b>盖房子</b>：点「建造」挑一座建筑，放在路边，再点工地施工。每施工一次花 1 点体力 {bolt}。',
    '<b>收钱</b>：建筑头上冒出金币 {coin} 就点一下。各种气泡都可以点：锤子是施工，麦穗是收菜，鸡蛋、蜂蜜这些是收农产，箱子是进货。',
    '<b>不在线也照样算</b>：关掉游戏后房租、作物、农产建筑、商店都在走时间，回来收就行。',
  ]},
  {k:'money', name:'赚钱', items:[
    '<b>住宅</b>：定时收房租，还能提供人口。一定要挨着马路或连到马路的人行道，不然居民进不了门。',
    '<b>低层还是高楼</b>：木板屋、小洋楼、别墅这些「低层」住宅房租高，周围的装饰对它们加倍有效（最多 +100%），盖在离海或江 3 格内还有水景 +30%。公寓、高层住宅人口多，适合冲星级和扩地。把别墅放在海边江边、高楼放在镇中心，赚钱最多，也最好看。',
    '<b>农田</b>：点空农田选种子，成熟后收获得到货物 {goods}。作物从 2 分钟到 24 小时都有，按你下次回来的时间挑：在线时种几分钟的，午休种一小时左右的，上班前种半天的，睡前种过夜的，出门一两天就种茶叶。等级越高，每个时段解锁的作物收成越好。熟了以后至少能放 2 小时，长作物能放更久，放太久会枯萎。',
    '<b>农产建筑</b>：鸡舍、蜂场、温室、果园、蘑菇棚、鱼塘、牧场在「建造 · 农业」里，要施工。建好后不用播种，每隔一段时间自己产出货物 {goods}，头上冒出鸡蛋、蜂蜜、苹果这样的图标就点一下收。每座最多攒几批（点开能看到），攒满了头上的图标会挂个「满」字，就停下等你来收，不会坏。比农田省心，同样大的地产得少一些，适合没空常来照看的时候。',
    '<b>商店</b>：用货物 {goods} 进货，卖完收钱 {coin}。小镇人口越多，卖得越快。商店也要挨着马路或连到马路的人行道。',
    '<b>商店升星</b>：同一家店累计卖完 8 次升 2 星（收入 +15%，挂上彩灯和金边招牌），24 次升 3 星（收入 +30%，再挂彩旗、铺红毯）。所以老店别轻易拆。',
    '<b>装饰</b>：小树、花坛、喷泉等能让周围 2 格内的住宅和商店多赚钱，最多 +60%。钟楼、摩天轮这样的地标能让全镇都多赚钱。',
    '<b>节日装饰</b>：建造里的「节日」页有新春、七夕·情人节、端午、中秋、万圣节、圣诞六套，一年四季都能买；节日前后当季 8 折，人机好友还会送当季的小装饰。',
    '<b>节日活动</b>（3 级开放）：节日前后有一场节日活动，平时每个月有「小镇集市」，点右边的「活动」按钮。收房租、商店收钱、收获、运货、帮好友时会捡到活动币（每天前 25 个掉得快，集市是 15 个）；做活动任务拿活动币和小奖励，在「兑换」里换节日装饰和只有这场活动才有的大奖。活动结束时，剩下的活动币按 1 个 10 金币换成金币。',
    '<b>体力</b> {bolt}：每分钟恢复 1 点，升级时回满；体力满了不会再涨，记得常用掉。去好友家帮忙也能拿到体力。',
    '<b>升级</b>：收钱、收菜、施工都会加经验，升级会解锁新的建筑和作物，最高 30 级。',
    '<b>收租车</b>：5 级起，点底部「收租车」，地图上出现一个 8×8 的方框。点地图把它挪到房子多的地方，再点一下同一个地方或者点「出发」，小车就沿着马路开一圈，把方框里能收的房租、店钱、成熟的庄稼和农产一次收齐，卖完的店顺手补上货。规矩和自己点一样：没连到马路的收不了，好友留的帮忙照样多收 20%，收藏品照样会掉。每收 5 座花 1 点体力 {bolt}，每天能用 3 次，12 级 4 次，20 级 5 次。',
  ]},
  {k:'grow', name:'人口与扩地', items:[
    '<b>人口上限</b>：住宅带来的人口不能超过上限。公园、诊所、学校、医院这些公共设施能提高上限，盖不了房子时先盖它们。',
    '<b>星级</b>：人口 120、350、800、1600 分别是 2 到 5 星。',
    '<b>街上的行人</b>：路修得越多、人口越多，路边散步、遛狗、打伞、放学回家的居民就越多，过马路走斑马线。铺了人行道，居民更爱走人行道。小偷和病人也混在行人里，留意头顶冒图标的人。',
    '<b>服务覆盖</b>：派出所、消防站、诊所和医院、学校和图书馆会覆盖周围一片区域，点开它们能看到蓝色范围框。住宅和商店每多一种服务覆盖，收入 +5%，所以要把它们摆在楼群中间。',
    '<b>扩地</b>：点「扩地」，发光的地块就是能买的，人口和金币都够了就能买下。地图是固定的：靠山那边留了一大片空地，江对岸要先修好大桥。',
    '<b>换更好的楼</b>：地不够用时，可以拆掉旧房子（返还一半价钱），在原地盖更高级的楼。3×3 的大楼收益和人口都更高。',
  ]},
  {k:'friends', name:'好友', items:[
    '<b>人机好友</b>：好友列表里标着「人机」的是小镇老居民，每天都会送礼物，也常来帮忙。',
    '<b>去帮忙</b>：在「好友」里点「拜访」，点对方小镇里冒爱心的地方帮忙，每人每天 5 次，能拿到金币、经验和体力。你帮的忙会留在那座建筑上，等主人来用。',
    '<b>好友帮忙</b>：好友帮过忙的建筑上会站着他的小头像（带一颗爱心），每座建筑存一份。点这座建筑时自动用上：能收租、收钱、收获时多收 20%；还在施工就免费施工一次，不花体力；庄稼枯萎了能救回来，照常收获。还用不上的会一直等着。',
    '<b>谁需要帮忙</b>：好友列表里会标出谁家的地熟了、地枯萎了（头像上有红色感叹号）、店里的钱没收。真实朋友要拜访过一次才知道；没拜访过的，会显示他多久没上线了。',
    '<b>礼物</b>：在「礼物」里收下礼物，7 天内不收会过期。',
    '<b>真实朋友</b>（开启联机时）：在「好友」里把好友码发给朋友，对方输入后就是好友了，可以互相拜访、帮忙、每天送一份礼物。到「设置」里绑定邮箱，换手机也能找回小镇。',
  ]},
  {k:'collect', name:'收藏', items:[
    '<b>捡收藏品</b>：收房租、商店收钱、收获作物和农产、火车和货船运货回来、去好友家帮忙时，有机会捡到收藏品，头上会飘出它的样子。',
    '<b>五套收藏</b>：田园、美食、家居、海洋、星空，每套 5 件。缺的那几件更容易捡到。点底部「收藏」能看到收集进度。',
    '<b>兑换稀有建筑</b>：集齐一套就能兑换一座稀有建筑：风车磨坊、糖果屋、树屋、人鱼喷泉、童话城堡。它们买不到，只能这样换；装饰加成比普通装饰高很多。',
    '<b>重复的收藏品</b>：多出来的会留着，下次集齐还能再换一座。',
    '<b>徽章册</b>：「收藏」的第二页是徽章册，按建设、经营、农场、交通运输、治安医疗、好友、收藏抽奖、小镇荣誉分组，三十多枚徽章。铺路、收租、抓小偷、帮好友……做到了就自动点亮，很多徽章还分铜、银、金三档。',
    '<b>徽章点</b>：点亮的徽章点「领取」就能拿到徽章点，底部「收藏」按钮上的数字就是还没领的徽章。徽章点只能在徽章册的「兑换」里花：小晴雕像、花钟、领奖台、奖杯喷泉这几件限定装饰，还有挂在镇长名片上的称号。',
    '<b>探险收藏</b>：探险营地去的五个地区各有一套 5 件的收藏，只有探险队带得回来。前三件常见，第四件稀有，第五件是珍品。集齐一套，在营地或「收藏」里换一座那个地区才有的稀有建筑：冰晶宫、雨林瀑布、月泉楼、海盗船屋、古城日晷。',
  ]},
  {k:'facility', name:'设施与事件', items:[
    '<b>修复设施</b>：地图上有几处旧设施。买下它所在的那块地、等级够了，它头上会冒出绿色「+」，点它花钱修复。',
    '<b>火车站</b>（西边铁路旁）：派火车把多余的货卖成金币，缺货时花钱买货。可以多买几列火车同时跑。',
    '<b>码头</b>（南边海湾）：先买下海湾那块地，8 级后集齐 5 种建材（钢板、缆绳、安全帽、集装箱、航海图）就能重建。建材在好友的礼物里会寄来，每天也能免费领 1 件，急用就花金币买。',
    '<b>货船和货单</b>：码头建好后买货船，挑一张货单出海，一次运回大批货物；航程越长运得越多。每座码头停 3 艘船，船多了就扩建二号、三号码头。回港后要在 2 倍航程内卸货，不然货会被海浪卷走。',
    '<b>海上油井</b>：接采油订单，原油直接当货物用，不花钱也不会坏，还能升级多出油。',
    '<b>跨江大桥</b>：修好后才能买江对岸的地。',
    '<b>小偷</b>：玩的时候，路上偶尔会混进一个小偷，头顶有面罩图标和等级，外圈是剩下的时间。在他得手之前点他就能抓住领赏；没抓到，他会溜进附近的房子或商店偷走金币。小偷跑到屏幕外时，屏幕边上会有红色提示，点它就能找到他。离线时不会来小偷。',
    '<b>小偷的等级</b>：1 级扒手（灰帽衫）点一下就能抓；2 级窃贼（条纹衫、扛麻袋）和 3 级大盗（礼帽、披风）要镇上有同级或更高级的派出所才抓得住。k 级的小偷只敢去偷没有 k 级以上派出所覆盖的建筑，所以派出所升级后，它周围更安全。',
    '<b>病人</b>：建了诊所或医院后，路上会出现头顶红十字的病人，点他送去救治，有奖励。1 级感冒（戴口罩）、2 级发烧（头顶冰袋）、3 级骨折（拄拐杖）。k 级的病人要有 k 级以上的诊所或医院才能治；每天能救治的人数等于所有诊所和医院的病床数。',
    '<b>升级派出所和医院</b>：点开派出所、诊所或医院，按「升级」付金币，再像盖房子一样点它施工几次（施工时照常工作）。升级后楼更高、更气派，门口的牌子显示等级；覆盖范围变大、病床变多，人口上限也会提高。派出所和医院最高 3 级，诊所最高 2 级。',
    '<b>抓贼大作战</b>：点开派出所，按「抓贼大作战」玩一局 50 秒的小游戏。街上走着小偷和路人，点一下或用手指划过小偷就能打中他：扒手 1 下、窃贼 2 下、大盗 3 下才抓得住，连着抓分数更高；拍到路人要扣 5 秒。最后 15 秒，大盗头子「黑斗篷」会出来，要连拍 12 下。每天前 3000 分换成金币和经验，攒满 3000 分再送 1 张抽奖券；领满以后照样能玩，看能不能刷新最高分。',
    '<b>探险营地</b>（11 级，「建造 · 公共」）：点营地挑一个地区和行程，派探险队出发：1 小时的短途花 8 点体力，4 小时和 8 小时的花金币和货物当路费。回来时带着金币、体力、建材、抽奖券，还有那个地区的收藏品。队伍在外面时，营地上空着的车位插着一面小旗；回来了营地头上冒出指南针，点营地收下，不收也不会坏。',
    '<b>走得越久越好</b>：8 小时的远征带回的补给最多，稀有和珍品收藏也最容易出，适合睡前或上班前派出去。在同一个地区累计探险满 24 小时还没带回新收藏，那一趟一定带回还缺的、最稀有的那一件。',
    '<b>升级营地</b>：2 级多一支探险队，开放沙漠绿洲和海岛；3 级开放古城，每趟多带回一份补给。升级要金币和建材，建材探险队会带回来，好友也会寄，急用可以在营地里花金币买。',
  ]},
  {k:'lucky', name:'抽奖', items:[
    '<b>幸运花树</b>：镇上那棵粉色的大花树一年四季都在。每天能免费抽 1 次，奖品有金币、体力、货物、经验、抽奖券、收藏品、节日装饰（过了节也能抽到），还有只有花树才有的稀有建筑。花树头上冒出粉色花朵，就是今天的免费次数还在。',
    '<b>抽奖券</b>：每日转盘、签到日历、升级、好友礼物都会送抽奖券。没有券也可以花金币抽，等级越高越贵。连续 30 次没抽到稀有建筑，下一次一定出。',
    '<b>每日转盘</b>：每天第一次进游戏会弹出「每日」窗口，免费转一次转盘，右下角的「每日」按钮也能打开。连续每天都来转，第 3 天多送 1 张抽奖券，第 7 天多送 3 张和一袋金币。断一天就从第 1 天重新算。',
    '<b>签到日历</b>：「每日」窗口的「签到」页是这个月的日历。转一次转盘就算今天签到，不想转也可以点「签到」。这个月累计签满 3、7、14、21、28 天各有一份奖励：抽奖券、金币、抽奖券、收藏品，签满 28 天送一座<b>满月门</b>，只有签到才拿得到，门后的花每个月都不一样。下个月从 0 天重新算。',
    '<b>补签卡</b>：漏签了也不要紧。去好友家帮忙每 20 次得 1 张补签卡，幸运花树抽奖时偶尔也会掉一张，最多攒 5 张。在日历上点漏签的那天（灰色的格子），用一张补上。只能补这个月今天以前的日子。',
    '<b>花树可以搬</b>：花树不能拆，但可以用「移动」挪到喜欢的地方。',
  ]},
  {k:'tips', name:'小技巧', items:[
    '<b>每次上线的顺序</b>：收房租和商店的钱 → 收菜和农产 → 给商店进货 → 种上下次回来正好成熟的作物 → 把体力用来施工或清理荒地。',
    '<b>马路</b>：住宅和商店只要有一边挨着马路就行。铺成一排一排的路，中间夹 2～3 格放房子，最省地。离马路远的房子，铺一条人行道连到马路上也行，人行道更便宜，也没有车。',
    '<b>货物不够</b>：多开几块农田，或者修好码头和油井；货物太多，就去火车站卖掉。',
    '<b>存档</b>：进度自动存在这台设备的浏览器里，联机时也会同步到云端，「设置」里能看到上次同步的时间。两台设备上的小镇对不上时，游戏会问你用哪一座，没选的那座留作备份，在「设置」里能换回来。不联机时，在「设置」里复制存档码，到新设备上粘贴读取。',
    '<b>装到桌面</b>：在「设置」里点「安装晴天小镇」（iPhone 用 Safari 的「添加到主屏幕」），以后像 App 一样打开，没网也能玩。',
  ]},
];

// 固定设施修好以后：可以买几列火车/几艘船、跑哪些车次和航线、油井订单和升级价格
const TRAIN_BUY = [{lv:6,coins:0},{lv:9,coins:5000},{lv:12,coins:12000}];
// 码头：每座停 DOCK_SHIPS 艘船。DOCK_BUY 是第 1、2、3 座码头（第 1 座随码头建成），SHIP_BUY 是第 1～9 艘船的价格。
// ROUTES 是货单：开往哪里、运什么、航程 t 秒、运费 cost、运回多少货物；写了 lv 的要到那个等级才能接。
const DOCK_SHIPS = 3;
const DOCK_BUY = [{lv:8,coins:0},{lv:12,coins:12000},{lv:16,coins:30000}];
const SHIP_BUY = [{lv:8,coins:0},{lv:10,coins:5000},{lv:11,coins:8000},{lv:12,coins:11000},{lv:14,coins:16000},{lv:15,coins:20000},{lv:16,coins:26000},{lv:18,coins:32000},{lv:20,coins:40000}];
const ROUTES = {
  near:{name:'邻岛',cargo:'水果',t:1800,cost:150,goods:90},
  tea:{name:'茶山港',cargo:'茶叶',t:3600,cost:260,goods:170},
  mid:{name:'港湾城',cargo:'瓷器',t:7200,cost:500,goods:360},
  spice:{name:'香料群岛',cargo:'香料',t:14400,cost:900,goods:700,lv:10},
  far:{name:'大陆',cargo:'机器',t:28800,cost:1600,goods:1300},
  gem:{name:'宝石海岸',cargo:'宝石',t:64800,cost:3200,goods:2800,lv:14},
};
// 建材：重建码头要用。好友每天的礼物里会寄来，每天能免费领 1 件，也可以按 coins 的价格买。
const MATERIALS = {steel:{name:'钢板',coins:300}, rope:{name:'缆绳',coins:240}, helmet:{name:'安全帽',coins:240}, container:{name:'集装箱',coins:360}, chart:{name:'航海图',coins:300}};
const TRADES = {s1:{sell:100,coins:220,t:900}, s2:{sell:400,coins:950,t:1800}, b1:{buy:80,cost:260,t:900}, b2:{buy:300,cost:900,t:1800}, b3:{buy:1000,cost:2800,t:3600}};
const OIL_JOBS = {j4:{t:14400,goods:500}, j8:{t:28800,goods:900}, j16:{t:57600,goods:1600}};
const OIL_UP = [null, null, {lv:17,coins:15000}, {lv:20,coins:35000}, {lv:24,coins:80000}];   // cost to reach level 2..4

// 商店升星：同一家店累计卖完 sales 次升一星，收入多 bonus%。升星后门面会换：2 星挂彩灯、金边招牌，3 星再挂彩旗、铺红毯。
const SHOP_STARS = [{sales:0,bonus:0}, {sales:8,bonus:15}, {sales:24,bonus:30}];

// 小偷和病人：玩的时候会出现在路上的行人里，等级越高越难对付，奖励也越多。
//   name 名字；from 小镇几级起出现；w 出现的权重；t 限时（秒）；mul 奖励（和小偷偷走的金币）倍数；xp 经验；sp 走路速度（格/秒）
// 小偷：k 级的小偷只会去偷没有 k 级以上派出所覆盖的建筑；1 级扒手点一下就能抓，2 级以上要镇上有同级或更高级的派出所。
// 病人：k 级的病人要有 k 级以上的诊所或医院，并且当天还有空病床，才能送去救治。
const CASES = {
  thief:[
    {name:'扒手', from:5, w:5, t:40, mul:1, xp:6, sp:0.55},
    {name:'窃贼', from:8, w:3, t:36, mul:3, xp:15, sp:0.6},
    {name:'大盗', from:14, w:2, t:32, mul:7, xp:40, sp:0.68},
  ],
  patient:[
    {name:'感冒', from:1, w:5, t:180, mul:1, xp:5, sp:0.3},
    {name:'发烧', from:7, w:3, t:150, mul:3, xp:12, sp:0.22},
    {name:'骨折', from:14, w:2, t:120, mul:7, xp:30, sp:0.14},
  ],
};

// 收租车：在地图上放一个 size×size 的方框，小车把方框里能收的一次收齐：住宅的房租、卖完的商店（收完顺手补货）、
// 成熟的庄稼、农产建筑攒的货。规矩和自己点一样（要连到马路、好友的帮忙照样用上、收藏品照样掉）。
//   lv 几级起能用；size 方框边长（格）；uses 每天能用几次：[从几级起, 次数]；per 每收几座花 1 点体力（不满 per 座也算 1 点）
const CART = {lv:5, size:8, uses:[[5,3],[12,4],[20,5]], per:5};

// 抓贼大作战：派出所里的小游戏。一局 time 秒；点或划过小偷打中他，打满 hp 下抓住得 pts 分；拍到路人扣 miss 秒。
// 剩 boss 秒时大盗头子出来（hp 下、pts 分）。sp 是走路速度（每秒走屏幕宽度的几分之几）。
// 每天前 daily 分有奖励：每分 coins(等级) 金币、每 xp 分 1 点经验；当天的奖励分攒满时再送 ticket 张抽奖券。领满以后照样能玩。
const CATCH = {time:50, miss:5, boss:15, daily:3000, ticket:1, coins:lv=>0.6+lv*0.06, xp:20,
  thief:[{name:'扒手', hp:1, pts:10, sp:0.15}, {name:'窃贼', hp:2, pts:25, sp:0.19}, {name:'大盗', hp:3, pts:50, sp:0.23}],
  bossName:'黑斗篷', bossHp:12, bossPts:300, pedSp:0.11};

// 收藏：做 from 这件事时有 p 的机会捡到一件收藏品（缺的那几件更容易出），集齐 5 件可以兑换一座稀有建筑 reward。harvest 也包括从农产建筑收农产。
// 每套每天最多掉 daily 件（默认 2），所以集齐一套大约要四五天。稀有建筑买不到，只能这样换；可以重复兑换。from：rent 收租、shop 商店收钱、harvest 收获、trade 火车/货船运货回来、help 帮好友。
const COLLECTIONS = {
  farm:{name:'田园收藏', hint:'收获作物和农产时', from:'harvest', p:0.08, reward:'mill', coins:1000,
    items:{strawhat:'草帽', wateringcan:'洒水壶', seedbag:'种子袋', trowel:'小铲子', scarecrow:'稻草人'}},
  food:{name:'美食收藏', hint:'商店收钱时', from:'shop', p:0.07, reward:'candyhouse', coins:1500,
    items:{chefhat:'厨师帽', whisk:'打蛋器', rollingpin:'擀面杖', recipe:'菜谱', goldspoon:'金汤勺'}},
  home:{name:'家居收藏', hint:'收房租时', from:'rent', p:0.04, reward:'treehouse', coins:1500,
    items:{key:'钥匙', doorbell:'门铃', desklamp:'台灯', frame:'相框', vase:'花瓶'}},
  sea:{name:'海洋收藏', hint:'火车、货船运货回来时', from:'trade', p:0.35, reward:'mermaid', coins:3000,
    items:{starfish:'海星', shell:'贝壳', conch:'海螺', pearl:'珍珠', anchor:'船锚'}},
  star:{name:'星空收藏', hint:'去好友家帮忙时', from:'help', p:0.12, reward:'castle', coins:5000,
    items:{telescope:'望远镜', starmap:'星图', meteor:'流星', moonlamp:'月亮灯', rocket:'小火箭'}},
  // 探险收藏（from:'explore'）：只有探险队带得回来，键就是 EXPEDITION.regions 里的地区。不写 p，掉落规则见 EXPEDITION：
  // 前三件常见，第四件稀有，第五件珍品。营地建好以前，「收藏」面板里不列出这几套。
  snow:{name:'雪山收藏', hint:'探险雪山时', from:'explore', reward:'icepalace', coins:3000,
    items:{knithat:'毛线帽', iceaxe:'冰镐', edelweiss:'雪绒花', icecrystal:'冰晶', snowlotus:'雪莲'}},
  jungle:{name:'雨林收藏', hint:'探险雨林时', from:'explore', reward:'cascade', coins:3500,
    items:{butterfly:'蓝闪蝶', feather:'犀鸟羽毛', cocoa:'可可果', treefrog:'树蛙', orchid:'金兰花'}},
  desert:{name:'绿洲收藏', hint:'探险沙漠绿洲时', from:'explore', reward:'moonspring', coins:4000,
    items:{camelbell:'驼铃', hourglass:'沙漏', cactusflower:'仙人掌花', desertrose:'沙漠玫瑰', oillamp:'古油灯'}},
  isle:{name:'海岛收藏', hint:'探险海岛时', from:'explore', reward:'pirateship', coins:5000,
    items:{coconut:'椰子', bottle:'漂流瓶', treasuremap:'藏宝图', parrot:'鹦鹉', goldcompass:'金罗盘'}},
  ruins:{name:'古城收藏', hint:'探险古城时', from:'explore', reward:'sundial', coins:6000,
    items:{claypot:'陶罐', bamboo:'竹简', oldcoin:'古钱币', bronzemask:'青铜面具', jadedisc:'玉璧'}},
};

// 探险：探险营地（TYPES.camp）派探险队去一个地区，过 1、4 或 8 小时回来，带回补给和这个地区的收藏品（COLLECTIONS 里键相同的那套）。
//   regions：lv 小镇几级开放，camp 营地几级开放，col 地区的颜色（营地上的小旗、面板），desc 一句介绍。
//   trips：t 秒；路费 energy 体力、coins 金币、goods 货物；rolls 带回几份补给；find 带回几件收藏（0.8 = 80% 一件，1.2 = 一件再加 20% 一件）；
//          odds 一件收藏是第四件（稀有）和第五件（珍品）的权重，前三件各 common；还缺的那几件权重乘 3（和别的收藏一样）；xp 收下时的经验。
//   supplies：每份补给是其中一样（w 权重）。mat 是码头或营地升级还缺的建材，都不缺了就换成等价的金币。n 可以是按等级算的函数。
//   pity：在同一个地区累计探险满这么多小时还没带回新收藏，那一趟一定带回还缺的、最稀有的一件（一直派 8 小时远征的话，一套最多 15 趟就能集齐）。
//   camp：营地每一级。第 1 项是刚建好的 1 级；之后每项是升到这一级的要求（lv 小镇等级、coins、mats 建材、steps 施工次数、xp）和
//         这一级的 teams 探险队数、extra 每趟多带回几份补给。
const EXPEDITION = {
  regions:{
    snow:{name:'雪山', lv:11, camp:1, col:'#5F9FD6', desc:'镇子背后的雪峰：冰川、高山草甸和雪地里的花'},
    jungle:{name:'雨林', lv:12, camp:1, col:'#3E9B4F', desc:'大河上游的雨林：瀑布、藤桥和五颜六色的鸟'},
    desert:{name:'沙漠绿洲', lv:14, camp:2, col:'#E09A3A', desc:'穿过沙丘，找到月牙形的泉水和驼队的老驿站'},
    isle:{name:'海岛', lv:16, camp:2, col:'#2BA3C4', desc:'坐船去远海的小岛：椰林、礁石和一艘搁浅的旧船'},
    ruins:{name:'古城', lv:18, camp:3, col:'#A8784E', desc:'荒原深处的古城遗址：石阶、城门和一座古老的日晷'},
  },
  trips:{
    h1:{name:'短途勘察', t:3600, energy:8, rolls:1, find:0.3, odds:[2,1], xp:6},
    h4:{name:'野外考察', t:14400, coins:600, goods:120, rolls:3, find:0.8, odds:[5,2], xp:20},
    h8:{name:'远征', t:28800, coins:1200, goods:240, rolls:6, find:1.2, odds:[8,5], xp:45},
  },
  supplies:[{k:'coins', n:lv=>60+lv*15, w:33}, {k:'energy', n:5, w:32}, {k:'mat', n:1, w:30}, {k:'ticket', n:1, w:5}],
  common:10, pity:24,
  camp:[{teams:1},
    {lv:14, coins:20000, mats:{rope:4, helmet:4}, steps:4, xp:150, teams:2},
    {lv:18, coins:45000, mats:{steel:5, container:5, chart:5}, steps:5, xp:300, teams:2, extra:1}],
};

// 徽章册（「收藏」的第二页）。每枚徽章：k 键（也是 index.html 里 BADGE_ICONS 的图标名），g 分组（BADGE_GROUPS），name 名字，
// d 说明（{n} 换成下一档的目标），at 各档的目标（写 3 个就是铜、银、金三档，写 1 个就是一枚），pts 各档给的徽章点，
// v(g) 返回现在的进度（只增不减的累计数，或者「同时有多少」这样的当前数；一档达到了就一直算数）。
// g 能看的东西：g.S 存档；g.built(T=>...) 累计建成过几座（按 S.stats.built）；g.count(T=>...) 现在镇上建好的有几座；
// g.pop() 人口；g.stars() 星级；g.kinds() 盖过几种不同的建筑；g.open() 修好了几座固定设施；g.helpsToday() 今天帮了好友几次；
// g.recent(时间戳列表, 毫秒) 其中最近这段时间里的有几个；g.rares() 拥有几种稀有建筑（镇上加仓库，不算徽章册和节日活动兑换的）。
// 只往后加或改数值；改了 k 老存档里这枚徽章的进度会丢。徽章点领了就是玩家的，以后改 pts 不会追回。
const BADGE_GROUPS = {
  build:{name:'建设', col:'#E8733A'}, biz:{name:'经营', col:'#E0A21F'}, farm:{name:'农场', col:'#4C9E44'}, trans:{name:'交通运输', col:'#3F7FA8'},
  safe:{name:'治安医疗', col:'#C9473A'}, friend:{name:'好友', col:'#E8679B'}, luck:{name:'收藏抽奖', col:'#7A4FC2'}, honor:{name:'小镇荣誉', col:'#1F8A84'},
};
const BADGES = [
  {k:'road', g:'build', name:'筑路工', d:'累计铺 {n} 格道路', at:[30,150,400], pts:[5,10,20], v:g=>g.S.stats.roads},
  {k:'house', g:'build', name:'安居乐业', d:'盖好 {n} 座住宅', at:[5,20,50], pts:[5,10,20], v:g=>g.built(T=>T.cat==='house')},
  {k:'tall', g:'build', name:'大宅高楼', d:'盖好 {n} 座 3×3 的住宅', at:[1,4,10], pts:[5,10,20], v:g=>g.built(T=>T.cat==='house'&&T.w===3)},
  {k:'green', g:'build', name:'绿意小镇', d:'镇上同时摆着 {n} 件装饰', at:[10,40,100], pts:[5,10,20], v:g=>g.count(T=>T.cat==='decor')},
  {k:'landmark', g:'build', name:'城市名片', d:'建成 {n} 座地标', at:[1,4,8], pts:[10,20,30], v:g=>g.count(T=>T.cat==='landmark')},
  {k:'expand', g:'build', name:'开疆拓土', d:'扩地 {n} 次', at:[1,5,12], pts:[5,10,20], v:g=>g.S.stats.expand},
  {k:'rent', g:'biz', name:'包租公', d:'收房租 {n} 次', at:[50,500,3000], pts:[5,10,20], v:g=>g.S.stats.rent},
  {k:'sales', g:'biz', name:'生意兴隆', d:'商店收钱 {n} 次', at:[30,300,2000], pts:[5,10,20], v:g=>g.S.stats.shop},
  {k:'shops', g:'biz', name:'商业街', d:'盖好 {n} 家商店', at:[3,12,30], pts:[5,10,20], v:g=>g.built(T=>T.cat==='shop')},
  {k:'star2', g:'biz', name:'金字招牌', d:'{n} 家商店升到 2 星', at:[1,5,15], pts:[5,10,20], v:g=>g.S.stats.star2},
  {k:'star3', g:'biz', name:'百年老店', d:'{n} 家商店升到 3 星', at:[1,4,10], pts:[10,15,25], v:g=>g.S.stats.star3},
  {k:'rich', g:'biz', name:'小富翁', d:'手上同时有 {n} 金币', at:[10000,100000,1000000], pts:[5,10,20], v:g=>g.S.coins},
  {k:'harvest', g:'farm', name:'大丰收', d:'收获 {n} 次作物', at:[20,300,2000], pts:[5,10,20], v:g=>g.S.stats.harvest},
  {k:'fields', g:'farm', name:'良田万顷', d:'开垦 {n} 块农田', at:[4,12,30], pts:[5,10,20], v:g=>g.built(T=>T.cat==='farm')},
  {k:'clear', g:'farm', name:'开荒能手', d:'清理 {n} 处野树和石头', at:[10,50,120], pts:[5,10,15], v:g=>g.S.stats.clear},
  {k:'barn', g:'farm', name:'满仓', d:'仓里同时有 {n} 货物', at:[300,2000,8000], pts:[5,10,20], v:g=>g.S.goods},
  {k:'train', g:'trans', name:'汽笛声声', d:'火车跑完 {n} 趟买卖', at:[1,30,150], pts:[5,10,20], v:g=>g.S.stats.train},
  {k:'ship', g:'trans', name:'扬帆起航', d:'派货船出海 {n} 次', at:[1,30,150], pts:[5,10,20], v:g=>g.S.stats.ship},
  {k:'voyage', g:'trans', name:'远洋船长', d:'货船累计航行 {n} 小时', at:[10,100,500], pts:[5,10,20], v:g=>Math.floor((g.S.stats.shipMin||0)/60)},
  {k:'oil', g:'trans', name:'石油大亨', d:'完成 {n} 张采油订单', at:[1,10,50], pts:[10,15,25], v:g=>g.S.stats.oil},
  {k:'allfix', g:'trans', name:'四通八达', d:'修好火车站、码头、海上油井和跨江大桥', at:[4], pts:[30], v:g=>g.open()},
  {k:'thief', g:'safe', name:'神探', d:'抓住 {n} 个小偷', at:[5,30,120], pts:[5,10,20], v:g=>g.S.stats.thief},
  {k:'blitz', g:'safe', name:'雷霆行动', d:'5 天之内抓住 {n} 个小偷', at:[25], pts:[30], v:g=>g.recent(g.S.stats.thiefT, 5*86400000)},
  {k:'bigcatch', g:'safe', name:'擒贼擒王', d:'抓住 {n} 级的小偷（1 扒手 · 2 窃贼 · 3 大盗）', at:[1,2,3], pts:[5,10,20], v:g=>g.S.stats.thiefMax},
  {k:'heal', g:'safe', name:'白衣天使', d:'救治 {n} 位病人', at:[5,30,120], pts:[5,10,20], v:g=>g.S.stats.heal},
  {k:'cure', g:'safe', name:'妙手回春', d:'治好 {n} 级的病人（1 感冒 · 2 发烧 · 3 骨折）', at:[1,2,3], pts:[5,10,20], v:g=>g.S.stats.healMax},
  {k:'upgrade', g:'safe', name:'升级改造', d:'升级 {n} 次派出所、诊所或医院', at:[1,4,8], pts:[5,10,20], v:g=>g.S.stats.facUp},
  {k:'help', g:'friend', name:'热心肠', d:'去好友家帮忙 {n} 次', at:[10,150,800], pts:[5,10,20], v:g=>g.S.stats.help},
  {k:'gift', g:'friend', name:'礼尚往来', d:'收下 {n} 份礼物', at:[10,100,400], pts:[5,10,20], v:g=>g.S.stats.gift},
  {k:'busy', g:'friend', name:'好帮手', d:'一天之内帮好友 {n} 次', at:[10,20,30], pts:[5,10,20], v:g=>g.helpsToday()},
  {k:'col', g:'luck', name:'收藏家', d:'集齐并兑换 {n} 套收藏', at:[1,5,15], pts:[10,15,25], v:g=>g.S.stats.col},
  {k:'lucky', g:'luck', name:'好运连连', d:'在幸运花树抽奖 {n} 次', at:[5,50,200], pts:[5,10,20], v:g=>g.S.stats.lucky},
  {k:'wheel', g:'luck', name:'天天转', d:'转每日转盘 {n} 次', at:[7,30,100], pts:[5,10,20], v:g=>g.S.stats.wheel},
  {k:'rare', g:'luck', name:'稀世珍藏', d:'拥有 {n} 种稀有建筑', at:[1,3,7], pts:[10,15,25], v:g=>g.rares()},
  {k:'level', g:'honor', name:'步步高升', d:'升到 {n} 级', at:[10,20,30], pts:[10,20,30], v:g=>g.S.level},
  {k:'stars', g:'honor', name:'星级小镇', d:'小镇达到 {n} 星', at:[3,4,5], pts:[10,15,25], v:g=>g.stars()},
  {k:'variety', g:'honor', name:'建筑百科', d:'盖过 {n} 种不同的建筑', at:[20,50,100], pts:[5,10,20], v:g=>g.kinds()},
];
// 徽章点兑换：限定装饰（k 是 TYPES 里 badge:true 的装饰，p 是价格，可以重复换）和镇长称号（换一次一直有，戴在徽章册的镇长名片上）
const BADGE_SHOP = [{k:'sunbuddy', p:60}, {k:'medalclock', p:120}, {k:'podium', p:180}, {k:'trophyfount', p:260}];
const BADGE_TITLES = {warm:{name:'热心镇长', p:30}, star:{name:'明星镇长', p:100}, legend:{name:'传奇镇长', p:300}};

// 抽奖奖品。k：coins 金币、energy 体力、goods 货物、xp 经验、ticket 抽奖券、col 一件收藏品（缺的更容易出）、
// decor 一件装饰（放进仓库）、rare 一座稀有建筑（放进仓库，从 it 里挑）。n 可以是数字，也可以是按等级算的函数；w 是权重。
// 幸运花树：每天免费抽 free 次，之后每次花 1 张抽奖券或 coins(等级) 金币。连续 pity 次没出稀有建筑，下一次必出。
// 九宫格按顺时针排列 prizes（正好 8 格）。
const LUCKY = {
  free:1, pity:30, coins:lv=>150+lv*60,
  prizes:[
    {k:'coins', n:lv=>80+lv*30, w:26},
    {k:'energy', n:8, w:15},
    {k:'goods', n:lv=>20+lv*5, w:15},
    {k:'xp', n:lv=>12+lv*4, w:12},
    {k:'ticket', n:2, w:8},
    {k:'col', n:1, w:10},
    {k:'decor', n:1, w:11},
    {k:'rare', n:1, w:3, it:['blossomarch','wishwell']},
  ]};
// 每日转盘：每天免费转一次，8 格。连续每天来转，streak[第几天-1] 是额外奖励（7 天一轮）。
const WHEEL = {
  prizes:[
    {k:'coins', n:lv=>60+lv*20, w:20, col:'#FFE08A'},
    {k:'energy', n:10, w:16, col:'#CDEBC0'},
    {k:'ticket', n:1, w:14, col:'#FFD3E6'},
    {k:'goods', n:lv=>15+lv*4, w:16, col:'#F3D9B8'},
    {k:'xp', n:lv=>10+lv*3, w:12, col:'#CFE3F3'},
    {k:'coins', n:lv=>200+lv*60, w:8, col:'#FFC94D'},
    {k:'col', n:1, w:8, col:'#E2D4F5'},
    {k:'ticket', n:3, w:6, col:'#F9A9CB'},
  ],
  streak:[null, null, {k:'ticket', n:1}, null, null, null, {k:'ticket', n:3, coins:lv=>300+lv*60}],
  // 签到日历（和转盘在同一个「每日」窗口里）：转一次转盘，或者在「签到」页点一下，就算今天签到。
  // marks 是本月累计签到满 at 天的奖励，每月各领一次，下个月从 0 重新算；奖品写法和上面一样，k:'decor' 写了 it 就是那件装饰。
  // 补签卡：去好友家帮忙每 helps 次得 1 张，幸运花树每抽一次有 lucky 的机会多掉 1 张，最多攒 max 张。
  // 一张补签卡补上本月今天以前漏签的一天，不能补今天和以后的，也不能补别的月份。
  sign:{helps:20, lucky:0.06, max:5,
    marks:[
      {at:3, k:'ticket', n:1},
      {at:7, k:'coins', n:lv=>200+lv*40},
      {at:14, k:'ticket', n:2},
      {at:21, k:'col', n:1},
      {at:28, k:'decor', n:1, it:'moongate'},
    ]},
};

return {CAT, TYPES, CROPS, NEIGHBORS, QUESTS, GUIDE, TRAIN_BUY, SHIP_BUY, ROUTES, TRADES, OIL_JOBS, OIL_UP, SHOP_STARS, COLLECTIONS, BADGE_GROUPS, BADGES, BADGE_SHOP, BADGE_TITLES, LUCKY, WHEEL, DOCK_SHIPS, DOCK_BUY, MATERIALS, FESTIVALS, FEST_OFF, CASES, CART, CATCH, EVENTS, EXPEDITION};
})();
