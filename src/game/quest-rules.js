// Daily and weekly commissions. Progress is measured against counters snapshotted
// when a period starts, so the same period keeps its progress across reloads.
export const DAILY_QUESTS=[
  {id:'d_open',metric:'packs',target:6,goal:n=>`开启 ${n} 包`,reward:{pity:20}},
  {id:'d_market',metric:'market',target:2,goal:n=>`在市场领取 ${n} 包`,reward:{pack:'rare:1'}},
  {id:'d_ten',metric:'ten',target:1,goal:n=>`开启 ${n} 个 10 张的卡包`,reward:{pack:'rare:3'}},
  {id:'d_blue',metric:'blue',target:1,goal:n=>`开启 ${n} 个稀有类卡包`,reward:{pity:15}},
  {id:'d_share',metric:'share',target:1,goal:n=>`分享 ${n} 次卡片`,reward:{pack:'rare:1'}},
  {id:'d_gift',metric:'gift',target:1,goal:n=>`领取 ${n} 份礼物`,reward:{pity:15}},
  {id:'d_fav',metric:'fav',target:2,goal:n=>`收藏 ${n} 张卡`,reward:{pity:10}},
  {id:'d_cards',metric:'cards',target:8,goal:n=>`收集 ${n} 张卡`,reward:{pack:'rare:1'}},
];

export const WEEKLY_QUESTS=[
  {id:'w_open',metric:'packs',target:45,goal:n=>`开启 ${n} 包`,reward:{pity:80}},
  {id:'w_market',metric:'market',target:12,goal:n=>`在市场领取 ${n} 包`,reward:{pack:'rare:5'}},
  {id:'w_ten',metric:'ten',target:5,goal:n=>`开启 ${n} 个 10 张的卡包`,reward:{pack:'gold:3'}},
  {id:'w_gold',metric:'gold',target:2,goal:n=>`开启 ${n} 个黄金包`,reward:{pity:100}},
  {id:'w_blue',metric:'blue',target:8,goal:n=>`开启 ${n} 个稀有类卡包`,reward:{pack:'rare:5'}},
  {id:'w_share',metric:'share',target:4,goal:n=>`分享 ${n} 次卡片`,reward:{pity:70}},
  {id:'w_gift',metric:'gift',target:3,goal:n=>`领取 ${n} 份礼物`,reward:{pack:'rare:3'}},
  {id:'w_fav',metric:'fav',target:10,goal:n=>`收藏 ${n} 张卡`,reward:{pity:60}},
  {id:'w_cards',metric:'cards',target:60,goal:n=>`收集 ${n} 张卡`,reward:{pack:'rare:5'}},
];

export const ALL_QUESTS=[...DAILY_QUESTS,...WEEKLY_QUESTS];
export const QUEST_BY_ID=Object.fromEntries(ALL_QUESTS.map(quest=>[quest.id,quest]));

export const DAILY_BONUS={pack:'rare:5'};
export const WEEKLY_BONUS={pack:'gold:5',title:'weekly'};

export function dayStamp(date=new Date()){
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
// ISO week number, so a new set of weekly commissions starts on Monday.
export function weekStamp(date=new Date()){
  const day=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));
  const weekday=day.getUTCDay()||7;
  day.setUTCDate(day.getUTCDate()+4-weekday);
  const year=day.getUTCFullYear();
  const first=new Date(Date.UTC(year,0,1));
  const week=Math.ceil(((day-first)/86400000+1)/7);
  return `${year}-W${String(week).padStart(2,'0')}`;
}

function hash(text){
  let value=2166136261;
  for(const ch of text){value^=ch.codePointAt(0);value=Math.imul(value,16777619)>>>0;}
  return value;
}
function rngFrom(seed){
  let state=seed>>>0;
  return()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
}
// Three different commissions per period, chosen only from the period key.
export function pickQuests(pool,period,count=3){
  const rng=rngFrom(hash(period)),picked=pool.slice();
  for(let i=picked.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[picked[i],picked[j]]=[picked[j],picked[i]];}
  return picked.slice(0,count);
}
