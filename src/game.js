import { createPackRules, createFamousDraw } from './game/pack-rules.js';
import { createDomTranslator } from './i18n/dom.js';
import { createCollectionIndex, COLLECTION_ERA_STARTS } from './game/collection.js';
import { createSetDefinitions, createSetTracker } from './game/set-rules.js';
import { DAILY_QUESTS, WEEKLY_QUESTS, QUEST_BY_ID, DAILY_BONUS, WEEKLY_BONUS, dayStamp, weekStamp, pickQuests } from './game/quest-rules.js';
import { goalCopy } from './i18n/goals.js';
import { createGameAudio } from './game/audio.js';
import { createLevelWeights, LEVEL_CELLS, LEVEL_CHARGE, LEVEL_REFERENCE } from './game/level-rules.js';
import { CHIANG_ID, BUFFETT_ID, MUSK_ID } from './game/constants.js';
import { HISTORICAL_ROWS_ALL, RETIRED_HISTORICAL_IDS, HISTORICAL_FAME_ORDER_ALL, HISTORICAL_OCCUPATIONS, HISTORICAL_PROFILES, HISTORICAL_WISH_FIXES, HISTORICAL_WISH_REPLACEMENTS, HISTORICAL_EDITORIAL_TALENTS, historicalRow, hasHistoricalRow, cbdbTierCount, cbdbRowAt, wikiTierCount, wikiRowAt, hantOf, isHantName, cbdbProfileOf, wikiProfileOf } from './data/catalog.js';
import { NL_TOK, NL_HAN, NL_LOCAL, NL_EARLY, S2T, S2T_PHRASES, S2T_NAME } from './data/names.js';
import { BIRTH_ANCHORS, FAMOUS_MERIT_BY_NAME, ATTRIBUTE_QUANTILES, LONGEVITY_IDS, REGIONAL_RESERVES } from './data/generation.js';
import { createLanguageLoader } from './i18n/loader.js';
import { createSaveStorage } from './game/save-storage.js';
import { encodeArchive, decodeArchive, ARCHIVE_FORMAT, ARCHIVE_VERSION } from './game/archive-code.js';
import { isNativeApp, shareImageNative, shareTextFileNative, copyTextNative, impactNative } from './native/platform.js';

(async()=>{
const olderEngine=typeof Array.prototype.findLast!=='function'||typeof Object.hasOwn!=='function';
const owns=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const last=items=>items[items.length-1];
function lastIndexWhere(items,test){
  for(let i=items.length-1;i>=0;i--)if(test(items[i]))return i;
  return -1;
}
const lastWhere=(items,test)=>items?items[lastIndexWhere(items,test)]:undefined;
// Latin spellings of ordinary people's names, shown in every language except Chinese.




const NAME_LATIN=new Map();
const NL_COMBO=(()=>{
  const m=new Map(),sp=s=>s.split('/');
  const add=(A,B)=>{const [za,la]=A.map(sp),[zb,lb]=B.map(sp);za.forEach((a,i)=>zb.forEach((b,j)=>{if(a!==b&&!m.has(a+b))m.set(a+b,la[i]+lb[j]);}));};
  add(NL_EARLY[0],NL_EARLY[1]);add(NL_EARLY[2],NL_EARLY[3]);add(NL_EARLY[4],NL_EARLY[5]);
  return m;
})();
const nlCap=s=>s[0].toUpperCase()+s.slice(1);
function nlPinyin(s){
  let out='';
  for(const ch of s){const p=NL_HAN[ch];if(!p)return null;out+=(out&&/^[aeo]/.test(p)?"'":'')+p;}
  return out?nlCap(out):null;
}
function nlPart(part,key){
  const own=NL_TOK[key];
  if(own&&own[part])return own[part];
  if(NL_COMBO.has(part))return NL_COMBO.get(part);
  if(part==='本')return 'ibn';
  if(part==='宾特')return 'bint';
  if(part.endsWith('娃')){const base=own?.[part.slice(0,-1)+'夫'];if(base)return base+'a';}
  for(const k in NL_TOK)if(NL_TOK[k][part])return NL_TOK[k][part];
  return nlPinyin(part);
}
function nlFamily(s,key){
  let best='';
  for(const f of NAME_POOLS[key]?.[2]??[])if(f.length>best.length&&f.length<s.length&&s.startsWith(f))best=f;
  return best;
}
function latinName(zh,key,look=nlPart,join=' '){
  if(zh.includes('·')){
    const raw=zh.split('·'),own=NL_TOK[key]??{},parts=[];
    for(let i=0;i<raw.length;i++){
      const two=raw[i]+'·'+raw[i+1];
      const dual=i+1<raw.length&&own[two]?(look===nlPart?own[two]:look(two,key)??own[two]):null;if(dual){parts.push(dual);i++;}else parts.push(look(raw[i],key));
    }
    return parts.every(Boolean)?parts.join(join):null;
  }
  if(key.startsWith('china')){const f=nlFamily(zh,key)||zh[0],a=nlPinyin(f),b=nlPinyin(zh.slice(f.length));return a&&b?a+' '+b:nlPinyin(zh);}
  const f=nlFamily(zh,key);
  if(f){const a=look(f,key),b=look(zh.slice(f.length),key);if(a&&b)return a+join+b;}
  return look(zh,key);
}
const NAME_KEY=new Map();
function registerLatinName(zh,key){
  if(!NAME_LATIN.has(zh)){const latin=latinName(zh,key);if(latin){NAME_LATIN.set(zh,latin);NAME_KEY.set(zh,key);}}
  return zh;
}
// players see people from their own country in their own script: kanji in Japanese, Hangul in Korean, Cyrillic in Russian
const NAME_LOCAL_CACHE=new Map();
function localName(zh,lang){
  const key=NAME_KEY.get(zh);if(!key)return null;
  if(lang==='ja'&&/^(china|korea|japan)/.test(key)){const n=toHant(zh);return key==='japan'?n.replace(/阿(?!部)/g,'お').replace(/·/g,'・'):n;}
  const own=NL_LOCAL[lang]?.[key];if(!own)return null;
  const id=lang+'|'+zh;if(NAME_LOCAL_CACHE.has(id))return NAME_LOCAL_CACHE.get(id);
  const look=(part,k)=>own[part]??(part.endsWith('娃')&&own[part.slice(0,-1)+'夫']?own[part.slice(0,-1)+'夫']+'а':null);
  const out=latinName(zh,key,look,lang==='ko'?'':' ');
  NAME_LOCAL_CACHE.set(id,out);return out;
}

'use strict';
const TOTAL = 100_000_000_000;
const TOTAL_BIG = BigInt(TOTAL);
const number = n => n.toLocaleString('zh-CN');
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const tokens = value => value.split('/');
const randomFor = (id, salt = 0) => {
  const mix = seed => {
    let x = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return x ^ (x >>> 15);
  };
  const high = Math.floor(id / 4294967296);
  let a=mix((id|0)^salt), b=mix(high^salt^0x85ebca6b);
  let c=mix((id|0)^0x9e3779b9), d=mix(high^0x6d2b79f5);
  return () => {
    const value=(a+b+d)|0;
    d=(d+1)|0;
    a=b^(b>>>9);
    b=(c+(c<<3))|0;
    c=(((c<<21)|(c>>>11))+value)|0;
    return (value>>>0)/4294967296;
  };
};
const HISTORICAL_BONUS=99;
const PRESENT_MONTH=2026*12+10;
const HISTORICAL_CATEGORIES=['科学家','哲学家','国家或政府首脑','将领','大臣','宗教人物','其他历史名人'];
// Historical people keep their original row order: the living are included too,
// so a few modern figures can still be drawn at their current age.


const supportedPersonId=id=>id===BUFFETT_ID||id===MUSK_ID||(id>=1&&id<=TOTAL)||historicalById.has(id);
const HISTORICAL_ROWS=HISTORICAL_ROWS_ALL.slice();
const HISTORICAL_FAME_ORDER=HISTORICAL_FAME_ORDER_ALL.filter(id=>HISTORICAL_ROWS.some(row=>row[0]===id));
HISTORICAL_FAME_ORDER.push(CHIANG_ID);
// The binary keeps CBDB rows lazy. This adapter preserves the old
// get()/has() call sites without materialising 12k rows at startup.
const historicalById={has:hasHistoricalRow,get:historicalRow};
const retiredHistoricalIds=new Set(RETIRED_HISTORICAL_IDS);
const DRAW_WEIGHT=TOTAL+HISTORICAL_BONUS*HISTORICAL_ROWS.length;
function idForTicket(ticket){
  if(ticket<TOTAL)return ticket+1;
  return HISTORICAL_ROWS[Math.floor((ticket-TOTAL)/HISTORICAL_BONUS)][0];
}
function drawId(){
  const sample = new Uint32Array(2);
  const space = 2 ** 53;
  const limit = space - space % DRAW_WEIGHT;
  let id;
  do {
    let raw;
    do {
      crypto.getRandomValues(sample);
      raw = (sample[0] & 0x1fffff) * 4294967296 + sample[1];
    } while(raw >= limit);
    id=idForTicket(raw % DRAW_WEIGHT);
  } while(retiredHistoricalIds.has(id));
  return id;
}
const pick = (items, rng) => items[Math.floor(rng()*items.length)];
function weighted(items, rng){
  let value = rng() * items.reduce((sum, item) => sum + item[0], 0);
  for(const [weight, item] of items){
    if((value -= weight) < 0) return item;
  }
  return last(items)[1];
}
const RARITIES = [
  {key:'N', threshold:TOTAL, label:'常见', rank:'常见分布', short:'普通'},
  {key:'R', threshold:1_000_000_000, label:'稀有', rank:'前100分之一', short:'前百分之一'},
  {key:'SR', threshold:10_000_000, label:'超稀有', rank:'前10000分之一', short:'前万分之一'},
  {key:'SSR', threshold:100_000, label:'极稀有', rank:'前1000000分之一', short:'前百万分之一'},
  {key:'UR', threshold:1_000, label:'至臻', rank:'前100000000分之一', short:'前亿分之一'},
];
// Card score from X, the geometric mean of the card's ranks: six attributes, lifespan (when known) and every R-or-better talent.
// Averaging in log space lets one outstanding rank make up for an ordinary one. Lower X is better.
const SCORE_A=3415230401.7532887,SCORE_Q=0.632747328071192,SCORE_B=SCORE_A*SCORE_Q;
const TIER_X=[Infinity,SCORE_A,SCORE_A*SCORE_Q**2,SCORE_A*SCORE_Q**4,SCORE_A*SCORE_Q**6];
const CARD_SCORE_THRESHOLDS=[0,100,120,140,160];
const lifeRankCache=new Map();
function lifeRank(months){
  if(!lifeRankCache.has(months))lifeRankCache.set(months,1+lifespanSurvival(months)*TOTAL);
  return lifeRankCache.get(months);
}
function cardX(attributes,tags,life,historical=false){
  let sum=0,count=0;
  for(const item of attributes){sum+=Math.log(item.scoreRank??item.rank);count++;}
  if(!historical&&life!==null&&life!==undefined){sum+=Math.log(lifeRank(life));count++;} // famous people: lifespan left out
  for(const tag of tags)if(tag.tier>=1){sum+=Math.log(tag.rank);count++;}
  return Math.exp(sum/count);
}
// Below the R line: share of ordinary draws whose X is larger (worse), as a percent; N_SCORE_X[s-1] is the X with s% of draws above it.
const N_SCORE_X=[66683898974,61448702458,57800361499,54844061924,52274890907,49946018858,47808022551,45770543144,43876621736,42080068673,40435216524,38920721356,37562504717,36324010145,35199444880,34191673115,33261581275,32400622958,31591105148,30833623083,30116973003,29433519546,28777203135,28150527446,27543249165,26963634783,26396400957,25856208165,25327242206,24812542517,24314760769,23829462221,23358472783,22902856489,22455409131,22020963972,21600954037,21191235083,20793412606,20402116403,20022835635,19653919206,19294175942,18945609291,18604016387,18271605255,17945989195,17627726231,17313159162,17007077081,16707804427,16409035425,16117743142,15826285544,15544277273,15263361417,14986692827,14715447878,14449224600,14184312816,13922562140,13667131766,13412063652,13160214874,12910755897,12665011812,12418470012,12174898257,11934171787,11696835548,11460171338,11224361983,10990379318,10757394230,10521876467,10289172455,10057106938,9825765016,9589988843,9356406685,9123689147,8887647895,8649671883,8410823949,8169621857,7924347329,7676217134,7420910167,7161396276,6895249810,6622495362,6336295009,6037428794,5722903550,5381852887,5011164566,4592747772,4088889539];
function scoreForX(x){
  // 10 points per order of magnitude above the R line, like the attributes: each rarity spans 20.
  if(x<=SCORE_A)return Math.floor(100+10*Math.log(x/SCORE_A)/Math.log(SCORE_Q)+1e-9);
  let score=0;
  while(score<98&&score<N_SCORE_X.length&&x<N_SCORE_X[score])score++;
  return score;
}
const tierForX=x=>lastIndexWhere(TIER_X,limit=>x<=limit);
function cardScore(attributes,tags,life){return scoreForX(cardX(attributes,tags,life));}
const cardTier=score=>lastIndexWhere(CARD_SCORE_THRESHOLDS,threshold=>score>=threshold);
// Whole-year lifetime bands, separate from the rank of an attribute or ability.
function lifespanTier(months){
  if(months===null)return 0;
  return [94,115,120,122].filter(years=>months>=years*12).length;
}
const ATTRIBUTES=['体质','智力','幸福','名气','相貌','运气'].map((name,i)=>{
  const rng=randomFor(18769+i*821,0x6b55193d);
  let multiplier=2*Math.floor(rng()*(TOTAL/2))+1;
  if(multiplier%5===0)multiplier+=2;
  return {name,multiplier:BigInt(multiplier),offset:BigInt(Math.floor(rng()*TOTAL))};
});
const naturalRankAt=(attribute,index)=>Number((attribute.multiplier*index+attribute.offset)%TOTAL_BIG)+1;
/* Gifted people: fixed blocks of the population are born SR, SSR or (rarely) UR. A gifted person keeps every natural rank
   except a few standout ones, which is what lifts the whole card into that rarity. Who is gifted, and how, is fixed by the id. */
const GIFT_MULT=2654435761n,GIFT_OFFSET=7919n;
// tier, first slot, count. The last block puts back the UR places famous people gave up when their rarity came to follow merit.
const GIFT_BLOCKS=[[4,0,2000],[3,2000,300000],[2,302000,20000000],[1,20302000,200000000],[4,220302000,1892]];
// a slot of the given tier, u in [0,1) spread over every block of that tier
function giftSlotAt(tier,u){const blocks=GIFT_BLOCKS.filter(([t])=>Math.min(3,t)===tier),total=blocks.reduce((s,b)=>s+b[2],0);let k=Math.floor(u*total);for(const [,first,count] of blocks){if(k<count)return first+k;k-=count;}return blocks[0][1];}
const giftSlot=index=>Number((GIFT_MULT*index+GIFT_OFFSET)%TOTAL_BIG);
function giftTierOf(index){const k=giftSlot(index);for(const [tier,first,count] of GIFT_BLOCKS)if(k>=first&&k<first+count)return tier;return 0;}
let giftIndex=-1n,giftOverrides=null;
const giftResolved=new Map();
function giftCandidates(){
  if(!giftCandidates.list){
    ATTRIBUTES.forEach((a,i)=>{a._g=i;});ABILITIES.forEach((a,i)=>{a._g=100+i;});
    giftCandidates.list={attrs:[0,1,2,4,5].map(i=>ATTRIBUTES[i]),talents:ABILITIES.filter(a=>!a.minAge)};
  }
  return giftCandidates.list;
}
// One build per attempt, weakest first: either a few standout ranks (most people) or an all-rounder (some SR/SSR, every UR).
function giftBuild(tier,attempt,id){
  const {attrs,talents}=giftCandidates(),style=randomFor(id,0x91f6)(),r=randomFor(id,0x91f70000+attempt),map=new Map();
  if(tier===4||style<.15){
    const centre=9.6-.3*attempt;
    for(const a of attrs)map.set(a._g,Math.max(1,Math.floor(10**(centre+(r()-.5)*1.2))));
    return map;
  }
  const n=1+attempt%3,top=Math.log10(RARITIES[tier].threshold)+1-Math.floor(attempt/3);
  const pool=attrs.concat(talents.slice().sort(()=>r()-.5).slice(0,6)).sort(()=>r()-.5);
  for(let k=0;k<n;k++)map.set(pool[k]._g,Math.max(1,Math.floor(10**(top-r()*1.5))));
  return map;
}
function giftFor(index){
  const tier=giftTierOf(index);if(!tier)return null;
  let found=giftResolved.get(index);
  if(found===undefined){
    const id=Number(index)+1;found=null;let fallback=null;
    for(let attempt=0;attempt<18&&!found;attempt++){
      giftIndex=index;giftOverrides=giftBuild(tier,attempt,id);
      const identity=identityOf(id);
      for(const f of [.3,.5,.7,.9]){const t=rawSnapshot(identity,Math.floor(identity.maxAge*f)).tier;if(t===tier){found=giftOverrides;break;}if(t>tier&&!fallback)fallback=giftOverrides;}
    }
    found=found??fallback??giftOverrides;
    if(giftResolved.size>4000)giftResolved.delete(giftResolved.keys().next().value);
    giftResolved.set(index,found);
  }
  return found;
}
function rankAt(attribute,index){
  if(index!==giftIndex){giftIndex=index;giftOverrides=null;const g=giftFor(index);giftIndex=index;giftOverrides=g;}
  if(giftOverrides){const rank=giftOverrides.get(attribute._g);if(rank!==undefined)return rank;}
  return naturalRankAt(attribute,index);
}
function scoreForRank(rank){
  const cutoff=RARITIES[1].threshold;
  if(rank>=cutoff)return Math.floor((TOTAL-rank)/cutoff);
  return Math.floor(99+10*Math.log10(cutoff/rank)+1e-10);
}
const TRAITS = [
  ['耐力','保持长时间活动，在疲劳下继续稳定工作的天赋。','跋涉、耕作、长跑'],
  ['爆发力','在极短时间内发出力量、加速或起跳的天赋。','短跑、投掷、负重'],
  ['身体协调','精确控制身体姿态、动作衔接与平衡的天赋。','攀爬、舞蹈、球类'],
  ['反应速度','察觉变化并迅速作出动作的天赋。','躲闪、对抗、紧急操作'],
  ['手眼协调','让双手精确跟随眼睛感知的位置与轨迹的天赋。','缝制、雕刻、精密装配'],
  ['空间推理','在脑海里旋转物体、想象结构与相对位置的天赋。','营造、制图、机械设计'],
  ['数量直觉','快速理解数量关系、规律和数量级的天赋。','估算、交易、数学'],
  ['情景记忆','记住经历中的人物、地点和细节的天赋。','寻路、口述传承、学习'],
  ['语言习得','分辨发音、掌握词汇与语言结构的天赋。','交涉、翻译、口头表达'],
  ['音高辨识','区分和再现声音高低、音程与旋律的天赋。','歌唱、调律、作曲'],
  ['节奏感','感知节拍与时间间隔，并稳定复现它们的天赋。','歌舞、合奏、协同劳动'],
  ['图案辨识','从复杂细节里发现重复规律与微小差异的天赋。','辨踪、织造、资料分析'],
  ['情绪感知','从语气、神情与动作中察觉情绪变化的天赋。','照护、调解、团队协作'],
  ['创意联想','在不同经验之间建立新联系、想到新办法的天赋。','讲故事、发明、创作'],
  ['嗅觉辨别','在混合气味中分辨细小差别的天赋。','料理、寻迹、调香'],
  ['味觉辨别','对食物中的细微味道和变化特别敏感。','品鉴、酿造、调味'],
  ['触觉分辨','用指尖辨认细微纹理与形状的天赋。','雕刻、纺织、修复'],
  ['色彩辨别','分辨相近颜色、明暗和色温的天赋。','染色、绘画、材料辨识'],
  ['方向感','感知身体方位并记住路线的天赋。','旅行、寻路、航行'],
  ['专注力','持续投入同一项任务并抵御干扰的天赋。','抄写、测量、训练'],
  ['手指灵活','快速精确地独立控制手指的天赋。','演奏、编织、装配'],
  ['听觉定位','根据声响判断来源位置与距离的天赋。','辨踪、协作、表演'],
  ['视觉搜索','从拥挤的视野中快速找出目标的天赋。','采集、质检、搜索'],
  ['运动模仿','看过动作后迅速理解并复现的天赋。','舞蹈、体操、手工'],
];
const SKILLS = `-190000|10|0:厨艺:把不同食材、火候和调味组合成一道好菜/2:食物保存:控制温度、盐分、湿度或干燥过程，延长食物保存时间
-9000|12|6:发酵:调节原料、温度与时间，让酿造及其他发酵过程稳定进行/8:烘焙:调配原料并控制醒发、炉温与烘烤时间
-190000|10|13:植物辨识:根据外形、气味和生长环境辨认植物/14:追踪:从脚印、断枝和其他环境痕迹辨认行进路线/15:垂钓:选用钓点、饵料与合适的时机/18:野外寻水:根据地形、植被和天气判断水源位置/19:生火:根据材料与环境条件稳定获得并维持火种
-10000|11|21:耕作:依照土地、天气与季节安排种植和农事/22:灌溉:引水并按土壤与作物分配用水/23:畜牧:辨认牲畜状态，安排放牧、饲料和照料/24:园艺:培育、修剪并养护多种植物/27:动物训练:让动物逐渐适应指令和协作
-3000|13|29:制盐:选择卤水并控制蒸发结晶
-190000|10|30:制器:选择材料并把它加工成适合使用的工具/31:雕刻:根据木、石或骨等材料的质地刻出形体和纹样/34:皮革加工:把原皮加工成稳定柔韧、适于制作物品的材料/35:编织:用草、藤、绳线等材料编出稳固的器物或织面/38:缝纫:让布料或皮革精确拼合/39:染色:用媒染和染浴让颜色均匀持久
-12000|12|41:制陶:处理陶土、塑形并控制干燥和烧制/43:纺织:处理纤维并控制经纬密度、纹样和布面质感/44:刺绣:用针脚在材料表面表现纹样/45:纺纱:将纤维捻成粗细和张力均匀的线
-4500|14|48:金属加工:通过铸造、锻打或切削把金属制成可用部件/50:首饰制作:切磨、搭配并固定不同饰品材料/51:玻璃工艺:处理玻璃原料并控制熔化、成形和冷却
-1500|15|52:锻造:通过加热、锤打和冷却使金属成形
-200|13|55:造纸:制备纤维浆并抄成均匀的纸张/56:装裱:为纸本和织物作品整平、衬托和加固
550|14|57:印刷:制备版面，控制上墨与转印效果
-190000|11|60:木工:量取尺寸并制作稳定的木质部件/62:造船:让船体具有足够的浮力、结构强度和稳定性/63:划船:根据水流和船体状态调整划桨与转向/64:野外搭建:用现有材料搭建能防风避雨的临时住处/65:辨路:结合地形和地标选择路线并保持方向/66:攀登:在陡峭地形中选择路线、抓点和落脚点/67:游泳:控制水中姿势、呼吸和体力分配
-7000|14|68:营造:依据用途、材料和受力条件搭建稳定结构/72:道路施工:处理路基、排水和路面材料
-3500|15|74:航海:结合风、水流和船舶状态控制航向/75:导航:借助位置观测和参照物确定方位与行程/76:驾驭:稳定控制早期车马或其他陆上役用交通工具/78:制图:把实地测量结果转换成清晰的地图
-190000|9|80:歌唱:稳定控制音准、音色和呼吸/81:舞蹈:编排并准确表现身体动作/82:讲故事:组织叙事节奏与细节，让听众跟上情节/84:打击乐:准确控制节奏、力度和音色/86:绘画:用线条、色彩和明暗描绘形体或组织画面/88:装饰设计:根据用途组织纹样、材料和配色
-4000|13|89:乐器演奏:用稳定的指法或气息控制音准、力度和音色/91:作曲:组织旋律、节奏和曲式/92:诗歌:用节奏、意象和结构表达情绪与思想/93:书法:用笔画、字形和章法组织文字/94:写作:把观察、见闻和复杂事项组织成清晰的文字/95:导演:统筹表演、空间和叙事的节奏/97:翻译:在不同语言之间准确传达含义与语气
-190000|10|98:照护:观察被照顾者的需求并提供持续帮助/99:护理:清洁、包扎并持续观察伤病变化/100:修补:判断损坏原因并选择合适的修复方式/101:教学:根据学习者表现调整讲解和练习/102:协商:协调不同人的利益并找到可接受的方案/103:纠纷调解:听取多方意见并化解矛盾/106:物资管理:在有限资源下安排存放、周转与分配
-6000|13|107:交易:判断需求、价值与时机，完成交换/108:仓储:按保质、周转与搬运条件安排库房/109:会计:记账、核对收支并识别数量差异
-3300|14|110:算术:熟练处理数量、比例与基本计算/111:几何:用图形与逻辑理解空间和形状关系/112:历法:辨认自然周期并组织成可使用的纪时规则/113:天文观测:持续记录天空变化并识别周期与异常/114:文献整理:归类、校勘并保存不同来源的记载/116:草药辨识:观察形态并区分相近的传统药用植物
1500|15|118:实验设计:控制变量并设置可重复的对照/119:测量:用仪器或参照物估计尺寸、距离及其误差
1800|15|120:机械维修:根据运转状况排查并修复机械故障/122:摄影:借助取景、光线和曝光表现画面/123:交通调度:协调交通工具、线路与运行时刻
1870|16|125:电路维修:根据线路结构找出并修复电气故障/126:驾驶:在不同路况下稳定控制机动车辆/127:录音:安排拾音、增益和各音轨的平衡/128:剪辑:安排镜头、声音和片段的顺序及节奏
1905|17|129:飞行:在各个飞行阶段稳定操控航空器/131:影像诊断:根据成像辨认身体结构与异常
1945|16|132:编程:把任务和规则转化为可靠的程序/133:数据分析:清理数据并从数量关系中提炼结论/134:电子设计:设计和调试电子装置
1990|13|136:建模:构建可用的三维结构、拓扑和材质/137:游戏设计:用规则、反馈与关卡组织互动体验
-190000|11|138:石器制作:选择并加工石料以形成合用的刃口|-1800
-3300|12|140:抄写:手工复制书籍或文书并保持文本准确|1910
-1700|15|142:帆船操控:依风向调整船帆及航向以保持船速
-1200|14|143:皮甲制作:拼接并加固护具使其贴合身体|1790
-900|14|144:弓术:掌握开弓、瞄准和稳定发力/145:摔跤:用重心变化与技术控制对手/187:武术:掌握攻防动作、步法与身体控制
850|15|146:活字排版:把字模排成版面并校正错字和留白|1975
1780|16|147:蒸汽机操作:调节压力和供汽使动力设备平稳工作|1970
1850|15|148:新闻采访:核实线索并通过提问取得可用材料/149:平面设计:用版式、图形与文字清楚传达信息
1890|15|150:电影表演:在镜头前维持连贯的动作、情绪和节奏/151:电影摄影:用镜头、光线和运动组织画面叙事
1900|16|152:汽车维修:诊断车辆故障并检修机械与电子部件/153:供应链管理:协调供货、库存和运输以应对需求变化
1920|16|154:广播主持:用声音和节奏组织现场节目/155:工业设计:在功能、结构与量产工艺之间取得平衡
1930|16|156:飞行导航:用航图与仪表判断航向并规划飞行/157:运动训练:安排专项练习与恢复来提升竞技表现
1863|14|160:足球:处理传接、跑位和射门中的时机
1867|15|161:拳击:控制步法、距离和出拳节奏
1891|14|158:篮球:运用跑位、控球和投篮协作得分/159:乒乓球:读取旋转和落点并组织回合
1955|16|162:质量管理:追踪缺陷来源并改进生产流程/163:自动化:用传感器与控制系统稳定重复流程
1965|16|164:软件架构:组织模块、接口和数据流以支持维护/165:计算机图形:用算法表现几何、材质和光照
1975|15|166:芯片设计:组织电路结构并验证逻辑与时序/167:数字音频:处理、混合和修复数字声音
1985|16|168:产品设计:验证用户需求并改进产品结构与体验/169:用户研究:通过访谈与测试理解用户的需求和行为
1993|14|170:网页开发:实现网页界面、交互与浏览器兼容性/171:网络管理:配置网络并诊断连接和性能问题/172:数字绘画:用数字工具完成构图、色彩与笔触表达
1995|15|173:信息安全:识别系统风险并制定防护措施/174:交互设计:安排界面反馈、流程和状态以支持操作/175:数字特效:把数字图像与实拍画面融合成连贯镜头
2000|13|176:电子竞技:在竞技游戏中练习操作、判断和团队协作/177:短片制作:组织镜头、叙事与剪辑完成短片
2005|15|178:网络运营:维护线上社群并根据反馈调整内容/179:数据可视化:将数据变成能准确传达信息的图表/180:移动开发:为手机实现流畅而可靠的应用
2010|15|181:无人机操控:规划航线并在变化的环境中稳定飞行/182:云平台运维:管理云端服务的容量、监控和故障恢复/183:短视频创作:用短时长的视听表达讲清主题/184:直播主持:实时组织内容、回应观众并维持节奏
2013|16|185:机器学习:选择数据与模型并检验预测质量/186:增强现实:把数字内容对齐到真实空间与画面`.trim().split('\n').flatMap(line=>{
  const [since,minAge,entries,until]=line.split('|');
  return entries.split('/').map(entry=>{
    const [index,name,description]=entry.split(':');
    return {seed:Number(index)+TRAITS.length,name,description:description+'。',since:Number(since),until:until?Number(until):Infinity,minAge:Number(minAge)*12};
  });
});
const EXTRA_TRAITS=`握力:手部抓握与持续发力特别强
平衡感:在窄处、斜坡和晃动中稳住身体
耐寒:在寒冷中保持体温与灵活
耐渴:长时间缺水仍能维持状态
愈合力:伤口与劳损恢复得快
夜视:在昏暗光线下看清细节
敏锐听力:能听见极细微的声音
投掷准度:扔出的东西落点精准
弹跳力:起跳高度与距离出众
水性:在水中自然放松，浮得稳游得快
耐痛:能承受明显的疼痛而不失控
消化力:什么都吃得下，吸收得好
手稳:双手长时间保持稳定不抖
晨间精力:一早醒来就精神饱满
心算:不借工具就能快速算出结果
逻辑推理:从已知条件一步步推出结论
抽象思维:把具体事物归纳成一般规律
类比能力:在不同事物间找到相似结构
好奇心:对新事物总想弄个明白
工作记忆:脑中同时处理多件事不乱
长期记忆:多年前的事也记得清楚
面孔记忆:见过一面的人就认得
名字记忆:听过的名字很少忘记
数字记忆:一串数字过目不忘
时间感:不看时间也能估得很准
估距:目测距离误差很小
估重:掂一掂就知道有多重
预判:提前猜到事情会怎么发展
谋略:善于安排步骤、权衡得失
规律学习:很快摸清一件事的门道
语法感:一听就知道句子通不通
口音模仿:能学像各地的口音
词汇量:记得住并用得出大量词语
想象力:脑中能浮现生动具体的画面
审美力:一眼看出什么好看、什么别扭
色彩记忆:记得住见过的颜色
形状记忆:记得住物体的轮廓细节
空间记忆:走过一遍的地方都记得布局
音色辨别:分得清相似声音的细微差别
和声感:听得出几个声音是否和谐
耐心:能长时间等待和重复而不烦躁
毅力:认定的事能坚持很久
冷静:危急时刻依旧头脑清楚
胆量:面对危险敢于上前
乐观:困境中也看得到出路
幽默感:能让周围的人笑出来
同理心:设身处地体会他人的处境
说服力:三言两语就让人改变主意
口才:说话条理清楚、引人入胜
领导力:众人愿意听从其安排
合作性:与人配合默契
感染力:情绪能带动身边的人
自律:不用人管也能按计划行事
好胜心:越有竞争越能发挥
适应力:换了环境很快就能习惯
抗压力:压力之下依然能正常发挥
细心:很少遗漏细节
条理性:做事有先后、有章法`.split('\n').map((line,i)=>{const [name,description]=line.split(':');return {seed:1000+i,name,description:description+'。'};});
const ABILITIES = TRAITS.map(([name,description,examples],seed)=>({seed,name,description,examples}))
  .concat(SKILLS,EXTRA_TRAITS)
  .map(ability=>{
    const rng=randomFor(7001+ability.seed*857,0xbb67ae85);
    let multiplier=2*Math.floor(rng()*(TOTAL/2))+1;
    if(multiplier%5===0)multiplier+=2;
    return {...ability,multiplier:BigInt(multiplier),offset:BigInt(Math.floor(rng()*TOTAL))};
  });
const ABILITY_INDEX_BY_NAME=new Map(ABILITIES.map(({name},i)=>[name,i]));
// Hand-authored biographies keyed by the existing person ID.

const historicalProfile = id => owns(HISTORICAL_PROFILES, id) ? HISTORICAL_PROFILES[id] : null;
const historicalProfileWishes = new Map();
for (const [,,,wishes] of Object.values(HISTORICAL_PROFILES)) {
  for (const [,zh,en] of wishes) historicalProfileWishes.set(zh,en);
}


// Replacements are applied only when the original wish fails an identifiable fit check.

for(const texts of Object.values(HISTORICAL_WISH_REPLACEMENTS)){
  historicalProfileWishes.set(...texts);
}
for(const phases of Object.values(HISTORICAL_WISH_FIXES)){
  for(const [,zh,en] of phases)historicalProfileWishes.set(zh,en);
}
const ELECTED_OFFICE_COUNTRIES=new Set(['US','GB','CA','AU','NZ','IN','JP','ZA','BR','AR','CL','MX','KR','PH','IS','IE','IL']);
const EAST_ASIAN_EXAM_COUNTRIES=new Set(['CN','TW','HK','MO','KR','KP','VN']);
const ZHANG_QIAN_ID=43617863174;
const DAVID_RICARDO_ID=83617642782; // Ricardo worked as a stockbroker before writing on economics.
function correctedHistoricalWish(id,historical,age,year,wish){
  const personal=lastWhere(HISTORICAL_WISH_FIXES[id],([fromAge])=>age>=fromAge);
  if(personal)return {text:personal[1],kind:'famous',id:0};
  if(!wish)return wish;

  const {occupation,country,categoryIndex}=historical;
  const text=wish.text;
  const rawTitle=historicalById.get(id)?.[3]??historical.title;
  const rulerWithElection=categoryIndex===2&&/(总统|首相|总理)/.test(rawTitle)&&
    (ELECTED_OFFICE_COUNTRIES.has(country)||country==='FR'&&year>=1870||country==='DE'&&year>=1949);
  const mathematician=occupation==='MATHEMATICIAN'||/数学家/.test(rawTitle);
  const officeExam=categoryIndex===4&&(!EAST_ASIAN_EXAM_COUNTRIES.has(country)&&year<1800||country==='CN'&&year<605);

  let correction;
  if(occupation==='ASTRONAUT'&&age>=14*12)correction=age<18*12?'training':'flight';
  else if(occupation==='ECONOMIST'&&categoryIndex===6&&id!==DAVID_RICARDO_ID&&/小买卖|橱窗|生意|起步的钱|合伙人|大买卖|公司|账面|产业/.test(text)){
    correction=age<18*12?'economyYouth':age<55*12?'economy':'economyElder';
  }else if(rulerWithElection&&text==='希望儿孙们别为了这把椅子反目')correction='elected';
  else if(year<1200&&text==='想把家里的钟拆开看看')correction='clock';
  else if(year<1400&&text==='希望能有一间自己的小实验室'&&(mathematician||occupation==='LINGUIST'||occupation==='PHILOSOPHER'))correction='earlyStudy';
  else if(year<1450&&text==='希望研究的钱能批下来')correction='earlySupport';
  else if(text==='希望明天观测是个晴天'){
    if(mathematician||occupation==='COMPUTER SCIENTIST'||occupation==='LINGUIST')correction='computation';
    else if(occupation==='CHEMIST')correction='laboratory';
  }else if(year<1200&&mathematician&&text==='希望这个实验能成功')correction='proof';
  else if(year<1500&&text==='希望这次稿子别被退回来')correction='manuscript';
  else if(year<500&&text==='希望第一本书能出版')correction='scholarship';
  else if(officeExam&&text==='希望这次考试能中')correction='official';
  else if(officeExam&&text==='希望能考个好名次让家里高兴')correction='childhoodReading';
  else if(occupation==='DANCER'&&/练琴|嗓子|没写完的曲子|写出一首/.test(text))correction=age>=55*12?'danceLate':'dance';
  else if(occupation==='SCULPTOR'&&text==='希望能画出心里那种颜色')correction='marble';
  else if(id===ZHANG_QIAN_ID&&text==='想知道海的那边是什么')correction='overland';
  return correction?{text:HISTORICAL_WISH_REPLACEMENTS[correction][0],kind:'famous',id:0}:wish;
}

// The complete list of historical talents, keyed by card identity.


function curatedTalents(talents) {
  return (talents??[]).map(([name,rank,fromAge]) => ({
    i:ABILITY_INDEX_BY_NAME.get(name), rank, tier:tierForRank(rank), fromAge,
  }));
}
const ABILITY_ERAS=[...new Set(ABILITIES.flatMap(({since,until})=>[since,until]).filter(Number.isFinite))].sort((a,b)=>a-b);
const ABILITY_POOLS=ABILITY_ERAS.map(year=>ABILITIES.flatMap((ability,i)=>
  !ability.minAge||year>=ability.since&&year<ability.until?[i]:[],
));
function abilityRanks(identity,year){
  const index=BigInt(identity.id-1);
  const era=lastIndexWhere(ABILITY_ERAS,since=>since<=year);
  return ABILITY_POOLS[Math.max(0,era)].map(i=>({i,rank:rankAt(ABILITIES[i],index)}));
}
function abilities(identity,age,year,aptitude){
  const ranks=abilityRanks(identity,year),tags=[];
  for(const {i,rank} of ranks){
    if(rank>RARITIES[1].threshold)continue;
    const ability=ABILITIES[i];
    tags.push({i,rank,tier:tierForRank(rank)});
  }
  const early=earlyTalent(identity,age);
  if(early)tags.push(early);
  return tags.sort((a,b)=>a.rank-b.rank);
}
// A few people born long before a modern craft existed still carry a rare gift for it.
const MODERN_TALENTS=ABILITIES.flatMap((ability,i)=>ability.since>=1850&&ability.minAge?[i]:[]);
function earlyTalent(identity,age){
  if(identity.historical||age<96)return null;
  const index=BigInt(identity.id-1),lucky=randomFor(identity.id,0x7e1a0c31)()<.02;
  let best=null;
  for(const i of MODERN_TALENTS){
    if(ABILITIES[i].since<=identity.birth+110)continue;
    const rank=rankAt(ABILITIES[i],index);
    if(rank<=RARITIES[2].threshold||lucky&&rank<=RARITIES[1].threshold)if(!best||rank<best.rank)best={i,rank,tier:tierForRank(rank),early:true};
  }
  return best;
}
// Careers that can put a rare talent to use; anyone else with that talent is working against it.
const CAREER_FIT=[
  ['足球',/足球|运动员|教练/,'足球运动员'],['篮球',/篮球|运动员|教练/,'篮球运动员'],['乒乓球',/乒乓|运动员|教练/,'乒乓球运动员'],
  ['拳击',/拳击|运动员|教练/,'拳击手'],['运动训练',/运动员|教练/,'教练'],['电子竞技',/电竞|主播/,'电竞选手'],
  ['编程',/程序|工程师|研究/,'程序员'],['软件架构',/程序|工程师/,'程序员'],['网页开发',/程序|工程师|设计/,'程序员'],['移动开发',/程序|工程师/,'程序员'],
  ['机器学习',/程序|工程师|研究|分析/,'算法工程师'],['数据分析',/分析|研究|会计|程序/,'数据分析师'],['信息安全',/程序|工程师/,'安全工程师'],
  ['云平台运维',/程序|工程师|运维/,'运维工程师'],['芯片设计',/工程师|研究/,'芯片工程师'],['电子设计',/工程师|研究|维修/,'电子工程师'],
  ['歌唱',/歌手|音乐|主播|演员/,'歌手'],['作曲',/音乐|歌手/,'音乐人'],['乐器演奏',/音乐|歌手/,'乐手'],['电影表演',/演员/,'演员'],
  ['绘画',/画|设计|艺术/,'画家'],['数字绘画',/画|设计/,'插画师'],['写作',/作家|作者|记者|编辑|创作者/,'作家'],['诗歌',/诗人|作家|编辑/,'诗人'],
  ['导演',/导演|摄影|创作者/,'导演'],['电影摄影',/摄影|导演/,'摄影师'],['短视频创作',/创作者|主播/,'网络创作者'],['飞行',/飞行员/,'飞行员'],
].map(([name,fits,job])=>({i:ABILITY_INDEX_BY_NAME.get(name),fits,job}));
function careerTalent(tags,year,age){
  if(year<1950||age<216)return null;
  let best=null;
  for(const fit of CAREER_FIT){
    const tag=tags.find(tag=>tag.i===fit.i&&!tag.early&&tag.tier>=2);
    if(tag&&(!best||tag.rank<best.tag.rank))best={...fit,tag};
  }
  return best;
}
const EPOCHS = [
  [-189999,-49999,7.8561,2,2_000_000,.41,.14,52],
  [-49999,-7999,1.13779,2_000_000,5_000_000,.43,.12,51],
  [-7999,1,46.02533,5_000_000,300_000_000,.44,.11,53],
  [1,1201,26.59134,300_000_000,450_000_000,.43,.1,55],
  [1201,1651,12.782,450_000_000,500_000_000,.42,.10,55],
  [1651,1751,3.17193,500_000_000,795_000_000,.40,.09,56],
  [1751,1851,4.04624,795_000_000,1_265_000_000,.39,.08,58],
  [1851,1901,2.90024,1_265_000_000,1_656_000_000,.34,.07,60],
  [1901,1951,3.39020,1_656_000_000,2_499_000_000,.26,.05,66],
  [1951,2001,6.06499,2_499_000_000,6_149_000_000,.13,.027,73],
  [2001,2011,1.364,6_149_000_000,6_986_000_000,.075,.013,76],
  [2011,2023,1.69028,6_986_000_000,7_963_500_000,.046,.009,79],
  [2023,2027,.51,7_963_500_000,8_250_000_000,.037,.007,80],
].map(row=>[row[2],row]);
const REGIONS = ['东非','西亚','南亚','东亚','欧洲','北非','美洲','东南亚','大洋洲','西非'];
const SET_DEFS=createSetDefinitions(REGIONS);
const SET_BY_ID=Object.fromEntries(SET_DEFS.map(set=>[set.id,set]));
const SET_TITLE_IDS=new Set([...SET_DEFS.map(set=>set.rewards[set.rewards.length-1].title),'weekly','streak']);
const REGIONAL_WEIGHTS = [
  [100,0,0,0,0,0,0,0,0,0],
  [56,12,8,7,4,5,0,3,2,3],
  [9,16,19,26,12,8,3,3,1,3],
  [5,11,24,30,13,5,5,3,1,3],
  [5,9,25,29,15,4,5,4,1,3],
  [4,8,23,30,17,4,4,5,1,4],
  [4,8,22,30,18,4,5,5,1,4],
  [5,6,21,28,19,3,9,5,1,3],
  [5,6,21,24,18,3,12,6,1,4],
  [7,6,24,22,11,4,13,7,1,5],
  [9,6,25,19,8,5,13,8,1,6],
  [10,6,25,17,8,5,13,8,1,7],
  [12,6,24,14,7,6,13,8,1,9],
];
const AGRARIAN_WORK=/农|耕|牧|采集|编篮|制绳|摘果|樵|渔民|放羊/;
const PROFILES = {
  // [male given names, female given names, family or bynames, art, livelihoods]
  early:['阿卡/纳鲁/伊塔/乌安/阿罗/桑努/塔姆/洛卡','伊拉/娜拉/乌玛/阿沙/艾纳/米卡/苏安/塔娅','岩雀/赤石/小鹿/北风/芦苇/细雨/白羽/星火','tribal','采集者/制石人/猎手/采蜜人/火种照看者/编篮人'],
  chinaEarly:['昌/羽/成/武/启/丰/吉/安/季/平','姬/姜/瑶/兰/婉/宁/桑/辛/芷/妤','田/陈/宋/韩/吴/郑/周/秦/梁/许/孟/李/赵/冯/邓/任/吕/张/王/杨/郭/朱/高','han','农人/陶工/制弓人/木匠/织户/盐工/赶车人/磨坊帮工'],
  chinaImperial:['明远/元和/庆安/伯安/德明/子宁/仲平/景文/守义/安成/存善/彦青/如松/伯玉','阿莲/素月/玉娘/静娘/小满/春桃/清禾/芸娘/荷香/阿梅/云英/月娥/翠珠/阿绣','陈/吴/赵/沈/周/王/孙/李/郑/钱/林/何/杨/柳/徐/陆/张/许/朱/黄/宋/冯/罗/胡/刘/梁','han','农户/制纸人/织工/挑夫/木匠/卖茶人/药铺帮工/陶工/船工'],
  chinaModern:['建国/志远/子航/伟民/文泽/明宇/永安/浩然/志成/海平/嘉乐/立新','雨桐/晓梅/丽华/秋萍/思宁/佳怡/欣悦/子涵/文静/雨薇/慧珍/佳敏','张/王/陈/李/刘/黄/吴/赵/林/何/杨/周/朱/徐/罗/梁/谢/许/邓/韩','modern','教师/司机/车间工人/厨师/护士/店员/工程师/果农/邮递员'],
  japan:['太郎/一郎/次郎/义直/清次/新吉/宗助/彦三/定吉/康平','阿菊/阿梅/小春/阿松/小夜/阿鹤/铃/千代/志乃/阿花','石井/田中/藤原/佐藤/山本/小林/高桥/井上/松田','han','农人/木匠/织工/渔民/制陶人/店铺帮工'],
  india:['阿南达/拉维/戈帕尔/南达/阿迪蒂亚/维贾亚/苏达尔山/德瓦/马达夫/维什努','米拉/乌玛/卡维塔/卡玛拉/拉塔/高丽/西塔/玛拉/帕德玛/沙萝迦','达塔/森/达斯/拉奥/古普塔/库马尔/夏尔马','drape','农人/磨坊帮工/陶工/织工/牧人/香料商贩/油灯匠/挑水人'],
  indoModern:['阿里夫/拉赫曼/阿迪/巴尤/哈桑/里扎/法里德/达尔马','阿尤/拉妮/蒂卡/尤莉/维达/蒂薇/玛雅/丽娜','普特拉/萨普特拉/维贾亚/萨里','modern','教师/渔民/商店店员/司机/邮递员/护士/裁缝'],
  southeast:['阿贡/瓦扬/古德/达尔马/阿南/苏拉/詹达/维拉','斯丽/蒂薇/阿尤/达拉/占塔/拉蒂/阿妮/玛雅','稻香/雨季/白鹭/河湾/木棉','drape','稻农/制篮人/捕鱼人/染布工/船匠/赶集小贩'],
  tamil:['坎南/马兰/塞尔万/阿鲁兰/维兰/帕兰尼/库马兰/穆图','瓦莉/卡妮/阿穆达/米娜/蓬妮/卡亚尔/坦加姆/塞尔薇','穆图/坎南/维兰','drape','稻农/纺纱人/捕鱼人/陶工/卖花人/织工/赶集小贩'],
  iran:['阿尔达希尔/巴赫拉姆/纳尔塞/霍尔米兹德/瓦尔丹/米赫尔达特/沙普尔/法尔哈德','阿娜希塔/鲁达贝/阿扎德/帕丽/阿尔忒米西亚/古尔娜尔/霍玛/米特拉','米赫尔/巴赫拉姆/达里乌什','wrap','牧人/织工/陶工/修渠人/磨坊帮工/驿站帮工/染布工'],
  persian:['礼萨/侯赛因/阿巴斯/马吉德/巴赫拉姆/哈米德/法尔哈德/纳赛尔','法丽德/设林/蕾拉/帕丽萨/雅丝敏/玛丽亚姆/萨拉/尼卢法尔','侯赛尼/拉希米/卡里米/阿米尼/努里','wrap','织工/农人/陶工/木匠/赶驼人/染布工/烘饼师'],
  swahili:['贾马尔/哈桑/贾法尔/哈米西/卡西姆/朱马/哈米德/阿里','阿米娜/莱拉/扎伊娜布/阿莎/哈利玛/玛丽亚姆/阿米拉/法蒂玛','哈桑/阿里/朱马/马苏德','wrap','渔民/编篮人/市集商贩/码头工/染布工/木匠/椰农'],
  nileLate:['阿波罗/塞拉皮翁/赫拉克利德斯/托勒迈奥斯/哈里波克拉特斯/伊西多罗斯','赫拉伊斯/塔伊斯/尤多西娅/克莱娅/贝勒尼基/索菲娅/菲罗忒拉','河湾人/南岸人/船工之家','egypt','船工/尼罗河农人/制陶人/编席工/磨坊帮工/面包师/渔民'],
  westAncient:['纳布·伊丁/伊鲁姆/巴鲁/阿达德/拉马苏/恩利尔/伊丁/伊什梅','伊娜娜/塔什美图/阿玛特/尼娜/贝拉特/阿雅/塔巴妮/伊拉特','陶工之子/河西人/织户之家/来自东渠','drape','泥砖匠/牧羊人/制陶人/运粮人/纺织工/耕作者'],
  west:['哈桑/奥马尔/优素福/伊斯梅尔/哈立德/阿里/萨利姆/易卜拉欣/穆萨/卡里姆/艾哈迈德','法蒂玛/莱拉/玛丽亚姆/扎伊娜布/阿伊莎/阿米娜/萨尔玛/雅斯敏/纳迪娅/哈迪贾','本·哈桑/本·优素福/本·穆萨/本·萨利姆','wrap','陶工/农人/赶驼人/木匠/染布工/香料商贩/驿站帮工/面包师'],
  mediterranean:['盖乌斯/马库斯/提图斯/卢基乌斯/费利克斯/尼坎德罗斯/腓力/狄奥尼西奥斯/克里昂','尤利娅/奥克塔维娅/莉维娅/福斯塔/普里玛/菲拉/泰娅诺/墨利忒/阿瑞忒','瓦莱里乌斯/弗拉维乌斯/科尔内利乌斯/塞孔杜斯','roman','橄榄农/制瓦工/陶工/渔民/磨坊帮工/船员/羊倌/搬运工'],
  europe:['托马斯/马丁/彼得/扬/约翰/伊万/雅各布/安德烈/尼古拉/亨利/保罗/马泰奥','安娜/伊丽莎白/海伦娜/阿格妮丝/玛格丽特/卡塔琳娜/索菲娅/玛尔塔/贝娅特丽丝/约翰娜/玛丽','米勒/施密特/贝克/彼得森/诺瓦克/杜邦/泰勒/费舍尔/克劳斯','cap','佃农/磨坊工/牧羊人/制鞋匠/铁匠/裁缝/面包师/码头工'],
  egypt:['阿蒙摩斯/霍里/帕内赫西/帕赫里/哈伊/潘赫西/纳赫特/门图','梅丽特/塔伊塞特/穆特梅里/娜芙蕾/亨努特/伊西特/塔赫内特/奈杰梅特','河湾人/棕榈园人/陶户之家','egypt','船工/尼罗河农人/制陶人/编席工/搬运工/面包师/渔民'],
  africa:['科菲/夸梅/科乔/夸库/奥卢/阿德/萨努/穆萨/科阿梅/雅库巴','阿玛/阿夸/阿杜瓦/阿贝娜/阿基瓦/阿米娜/萨拉/阿约/亚娅/法图','阿德耶米/巴洛贡/奥科罗/迪亚洛/萨诺','wrap','农人/染布工/牧人/捕鱼人/陶工/制篮人/市集商贩'],
  americaEarly:['巴拉姆/阿豪/伊察姆/基尼奇/纳乌阿/夸乌特利/托奇特利/科阿特尔','伊什切尔/伊什奇克/萨西尔/希洛嫩/索奇特尔/米娅瓦特尔/梅茨特利/基亚维特尔','玉米/雨水/河湾/白云','woven','玉米农/制陶人/织工/采集者/渔民/石匠'],
  andes:['因蒂/图帕克/瓦曼/鲁米/阿马鲁/库西/坎查','基利亚/苏玛克/西萨/丘斯卡/帕里亚/乌米娜/奇斯卡','山谷/细雨/白石','woven','梯田农人/牧人/织工/制绳人/制陶人/采集者'],
  spanish:['米格尔/路易斯/胡安/卡洛斯/迭戈/拉斐尔/罗萨里奥/何塞/塞巴斯蒂安','露西亚/玛利亚/伊内斯/卡门/安娜/克拉拉/露易莎/加布里埃拉/埃莱娜','加西亚/罗哈斯/洛佩斯/托雷斯/马丁内斯/佩雷斯/里韦拉/科尔特斯','modern','农人/司机/厨师/店员/渔民/教师/裁缝/护士'],
  north:['詹姆斯/威廉/丹尼尔/托马斯/利亚姆/本杰明/约瑟夫/马修','艾玛/艾米莉/玛格丽特/露丝/伊丽莎白/玛丽/索菲娅/安娜','史密斯/威尔逊/布朗/米勒/戴维斯/罗宾逊/安德森','modern','店员/司机/厨师/技术工/教师/工厂工人/护士/果农'],
  korea:['敏洙/在贤/成浩/东旭/俊浩/志勋/永植/相宇/炳哲/光洙/正浩/泰民/贤宇/石甫/大成/德守/斗植/万石/甲石/顺吉/成万/奉吉/敏俊/道允/时宇/俊瑞/夏俊/宇振/在民/承宪/东建/贤俊','智恩/秀珍/敏静/惠英/善美/恩惠/玉顺/英淑/美京/贞淑/恩珠/瑞妍/智媛/恩智/顺伊/粉伊/末顺/福姬/秀妍/河恩/智友/瑞允/夏恩/允瑞/多恩/彩媛/明淑/贞子/顺任/英姬','金/李/朴/崔/郑/姜/赵/尹/张/林/韩/吴/徐/申/权/黄/安/宋/柳/洪/全/高/文/梁/孙/裴/白/许/南/卢','han','稻农/渔民/陶工/木匠/织工/盐工/赶集小贩/樵夫/铁匠/挑夫'],
  eastafrica:['阿贝贝/海尔/特斯法耶/格塔丘/奥蒂诺/卡马乌/姆万吉/基普乔格/奥乔拉/伊萨亚斯/约哈内斯/穆格/基巴基/恩贡吉/瓦伊纳伊纳/奥佩卡/鲁托/穆塞韦/卡加梅/姆布古阿','阿斯特/梅塞雷特/蒂鲁内什/万吉鲁/阿基尼/纳卡托/阿特诺/扎拉/默西/伊吉/万布伊/尼亚姆布拉/阿戴/阿约/奇波/赫鲁伊/梅克德斯/洛姆/卡内姆/基莫','特斯法耶/格布雷/梅科宁/卡马乌/姆万吉/奥蒂诺/基普罗诺/奥乔拉/穆加贝/恩卡塔/奥孔/瓦玛拉/阿伯拉/德斯塔/海莱/卡伊塔/基贝特/姆巴加/尼雷尔/奥丁加','wrap','牧人/农人/咖啡农/织工/铁匠/赶集小贩/渔民/制陶人/挑水人'],
  turkish:['穆斯塔法/艾哈迈德/穆罕默德/哈桑/奥斯曼/埃姆雷/布拉克/凯末尔/阿尔斯兰/哈坎/切廷/厄梅尔/塞利姆/伊布拉欣/叶尔丹/穆拉特/巴伊拉姆/塔尔坎','艾谢/法特玛/泽伊内普/埃利夫/梅尔维/哈蒂杰/埃米内/居尔/塞维姆/艾丝拉/德米特/尤尔达/图芭/居尔泰金/菲丽兹/纳兹勒','耶尔马兹/卡亚/德米尔/沙欣/切利克/阿伊丁/厄兹蒂尔克/阿尔斯兰/多安/科奇/于尔德兹/奥兹坎/恰克尔/科尔克马兹','wrap','农人/织毯工/牧人/陶工/铜匠/面包师/驼队帮工/香料商贩'],
  russian:['伊万/德米特里/谢尔盖/阿列克谢/米哈伊尔/尼古拉/安德烈/弗拉基米尔/鲍里斯/尤里/瓦西里/彼得/亚历山大/格里高利/费奥多尔/帕维尔/列昂尼德/维克多','娜塔莎/奥尔加/伊琳娜/塔季扬娜/安娜斯塔西娅/叶卡捷琳娜/玛丽亚/斯维特兰娜/柳德米拉/加琳娜/叶莲娜/瓦莲京娜/尼娜/达里娅/克谢尼娅/阿克西尼娅','伊万诺夫/彼得罗夫/斯米尔诺夫/波波夫/索科洛夫/库兹涅佐夫/莫罗佐夫/沃尔科夫/列别杰夫/科兹洛夫/诺维科夫/费多罗夫/米哈伊洛夫/巴甫洛夫/谢苗诺夫/斯捷潘诺夫','cap','农奴/伐木工/铁匠/马车夫/织工/磨坊工/渔民/皮匠/面包师'],
  british:['约翰/威廉/托马斯/詹姆斯/乔治/亨利/理查德/爱德华/查尔斯/罗伯特/沃尔特/休/杰弗里/弗雷德里克/阿瑟/哈里/奥利弗/杰克','玛丽/伊丽莎白/安妮/简/玛格丽特/凯瑟琳/艾丽丝/萨拉/埃莉诺/艾米莉/夏洛特/艾达/弗洛伦斯/伊迪丝/露西/格蕾丝','史密斯/琼斯/威廉姆斯/布朗/泰勒/戴维斯/埃文斯/威尔逊/约翰逊/罗伯茨/沃克/赖特/汤普森/怀特/休斯/格林/霍尔/伍德','cap','佃农/磨坊工/牧羊人/制鞋匠/铁匠/裁缝/面包师/码头工/织工'],
  iberian:['胡安/何塞/安东尼奥/弗朗西斯科/曼努埃尔/佩德罗/迭戈/米格尔/路易斯/费尔南多/阿隆索/罗德里戈/哈维尔/巴勃罗/卡洛斯/哈辛托','玛丽亚/卡门/伊莎贝尔/安娜/胡安娜/伊内斯/卡塔利娜/露西亚/特蕾莎/罗莎/皮拉尔/多洛雷斯/梅塞德斯/埃尔维拉','加西亚/费尔南德斯/冈萨雷斯/罗德里格斯/洛佩斯/马丁内斯/桑切斯/佩雷斯/戈麦斯/马丁/希门尼斯/鲁伊斯/埃尔南德斯/迪亚斯/莫雷诺/阿尔瓦雷斯','cap','佃农/牧羊人/葡萄农/铁匠/裁缝/面包师/渔民/陶工'],
  italian:['朱塞佩/乔瓦尼/安东尼奥/马可/卢卡/弗朗切斯科/彼得罗/保罗/洛伦佐/亚历山德罗/安德烈亚/马泰奥/朱利奥/恩里科/卡洛/菲利波','玛丽亚/朱莉娅/索菲娅/基娅拉/弗朗切斯卡/卢恰/罗莎/安娜/埃莱奥诺拉/比安卡/卡特琳娜/伊莎贝拉/阿尔达/朱塞平娜','罗西/鲁索/费拉里/埃斯波西托/比安奇/罗马诺/科伦坡/里奇/马里尼/格雷科/布鲁诺/加洛/孔蒂/德卢卡/科斯塔/乔达诺','cap','佃农/葡萄农/石匠/铁匠/织工/面包师/渔民/陶工/羊毛工'],
  french:['让/皮埃尔/路易/米歇尔/菲利普/弗朗索瓦/雅克/亨利/安德烈/勒内/纪尧姆/尼古拉/于贝尔/埃蒂安/朱利安/马蒂厄','玛丽/让娜/凯瑟琳/伊莎贝尔/苏菲/卡米耶/玛格丽特/路易丝/安托瓦内特/克莱尔/玛蒂尔德/朱丽叶/若瑟芬/伊莲娜','马丁/贝尔纳/杜邦/迪朗/勒菲弗/莫罗/西蒙/洛朗/米歇尔/加尼耶/卢梭/布朗/吉拉尔/博纳尔/勒梅特/富尼耶','cap','佃农/葡萄农/磨坊工/铁匠/裁缝/面包师/织工/马车夫'],
  brazil:['若昂/若泽/安东尼奥/弗朗西斯科/卡洛斯/保罗/佩德罗/卢卡斯/加布里埃尔/拉斐尔/马科斯/路易斯/费利佩/蒂亚戈/达尼洛/马特乌斯','玛丽亚/安娜/弗朗西斯卡/安东尼娅/阿德里亚娜/朱莉安娜/玛西娅/费尔南达/帕特里夏/阿琳/卡米拉/布鲁娜/莱蒂西亚/拉丽莎','席尔瓦/桑托斯/奥利维拉/苏扎/罗德里格斯/费雷拉/阿尔维斯/佩雷拉/利马/戈麦斯/科斯塔/里贝罗/马丁斯/卡瓦略/阿劳若/梅洛','modern','农人/甘蔗工/咖啡农/渔民/店员/司机/厨师/裁缝'],
  vietnam:['文雄/文明/明俊/德胜/春长/光海/国宝/文安/成功/文勇/玉山/德寿/文战/友福/春福/世荣/克孝/文才','氏兰/氏梅/氏香/秋江/玉英/氏和/凤/春花/氏莲/金银/氏燕/青竹/氏翠/秋菊/氏玄/明珠','阮/陈/黎/范/黄/潘/武/邓/裴/杜/胡/吴/段/林/丁/郑','drape','稻农/渔民/编篮人/陶工/船夫/赶集小贩/织工/木匠'],
  thai:['颂猜/巴颂/索拉/阿南/差猜/威猜/通猜/他信/班汉/沙玛/巴育/颂萨/他威/甘朋/差瓦立/汶玛','玛丽/素帕/玛莉卡/甘雅/帕维/拉妲/娜帕/素达/尼帕/英拉/帕丽/婉娜/素丽/金达/萍萍','西里/差伦/本纳/通普/萨瓦特/甘塔/西那瓦/占西里/素旺/本雅/差猜旺/通塔/拉达纳/西塔','drape','稻农/渔民/编篮人/船夫/赶集小贩/织工/木匠/象夫'],
  filipino:['何塞/胡安/马里亚诺/安德烈斯/罗德里戈/马克/约翰/安东尼奥/曼努埃尔/拉蒙/费迪南/贝尼尼奥/埃米利奥/弗朗西斯科/维森特/阿波利纳里奥','玛丽亚/罗莎/卡门/克里斯蒂娜/安娜/玛丽/科拉松/格洛丽亚/特蕾西塔/莉萨/梅/约瑟芬/内妮/米拉','桑托斯/雷耶斯/克鲁斯/巴蒂斯塔/奥坎波/门多萨/加西亚/托雷斯/德拉克鲁斯/阿基诺/马科斯/拉莫斯/弗洛雷斯/维拉/卡斯蒂略/纳瓦罗','drape','稻农/渔民/编篮人/船夫/赶集小贩/椰农/木匠/裁缝'],
  southasiaMuslim:['穆罕默德/阿里/艾哈迈德/伊姆兰/法鲁克/哈米德/拉希德/阿卜杜勒/卡里姆/努尔/扎法尔/阿米尔/赛义德/伊尔凡/纳维德/塔里克/哈桑/乌斯曼','法蒂玛/艾莎/赛玛/纳斯琳/拉齐娅/沙巴娜/鲁克萨娜/萨尔玛/扎希达/马丽娅姆/努斯拉特/塔斯林/菲尔多斯/希琳/纳迪娅/萨迪娅','汗/阿里/谢赫/乔杜里/拉希德/侯赛因/马利克/艾哈迈德/拉赫曼/卡齐/米尔扎/巴特/布托/伊斯兰/卡比尔/阿夫里迪','drape','农人/织工/陶工/牧人/香料商贩/铁匠/船夫/裁缝'],
  ocean:['塔内/拉基/马努/塔瓦/特阿里基/马伊/塔维/库佩','莫阿娜/特阿罗哈/阿罗哈/玛拉玛/阿塔/海妮/蕾阿/玛纳','南风/海鸟/白浪/繁星','woven','捕鱼人/采集者/编席人/独木舟匠/种植者'],
};
const NAME_ADDITIONS=new Map(`japan|健太/健一/修一/清志/清太/庄吉/寅吉/定次郎/茂吉/源助/友吉/正夫/宏/信夫/一平/直人/洋介/诚/稔/义男/武志/仁/浩二/春夫/雅人/胜次/光男/吉郎/嘉一/文太/宗吉/新太/庄助/次平/长吉/银次|千代子/富美/登美/房子/节子/八重/阿竹/静江/鹤子/绫子/咲/时江/芳子/千春/初江/美代/清/百合/早苗/惠/信子/秋子/冬子/阿绢/阿染/阿雪/阿鹭/阿藤/阿常/阿绫/阿叶/阿鹤|铃木/渡边/伊藤/中村/斋藤/山田/佐佐木/山口/松本/木村/林/清水/山崎/森/阿部/池田/桥本/石川/前田/藤田/冈田/长谷川/村上/近藤/坂本/远藤/青木/藤井/西村/福田/太田/三浦/竹内/中岛/小川/高田/宫本/平野/星野/黑田/东野/山下/岛田/水野/小野/大野
india|阿肖克/维克拉姆/钱德拉/帕万/阿尔琼/卡兰/拉詹/苏里亚/拉梅什/马赫什/克里希纳/维奈/贾亚/巴斯卡尔/拉古/莫汉/卡皮尔/纳文/尼拉杰/桑贾伊/拉凯什/巴拉特/萨钦/西达尔特/普拉卡什/希夫/纳拉扬/格文德/达摩达尔/帕塔布|萨维特丽/阿努帕玛/迪帕/吉塔/塔拉/安贾莉/妮莎/罗希妮/苏妮塔/阿尔蒂/帕尔瓦蒂/迦耶特丽/拉迪卡/拉丽塔/乌莎/雷努卡/萨罗贾/拉克希米/尼鲁帕玛/卡吉尔/纳莉妮/桑吉塔/普莉娅/科马尔/马杜/蒂普蒂/普娜姆/希玛/沙希/阿帕尔娜|辛格/普拉萨德/班纳吉/穆克吉/查特吉/博斯/罗伊/戈什/乔杜里/德赛/帕特尔/梅塔/沙阿/乔希/奈尔/雷迪/拉纳/萨克塞纳/提瓦里/潘迪/特里帕蒂/萨哈/瓦尔马/阿加瓦尔/索尼/达万/杜贝/钱德拉/帕尔/巴特/比斯瓦斯/巴苏/戈帕尔/米什拉
tamil|拉曼/苏布拉马尼/卡尔提克/森蒂尔/阿拉甘/穆鲁甘/卡蒂雷桑/维韦克/阿南坦/马尼/戈文丹/坦加拉杰/阿里武/乌达亚/巴拉/阿肖甘/伊兰科/阿拉温丹/佩鲁马尔/维拉萨米|阿比拉米/安达尔/帕瓦伊/玛杜米塔/伊妮雅/库穆达/莉拉/卡纳吉/泰纳莫莉/玛尼梅加莱/莫莉/瓦迪武/罗哈妮/扬妮/赛尔瓦妮/穆迪拉西/阿穆塔/维贾亚/帕瓦娜/普妮塔|拉曼/塞尔万/穆鲁甘/纳塔拉詹/拉詹/苏布拉马尼/维拉潘/萨米纳坦/甘地桑/坦加韦尔/马尼卡姆/桑卡兰/钱德兰/瓦苏德万/帕拉尼萨米/拉贾戈帕尔/帕提班/帕拉尼阿潘
indoModern|维迪/德维安/阿古斯/哈迪/苏里亚/法查尔/法兹里/拉赫马特/尤素夫/萨利姆/亨德拉/班邦/埃科/维万/艾哈迈德/伊尔凡/迪马斯/古纳万/拉姆丹/尤迪/安德里/卢克曼/达尼/阿克巴|拉赫玛/妮萨/萨尔玛/西蒂/伊卡/丽斯塔/诺维/普特丽/恩达/英妲/阿妮莎/尤妮/尤莉娅/娜迪娅/伊达/梅兰蒂/尤维塔/里斯玛/维娜/妮娅/维蒂/拉蒂/卡蒂卡/阿德莉娜|普拉塔玛/努格拉哈/库斯马/普拉博沃/维博沃/哈迪安托/苏桑托/拉哈约/哈亚特/古纳万/乌塔马/阿迪亚/维多多/普尔诺莫/维纳塔/维拉万/潘格斯图/菲特里/乌塔米/塞蒂亚万/阿古斯蒂安/普尔巴/普尔纳马/德维
southeast|索克/蒙/洛/维猜/披耶/素拉/坤猜/颂猜/玛尼/达拉/苏湾/銮/占提/阿塔/苏曼/达图/苏提/古奈/蓬拉/班亚|玛丽/素丽/芭达/娜拉/索帕/布萨/诺拉/妮拉/占帕/班迪/苏妮/萨尼/维妮/玛莱/苏万娜/达妮/利拉/蒂拉/班妲/苏达|棕榈湾/雨后谷/椰树村/河上渡口/金稻坡/雾谷/莲塘/东河村/白沙洲/山脚村/竹林寨/芒果园/银叶坡/清水岸/南港/东岸/渔网村/芦苇湾/绿田/山雨
iran|阿扎特/阿尔沙克/贝赫拉姆/阿拉什/纳里曼/罗斯塔姆/达里安/凯霍斯鲁/凯卡乌斯/霍斯鲁/博尔佐伊/格尔沙斯普/萨姆/扎尔/伊斯凡迪亚尔/帕巴格/帕尔斯/米尔班/法里博尔兹/巴赫曼|戈尔杜耶/迪娜格/阿塔班努/法兰吉斯/古尔达法丽德/塔赫米娜/霍姆娅/布兰/阿扎尔米多赫特/帕丽卓/古尔沙赫/迪尔娅/苏珊/纳希德/法兰吉丝/米赫兰吉兹/赛塔蕾/米娜/罗克莎娜/沙赫巴努|米赫兰/苏伦/卡伦/达比尔/帕尔斯人/山口人/东谷人/赫卡尼亚人/西河人/帕提亚人/石渠人/高地人/驿道边/丝路人/麦地人/雪山谷/枣园人
persian|阿米尔/哈桑/礼萨/贾瓦德/阿里礼萨/法尔赞/佩曼/帕尔萨/达里尤什/阿什坎/卡姆兰/费里敦/沙欣/纳维德/拉明/法尔希德/阿尔曼/莫森/阿夫辛/沙普尔/索赫拉布/拉赫曼/阿卜杜拉/穆罕默德/马哈茂德|纳尔吉丝/沙赫尔扎德/法蒂玛/哈尼耶/佐赫拉/帕万内/罗娅/索玛娅/阿扎德/法尔扎娜/达莉娅/阿芙莎奈/帕丽娜兹/内达/纳希德/芭哈蕾/西敏/玛赫莎/古丽/蕾哈内/比塔/梅利卡/阿祖/法伊泽|侯赛因扎德/阿巴西/马赫达维/伊斯梅利/塔巴塔巴伊/贾法里/穆萨维/拉马扎尼/巴赫蒂亚里/贾利利/纳贾菲/艾哈迈迪/雷扎伊/萨法里/哈希米/扎雷/扎德/沙里菲/莫拉迪/穆罕默迪/阿德利/萨迪吉/纳德里
swahili|姆维尼/萨义德/贾比尔/哈吉/阿卜杜拉/巴拉卡/拉希迪/拉贾布/阿卜杜勒/苏莱曼/奥斯曼/姆巴拉克/扎基/塔里克/扎伊德/亚辛/巴卡里/萨米/奥马里/萨利姆/乌马里|雷赫玛/内玛/瓦尔达/娜迪拉/萨比娜/布希拉/菲尔达乌丝/朱玛娜/祖赫拉/赛达/茹凯亚/萨尔玛/迪娜/阿姆拉/萨菲亚/哈迪娅/娜吉玛/萨布里娜/哈比巴/琳达|谢赫/马布鲁克/哈米斯/奥马里/阿卜迪/萨义迪/哈马迪/祖贝里/萨利姆/穆巴拉克/马瓦利/拉希迪/贾马利/巴卡里/奥斯曼/马苏迪/卡拉马/姆卡帕/哈鲁尼/姆温多
nileLate|阿基拉斯/季米特里奥斯/阿波罗尼奥斯/狄奥斯库罗斯/赫耳墨斯/菲拉蒙/尤多罗斯/皮洛斯/忒翁/帕福努提奥斯/赫利奥多罗斯/奥里翁/欧克利德/墨南德/尼卡诺尔/阿明塔斯/伊西多尔/索塔斯/马里诺斯/约安尼斯|克娄狄娅/安菲忒娅/伊西多拉/塔西翁/克丽托/索特莉娅/赫耳弥奥涅/狄迪墨/阿斯克勒庇娅/伊瑞妮/赫利俄多拉/泽诺比娅/欧律狄刻/阿尔西诺厄/尼卡瑞忒/忒娥多拉/尤菲米娅/卡莉丝忒/阿波罗尼娅/马尔基娅|河湾人/渡口人/亚历山大里亚人/北岸人/奥克西林库斯人/谷仓户/棕榈岸/沙洲人/捕鱼户/西岸人/陶院户/东市人/海门人/白沙岸/石桥户/谷渠人/灯塔边/榕荫里
westAncient|阿比拉姆/阿比苏/阿希塔布/伊什塔尔丁/纳丁/贝勒乌苏尔/舒鲁马/伊里布/萨马什/阿舒尔/西努赫/扎吉吉/舒伊利舒/塔拉姆/达甘/亚迪努/哈尼什/萨拉鲁/乌尔南穆/纳姆塔尔/萨贡/拉巴希/扎库/塔里布/巴尼/伊鲁苏/萨迪/古杜/卡鲁|阿拉特/贝尔蒂娅/阿比什蒂/阿玛吉娜/乌布拉/达姆琪娜/塔丽塔/亚拉娅/沙拉/努伽/伊鲁莎/穆比拉特/兰姆阿尼/塔米娅/阿马希/阿迪姆/西拉娅/艾亚娜/巴乌/尼娜娅/拉姆娅/伊什哈拉|南渠人/陶户之家/芦苇渡/牧羊人家/盐道边/木梁巷/枣园户/城西人/河湾人/砖窑户/谷仓人/南门户/芦席人/石阶户/东岸人/井边人/旧城人/泥塔人/长渠人/渡桥户/织坊人
west|阿卜杜拉/萨义德/法伊萨尔/阿卜杜勒拉赫曼/哈姆扎/奥斯曼/萨巴赫/巴希尔/祖海尔/纳比勒/马哈茂德/哈立姆/哈鲁恩/尤尼斯/扎卡里亚/萨米尔/瓦利德/纳赛尔/哈比卜/贾比尔/阿巴斯/哈基姆/马万/拉希德/优努斯/塔里克/伊德里斯/卡西姆|拉妮娅/丽姆/努尔/萨娜/马纳尔/萨菲娅/玛莉卡/阿米拉/萨米拉/拉希达/瑞玛/哈比芭/海法/穆妮拉/阿迪莱/丽玛/萨哈尔/赫巴/达莉娅/拉赫玛/娜瓦尔/扎赫拉/拉蒂法/拉玛/哈拉/娜吉娅/苏阿德/芭丝玛|阿里/赛义德/祖海尔/哈立德/易卜拉欣/法里德/奥马尔/阿卜杜拉/哈鲁恩/纳赛尔/祖贝尔/瓦利德/雅各布/扎卡里亚/奥斯曼/拉希德/阿明/努尔/卡里姆/卡西姆/苏莱曼/哈姆扎/阿萨德/马赫迪/贾比尔/亚辛/拉曼/哈基姆/伊德里斯/哈菲兹
mediterranean|奥卢斯/德基穆斯/塞克斯图斯/奎图斯/普布利乌斯/提比略/瓦罗/盖尔曼/波利比乌斯/德米特里奥斯/克莱奥墨涅斯/泰奥多罗斯/尼科劳斯/奥勒留/塞维鲁斯/格拉库斯/卢菲努斯/诺尼乌斯/卡托/马鲁斯/阿盖乌斯/庞培/伊里涅乌斯/利西马科斯/阿加托斯|克劳狄娅/科尔内利娅/瓦莱里娅/塞维拉/玛尔琪娅/特蕾娅/普布莉娅/卢琪娅/维比娅/普里斯卡/伊瑞涅/克莱奥/阿斯帕西娅/忒娥多拉/安提戈涅/阿尔西诺厄/卡莉斯托/黛米特拉/泽诺比娅/娜伊丝/欧多拉/蓓萝/安东妮娅/普拉西狄娅|尤利乌斯/塞尔维利乌斯/安东尼乌斯/奥克塔维乌斯/克劳狄乌斯/埃米利乌斯/曼利乌斯/梅特鲁斯/卢基利乌斯/安涅乌斯/韦图里乌斯/萨尔维乌斯/波尔基乌斯/维比乌斯/赫拉克利德/尼科马库斯/阿波罗多罗斯/阿提卡人/山城人/克里特人/港口人/洛克里人
europe|艾蒂安/米歇尔/皮埃尔/路易/卢卡/尼科洛/乔瓦尼/阿尔贝托/托尔斯滕/奥拉夫/雅各/安东/帕维尔/谢尔盖/米哈伊尔/扬内克/米洛什/约瑟夫/海因里希/弗里德里希/奥托/恩斯特/菲利普/康拉德/埃米尔/奥斯卡/亚瑟/罗伯特/乔治/埃德蒙/西蒙/埃利亚斯/雨果/格雷戈尔/鲁道夫/阿尔诺/伊萨克/古斯塔夫/威廉/艾伯特|埃莉诺/艾格尼丝/伊达/尤利娅/卡罗琳/塞西尔/萝莎莉/路易莎/伊莎贝尔/布丽吉特/马格达莱娜/安东尼娅/伊丽娜/维拉/娜佳/奥尔加/伊莉娅/尤迪特/阿德莱德/卡特琳/埃尔莎/格蕾特/露西娅/特蕾莎/维多利亚/简/奥黛丽/露丝/艾娃/伊莲/克拉拉/伊迪丝/娜塔莉/伊冯娜/诺拉/米娜/塞西莉娅/阿尔玛/路易丝|布朗/沃克/库珀/贝内特/克拉克/威廉斯/哈里斯/摩尔/刘易斯/杜朗/勒鲁瓦/佩蒂/莫罗/卢梭/加尼耶/拉科斯特/韦伯/瓦格纳/霍夫曼/施奈德/舒尔茨/科赫/鲍尔/迈尔/鲁索/罗西/马里诺/罗马诺/科斯塔/贝利尼/孔蒂/贝尔蒂/沃伊切赫/科瓦尔斯基/泽林斯基/瓦西里耶夫/彼得罗夫/伊万诺夫/斯米尔诺夫/洛伦岑/拉尔森/安德森/林德/尼尔森/扬森/梅耶尔/德弗里斯/范戴克/斯文松/埃里克松/穆勒/戈尔斯基/贝格/费舍/卡尔松/布鲁克纳/博伊尔/马伦
egypt|伊姆霍特普/哈普/哈艾姆瓦塞/帕塞尔/拉摩斯/帕内杰姆/乌杰哈托/卡伊/尼塞苏/图提摩斯/佩皮/奈赫西/佩涅布/梅鲁/门凯/阿蒙埃姆哈特/帕迪阿蒙/佩特奥西里斯/帕舍杜/图提/赫里霍尔/伊普伊/安凯夫/门图霍特普|萨特阿蒙/穆特诺杰梅特/塔奈赫梅特/塔塞瑞特/赫特菲尔丝/凯佩西特/伊妮娅/塔穆特/塔娜丝/塔乌赛尔/梅瑞特阿蒙/森涅布/伊泰特/海努特塔维/贝克塔蒙/塔拜凯特/塔舒/玛雅/蒂亚/穆特霍特普|南渠人/渡口人/芦苇塘/磨房户/麦场人/水渠边/陶窑户/棕榈地/北田户/西村人/驳船家/谷仓边/东岸人/河岛人/石阶户/矮屋村/长坡户/尼罗河南岸/河堤人/西港
africa|阿约德勒/巴巴通德/阿金/阿德巴约/奥贡/阿金拉德/奥拉瓦莱/科瓦米/夸西/科瓦库/科乔/塞库/马马杜/苏莱曼/阿马杜/萨利夫/巴卡里/拉明/穆萨/阿杜/夸比纳/夸梅纳/阿德昆勒/凯因德/泰沃/科拉/代伊/阿达马/图雷|阿贝米/阿约米德/博拉/博塞/叶通德/阿德托昆博/阿黛/莫伦尼凯/阿尤米/伊耶/阿基娅/阿科苏阿/阿菲娅/阿弗娅/阿吉奥娅/米娜塔/库姆巴/马丽亚玛/法蒂/宾图/艾萨塔/阿米纳塔/纳菲萨/娅辛/胡利娅/阿达娅/法图玛/阿德奥拉|奥卢瓦莱/阿金托拉/阿德巴约/阿德昆勒/奥科耶/恩沃苏/奥科夫/奥比/阿布巴卡尔/恩迪亚耶/凯塔/西塞/科内/特拉奥雷/库利巴利/卡马拉/巴/索乌/法耶/博阿滕/门萨/奥乌苏/奥塞/阿多/阿萨莫阿/阿杰曼/恩克鲁玛/阿克拉西/奥科福/丹夸
americaEarly|卡纳尔/阿卡尔/恰克/萨克/卡维尔/阿温/埃克/阿哈乌/帕卡尔/乌卡纳尔/卡维尔查克/哈萨乌/亚什/伊赫/奥塞洛特尔/夸乌特莫克/奥林/特佩乌/特拉洛克/尤卡特尔/阿卡特尔/索洛特尔/特拉科特尔/托纳提乌/伊茨特利|伊什塔布/娜阿尔/伊什卡亚/萨克妮克/伊莎兹/伊什查克/伊什卡维尔/伊什阿温/纳伊/萨西尔哈/奇马尔玛/奇瓦/伊兹塔/米斯特利/伊特萨/科约尔/阿亚乌特尔/查尔奇/夸乌什/纳耶莉/萨卡特尔/夸特莉库/阿措西|石阶/雨林边/盐湖岸/白花谷/西玉米坡/赤土/鹿径/清泉湾/蓝鸟/薄雾岭/绿羽/蜂房/晒谷地/东水泽/旧石路/山门/乌云/雁阵/羽冠/豹影/玉溪/墨岩/棕榈谷
andes|瓦伊纳/帕查克/孔多尔/帕查/楚基/皮斯科/万卡/马尤/科查/楚利/安卡/卡里/丘奇/康多里/坦博/查斯基/温图尔/亚瓦尔/曼科/威拉科查/阿塔瓦尔/萨里/塔里/阿查|科丽/楚斯皮/米斯基/阿利娅/伊玛/奎拉娅/莎拉/帕查娅/苏里/基丘/卡丽娅/米娜/乌尔皮/瓦伊塔/阿利亚娅/科察/图伊娅/奇斯卡娅/纳伊拉/瓦里/卡拉/萨伊丽/库伊莉|高谷/青坡/南梯田/羊驼路/雪山脚/盐田/东石桥/麦色坡/云隘/赤岭/崖边村/石屋/鹰谷/石渠/芦苇坡/雨后山谷/北河湾/青石/草坡/松石/山涧/石阶/冰泉
spanish|马特奥/马丁/佩德罗/安东尼奥/曼努埃尔/弗朗西斯科/加布里埃尔/阿尔瓦罗/伊格纳西奥/劳尔/费尔南多/埃米利奥/埃斯特班/赫苏斯/哈维尔/马科斯/塞尔希奥/丹尼尔/路西亚诺/圣地亚哥/阿德里安/冈萨洛/吉列尔莫/安德烈斯/莱昂/胡里奥/尼古拉斯/恩里克/奥斯卡/费利佩/维克托|伊莎贝尔/罗莎/路易莎/伊娃/阿德拉/瓦莱丽娅/安德烈娅/娜塔莉娅/罗萨莉娅/帕乌拉/何塞菲娜/布兰卡/特蕾莎/帕特里夏/阿莉西亚/卡塔莉娜/洛拉/伊雷妮/阿玛莉娅/塞西莉娅/艾米莉娅/莱奥诺尔/洛雷娜/莱蒂西娅/玛丽亚娜/格拉谢拉/多洛雷丝/弗洛伦西娅/露贝卡/埃斯梅拉达|冈萨雷斯/桑切斯/罗德里格斯/埃尔南德斯/费尔南德斯/希门尼斯/莫雷诺/罗梅罗/阿尔瓦雷斯/鲁伊斯/纳瓦罗/拉米雷斯/苏亚雷斯/穆尼奥斯/奥尔特加/德尔加多/卡斯蒂略/莫拉莱斯/格雷罗/努涅斯/莫利纳/埃雷拉/门多萨/巴尔加斯/卡斯特罗/维加/塞拉诺/卡布雷拉/罗哈斯/马林/罗萨莱斯/阿科斯塔/索托/罗萨斯/贝拉斯克斯/比利亚/萨拉萨尔/蒙特罗
north|亨利/爱德华/查尔斯/乔治/亚历山大/约翰/杰克/亨特/伊桑/利奥/塞缪尔/诺亚/卢卡斯/迈克尔/安德鲁/克里斯托弗/乔纳森/大卫/卢克/乔舒亚/内森/罗伯特/奥利弗/菲利普/保罗/亨德森/卡尔/亚伦/卡梅伦/路易斯/加布里埃尔/杰里米/塞巴斯蒂安/哈里/艾萨克/瑞安|凯瑟琳/格蕾丝/艾丽丝/简/玛蒂尔达/克莱尔/伊迪丝/诺拉/夏洛特/米娅/奥利维娅/艾娃/梅根/艾琳/安妮/塞西莉亚/露西/艾芙琳/伊莎贝拉/萨拉/乔安娜/海伦/丽贝卡/薇奥拉/萝丝/茱莉娅/塔拉/菲奥娜/埃莉诺/奥黛丽/多萝西/维多利亚/艾莉森/莱拉/茱恩/朱迪/蒂娜|琼斯/约翰逊/威廉姆斯/贝克/泰勒/沃克/怀特/刘易斯/李/霍尔/艾伦/扬/格林/金/赖特/斯科特/特纳/哈里斯/格雷/罗斯/摩根/库珀/彼得森/费舍尔/伍德/伯恩斯/沃德/菲利普斯/沃森/贝内特/科林斯/普莱斯/里德/布鲁克斯/凯利/桑德斯/科尔/福斯特/詹金斯/鲍威尔/佩里/朗/帕克/福特/海斯/博伊德/汉密尔顿/奥尼尔/麦克唐纳/贝尔/坎贝尔/格雷厄姆
ocean|赫米/塔伊/鲁阿/里基/卡伊/纳陶/泰阿/劳鲁/毛伊/佩卡/洛阿/纳里/科阿/法纳/塔穆/库卡/拉尼/普阿/凯卢阿/乌阿/塔伊里/马鲁/哈鲁/哈纳/奥罗/瓦伊/霍努|利娅/莫阿/纳娅/希内/阿妮/纳尼/阿诺/奥拉/泰玛/卡拉/西娜/阿洛菲/玛赫/阿劳/帕娅/乌里/欧内/卡拉娅/玛拉/丽妮/卡梅亚/玛伊/海娅/莱奥/哈伊/梅莉娅/海拉|南礁/海风/潮岸/海鸟湾/远帆/椰影/星潮/珊瑚滩/盐石/北湾/白浪崖/双礁/潮歌/赤沙/蓝礁/椰叶村/风洞/雨涌/星港/晨潮/岛背/礁石湾/沙舟/水鸟角/贝壳径`.split('\n').map(line=>{
  const [key,...lists]=line.split('|');
  return [key,lists.map(tokens)];
}));
const combineNames=(first,last,join='')=>tokens(first).flatMap(a=>tokens(last).filter(b=>a!==b).map(b=>a+join+b));
const CHINESE_SURNAMES=tokens('孙/胡/朱/马/罗/郑/梁/宋/谢/唐/许/韩/邓/曹/彭/曾/萧/田/董/袁/潘/于/蒋/蔡/余/杜/叶/程/魏/苏/吕/丁/任/卢/姜/崔/谭/廖/范/汪/陆/金/石/姚/邵/戴/夏/韦/贾/邱/白/方/侯/孟/龚/邢/万/尹/易/常/武/乔/贺/赖/文/施/齐/欧阳/司马');
const CHINESE_NAME_PARTS={
  chinaEarly:[
    ['昌/羽/成/武/启/丰/吉/安/季/平/昶/稷/仲/侯/勇/言/辛/齐/敖/苍/彭/骧/安/昌/午/丁/元/石/公/让/良/仪/修/戎/朔/和/永/福/简/商/谷/望/承/奚/牧/成/遂/康/喜/云/定/炎','伯/仲/季/叔/公/元/子','昌/安/和/吉/成/良/定/羽/谷/丰/云/修/平'],
    ['姬/姜/瑶/兰/婉/宁/桑/辛/芷/妤/玉/妍/琴/梅/蕙/桃/杏/芝/娴/茹/蓉/娟/华/素/静/竹/莲/云/清/黛/媛/仪/昭/和/婕/圆/茵/春/夏/秋/冬/燕/颜/娥/薇/珠/秀/巧/宜/安','兰/玉/素/清/小/文/季','桑/宁/华/秀/兰/竹/云/春/静/珠/妍/婉/芝'],
  ],
  chinaImperial:[
    ['','明/景/文/德/元/子/世/庆/安/仲/伯/守/彦/承/永/思/怀/正/允/惟/志/清/道/宗/立/继/维/光/良/茂/敬/友/有/从/希/崇/克/载/延/兴','远/和/安/宁/明/成/善/义/文/平/泰/修/林/松/柏/泉/山/彦/清/达/信/庆/康/贤/礼/章/民/仁/德/志/行/正/直/功/福/富/寿/荣/良/玉/春/惠/乐/谦/望/立/业/方/同/宽/实/深/新/显/学/济/川/定'],
    ['','玉/素/静/清/春/秋/小/阿/碧/桂/云/月/翠/兰/秀/瑞/映/宝/绣/巧/淑/香/采/芸/柔/锦/新/金/惠/珍/银/红/晓/丹/雪/海/紫/绮/绫/婉','月/娘/英/莲/桃/珠/梅/荷/禾/香/娥/兰/绣/菊/萍/云/春/秋/芳/华/芬/秀/霞/巧/兰/芝/玉/桂/玲/静/青/柔/意/明/容/仪/惠/龄/叶/果/菱/蓉/燕/芷'],
  ],
  chinaModern:[
    ['','建/志/子/文/明/永/浩/海/嘉/立/国/伟/兴/泽/宇/书/思/启/承/俊/德/向/光/康/瑞/荣/宏/强/振/正/家/远/昊/景/晨/晓/华/冠/新/东/旭/松/云','国/远/航/民/泽/宇/安/然/成/平/乐/新/峰/伟/华/坤/强/林/松/博/杰/铭/瑜/皓/轩/辰/军/栋/辉/阳/志/明/松/洋/帆/宁/凯/昱/谦/阳/磊/哲/彬/清/康/川/祥/凡/勇/良/仁/恒/昕/昊/超/腾'],
    ['','雨/晓/丽/秋/思/佳/欣/子/文/慧/静/玉/芳/梦/若/可/宁/清/诗/婉/芷/舒/语/含/怡/雪/明/心/慕/佩/书/嘉/沐/锦/晨/小/悦/依/梓/瑾/星/婧/钰','桐/梅/华/萍/宁/怡/悦/涵/静/薇/珍/敏/芬/颖/慧/淇/岚/雯/蕊/晴/雨/瑶/菲/兰/琳/琪/媛/雅/洁/婧/敏/萱/瑾/媛/珊/韵/希/萌/玲/欣/可/夏/然/琦/倩/彤/燕/霞/妍/姗/曼/乐/笑/芮/歆'],
  ],
};
const EARLY_BYS=combineNames('赤/白/青/灰/远/冷/暖/斜/浅/深/薄/晚/晨/长/矮/静/南/北/东/西/野/初/细/旧/新','石/风/雨/溪/羽/砂/雾/星/原/松/枝/崖/坡/湾/鹭/雀/浪/谷/岸/云/火/林');
const EARLY_FIRST=[
  combineNames('阿/纳/伊/乌/桑/塔/洛/哈/米/卡/安/苏/达/库/图/巴/玛/多/亚/帕/格/布/诺/拉/努/奥/雅/兰/姆/凯/尤/吉/蒙/陶/扎/古','卡/鲁/塔/安/罗/努/姆/克/瓦/蒙/勒/托/奎/坦/昆/都/凯/图/格/科/森/木/克安/罗克/库达/西/纳/达/穆/拉'),
  combineNames('伊/娜/乌/阿/艾/米/苏/塔/玛/拉/妮/露/达/茉/安/卡/雅/丽/夏/尤/莉/娅/莎/洛/梅/茵/珂/琪/希/萨/芙/爱','拉/娜/玛/沙/纳/卡/安/娅/露/莉/露亚/琪/莎/琳/尼/希/妮/雅/妲/阿/娅拉/兰/米/雅娜/拉米/薇/西/达/伊娜/夏'),
];
const NAME_POOLS=Object.fromEntries(Object.entries(PROFILES).map(([key,[male,woman,family]])=>{
  const base=[male,woman,family].map(tokens);
  const additions=NAME_ADDITIONS.get(key)??[[],[],[]];
  const expanded=base.map((list,i)=>list.concat(additions[i]));
  if(key==='early'){
    expanded[0].push(...EARLY_FIRST[0]);
    expanded[1].push(...EARLY_FIRST[1]);
    expanded[2].push(...EARLY_BYS);
  }
  if(CHINESE_NAME_PARTS[key]){
    CHINESE_NAME_PARTS[key].forEach(([single,first,last],i)=>{
      if(single)expanded[i].push(...tokens(single));
      expanded[i].push(...combineNames(first,last));
    });
    expanded[2].push(...CHINESE_SURNAMES);
  }
  return [key,expanded.map(list=>[...new Set(list)])];
}));
const SURNAME_PROFILES=new Set(['turkish','russian','british','iberian','italian','french','brazil','thai','filipino','southasiaMuslim','eastafrica','europe','west','india','africa','indoModern','mediterranean','spanish','north','persian','swahili']);
const calendar = year => year < 1 ? `公元前${1-year}年` : `公元${year}年`;
// Splits the broad cultures into the peoples who live there. Uses its own draw (extra), so nothing else about a person changes.
function nationalProfile(profile,region,year,extra){
  const {key,place}=profile,x=extra();
  if(key==='early')return region==='东非'&&year>=1000?{key:'eastafrica',place}:profile;
  if(region==='东亚'&&key.startsWith('china')&&year>-300&&x<.055)return {key:'korea',place:'朝鲜半岛'};
  if(key==='europe'){
    if(place==='不列颠群岛')return {key:'british',place};
    if(place==='伊比利亚半岛')return {key:'iberian',place};
    if(place==='东欧平原')return {key:'russian',place};
    if(x<.22)return {key:'italian',place:'意大利半岛'};
    if(x<.46)return {key:'french',place:'法兰西'};
    return profile;
  }
  if(key==='spanish'&&place==='南美大西洋沿岸')return {key:'brazil',place};
  if(key==='west'&&year>=1100&&x<.3)return {key:'turkish',place:'安纳托利亚'};
  if((key==='southeast'||key==='indoModern')&&year>=900){
    if(place==='中南半岛')return {key:'vietnam',place};
    if(place==='湄公河流域')return {key:'thai',place};
    if(year>=1600&&x<.4)return {key:'filipino',place:'菲律宾群岛'};
  }
  if(key==='india'&&year>=1200&&x<.32)return {key:'southasiaMuslim',place};
  return profile;
}
function culturalProfile(region, year, rng){
  if(year < -3199) return {key:'early', place:region};
  switch(region){
    case '东亚': {
      if(year > 600 && rng() < .09) return {key:'japan',place:'日本列岛'};
      const key = year < 500 ? 'chinaEarly' : year < 1949 ? 'chinaImperial' : 'chinaModern';
      return {key, place:pick(tokens('黄河流域/长江流域/关中/江淮/川盆地/珠江流域'),rng).replace('川盆地','四川盆地')};
    }
    case '南亚': {
      if(year < -1500) return {key:'early',place:pick(tokens('印度河流域/恒河平原/德干高原'),rng)};
      if(year >= -300 && rng()<.22) return {key:'tamil',place:pick(tokens('南印度沿岸/德干高原南缘'),rng)};
      return {key:'india',place:pick(tokens('恒河平原/印度河流域/德干高原'),rng)};
    }
    case '西亚': {
      if(year >= -750 && rng()<.28) return {key:year<650?'iran':'persian',place:'伊朗高原'};
      if(year < -200) return {key:'westAncient',place:'两河流域'};
      if(year < 650) return rng()<.42?{key:'iran',place:'两河流域'}:{key:'mediterranean',place:pick(tokens('安纳托利亚/黎凡特'),rng)};
      return {key:'west',place:pick(tokens('两河流域/阿拉伯半岛/黎凡特'),rng)};
    }
    case '欧洲': return {key:year < -900 ? 'early' : year < 500 ? 'mediterranean' : 'europe',place:pick(year < 500 ? tokens('地中海北岸/巴尔干半岛/意大利半岛') : tokens('莱茵河流域/伊比利亚半岛/中欧平原/多瑙河流域/不列颠群岛/东欧平原'),rng)};
    case '北非': return {key:year < -3100 ? 'early' : year < -300 ? 'egypt' : year < 640 ? 'nileLate' : 'west',place:year < 640 ? '尼罗河流域' : pick(tokens('尼罗河流域/马格里布'),rng)};
    case '东非': return year > 950 && rng()<.32 ? {key:'swahili',place:'东非沿岸'} : {key:'early',place:pick(tokens('东非大湖区/东非高原'),rng)};
    case '西非': return {key:year < 300 ? 'early' : 'africa',place:pick(tokens('尼日尔河流域/西非草原/几内亚湾沿岸'),rng)};
    case '东南亚': return {key:year < 500 ? 'early' : year < 1940 ? 'southeast' : 'indoModern',place:pick(tokens('中南半岛/湄公河流域/马来群岛'),rng)};
    case '美洲': {
      if(year < -1500) return {key:'early',place:pick(tokens('中美洲/安第斯山地/北美大陆'),rng)};
      if(year < 1500) return rng()<.54 ? {key:'americaEarly',place:year < 1300 ? '中美洲' : '墨西哥高原'} : {key:'andes',place:'安第斯山地'};
      if(year < 1620 || rng()<.74) return {key:'spanish',place:pick(tokens('墨西哥高原/中美洲/加勒比海沿岸/安第斯山地/南美大西洋沿岸'),rng)};
      return {key:'north',place:pick(tokens('北美东岸/北美内陆/北美西岸'),rng)};
    }
    default: return {key:year < 1000 ? 'early' : year < 1800 || rng()<.46 ? 'ocean' : 'north',place:year < 1000 ? '大洋洲' : pick(tokens('澳洲东岸/波利尼西亚群岛/南太平洋沿岸'),rng)};
  }
}
function profileName(profile,female,year,rng,id){return registerLatinName(profileNameBase(profile,female,year,rng,id),profile.key);}
function profileNameBase(profile,female,year,rng,id){
  const key=profile.key;
  const [male,woman,family]=NAME_POOLS[key],givenPool=female?woman:male;
  // Keep the same birth and lifespan random sequence as existing character IDs.
  const given=pick(givenPool,rng),suffix=pick(family,rng);
  const variant=randomFor(id,0x3c3ae271);
  if(key.startsWith('china')||key==='korea'||key==='vietnam')return suffix+given;
  if(key==='russian'&&female)return given+'·'+(suffix.endsWith('夫')?suffix.slice(0,-1)+'娃':suffix);
  if(key==='japan')return year<1875&&rng()<.8?given+'·'+suffix:suffix+given;
  if(key==='early'){
    const informal=year>=-3199||rng()<.55;
    return informal&&variant()<.08?given:suffix+'·'+given;
  }
  if(key==='west'&&year>650&&year<1860&&rng()<.57)return given+(female?'·宾特·':'·本·')+last(suffix.split('·'));
  const formal=SURNAME_PROFILES.has(key)&&(year>1500||rng()<.37);
  if(formal&&year>=1650&&['europe','spanish','north'].includes(key)&&variant()<.42){
    const second=pick(givenPool,variant);
    if(second!==given)return given+'·'+second+'·'+suffix;
  }
  return given+'·'+(key==='west'?last(suffix.split('·')):suffix);
}
const jobTable=text=>text.split('/').map(entry=>{const [name,weight]=entry.split('*');return [Number(weight??1),name];});
// Weights follow the rough share of each kind of work in its period; farming dominates until late in the twentieth century.
const MODERN_JOBS=[
  [2012,jobTable('农民*22/工厂工人*9/建筑工*6/小摊贩*5/店员*5/服务员*4/办公室职员*5/销售员*4/司机*3/外卖员*3/快递员*3/网约车司机*1.5/保安*2/清洁工*3/家政工*2/保姆*1/仓库工人*2/收银员*2/厨师*3/教师*3/护士*2/客服*2/维修工*2/电工*1/水管工*1/理发师*1/美甲师*.5/裁缝*1/渔民*1.5/矿工*1/会计*1.5/程序员*1.5/工程师*1.5/设计师*1/医生*1/警察*1/士兵*1/健身教练*.5/主播*.4/健身房前台*.3/搬家工人*.5/装修工*1.5/保险推销员*.6/药剂师*.4/牧民*1')],
  [1980,jobTable('农民*32/工厂工人*11/建筑工*5/小摊贩*5/店员*4/售货员*2/司机*3/出租车司机*1/办公室职员*5/纺织工*3/矿工*1.5/教师*3/护士*1.5/厨师*2/服务员*2/装卸工*2/维修工*2/电工*1/渔民*2/裁缝*1.5/理发师*1/会计*1/打字员*.6/邮递员*1/铁路工人*1/士兵*1.5/警察*.8/医生*.8/工程师*1/保安*1/清洁工*2/家政工*2/推销员*1/程序员*.3/牧民*1.2/伐木工*.5/焊工*.8')],
  [1950,jobTable('农民*45/工厂工人*9/建筑工*4/小贩*5/店员*3/纺织工*3/矿工*2/装卸工*2/司机*2/拖拉机手*1/教师*2.5/护士*1/职员*3/打字员*.8/电话接线员*.5/渔民*2/裁缝*2/铁匠*.6/木匠*1.5/士兵*2/佣人*2/洗衣工*1/理发师*.8/铁路工人*1/邮递员*.7/厨师*1.5/医生*.5/会计*.7/牧民*1.5/伐木工*.6/鞋匠*.6')],
  [1920,jobTable('农民*55/佃农*6/工厂工人*6/纺织工*3/矿工*3/码头工*2/小贩*4/店员*2/佣人*3/洗衣工*2/裁缝*2/木匠*2/铁匠*1/车夫*2/人力车夫*1/士兵*3/渔民*2/铁路工人*1/教师*1.5/职员*1.5/厨师*1/理发师*.6/邮差*.5/护士*.5/打字员*.3/牧民*2/鞋匠*.8')],
];
const SETTLED_JOBS=jobTable('雇工*1.5/佣人*1/士兵*.8/挑夫*.6/樵夫*.6/放羊人*.6/船夫*.5/石匠*.4/砖瓦匠*.4/铁匠*.4/洗衣工*.4/屠夫*.3/烧炭工*.3/皮匠*.3/车夫*.3/守夜人*.2/接骨人*.1');
const EARLY_MODERN_JOBS=jobTable('矿工*.4/水手*.4/磨坊工*.3/印刷工*.1');
const PROFILE_JOBS=Object.fromEntries(Object.entries(PROFILES).map(([key,profile])=>[key,tokens(profile[4]).map(role=>[AGRARIAN_WORK.test(role)?5:1,role])]));
function professionFor(key,year,age,rng){
  if(age<72)return '幼儿';
  if(age<168)return year>=1900&&rng()<.8?'学生':'孩童';
  if(age<216&&year>=1950&&rng()<.73)return '学生';
  const modern=MODERN_JOBS.find(([since])=>year>=since);
  if(modern)return weighted(modern[1],rng);
  const own=PROFILE_JOBS[key];
  if(key==='early'||year<-3000)return weighted(own,rng);
  const scale=own.reduce((sum,[weight])=>sum+weight,0)/16;
  const extra=(year>=1500?SETTLED_JOBS.concat(EARLY_MODERN_JOBS):SETTLED_JOBS).map(([weight,role])=>[weight*scale,role]);
  return weighted(own.concat(extra),rng);
}
// The ordinal is the position in the cumulative birth distribution, including the birth month.
// Cumulative birth ordinals at equally spaced calendar checkpoints.

const BIRTH_PERIODS=EPOCHS.map(([,epoch],i)=>{
  const end=epoch[1]===2027?2026*12+11:epoch[1]*12;
  const duration=end-epoch[0]*12;
  return {begin:epoch[0]*12,duration,last:last(BIRTH_ANCHORS[i]),epoch};
});
function monthOfBirth(id,epochIndex){
  const {begin,duration}=BIRTH_PERIODS[epochIndex];
  const edges=BIRTH_ANCHORS[epochIndex];
  let lo=0,hi=edges.length-1;
  while(lo<hi){
    const middle=(lo+hi)>>1;
    if(edges[middle]<id)lo=middle+1;
    else hi=middle;
  }
  const prior=lo?edges[lo-1]:(BIRTH_PERIODS[epochIndex-1]?.last??0);
  const firstMonth=Math.floor(duration*lo/edges.length);
  const span=Math.floor(duration*(lo+1)/edges.length)-firstMonth;
  return begin+firstMonth+Math.floor((id-prior-1)*span/(edges[lo]-prior));
}
// A post, not a description: "乾隆皇帝" is shown as 皇帝, "德国外交部长" as 外交部长, "唐朝将领" as 将领.
const TITLE_PREFIX=/^(美国|英国|法国|德国|苏联|苏俄|日本|印度|俄罗斯帝国|俄罗斯|俄国|奥斯曼|奥地利|意大利|伊拉克|土耳其|智利|加纳|肯尼亚|坦桑尼亚|新加坡|刚果|古巴|埃及|南非|沙特阿拉伯|巴基斯坦|朝鲜|越南|伊朗|莫卧儿|清朝|明朝|唐朝|唐代|北宋|南宋|西汉|东汉末年|东汉|蜀汉|曹魏|孙吴|东吴|武周|秦朝|秦国|齐国|战国赵国|战国|春秋|雅典|马其顿|罗马|东罗马|西罗马|迦太基|阿拉伯|倭马亚王朝|阿拔斯王朝|阿拔斯|塞尔柱|法蒂玛王朝|阿尤布王朝|蒙古帝国|蒙古|帖木儿帝国|萨法维王朝|卡扎尔王朝|孔雀王朝|托勒密王朝|阿卡德王国|古巴比伦|新巴比伦|古埃及|波斯|斯巴达|本都|伊庇鲁斯|英格兰与丹麦|英格兰|苏格兰|大不列颠|威塞克斯|丹麦|瑞典|普鲁士|哈布斯堡|神圣罗马帝国|神圣罗马|西班牙|卡斯蒂利亚|夏威夷|祖鲁|阿散蒂|马里帝国|印加|阿兹特克|蒲甘王朝|吴哥|东吁王朝|阮朝|越南陈朝|陈朝|南唐|后金|高句丽|吐蕃|匈人|德意志帝国|德川家|明郑|江户幕府|日本战国|战国|明治时期|美利坚联盟国|大哥伦比亚|南美独立战争|墨西哥革命|印度起义|古巴独立战争|海地革命|胡斯派|瓦拉几亚|波兰立陶宛|波兰|扎波罗热哥萨克|恩东戈与马坦巴|拉科塔部落|拉科塔战争|阿帕奇|迈索尔|马拉塔|伊斯兰教|基督教|天主教|唐代佛教|东晋佛教|陆军|海军|亚历山大麾下|切鲁西部族|国家或|苏联对外贸易|开国|早期|伊朗|英国陆军|法兰克|法兰克军队|蜀汉|奥斯曼海军|明朝水师|朝鲜水军|雅典海军)/;
function plainTitle(title){
  let t=String(title||'').split('、')[0];
  if(/皇帝$|^汉高祖$|^汉武帝$|^汉光武帝$|^隋文帝$|^唐太宗$|^唐玄宗$|^宋太祖$|^元世祖$|^明太祖$|^明成祖$/.test(t))return '皇帝';
  for(const [re,post] of [[/天皇$/,'天皇'],[/沙皇$/,'沙皇'],[/法老$/,'法老'],[/女王$/,'女王'],[/王后$/,'王后'],[/国王$/,'国王'],[/赞普$/,'赞普'],[/大汗$/,'大汗'],[/苏丹$/,'苏丹'],[/沙阿$/,'沙阿'],[/哈里发$/,'哈里发'],[/大公$/,'大公'],[/君主$/,'君主'],
    [/(创始人|创立者|开祖)$/,/王朝/.test(t)?'君主':'宗教领袖'],[/统治者$/,'君主'],[/核心人物$|宗教领袖$|圣徒运动领袖$/,'宗教领袖'],[/主席$/,'主席'],[/僧人$/,'僧人'],[/将领$/,'将领'],[/统帅$/,'统帅'],[/元帅$/,'元帅'],[/委员长$/,'委员长'],[/总督$/,'总督']])if(re.test(t))return post;
  for(let n=0;n<4;n++){const m=t.match(TITLE_PREFIX);if(!m||m[0].length>=t.length||t[m[0].length]==='教')break;t=t.slice(m[0].length);}
  return t;
}
function historicalIdentity(row){
  const [id,name,categoryIndex,title,birthMonth,birthDetail,birthDay,deathMonth,deathDetail,place,region,country,female,,qid,talents,originalName,looksEstimate,happyEstimate,deathDay]=row;
  const birth=Math.floor(birthMonth/12),month=birthMonth-birth*12;
  let profile=nationalProfile(culturalProfile(region,birth,randomFor(id,0x19ccfe83)),region,birth,randomFor(id,0x6e47a1c3)).key;
  if(['CN','TW','HK','MO'].includes(country))profile=birth<500?'chinaEarly':birth<1949?'chinaImperial':'chinaModern';
  if(country==='JP')profile='japan';
  if(['KR','KP'].includes(country))profile='korea';
  if(country==='MN')profile='chinaImperial';
  if(region==='欧洲')profile=birth<600?'mediterranean':'europe';
  if(country==='EG'&&birth<650)profile=birth<-330?'egypt':'nileLate';
  if(country==='US'||country==='CA'||country==='AU'||country==='NZ')profile='north';
  const life=deathMonth===null?null:Math.max(1,deathMonth-birthMonth-(deathDay!==undefined&&deathDay!==null&&deathDay<birthDay?1:0));
  const maxAge=life===null?Math.max(0,PRESENT_MONTH-birthMonth):life-1;
  const historical={
    category:HISTORICAL_CATEGORIES[categoryIndex],categoryIndex,title:plainTitle(title),originalName,qid,country,birthDetail,birthDay,deathDetail,looksEstimate,happyEstimate,
    occupation:row[22]??HISTORICAL_OCCUPATIONS.get(id),
    nameHant:row[20]??null,
    cbdb:row[21]!==undefined,
  };
  historical.tags=curatedTalents(HISTORICAL_EDITORIAL_TALENTS[id])
    .sort((a,b)=>a.rank-b.rank);
  // Per-source profiles stay separate; each is rendered in its own block.
  historical.cbdbProfile=cbdbProfileOf(id);
  historical.wikiProfile=wikiProfileOf(id);
  // The original estimates still feed the six-attribute model for legacy cards.
  historical.attributeTags=historicalProfile(id)?null:
    (id===CHIANG_ID?talents.map(([i,rank,tier])=>({i,rank,tier})):
      famousTalents(id,birth,categoryIndex,FAMOUS_CRAFT[name]??historical.occupation,talents.map(([i,rank,tier])=>({i,rank,tier}))))
      .sort((a,b)=>a.rank-b.rank);
  return {id,name,birth,month,birthMonth,maxAge,life,region,place,female:!!female,profile,historical};
}
// Extra talents for famous people, drawn from what their field calls for; the most famous get more, and some rank among history's top ten.
const FAMOUS_TALENT_POOLS={
  科学家:'逻辑推理/抽象思维/数量直觉/实验设计/好奇心/专注力/心算/工作记忆/测量/几何/图案辨识/空间推理/类比能力/毅力/细心/长期记忆',
  哲学家:'抽象思维/逻辑推理/类比能力/语言习得/写作/口才/好奇心/专注力/词汇量/想象力/长期记忆/冷静',
  国家或政府首脑:'领导力/谋略/说服力/口才/预判/冷静/抗压力/协商/感染力/面孔记忆/名字记忆/胆量/自律/适应力',
  将领:'谋略/领导力/预判/胆量/冷静/方向感/抗压力/耐力/驾驭/弓术/估距/好胜心/适应力/记路',
  大臣:'谋略/协商/条理性/说服力/文献整理/写作/口才/纠纷调解/会计/细心/耐心',
  宗教人物:'感染力/同理心/口才/毅力/讲故事/耐心/语言习得/自律/冷静/乐观',
};
// The first names are the person's signature talents.
const FAMOUS_OCCUPATION_POOLS=[
  [/^SOCCER/,'足球/身体协调/爆发力/反应速度/耐力/预判/好胜心/平衡感/运动模仿/弹跳力'],
  [/AMERICAN FOOTBALL/,'爆发力/身体协调/投掷准度/反应速度/耐力/好胜心/胆量'],
  [/BASKETBALL/,'篮球/弹跳力/身体协调/爆发力/反应速度/投掷准度/好胜心/耐力'],
  [/TABLE TENNIS/,'乒乓球/反应速度/手眼协调/预判/专注力/手稳/好胜心'],
  [/BOXER/,'拳击/爆发力/反应速度/耐力/耐痛/胆量/好胜心/身体协调'],
  [/MARTIAL/,'武术/身体协调/爆发力/反应速度/平衡感/自律/运动模仿/耐力'],
  [/SWIMMER/,'游泳/水性/耐力/爆发力/身体协调/自律'],
  [/CRICKETER/,'手眼协调/投掷准度/反应速度/身体协调/耐力/好胜心'],
  [/RACING/,'驾驶/反应速度/胆量/冷静/手眼协调/好胜心/预判'],
  [/ATHLETE/,'耐力/爆发力/身体协调/反应速度/好胜心/平衡感/自律'],
  [/CHESS/,'谋略/预判/工作记忆/专注力/逻辑推理/冷静/图案辨识'],
  [/COMPOSER/,'作曲/和声感/音高辨识/节奏感/乐器演奏/音色辨别/专注力/想象力'],
  [/MUSICIAN/,'乐器演奏/音高辨识/节奏感/和声感/音色辨别/手指灵活/感染力'],
  [/SINGER/,'歌唱/感染力/音高辨识/节奏感/音色辨别/舞蹈'],
  [/DANCER/,'舞蹈/节奏感/身体协调/平衡感/运动模仿/感染力'],
  [/PAINTER/,'绘画/色彩辨别/审美力/形状记忆/想象力/色彩记忆/手稳/空间推理'],
  [/CALLIGRAPHER/,'书法/审美力/手稳/形状记忆/专注力/写作'],
  [/COMIC ARTIST/,'绘画/讲故事/想象力/幽默感/形状记忆/审美力'],
  [/^ARTIST/,'绘画/审美力/想象力/创意联想/色彩辨别/雕刻'],
  [/SCULPTOR/,'雕刻/空间推理/手稳/审美力/形状记忆/毅力'],
  [/ARCHITECT/,'营造/空间推理/审美力/测量/几何/装饰设计/想象力'],
  [/FASHION DESIGNER/,'审美力/装饰设计/缝纫/色彩辨别/色彩记忆/想象力'],
  [/^DESIGNER/,'审美力/工业设计/装饰设计/平面设计/空间推理/想象力'],
  [/JOURNALIST/,'新闻采访/写作/口才/好奇心/词汇量/胆量'],
  [/WRITER/,'写作/讲故事/词汇量/想象力/语法感/诗歌/情绪感知/长期记忆'],
  [/FILM DIRECTOR|PRODUCER/,'导演/讲故事/审美力/想象力/领导力/电影摄影/剪辑/情绪感知'],
  [/COMEDIAN/,'幽默感/电影表演/口音模仿/感染力/运动模仿/情绪感知'],
  [/ACTOR/,'电影表演/感染力/口音模仿/情绪感知/运动模仿/幽默感'],
  [/MATHEMATICIAN/,'数量直觉/逻辑推理/抽象思维/心算/几何/图案辨识/工作记忆/专注力'],
  [/PHYSICIST/,'抽象思维/数量直觉/逻辑推理/实验设计/好奇心/心算/专注力'],
  [/ASTRONOMER/,'天文观测/数量直觉/几何/历法/测量/细心/好奇心'],
  [/CHEMIST/,'实验设计/细心/逻辑推理/好奇心/测量/嗅觉辨别'],
  [/BIOLOGIST/,'植物辨识/好奇心/细心/实验设计/图案辨识/耐心'],
  [/GEOLOGIST/,'测量/图案辨识/好奇心/细心/攀登/耐力'],
  [/COMPUTER/,'编程/逻辑推理/抽象思维/数据分析/数量直觉/软件架构'],
  [/INVENTOR/,'创意联想/机械维修/实验设计/空间推理/毅力/好奇心/电路维修'],
  [/ENGINEER/,'空间推理/测量/机械维修/数量直觉/营造/电路维修'],
  [/PSYCHOLOGIST/,'情绪感知/同理心/抽象思维/写作/逻辑推理/好奇心'],
  [/PHYSICIAN/,'护理/细心/同理心/草药辨识/逻辑推理/冷静'],
  [/LINGUIST/,'语言习得/语法感/词汇量/口音模仿/翻译/长期记忆'],
  [/HISTORIAN/,'文献整理/写作/长期记忆/语言习得/条理性/细心'],
  [/GEOGRAPHER/,'制图/方向感/测量/空间推理/好奇心/耐力'],
  [/ARCHAEOLOGIST|ANTHROPOLOGIST/,'好奇心/文献整理/细心/耐心/语言习得/图案辨识'],
  [/SOCIOLOGIST|POLITICAL SCIENTIST/,'抽象思维/写作/逻辑推理/数据分析/同理心/好奇心'],
  [/ECONOMIST/,'数量直觉/逻辑推理/抽象思维/数据分析/写作/预判'],
  [/BUSINESS/,'交易/谋略/预判/说服力/领导力/协商/会计'],
  [/LAWYER|JUDGE/,'口才/逻辑推理/说服力/纠纷调解/冷静/写作/长期记忆'],
  [/SOCIAL ACTIVIST/,'感染力/口才/说服力/毅力/同理心/领导力/胆量'],
  [/EXPLORER/,'方向感/胆量/航海/导航/耐力/适应力'],
  [/PILOT/,'飞行/飞行导航/冷静/反应速度/方向感/胆量'],
  [/ASTRONAUT/,'飞行/冷静/抗压力/耐力/反应速度/胆量'],
  [/PIRATE/,'航海/帆船操控/胆量/谋略/导航/领导力'],
  [/NOBLEMAN/,'驾驭/领导力/谋略/口才/审美力/弓术'],
  [/PUBLIC WORKER/,'条理性/协商/细心/耐心/文献整理/合作性'],
  [/POLITICIAN|DIPLOMAT/,'口才/说服力/协商/谋略/领导力/冷静/感染力'],
];
// What a few people are best known for, where the occupation on record points elsewhere.
const FAMOUS_CRAFT={'李小龙':'MARTIAL ARTS','迈克尔·杰克逊':'SINGER','弗雷迪·默丘里':'SINGER','鲍勃·马利':'SINGER','列奥纳多·达·芬奇':'PAINTER','玛丽·居里':'CHEMIST','王羲之':'CALLIGRAPHER','王献之':'CALLIGRAPHER','颜真卿':'CALLIGRAPHER','柳公权':'CALLIGRAPHER','欧阳询':'CALLIGRAPHER','怀素':'CALLIGRAPHER','米芾':'CALLIGRAPHER','赵孟頫':'CALLIGRAPHER','沃尔特·迪士尼':'COMIC ARTIST'};
const FAMOUS_CRAFT_NAMES=new Set(Object.values(FAMOUS_CRAFT));
// Occupations that are a role rather than a craft: their pool follows the person's category (ruler, general, minister...).
const FAMOUS_ROLE_OCCUPATIONS=/^(POLITICIAN|MILITARY PERSONNEL|NOBLEMAN|RELIGIOUS FIGURE|PHILOSOPHER|DIPLOMAT)$/;
const FAMOUS_FALLBACK='毅力/专注力/好奇心/冷静/适应力/想象力/口才/自律/长期记忆/细心';
const MIND_TALENTS=new Set('逻辑推理/抽象思维/数量直觉/心算/工作记忆/长期记忆/类比能力/谋略/预判/口才/说服力/语言习得/词汇量/语法感/空间推理/图案辨识/实验设计/几何/算术/专注力/规律学习/想象力/创意联想/写作/作曲/编程/领导力/协商/情景记忆/好奇心'.split('/').map(n=>ABILITY_INDEX_BY_NAME.get(n)).filter(i=>i!==undefined));
const BODY_TALENTS=new Set('耐力/爆发力/身体协调/反应速度/平衡感/握力/弹跳力/投掷准度/水性/耐痛/愈合力/耐寒/足球/篮球/乒乓球/拳击/武术/摔跤/游泳/舞蹈/攀登/运动模仿'.split('/').map(n=>ABILITY_INDEX_BY_NAME.get(n)).filter(i=>i!==undefined));
const famousOrder=id=>HISTORICAL_FAME_INDEX.get(id)??HISTORICAL_ROWS.length;
function famousPool(categoryIndex,occupation){
  // Rulers, generals, ministers, philosophers and religious figures are defined by their role; everyone else by their occupation.
  const occ=occupation||'',byRole=categoryIndex>=1&&categoryIndex<=5&&!FAMOUS_CRAFT_NAMES.has(occ)?FAMOUS_TALENT_POOLS[HISTORICAL_CATEGORIES[categoryIndex]]:null;
  return ((byRole??FAMOUS_OCCUPATION_POOLS.find(([re])=>re.test(occ))?.[1]??FAMOUS_TALENT_POOLS[HISTORICAL_CATEGORIES[categoryIndex]]??'')+'/'+FAMOUS_FALLBACK)
    .split('/').map(name=>ABILITY_INDEX_BY_NAME.get(name)).filter(i=>i!==undefined);
}
// Signature talent rank: the most famous are among history's best at it.
// Fame is not ability. Each famous person's card rarity follows what they could actually do:
// the all-time greats of their field are UR; most accomplished figures SSR; those famous mainly for a post, a birth or notoriety SR or R.

const famousMeritCache=new Map();
function famousMerit(id){
  if(id===CHIANG_ID||id===BUFFETT_ID)return 4;
  if(famousMeritCache.has(id))return famousMeritCache.get(id);
  const row=historicalById.get(id),order=famousOrder(id);
  let m=row?(row[21]??FAMOUS_MERIT_BY_NAME[row[16]]):undefined;
  if(m===undefined&&row){const cat=row[2];m=/^Pope /.test(row[16])?2:cat===4?2:cat===2?(order<600?3:2):cat===3?(order<1000?3:2):3;}
  m??=3;famousMeritCache.set(id,m);return m;
}
// a person's two best talents sit inside their own rarity: a UR genius can be among history's top ten, an SR figure cannot
const signatureRank=(id,order,k)=>{
  const m=famousMerit(id),h=id+k*7919;
  if(m>=4)return 1+h%(order<10?10:order<200?100:1000);
  return [0,1e7,1e5,1e3][m]+1+h%([0,9e8,9.9e6,9.9e4][m]);
};
function famousTalents(id,birth,categoryIndex,occupation,existing){
  const order=famousOrder(id),merit=famousMerit(id),count=merit<4?[0,3,5,7][merit]:order<10?14:order<100?11:order<900?8:6;
  // below UR, only the two signature talents reach the card's own rarity; every other talent sits at least one rarity lower
  const below=merit<4?RARITIES[merit].threshold+1:0;
  const r=randomFor(id,0x7a1e57),out=[],taken=new Set();
  const pool=famousPool(categoryIndex,occupation).filter(i=>(ABILITIES[i].since??-1e9)<=birth+30&&(ABILITIES[i].until??1e9)>birth);
  // the first pool entry is always the person's best talent, the second their next best
  const sig=[signatureRank(id,order,0),signatureRank(id,order,1)].sort((a,b)=>a-b);if(sig[1]===sig[0])sig[1]++;
  pool.slice(0,2).forEach((i,k)=>{const rank=sig[k];out.push({i,rank,tier:tierForRank(rank)});taken.add(i);});
  for(const tag of existing)if(!taken.has(tag.i)&&out.length<count){const rank=Math.max(tag.rank,sig[1]+1+tag.i,below);out.push({...tag,rank,tier:tierForRank(rank)});taken.add(tag.i);}
  // the rest spread across every rarity, rarest least often
  for(const i of pool.slice(2)){
    if(out.length>=count)break;if(taken.has(i))continue;taken.add(i);
    const roll=r(),rank=roll<.08?1+Math.floor(r()*1000):roll<.3?1001+Math.floor(r()*99000):roll<.65?100001+Math.floor(r()*9.8e6):2e7+Math.floor(r()*9.7e8);
    const kept=Math.max(rank,sig[1]+1+i,below);out.push({i,rank:kept,tier:tierForRank(kept)});
  }
  return out;
}
// Adult deaths follow a Gompertz law (mortality doubling roughly every 7 years), conditioned on reaching 15.
const GOMPERTZ_B=.1,GOMPERTZ_MODE_SHIFT=5.5;
function gompertzAge(mean,u){
  const c=Math.exp(-GOMPERTZ_B*(mean+GOMPERTZ_MODE_SHIFT));
  return Math.log(Math.exp(15*GOMPERTZ_B)-Math.log(u)/c)/GOMPERTZ_B;
}
function gompertzSurvival(years,mean){
  if(years<=15)return 1;
  const c=Math.exp(-GOMPERTZ_B*(mean+GOMPERTZ_MODE_SHIFT));
  return Math.exp(-c*(Math.exp(GOMPERTZ_B*years)-Math.exp(15*GOMPERTZ_B)));
}
function baseIdentityOf(id){
  const row=historicalById.get(id);
  if(row)return historicalIdentity(row);
  const rng=randomFor(id,0x243f6a88);
  const i=BIRTH_PERIODS.findIndex(period=>id<=period.last);
  const {epoch}=BIRTH_PERIODS[i];
  const [,,,,,underFive,young,adultMean]=epoch;
  const birthMonth=monthOfBirth(id,i);
  const birth=Math.floor(birthMonth/12),month=birthMonth-birth*12;
  const region=weighted(REGIONAL_WEIGHTS[i].map((weight,index)=>[weight,REGIONS[index]]),rng);
  const profile=nationalProfile(culturalProfile(region,birth,rng),region,birth,randomFor(id,0x6e47a1c3));
  const female=rng()<.491;
  const name=profileName(profile,female,birth,rng,id);
  const roll=rng();
  let life;
  if(roll<underFive)life=1+Math.floor(59*rng()**2);
  else if(roll<underFive+young)life=60+Math.floor(120*rng()*(.8+.2*rng()));
  else life=clamp(Math.round(12*gompertzAge(adultMean+(female?1.8:-1.8),Math.max(1e-12,rng()))),180,122*12);
  const maxAge=Math.min(life-1,PRESENT_MONTH-birthMonth);
  return {id,name,birth,month,birthMonth,maxAge,life,region,place:profile.place,female,profile:profile.key,birthPeriod:i};
}
const CHIANG_ROLES=[[1906,'学生'],[1911,'军人'],[1924,'军校校长'],[1926,'统帅'],[1928,'国民政府主席'],[1937,'统帅'],[1943,'国民政府主席'],[1948,'总统']];
const WU_ZETIAN_ROLES=[[637,'才人'],[649,'尼姑'],[652,'昭仪'],[655,'皇后'],[684,'皇太后'],[690,'皇帝']];
function snapshot(identity,age){
  const person=rawSnapshot(identity,age);
  return !person.historical&&person.tier===4?
    {...person,tier:3,score:CARD_SCORE_THRESHOLDS[4]-1}:person;
}
function rawSnapshot(identity,age){
  const {id,birth,month,profile,life}=identity;
  const year=birth+Math.floor((month+age)/12);
  const historical=identity.historical;
  const datedRole=id===CHIANG_ID?lastWhere(CHIANG_ROLES,([since])=>year>=since)?.[1]:historical?.qid==='Q9738'?lastWhere(WU_ZETIAN_ROLES,([since])=>year>=since)?.[1]:null;
  const role=datedRole??(historical&&age>=216?historical.title:
    historical&&age>=168?'青少年':professionFor(profile,year,age,randomFor(id,0xc3194a51)));
  const aptitude=historical?null:aptitudeFor(identity);
  const tags=historical?historical.tags:abilities(identity,age,year,aptitude);
  let career=professionContext(identity,year,age,role);
  const talent=historical?null:careerTalent(tags,year,age);
  if(talent&&!talent.fits.test(career.role)&&randomFor(id,0x2c1f6b3d)()<.4)career={...career,role:talent.job};
  const attributes=attributesFor(identity,age,year,career,tags,aptitude);
  const wish=wishFor(identity,age,year,attributes);
  const x=attributes.targetX??cardX(attributes,tags,life,!!historical),score=scoreForX(x),tier=tierForX(x);
  const art=year>=1950?'modern':PROFILES[profile][3];
  return specialSnapshot({...identity,nation:originOf(identity)[0],era:eraFor(identity),year,age,remaining:life===null?null:life-age,role:career.role,wish:wish?.text,wishKind:wish?.kind,wishId:wish?.id??0,attributes,tags,x,score,tier,art});
}
// A few hand-made cards: fixed age and chosen talents. Two of them are prehistoric look-alikes.
const SPECIAL_PEOPLE={
  11451419198:{age:288,life:61*12,role:'说书人',attr:[88,96,118,152,128,92],tags:[['讲故事',4],['舞蹈',4],['歌唱',3],['运动模仿',3],['感染力',3],['口音模仿',2],['情绪感知',2],['幽默感',2]]},
  1635859085:{name:'埃伦·里福·马斯可',latin:'Elun Reef Musko',female:false,age:480,life:83*12,role:'制石人',attr:[72,166,58,171,62,124],tags:[['好奇心',4],['创意联想',4],['胆量',3],['毅力',3],['投掷准度',3],['制器',3],['抽象思维',2],['好胜心',2],['工作记忆',2]]},
  4469487301:{name:'唐纳多·约翰·特朗朴',latin:'Donuld Jon Trumpp',female:false,age:840,life:96*12,role:'交换货物的行商',attr:[96,118,104,176,74,142],tags:[['口才',4],['说服力',4],['感染力',3],['交易',3],['协商',3],['营造',3],['好胜心',3],['胆量',2],['抗压力',2]]},
};
for(const sp of Object.values(SPECIAL_PEOPLE))if(sp.latin)NAME_LATIN.set(sp.name,sp.latin);
function identityOf(id){
  const base=baseIdentityOf(id),sp=SPECIAL_PEOPLE[id];
  return sp?{...base,...(sp.name?{name:sp.name}:{}),...(sp.female!==undefined?{female:sp.female}:{}),life:sp.life,maxAge:sp.life}:base;
}
function specialSnapshot(p){
  const sp=SPECIAL_PEOPLE[p.id];if(!sp)return p;
  const attributes=p.attributes.map((a,i)=>{const rank=rankForScore(sp.attr[i]);return {...a,score:sp.attr[i],rank,scoreRank:rank,tier:tierForRank(rank)};});
  const tags=sp.tags.map(([name,tier],k)=>({i:ABILITY_INDEX_BY_NAME.get(name),rank:Math.max(1,Math.floor(RARITIES[tier].threshold*(.3-k*.02))),tier}));
  const x=TIER_X[4]*.4; // just inside UR, like a famous person's card
  return {...p,role:sp.role,attributes,tags,x,score:scoreForX(x),tier:4};
}
function drawSnapshot(identity){
  const value=crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
  const fixed=SPECIAL_PEOPLE[identity.id]?.age;
  return snapshot(identity,fixed??Math.floor(value*(identity.maxAge+1)));
}
function drawPerson(id=drawId()){return drawSnapshot(identityOf(id));}
const personKey=p=>p.id+':'+p.age;
function loadPerson(key){
  const [id,age]=key.split(':').map(Number);
  const identity=identityOf(id);
  return snapshot(identity,clamp(age,0,identity.maxAge));
}

const PHYSICAL_TRAITS=new Set(['耐力','爆发力','身体协调','反应速度','运动模仿']);
const COGNITIVE_TRAITS=new Set(['空间推理','数量直觉','情景记忆','语言习得','图案辨识','创意联想','专注力']);
const PHYSICAL_SKILLS=new Set(['攀登','游泳','舞蹈','驾驭','弓术','摔跤','武术','篮球','乒乓球','足球','拳击','运动训练']);
const COGNITIVE_SKILLS=new Set(['算术','几何','天文观测','实验设计','编程','数据分析','会计','制图','翻译','导航','软件架构','芯片设计','计算机图形','飞行导航','数据可视化','机器学习','自动化','网页开发']);
const PHYSICAL_INNATE=ABILITIES.filter(ability=>PHYSICAL_TRAITS.has(ability.name));
const COGNITIVE_INNATE=ABILITIES.filter(ability=>COGNITIVE_TRAITS.has(ability.name));
const PHYSICAL_ABILITY_INDICES=ABILITIES.flatMap(({name},i)=>PHYSICAL_TRAITS.has(name)||PHYSICAL_SKILLS.has(name)?[i]:[]);
const HISTORICAL_FAME_UR=900;
const HISTORICAL_FAME_INDEX=new Map(HISTORICAL_FAME_ORDER.map((id,i)=>[id,i]));
const historicalFame=new Map(HISTORICAL_FAME_ORDER.map((id,i)=>[
  id,i<HISTORICAL_FAME_UR?i+1:RARITIES[4].threshold+i-HISTORICAL_FAME_UR+1,
]));
historicalFame.set(BUFFETT_ID,937);
// CBDB people are not in HISTORICAL_FAME_ORDER. Give them a deterministic fame
// rank inside their own rarity band so the fame attribute is always defined.
function cbdbFameRank(id,merit){
  const r=randomFor(id,0x61c88647)();
  if(merit>=4)return 1+Math.floor(r*999);
  if(merit===3)return 1001+Math.floor(r*98_999);
  if(merit===2)return 100_001+Math.floor(r*9_899_000);
  return 10_000_001+Math.floor(r*989_000_000);
}
const percentileOfRank=rank=>(TOTAL-rank)*100/TOTAL;
const rankForPercentile=pct=>clamp(Math.round(TOTAL*(1-pct/100)),1,TOTAL);
const tierForRank=rank=>lastIndexWhere(RARITIES,rarity=>rank<=rarity.threshold);
function rankForScore(score){
  if(score<99)return rankForPercentile(score+.25);
  return Math.max(1,Math.floor(RARITIES[1].threshold*10**((99-score)/10)));
}
function aptitudeInputs(identity){
  const index=BigInt(identity.id-1);
  const ranks=ATTRIBUTES.map(attribute=>rankAt(attribute,index));
  const means=[PHYSICAL_INNATE,COGNITIVE_INNATE].map(group=>
    group.reduce((sum,ability)=>sum+percentileOfRank(rankAt(ability,index)),0)/group.length,
  );
  const lifeYears=identity.life===null?null:identity.life/12;
  const adultMean=identity.birthPeriod===undefined?63:BIRTH_PERIODS[identity.birthPeriod].epoch[7];
  const physicalLife=lifeYears===null?0:lifeYears<15?-7:clamp((lifeYears-adultMean)*.62,-12,19);
  const longevityFloor=lifeYears===null?0:
    lifeYears>=120?92:lifeYears>=110?79:lifeYears>=100?60:lifeYears>=90?43:lifeYears>=80?23:0;
  return {
    ranks,longevityFloor,
    physical:percentileOfRank(ranks[0])+physicalLife+(means[0]-50)*.38,
    cognitive:percentileOfRank(ranks[1])+(means[1]-50)*.62,
  };
}
function aptitudeFor(identity){
  const inputs=aptitudeInputs(identity);
  return {
    ranks:inputs.ranks,
    fitness:Math.max(inputs.longevityFloor,Math.min(98.8,attributePercentile(0,inputs.physical))),
    thinking:Math.min(98.8,attributePercentile(1,inputs.cognitive)),
  };
}
function traitFloor(tags,traits,skills,physical,seedRank=TOTAL/2){
  let pct=0;
  for(const tag of tags){
    const {name}=ABILITIES[tag.i],innate=traits.has(name);
    if(!innate&&!skills.has(name))continue;
    const direct=physical&&['耐力','爆发力','身体协调'].includes(name);
    const floor=(direct?[0,76,90,97,99.2]:innate?[0,69,84,94,97.5]:[0,62,77,88,95])[tag.tier];
    const variation=(Math.min(98.8,Math.max(0,99.6-floor)))*percentileOfRank(seedRank)*.003;
    pct=Math.max(pct,floor+variation);
  }
  return pct;
}

const AGRARIAN=AGRARIAN_WORK;
const PUBLIC_ROLE=/作者|学者|官员|说书|艺人|演员|歌手|音乐|记者|编辑|运动员|创作者|教师|研究|医者|商人|商贩|行商|掌柜|店主|书吏|抄写/;
const LARGE_AUDIENCE=/作者|记者|艺人|演员|歌手|音乐|运动员|创作者|官员/;
const WRITTEN_CULTURES=new Set(['korea','eastafrica','turkish','russian','british','iberian','italian','french','brazil','vietnam','thai','filipino','southasiaMuslim','chinaEarly','chinaImperial','chinaModern','japan','india','tamil','iran','persian','west','westAncient','mediterranean','egypt','nileLate','europe','north','spanish','swahili','indoModern','southeast']);
function professionContext(identity,year,age,originalRole){
  if(identity.historical)return {role:originalRole,urban:false};
  const rng=randomFor(identity.id,0x5279d8ef);
  const farming=AGRARIAN.test(originalRole);
  const urbanChance=year>=2000?.59:year>=1950?.44:year>=1850?.28:year>=1500?.17:year>=0?.10:year>=-3000?.065:0;
  const urban=rng()<urbanChance*(farming?.34:1);
  if(age<216||!urban||rng()>.43)return {role:originalRole,urban};
  const choices=year>=2005?jobTable('教师*5/小店店主*5/商人*4/工程师*3/公务员*3/会计*2/程序员*2/医师*1.5/研究人员*1.5/设计师*1.5/律师*1/记者*1/编辑*1/网络创作者*.8/音乐人*.5/演员*.4/运动员*.4'):
    year>=1920?jobTable('教师*5/店主*5/商人*4/职员*4/工程师*2/会计*2/医师*1.5/律师*1/记者*1/编辑*1/音乐人*.5/演员*.4/运动员*.4'):
    year>=1500?jobTable('商贩*5/商人*3/掌柜*3/医者*1.5/书吏*1.5/说书人*.6/学者*.8/印刷工*.6'):
    year>=-3000&&WRITTEN_CULTURES.has(identity.profile)?jobTable('市集商贩*5/手艺人*5/书吏*1.2/医者*1/抄写员*.8/行商*2/学者*.5'):
    jobTable('交换货物的行商/手艺人/搬运工');
  return {role:weighted(choices,rng),urban};
}
function fameExposure(year,age,{role,urban},rank,looks=50){
  const time=year>=2005?40:year>=1995?33:year>=1950?23+(year-1950)*.19:
    year>=1800?10+(year-1800)*.08:year>=1450?6+(year-1450)*.01:year>=0?2+(year/1450)*4:year>=-3500?1:0;
  const publicRole=PUBLIC_ROLE.test(role),largeAudience=LARGE_AUDIENCE.test(role);
  const isolated=!urban&&AGRARIAN.test(role);
  const career=age<72?-11:age<216?-6:Math.min(9,(age-216)/75);
  const reach=urban?9:isolated?-9:0;
  const imageReach=year>=1920&&/演员|歌手|创作者/.test(role)?(looks-50)*.11:0;
  const occupation=(largeAudience?19:publicRole?12:0)+imageReach;
  return {score:percentileOfRank(rank)*.72+time+career+reach+occupation,publicRole,largeAudience,isolated};
}
function ordinaryFameRank(rank,year,age,exposure){
  const historicalSSR=HISTORICAL_FAME_ORDER.length-HISTORICAL_FAME_UR;
  const urbanCareer=exposure.publicRole||exposure.score>=92;
  if(age>=180&&!(year<1450&&exposure.isolated)){
    const penalty=year>=1995?(urbanCareer?1:4):year>=1800?(urbanCareer?2:12):(urbanCareer?3:35);
    const tail=rank*penalty;
    if(tail<=RARITIES[1].threshold){
      return tail+HISTORICAL_FAME_UR+(tail>RARITIES[4].threshold-HISTORICAL_FAME_UR?historicalSSR:0);
    }
  }
  return rankForPercentile(Math.min(98.95,attributePercentile(2,exposure.score)));
}
const SPORTS_OCCUPATIONS=new Set(['AMERICAN FOOTBALL PLAYER','ATHLETE','BASEBALL PLAYER','BASKETBALL PLAYER','BOXER','CRICKETER','CYCLIST','DANCER','GYMNAST','MARTIAL ARTS','SOCCER PLAYER','SWIMMER','TABLE TENNIS PLAYER','TENNIS PLAYER','WRESTLER']);
const RESEARCH_OCCUPATIONS=new Set(['ANTHROPOLOGIST','ARCHAEOLOGIST','ASTRONOMER','BIOLOGIST','CHEMIST','COMPUTER SCIENTIST','ECONOMIST','LINGUIST','MATHEMATICIAN','PHYSICIST','POLITICAL SCIENTIST','PSYCHOLOGIST','SOCIOLOGIST']);
const HISTORICAL_SKILLS={
  'ACTOR':'电影表演','ARCHITECT':'营造','BASKETBALL PLAYER':'篮球','BIOLOGIST':'实验设计','BOXER':'拳击','CHEMIST':'实验设计',
  'COMPOSER':'作曲','COMPUTER SCIENTIST':'编程','DANCER':'舞蹈','DIPLOMAT':'协商','FILM DIRECTOR':'导演',
  'HISTORIAN':'文献整理','JOURNALIST':'新闻采访','MARTIAL ARTS':'武术','MUSICIAN':'乐器演奏','PAINTER':'绘画','PILOT':'飞行',
  'SCULPTOR':'雕刻','SINGER':'歌唱','SOCCER PLAYER':'足球','SWIMMER':'游泳','TABLE TENNIS PLAYER':'乒乓球','WRITER':'写作','WRESTLER':'摔跤',
};
const ABILITY_INDEX=new Map(ABILITIES.map(({name},i)=>[name,i]));
function historicalSkillIndex(historical){
  const name=historical.title.includes('武术家')?'武术':HISTORICAL_SKILLS[historical.occupation];
  return ABILITY_INDEX.get(name);
}
function legacyHistoricalAbilities({id,historical},age,year){
  if(id===CHIANG_ID)return historical.attributeTags;
  const i=historicalSkillIndex(historical),ability=ABILITIES[i];
  if(!ability||year<ability.since||year>=ability.until||age<ability.minAge+72||historical.attributeTags.some(tag=>tag.i===i))return historical.attributeTags;
  const order=famousOrder(id),rank=signatureRank(id,order,2)+(order<10?10:order<200?100:order<900?1000:5000);
  return historical.attributeTags.concat({i,rank,tier:tierForRank(rank)}).sort((a,b)=>a.rank-b.rank);
}
const HISTORICAL_MIND=[97,95,82,86,85,77,68];
const HISTORICAL_CASES={
  Q859:{body:122},Q913:{body:108},Q91:{body:112},Q8479:{body:124},Q3044:{body:112},Q720:{body:118},Q8409:{body:118}, // known for size, strength or a soldier's life
  Q5588:{body:[18,24]},Q8007:{body:[39,28]}, // an accident at 18; polio at 39
  Q762:{body:108,looks:115},Q42786:{looks:142},Q106529:{looks:140},Q34851:{looks:142},X89299638955:{looks:138},Q5679:{looks:122},Q36107:{body:146}, // famous looks and build
  Q4604:{body:118,why:{0:'身材高大，精通射箭和驾车，活到七十多岁。'},source:'https://en.wikipedia.org/wiki/Confucius'},
  Q937:{mind:154,why:{1:'创立相对论，并因光电效应定律获诺贝尔物理学奖。'},source:'https://www.nobelprize.org/prizes/physics/1921/einstein/facts/'},
  Q7186:{mind:151,why:{1:'研究放射性，分别获得诺贝尔物理学奖和化学奖。'},source:'https://www.nobelprize.org/prizes/chemistry/1911/marie-curie/facts/'},
  Q17714:{mind:147,body:[21,20],luck:86,why:{0:'成年后患运动神经元病，行动能力逐步受限。',1:'在黑洞物理与宇宙学研究中取得重要成果。',5:'确诊后仍继续生活和研究数十年。'},source:'https://www.cai.cam.ac.uk/stephen-hawking-caius-speech'},
  Q16397:{body:143,why:{0:'少年时代开始习武，成年后从事武术教学和动作电影。'},source:'https://brucelee.com/bruce-lee/'},
  Q4616:{looks:146,luck:36,why:{4:'她的银幕形象成为二十世纪流行文化的一部分。',5:'获得广泛的事业机会，36 岁时去世。'},source:'https://www.smithsonianmag.com/arts-culture/just-the-right-touch-73544002/'},
  Q38203:{mind:109,luck:39,why:{1:'幼年失去视听能力后，学会多种沟通方式并从事写作。',5:'幼年失去视听能力，后来得到安妮·沙利文长期指导。'},source:'https://www.afb.org/about-afb/history/online-museums/helen-keller-museum/childhood'},
  Q8023:{luck:46,why:{5:'生平有超过 27 年在狱中度过，获释后出任南非总统。'},source:'https://www.nelsonmandela.org/trials-and-prison-chronology'},
  Q5582:{luck:32,why:{5:'生前经历健康困扰，艺术声誉主要在身后扩大。'},source:'https://www.vangoghmuseum.nl/en/art-and-stories/stories/vincents-illness-and-the-healing-power-of-art'},
};
function historicalAgeBoundaries({id,historical,birthMonth,maxAge}){
  const profile=historicalProfile(id);
  if(profile){
    const [,changes,talents,wishes]=profile;
    const points=[...changes.map(change=>change[0]),...talents.map(tag=>tag[2]),...wishes.map(wish=>wish[0])];
    return [0,...new Set(points.filter(age=>age>0&&age<=maxAge)),maxAge+1].sort((a,b)=>a-b);
  }
  const skill=ABILITIES[historicalSkillIndex(historical)];
  const biography=HISTORICAL_CASES[historical.qid];
  const milestones=[];
  if(skill)milestones.push(Math.max(skill.minAge+72,skill.since*12-birthMonth),skill.until*12-birthMonth);
  if(Array.isArray(biography?.body))milestones.push(biography.body[0]*12);
  if(biography?.looks!==undefined)milestones.push(16*12);
  return [0,...new Set(milestones.filter(age=>age>0&&age<=maxAge).sort((a,b)=>a-b)),maxAge+1];
}
const HISTORICAL_ATTRIBUTE_BASIS=[
  '参考生平寿命、职业的身体要求与相关专长。',
  '参考本人职业、公开成就与相关专长。',
  '参考生平记载中的际遇与心境。',
  '参考 Pantheon 历史知名度及在人物卡名单中的次序。',
  '参考画像、照片与同时代人的描述。',
  '参考所处年代、寿命及有记录的重要际遇。',
];
const FAMOUS_WARRIORS=new Set(['项羽','吕布','关羽','张飞','赵云','马超','典韦','许褚','李存孝','霍去病','李广','薛仁贵','尉迟恭','秦琼','岳飞','常遇春','斯巴达克斯','列奥尼达一世','阿喀琉斯','亚历山大大帝','理查一世','汉尼拔','冉闵','高长恭','罗成','杨再兴','戚继光','宫本武藏','本多忠胜','真田幸村','源义经','乙支文德','西莫·海耶','萨拉丁','贝尔特朗·杜·盖克兰','威廉·华莱士','罗伯特一世','贞德','圣女贞德','图帕克·阿马鲁']);
function historicalCardTarget(id,merit){
  if(id===CHIANG_ID)return SCORE_A*SCORE_Q**6.2;
  if(id===BUFFETT_ID)return SCORE_A*SCORE_Q**6.9;
  if(id===88284372141||id===87801627524)return SCORE_A*SCORE_Q**6.2; // Adolf Hitler and Joseph Stalin, card score only.
  const count=HISTORICAL_FAME_ORDER.length,order=HISTORICAL_FAME_INDEX.get(id)??count;
  const [lo,hi]=[[0,0],[104,118],[121,138],[141,158],[161,174]][merit];
  const score=Math.min(hi,lo+(hi-lo)*(1-Math.log(order+1)/Math.log(count))+randomFor(id,0x5c0e)()*3);
  return SCORE_A*SCORE_Q**((score-100)/10);
}
function historicalAttributes(identity,age){
  const profile=historicalProfile(identity.id);
  if(profile){
    const [base,changes,,,basis,source]=profile;
    const scores=base.slice();
    for(const [fromAge,axis,score] of changes){
      if(fromAge>age)break;
      if(axis!==0)scores[axis]=score;
    }
    const list=ATTRIBUTES.map(({name},i)=>{
      if(i===3){
        // Historically curated profiles share the original fame rankings.
        const rank=identity.id===CHIANG_ID?rankForScore(169):historicalFame.get(identity.id)??cbdbFameRank(identity.id,famousMerit(identity.id));
        return {name,rank,scoreRank:rank,score:scoreForRank(rank),tier:tierForRank(rank),
          basis:HISTORICAL_ATTRIBUTE_BASIS[i],source:null};
      }
      const rank=rankForScore(scores[i]);
      return {name,rank,scoreRank:rank,score:scores[i],tier:tierForRank(rank),basis,source};
    });
    list.targetX=historicalCardTarget(identity.id,famousMerit(identity.id));
    return list;
  }
  if(identity.id===CHIANG_ID){
    const values=[87,126,42,169,65,91];
    const notes=['参考军事训练与较长寿命，未设定为顶尖体能。','参考军政组织与权力协调能力，同时考虑重大决策的局限。','游戏估值：长期政治与战争压力，无法直接测量个人幸福。','参考其在二十世纪中国近现代史中的广泛知名度。','游戏估值，依据历史照片。','游戏估值：较长寿命与政治际遇，亦经历重大挫折。'];
    const list=ATTRIBUTES.map(({name},i)=>{const rank=rankForScore(values[i]);return {name,rank,scoreRank:rank,score:values[i],tier:tierForRank(rank),basis:notes[i],source:null};});
    list.targetX=SCORE_A*SCORE_Q**6.2;
    return list;
  }
  const {id,historical:{qid,occupation,categoryIndex,looksEstimate,happyEstimate},life,birth,birthMonth}=identity;
  const year=Math.floor((birthMonth+age)/12);
  const tags=legacyHistoricalAbilities(identity,age,year);
  const referenceAge=Math.min(30*12,identity.maxAge);
  const bodyTags=legacyHistoricalAbilities(identity,referenceAge,Math.floor((birthMonth+referenceAge)/12));
  const custom=HISTORICAL_CASES[qid]??{};
  const years=life===null?null:life/12;
  const sports=SPORTS_OCCUPATIONS.has(occupation);
  const active=sports||categoryIndex===3||['ASTRONAUT','EXPLORER','PILOT'].includes(occupation);
  const baselineBody=years===null?56:clamp(57+(years-60)*.49,42,96);
  // Commanders before the modern era rode and fought with their troops; the famous fighters among them were exceptional.
  const generalBody=categoryIndex!==3?0:FAMOUS_WARRIORS.has(identity.name)?128+randomFor(id,0x6b0d)()*12:birth<1800?100+randomFor(id,0x6b0d)()*14:84+randomFor(id,0x6b0d)()*10;
  const sportsBody=!sports?0:/RACING/.test(occupation)?96+randomFor(id,0x5b1d)()*8:(famousMerit(id)>=3?128:114)+randomFor(id,0x5b1d)()*12; // champions are among the fittest people who ever lived
  const trainedBody=Math.max(baselineBody,sports?sportsBody:active?76:0,generalBody,traitFloor(bodyTags,PHYSICAL_TRAITS,PHYSICAL_SKILLS,true));
  const body=typeof custom.body==='number'?custom.body:trainedBody;
  const merit=famousMerit(id),mindFloor=merit>=4?HISTORICAL_MIND[categoryIndex]:merit===3?HISTORICAL_MIND[categoryIndex]-8:merit===2?Math.min(HISTORICAL_MIND[categoryIndex]-18,70):56;
  const mind=Math.max(mindFloor,RESEARCH_OCCUPATIONS.has(occupation)?(merit>=3?101:84):0,
    ['CHESS PLAYER','INVENTOR','ENGINEER','PHILOSOPHER'].includes(occupation)?103:0,
    ['ARCHITECT','COMPOSER','WRITER','HISTORIAN','LAWYER','DIPLOMAT'].includes(occupation)?87:0,
    traitFloor(tags,COGNITIVE_TRAITS,COGNITIVE_SKILLS,false));
  const contemporaryLife=birth>=1900?69:birth>=1750?62:55;
  const luck=years===null?50:clamp(50+(years-contemporaryLife)*.52,22,90);
  // Looks and happiness come from recorded descriptions where they exist; otherwise from the life itself plus individual variation.
  const jitter=(salt,span)=>(randomFor(id,salt)()-.5)*span;
  const happy=happyEstimate??clamp(50+(years===null?0:(years-contemporaryLife)*.25)-(years!==null&&years<35?10:0)+jitter(0x4a17,24),15,85);
  const looks=looksEstimate??clamp(52+jitter(0x10c5,28)+(birth>=1900&&['ACTOR','SINGER','DANCER'].includes(occupation)?16:0),25,88);
  const scores=[body,custom.mind??mind,happy,0,age>=16*12?(custom.looks??looks):clamp(looks,30,70),Math.min(custom.luck??luck,luckCap(life))];
  const raw=scores.map((score,i)=>i===3?(historicalFame.get(id)??cbdbFameRank(id,merit)):rankForScore(Math.floor(score)));
  // Intellect and physique cannot sit far below the talents that depend on them.
  for(const [slot,set,material] of [[1,MIND_TALENTS,tags],[0,BODY_TALENTS,bodyTags]]){
    const ranks=material.filter(tag=>set.has(tag.i)&&tag.tier===4).map(tag=>tag.rank).sort((a,b)=>a-b);
    if(ranks.length>=2)raw[slot]=Math.min(raw[slot],ranks[1]*30);
    else if(ranks.length===1)raw[slot]=Math.min(raw[slot],ranks[0]*400);
  }
  const target=historicalCardTarget(id,merit);
  // The rarity is set by merit alone; the numbers shown are the person's own estimates, unscaled.
  const list=ATTRIBUTES.map(({name},i)=>{
    // Shown values are the historical estimates; the card score uses the pulled-up ranks so every famous card stays UR.
    // when the card is pulled down, what is shown comes down with it: no more brilliant numbers on a modest card
    const rank=raw[i],scoreRank=rank;
    const note=(i===4&&age<16*12)||(i===0&&Array.isArray(custom.body))?null:custom.why?.[i];
    return {name,rank,scoreRank,score:scoreForRank(rank),tier:tierForRank(rank),
      basis:note??HISTORICAL_ATTRIBUTE_BASIS[i],source:note?custom.source:null};
  });
  list.targetX=target;
  return list;
}
// Luck has to fit the whole life: above 50 nobody dies before 3, above 90 everyone passes 10, above 99 everyone passes 20.
const luckCap=life=>life===null||life===undefined?Infinity:life<36?50:life<120?90:life<240?99:Infinity;
const cappedLuck=(id,pct,cap)=>pct<=cap?pct:cap-randomFor(id,0x1ac7)()*cap*.3;
function attributesFor(identity,age,year,career,tags,aptitude){
  if(identity.historical)return historicalAttributes(identity,age);
  const {ranks,fitness,thinking}=aptitude;
  // Base the physique bonuses on the person's birth era, independent of the drawn age.
  const index=BigInt(identity.id-1),bodyTags=[];
  for(const i of PHYSICAL_ABILITY_INDICES){
    const {minAge,since,until}=ABILITIES[i];
    if(minAge&&(identity.birth<since||identity.birth>=until))continue;
    const rank=rankAt(ABILITIES[i],index);
    if(rank<=RARITIES[1].threshold)bodyTags.push({i,tier:tierForRank(rank)});
  }
  const baseBodyPct=Math.max(fitness,traitFloor(bodyTags,PHYSICAL_TRAITS,PHYSICAL_SKILLS,true,ranks[0]));
  const bodyPct=Math.max(fitness,traitFloor(tags,PHYSICAL_TRAITS,PHYSICAL_SKILLS,true,ranks[0]));
  const mindPct=Math.max(thinking,traitFloor(tags,COGNITIVE_TRAITS,COGNITIVE_SKILLS,false,ranks[1]));
  const ageYears=age/12;
  const relativeLife=identity.life/12-BIRTH_PERIODS[identity.birthPeriod].epoch[7];
  const cap=luckCap(identity.life);
  const luckPct=cappedLuck(identity.id,clamp(percentileOfRank(ranks[5])+clamp(relativeLife*.17,-9,9),0,98.8),cap);
  const looksPct=clamp(percentileOfRank(ranks[4])+(bodyPct-50)*.075-clamp((ageYears-66)*.19,0,7),0,98.8);
  const happyBase=percentileOfRank(ranks[2]);
  const happyPct=clamp(happyBase+(bodyPct-50)*.13+(luckPct-50)*.10,0,98.8);
  const fame=ordinaryFameRank(ranks[3],year,age,fameExposure(year,age,career,ranks[3],looksPct));
  // A percentile clamped to zero would put everyone on the very last rank; spread them over the bottom 1% instead.
  const spread=(rank,axis)=>rank<TOTAL?rank:TOTAL-Math.floor(randomFor(identity.id,0x5b10+axis)()*(RARITIES[1].threshold-1));
  const preserveRare=(axis,pct)=>ranks[axis]<=RARITIES[1].threshold?ranks[axis]:rankForPercentile(pct);
  const linked=[
    Math.min(ranks[0]<=RARITIES[1].threshold?ranks[0]:TOTAL,rankForPercentile(baseBodyPct)),
    Math.min(ranks[1]<=RARITIES[1].threshold?ranks[1]:TOTAL,rankForPercentile(mindPct)),
    preserveRare(2,happyPct),fame,preserveRare(4,looksPct),cap<=99?rankForPercentile(luckPct):preserveRare(5,luckPct),
  ].map(spread);
  return ATTRIBUTES.map(({name},i)=>{
    const rank=linked[i];
    return {name,rank,score:scoreForRank(rank),tier:tierForRank(rank)};
  });
}
function trainingAdjustment(ability,aptitude){
  const score=PHYSICAL_SKILLS.has(ability.name)?aptitude.fitness:
    COGNITIVE_SKILLS.has(ability.name)?aptitude.thinking:50;
  return Math.round((50-score)*.46);
}
// Breakpoints are estimated from the same simulated population used to generate cards.

function attributePercentile(axis,score){
  const quantiles=ATTRIBUTE_QUANTILES[axis];
  if(!quantiles.length)return clamp(score,0,98.9);
  let low=0,high=quantiles.length-1;
  if(score<=quantiles[low])return 0;
  if(score>=quantiles[high])return 100;
  while(high-low>1){
    const middle=(low+high)>>1;
    if(quantiles[middle]<=score)low=middle;
    else high=middle;
  }
  const start=quantiles[low],end=quantiles[high];
  return 100*(low+(score-start)/Math.max(.000001,end-start))/(quantiles.length-1);
}

const WISH_GROUPS=new Map();
const WISH_CATALOG=new Map();
function catalogWish(text,kind){
  let item=WISH_CATALOG.get(text);
  if(!item){
    const goal=text.replace(/^(?:希望自己能|但愿能|希望能|盼着|只想|就想|愿能|希望|想)/,'');
    item={text,kind,goal,id:WISH_CATALOG.size+1};
    WISH_CATALOG.set(text,item);
  }
  return item;
}
const WISH_CALLS=[];
function wishLines(group,kind,pattern,...options){
  WISH_CALLS.push([pattern,options]);
  let entries=[pattern];
  for(const choices of options){
    entries=entries.flatMap(line=>tokens(choices).map(choice=>line.replace('{}',choice)));
  }
  let pool=WISH_GROUPS.get(group);
  if(!pool){pool=[];WISH_GROUPS.set(group,pool);}
  for(const text of new Set(entries)){
    const item=catalogWish(text,kind);
    if(!pool.includes(item))pool.push(item);
  }
}
const illness='咳嗽/发烧/腿疼/头疼/腹痛/胸闷/牙疼/伤口发炎/夜里喘不上气的毛病/头晕/背痛/手腕疼/耳朵嗡嗡响的毛病/眼睛干疼/吃不下东西的毛病/动不动就累的毛病';
const recovery='走到门口晒会儿太阳/睡一个安稳觉/不扶墙也能站起来/像以前那样散步/一口气走完门前那条路/吃得下一顿完整的饭/不用家人整夜守着/自己洗衣吃饭/和家里人出趟门/做一会儿手上的活/把落下的事情一点点补上/去看看惦记的人/有力气帮家里做点事/再出去吹一会儿风/笑的时候不觉得疼/起床后有力气打理自己';
wishLines('health','heal','希望身上的{}早点过去，能{}',illness,recovery);
wishLines('health','heal','希望{}别再耽误我{}',illness,'一觉睡到天亮/出门见家人/好好吃饭/慢慢走远一点/做完手里的活/给家人帮忙/想事情/说话');
wishLines('health','heal','但愿哪天醒来，{}已经轻一些，我就能{}',illness,'出门活动一会儿/和人好好说话/把吃不完的饭吃完/少麻烦家里人/再试着做一点事/去门外坐坐');
wishLines('care','care','希望{}的时候，{}也够看一次病','突然发病/伤口没好/夜里烧得厉害/病了好几天/旧病又犯/疼得站不稳/总是咳嗽/身体实在撑不住/卧床起不来/眼睛越来越看不清','手头留下的钱/这几天挣到的钱/家里攒下的钱/平时省下的那点钱/攒了很久的积蓄/亲友凑出来的钱/我自己想办法挣的钱/还没花完的工钱');
wishLines('care','care','想给{}找个能放心的医生，{}','自己/母亲/父亲/孩子/家里老人/爱人/一直照顾我的人/身体不好的亲人','最好走得过去/付得起诊费就好/想把病根一次问清楚/希望开得起药/最好这次能治好/不用来回折腾家里人/能早一点看上就好/想去一趟就知道该怎么办');
wishLines('healChild','heal','希望{}赶紧好，好让我{}','咳嗽/发烧/肚子疼/腿疼/牙疼/耳朵疼/头晕/手上的伤/胸口闷/喉咙疼','能跑着出门/可以好好睡觉/再和朋友玩/能吃完一整碗饭/跟家人出去走走/不用一直躺着/不用天天吃苦东西/能坐到门口晒太阳/自己走到喜欢的地方/还能做手上的小东西/可以笑大声一点/能在外面待久一点');
const family='母亲/父亲/父母/爱人/家里老人/几个孩子/一路陪我的人/最小的孩子/从小照顾我的人/在外的亲人';
const together='吃许多顿家常饭/再一起走走旧路/一起看很多次日落/把家里那件事做完/在想见的时候就见得到/不慌不忙地说几句话/记得从前讲过的话/过完几个安安稳稳的年头/有机会结伴去看想看的地方/把各自的烦心事慢慢讲完/再过一些寻常日子/一起坐着等天亮/等到一家人都聚齐/在同一个屋檐下醒来/听彼此讲年轻时的事/看着下一代慢慢长大';
wishLines('cherish','stayTogether','想和{}再{}',family,together);
wishLines('cherish','familyLives','希望{}一直平安，至少能{}',family,together);
wishLines('cherish','familyLives','愿{}都活得比我久，还能{}','父母/我养大的孩子/一直帮衬我的人/从小一起长大的人/家里的后辈/爱人/走远了的亲人/家里的姐妹/家里的兄弟',together);
wishLines('cherish','longLife','希望自己能多活许多年，亲眼等到{}','孩子们能照顾好自己/家里人重新团聚/在外的人都回到家/最小的孩子成家/亲人熬过眼前的难关/我们有一处安稳的家/从前的荒地重新有收成/老朋友回来见我/家里的小孩长大/失散的人被找回来/我亲手留下的东西被人用上/晚辈能过得比我轻松/有人把我的手艺接过去/手里没做完的事有结果/我们还可以一起过个好年/孩子不用再担心温饱/最要紧的人回到身边/我惦记的事都了结');
wishLines('cherish','longLife','希望能一直活下去，{}也一直{}','爱人/家里人/我牵挂的人/我的孩子/父母/那些陪我长大的人','健健康康/和我在一起/有时间来看看我/能吃得下睡得着/过得顺心/住得离我近一点/还愿意听我说话/有事愿意告诉我');
wishLines('childCherish','familyLives','希望{}永远在我身边，还能陪我{}','妈妈/爸爸/爷爷奶奶/家里人/我的好朋友/家里最疼我的人','玩一会儿/走到河边看看/听很久的故事/看星星/吃家里做的饭/认那些我还不会认的东西/过生日/看我长大/在路上说说话/坐在门口看天/在外面再待一会儿/做一个小玩意');
const foods='热饭/粥/烤熟的食物/能填饱肚子的东西/一顿扎实的饭/能带走的干粮/可以留到明天的食物/家里人做的饭/干净的水和热乎的吃食/不用分成小口的食物';
const days='天气变冷之前/太阳下山之前/饿得没力气之前/家人都回到住处的时候/开始下一天的活以前/走下一段路之前/晚上睡觉以前/明天醒来以前/天刚亮的时候/大家还聚在一起的时候';
wishLines('food','food','希望{}，家里每个人都能吃上{}',days,foods);
wishLines('food','food','想留一点{}，好让{}也能吃饱','食物/能保存的东西/干粮/家里剩下的粮/今天多出来的吃食/自己舍不得吃的那份','家里老人/小孩子/生病的人/一起干活的人/走远了才回来的人/照顾我的人/赶了一天路的人/忙得顾不上吃饭的人/最小的孩子/睡醒以后才吃东西的人');
wishLines('forage','shelter','希望在{}之前，能找到{}','天气越来越冷/雨下大/河水涨高/天彻底黑了/队伍继续往前走/大风刮起来/家里人没力气走/手里的食物吃完/积雪盖住地面/下一次出发','挡风的地方/干燥的落脚处/一处能生火的地方/能休息一晚的住处/离干净水源近的营地/可以和家人待在一起的地方/不会积水的一块地/有遮蔽的山坡/熟悉的归路/一起走失的人/还能采到食物的地方/有树荫可以休息的地方');
wishLines('forage','seeFuture','想去看看{}，回来以后把见到的东西讲给{}听','水流的源头/那座高山的另一边/队伍很少去的山谷/天边那片树林/候鸟离开的方向/看得见却从没走到的地方/脚印消失的地方/水位退下去后的河湾/从前落脚的那块地/前人说过的石壁','孩子/母亲/父亲/家里人/和我一起长大的人/同伴/后辈/一直守在住处的人/在路上相互照应的人/留在营地的人');
const fieldWork='播种/收割/修好水渠/整理粮仓/把种子留过冬/给地里除草/把地里干了的地方浇透/照顾好家里的牲口/把干粮装好/把来年的土地分配好/在田边留下种子/在旧地里重新种出东西';
wishLines('farm','food','希望{}赶得上，到了{}家里还有粮','雨季/需要的那场雨/轮到我们用水的时候/暖起来的时候/种子发芽的日子/从外面换粮的人/收成最要紧的日子/家里人回来帮忙的时候/好天气/地里退水的时候','冬天/下一次播种前/最难熬的一个月/来年开春/一家人团圆那天/孩子最能吃的时候/搬回旧住处的那天/大家最忙的时候');
wishLines('farm','food','想在{}之前做完{}，今年能多留一份吃的','天变冷/雨停/地里的水退完/太阳落山/家里老人累倒/换粮的人走远/一家人决定搬走/孩子都回到家/借来的东西得还/来年开春',fieldWork);
const earning='把欠下的钱还上/修好一家人的住处/让孩子学门手艺/帮家里人把病看好/让父母过得轻松一点/把生活里的旧东西换一换/攒一点真正能留住的积蓄/从欠账的日子里缓过来/给自己留几天休息时间/买下做活需要的东西/把远方的亲人接过来/给家人买一顿好饭/以后能选自己想做的活/家里遇上急事时有钱应付/让家人不再为小钱争吵/去一趟很想去的地方';
const income='多接几份活/把这几天的活做仔细/换个更有盼头的营生/把做出来的东西卖出去/省下平日零碎的开销/趁自己还有力气多干些活/学会一门能养活自己的手艺/去更容易找到活的地方/把能做的事情一样样做完/等来一个靠谱的买家/用积蓄把活做得更好一点/攒下一笔大钱/把这些年学会的本事用上/做点能留下收入的事';
wishLines('money','money','想{}，这样就能{}',income,earning);
wishLines('money','money','希望手头宽裕一点。要真攒到了钱，第一件事是{}','把欠账结清/给家里人买吃的/补好房顶/把家里最破的一件东西换掉/让亲人去看病/买齐做活用的东西/让孩子安心学点东西/去见一个惦记很久的人/攒起来等急用/请家里人吃顿饭/换个暖和一点的住处/把手上的活做成一门营生');
wishLines('work','skill','想把{}练得更熟，做到{}','修东西/把东西做齐整/认路/记账/安排一天的活/手上最难的一步/照看家人/保存吃的/讲清楚一件事/家里一直传下来的手艺/自己靠来吃饭的那门本事/分辨好坏/和别人一起做活/把剩下的材料利用起来/把容易出错的一道工序做好','别人来问时说得明白/手上做起来省一点力气/赶时间也能做好/少一点白费工夫/自己能把整件事做完/也能教会小孩子/下次遇到麻烦时有个办法/能给家里帮更多的忙/不把事情留给后来的人/遇上急事也不慌/自己做出来能放心用/在换个地方生活时也能用得上');
wishLines('strength','strength','想靠自己的力气{}，以后{}','把家里的重活做完/走完那条远路/把担子挑回家/从水里把东西捞上来/扛起从前拿不动的东西/完成一天完整的活/帮同伴把东西搬到地方/把一整件事撑过去/攒够路上用的吃食/把需要帮忙的人扶起来','就能少麻烦别人/也能带家里人一起去/就有底气去更远的地方/能自己养活自己/能去帮一个需要我的人/遇到难事时不用先退一步/不再总让家里人替我担心/还能有精力多做一点事/可以参加以前只能看着的活动');
const places='小时候住过的地方/家人离开的那个路口/以前一起干活的地方/第一次离家时走过的路/家里老人常提起的地方/很多年没回去的老家/以前能碰到老朋友的地方/从前一家人吃饭的地方/我最熟悉的那段路/那些人曾经聚在一起的地方/离开时说过还会回去的地方/离家最近的河湾/自己第一次能走到的远处';
const reunions='再见一见还在那里的人/坐下来看看周围变成什么样了/把没说完的话说完/问清从前一直没问的事/找找自己还认得的东西/把曾经借过的东西还回去/把孩子也带过去看看/给很久不见的人带点吃的/和留下来的人聊聊天/听听当年留下的人的消息/再走一遍从前的路/把这几年发生的事讲给熟人听';
wishLines('memory','returnHome','想回{}，{}',places,reunions);
wishLines('memory','returnHome','希望还有机会回一趟{}，这次能{}',places,reunions);
wishLines('travel','seeFuture','想去{}，{}','河的另一头/远处的山脚/从来没走过的路/亲人搬去的地方/能看到开阔天空的地方/家附近最高的地方/旧路尽头的地方/走出去才能看见的田野/以前只听说过的聚落/从来没靠近过的树林','最好能带上一个认识的人/希望走累了还能继续往前/想亲眼看看那里的人怎么过日子/回来以后能讲点新鲜的事/有机会就在那里住几天/想弄清那边是不是真的和这里不一样/想带上家里从没出过远门的人/到那儿先坐一会儿再说/想找到点可以带回家的东西/我想自己选什么时候回来');
const learning='认字/算账/写清楚想说的话/把别人的话记牢/把学到的东西讲明白/做一件以前不会做的事/读懂手头的书/记下自己的经历/说一门外地话/看懂那些看不懂的记号/把漏掉的功课赶上/把一件难事拆开慢慢弄清楚/把见过的地方画出来/学会问清楚不明白的事/把教我的人说过的话记住';
wishLines('learn','learn','想学会{}，以后就能{}',learning,'独自把事情办好/教给想学的人/去陌生的地方少一些害怕/帮家里把事情弄清楚/给后来的人留下些什么/换一个能学更多本事的营生/听懂外地来的人在说什么/不再每回都请别人代劳/做成一直没做成的事/跟懂行的人请教难题/让一个家人少操一点心/明白从前总想不通的事/用在自己以后要做的事情上/告诉别人我是怎么学会的');
wishLines('learn','recognition','希望有人看见我在{}上的本事，至少让我{}','手艺/算账/把人带到地方/做出有用的东西/把复杂的话讲清楚/教别人做事/处理眼前的难题/记住各种细节/照顾人/分辨东西的好坏/领着人干活/把手头的小活做完整','试着做一次最难的那一步/带一次真正要紧的活/用这门本事养活自己/帮上我想帮的人/把自己做过的事说给别人听/留下自己的名字/得一次和别人同样的机会/让家里人知道我在忙什么/用它做好一件值得记住的事');
wishLines('quiet','quiet','想在{}以后，过上{}的日子','手上的事都做完/忙完眼前这一阵/家里人能自立/搬回熟悉的地方/在外的家人都回来/那件大家都在争的事过去/身体能休息一阵/家里欠的东西都还清/把本事教给下一个人/不用再每天赶着出门/处理掉一堆没做完的事/有了自己的小住处','没人盯着我的/不需要被人认识的/能早早回家的/能睡个安稳觉的/每天都有一点自己的时间的/跟熟人散散步的/关起门就能好好吃饭的/醒来先发一会儿呆的/不用经常离家的/偶尔有人上门说话的/只操心一家人的/不必争强好胜的');
wishLines('child','growUp','想快点长大，好{}，也能{}','自己决定去哪里/和大人一样把东西带回家/一个人走一段熟悉的路/有力气照顾家里人/看懂大人的事/自己挑一天做什么/把喜欢的东西做出来/知道那些地方在哪儿/和认识的人一起出远门/学会家里大人会做的事/听懂大人经常说的话/不用什么事都请大人帮忙','把学会的事情教给朋友/看看家外面的地方/帮上一点忙/给家里人做个东西/少让大人担心/说清楚我想要什么/和家里人换着做活/照顾年纪更小的孩子/把今天没做完的事做完/跑到平时去不了的地方');
wishLines('child','play','想和{}一起{}，最好不用马上回家','好朋友/家里年纪差不多的人/那个总在门外等我的人/邻居家的孩子/愿意听我说话的朋友/家里大一点的孩子/很久没一起出去的人/前两天新认识的孩子','找一些没见过的小东西/在屋外玩到累/比一比谁走得更远/试着做个能玩的东西/看一会儿天上的云/看看水边有什么/把我知道的路走一遍/爬到能望远的地方/听完一个长故事/把昨天的游戏接着玩/想个新玩法/学会一件有意思的小事');
wishLines('modern','skill','想把{}学明白，再试着{}','用工具把东西修好/把照片拍清楚/写一封合适的信/把账算得清清楚楚/自己做点小发明/把计划画在纸上/说另一门语言/弄懂一台常用的机器/记住来回的路线/把自己会的手艺教给别人/把一天的时间用得好一点/把一次谈话讲明白/把零散的东西整理成册/把该考的那门试准备好','做一件能真的用上的东西/给孩子当一次帮手/去试试一直想做的工作/把成果送给一直帮我的人/在家里腾出一点时间/带家人去看点不同的东西/帮朋友把麻烦解开/让家里人用得方便些/换个地方也能继续学/给自己找一个能长久做下去的活/做点曾经觉得太难的事/把原来没做好的东西重做一遍/给家人留下一份记录/照顾自己的生活');
wishLines('modern','seeFuture','想亲眼看到{}，那时候我想{}','孩子拿到第一份工钱/全家拍成一张合照/在外的人回到同一张饭桌/最早的那位朋友来做客/家里的小孩能自己做主/攒的钱终于够用/终于住进一直想要的家/自己做的小东西被人用上/从前见过的路变得好走/孩子能上自己想去的学校/家里的债全部还掉/家人不用挤在一处住','请家里人吃顿好饭/把这事告诉老朋友/好好休息一天/给自己放个假/把这些年的事记录下来/回老家看看/把曾经想说的话说出来/带上家里人去一次远一点的地方/告诉孩子我也等了很久/把这一天过得普通一点/留一件能记住它的东西');
wishLines('elder','seeFuture','趁还有力气，想{}，再{}','把旧住处认一遍/见见多年没见的朋友/回一趟小时候的地方/把手上没收尾的东西做好/给家人说说从前的事/告诉孩子东西都放在哪里/给爱人认真做一次饭/教会一个愿意接过这门手艺的人/把家里的事理清楚/独自走完一段熟悉的路/把没说过的事讲出来/试着做一件年轻时想做的事','和家里人吃顿平常的饭/坐一会儿晒太阳/告诉亲人不用替我担心/把该留的东西交给后辈/去一个惦记很久的地方/把以前讲到一半的故事讲完/看看还记得我的是谁/回到自己习惯的住处/在熟人身边坐一坐/等家里最小的孩子再大一点/睡个安稳觉');
const COMMON_WISHES_BY_GROUP={
  food:['希望能吃饱饭','希望家里人都能吃饱饭','希望明天也有饭吃','想好好吃一顿热饭'],
  money:['希望能赚大钱','想攒够钱，让家里人过得好一点','希望手头别再缺钱','想还清欠的钱'],
  health:['希望自己的病能早点好','希望生病时看得起病','希望身体能好起来','希望下次生病也买得起药'],
  cherish:['想一直和爱人在一起','希望父母长命百岁','希望孩子别死在我前面','希望自己能长生不老','希望家人一直平安'],
  child:['想再玩一会儿才回家','想快点长大','希望明天还能和朋友一起玩'],
};
const COMMON_WISH_KINDS={food:['food'],money:['money'],health:['heal','care','heal','care'],cherish:['stayTogether','familyLives','familyLives','longLife','familyLives'],child:['play','growUp','play']};
const DIRECT_WISHES={
  heal:'希望身体早点好/希望头别再疼/想睡一晚不咳嗽/希望伤口早点长好/想好好睡一觉',
  care:'希望看得起病/希望能买得起药/想找个大夫看病/希望家里人看得起病',
  stayTogether:'想和家里人一直在一起/想和家人多见几面/想和家里人吃顿饭/想天天都能见到家人',
  familyLives:'希望父母一直平安/希望家里人都好好的/希望家里人少生病/希望家人都长寿',
  longLife:'希望自己能多活几年/还想多看几年家里人/希望自己活得久一点/还想多过几个年头',
  food:'想吃饱饭/想吃一顿热饭/希望家里别挨饿/希望天天有饭吃/想给家里人留点吃的',
  shelter:'想找个避雨的地方/想有个能睡觉的地方/想住得暖和一点/希望屋里别漏雨/想找个挡风的地方',
  seeFuture:'想去看看山的那一边/想再看看日出/想去河边走一趟/想看看从没去过的地方/想见见许久没见的人',
  money:'想多挣点钱/想还清家里的欠账/希望能攒下一点钱/想花钱买些好吃的',
  skill:'想把手里的活做熟/想学会做一件东西/想学会修东西/想学一门好用的手艺',
  strength:'想跑得快一点/想身上更有力气/想走远些也不累/想搬得动家里的重东西',
  returnHome:'想早点回家/想回去看看老家/想回去见见家里人/想再走一遍回家的路',
  learn:'想把眼前这件事弄懂/想记住今天学的东西/想学会写自己的名字/想有人教我一件新事',
  recognition:'希望有人夸我做得好/想让家里人为我高兴/希望别人记得我的名字/想让人看看我做的东西',
  quiet:'想清静一会儿/想过几天安稳日子/希望家里能安静些/想歇一歇',
  growUp:'想快点长高/希望自己早点长大/想长到和家里人一样高/想快些长成大人',
  play:'想和朋友再玩一会儿/想明天还出去玩/想在外面多待一会儿/想再听一个故事',
};
for(const [kind,choices] of Object.entries(DIRECT_WISHES))wishLines('direct-'+kind,kind,'{}',choices);

const COMMON_WISH_ITEMS=Object.fromEntries(Object.entries(COMMON_WISHES_BY_GROUP).map(([group,values])=>[
  group,values.map((text,index)=>({...catalogWish(text,COMMON_WISH_KINDS[group][index]??COMMON_WISH_KINDS[group][0]),common:true})),
]));
const WISH_VARIANT_GOALS={
  heal:'退烧/少咳几声/睡一整晚/不再头疼/让伤口长好/吃得下饭/不再胸闷/自己走出门/缓过这场病/歇到不难受/早一点痊愈/少疼一会儿/睡醒有力气/早点好起来/不再肚子疼/吃饭不用忍疼/自己下床/少受些病痛',
  care:'买得起药/早些看上病/攒够看病钱/请到一位大夫/买齐要吃的药/带家人去看病/让大夫看看伤口/把诊费攒齐/找到能看病的人/弄明白哪里疼/请人来看一眼/让大夫看看发烧/让大夫检查腿伤/求到能止疼的药/请人帮忙包扎/多攒一次药钱/问到治病的办法/少为药钱发愁',
  stayTogether:'跟家人一起吃饭/陪亲人晒太阳/和家人多说会儿话/常跟家人见面/和爱人多待一会儿/和亲人走同一条路/和亲人住得近一些/跟家人一起看日落/陪家人吃顿晚饭/每天都见到家人/多陪家里老人/和爱人坐一会儿/和家人再走一段路/跟家人听一场雨/和亲人多聚几回/和家里人过冬/陪着家人醒来/留在家人身边',
  familyLives:'看见父母健健康康/让家里人少生病/等到母亲身体好转/看着家里人平安/让父亲少受点苦/听到亲人平安的消息/看见家人精神好些/知道亲人每天都好/等到家人身体好起来/见到父母长寿/看见亲人一直好好的/等到祖辈身体好些/让家人出门都平安/知道在外的亲人无事/看家里老人多活几年/让亲人睡得安稳些/看家里人少病几回/知道家里一切都好',
  longLife:'多活几个年头/多看几次花开/多过几个春天/再活一个冬天/多在世上待几年/活到下次家里团聚/长久陪着家里人/再看几年日出/再看看以后会怎样/活得久一点/在世上多留一阵子/再过一次生日/活到来年暖和/再过几轮寒暑/看到晚辈变老/多陪家人几年/再熬过几场寒冬/多活些日子',
  food:'天天有热饭吃/吃到一口热汤/给家里留点吃的/吃一顿饱饭/晚上少挨些饿/留下明天的干粮/让家人吃饱一点/分到一碗吃的/早上有东西吃/吃饱再去干活/多留一点吃食/吃一口刚做好的饭/少有几天饿肚子/给亲人留半碗饭/找到能果腹的东西/让家里都有饭吃/留下一顿饭的粮/喝到一碗热粥',
  shelter:'找个地方挡风/找到干燥的住处/把漏雨处补上/住在不积水的地方/找到暖和的落脚处/找个地方躲雨/有个挡雪的屋顶/睡在背风的角落/找到安稳的住处/住到能生火的地方/晚上有个避寒的地方/找到不淋雨的住处/住得离水近一些/有一处能歇脚的地方/搭起一间不漏雨的屋/给家里找个新住处/今晚有地方睡觉/在暖和的屋里过夜',
  seeFuture:'再看一场日落/去山脚走一趟/看看山的那头/再看看河水涨起/见见久未见的人/到河对岸看看/看一回满天星/走到林子尽头/去水边坐坐/去看一次下雪/看看没见过的地方/看看河流到哪里/走到远处的山口/在天亮前看星星/看看远处的灯火/去看看第一次见的海/跟着候鸟走一段/去看春天的花',
  money:'攒下几枚钱/还上一笔欠账/多挣些钱/少为钱发愁/存下一点余钱/挣够一顿饭的钱/给家里添些钱/攒够修屋的钱/挣到买衣服的钱/卖掉手里的货/挣够看病的钱/手上能留些钱/把借来的钱还清/攒点回家的钱/挣些买粮的钱/凑够买工具的钱/攒些钱留着急用/多挣一份工钱',
  skill:'学会修小东西/把手里的活做熟/把针线活做好/学会照顾家人/做出结实的物件/学会把东西收好/做一件像样的东西/把这门手艺练好/把做坏的地方修好/学会补破衣服/把天天做的活做好/把手上的东西做完/把活做得整齐些/学会做几样饭菜/做出能用很久的东西/少在干活时出错/记住做活的窍门/学到一门手艺',
  strength:'搬动家里的重物/比昨天多走一段/走完坡路也不累/跑起来轻快些/干活时更有力气/爬到坡顶/自己提动水桶/走远一点不歇脚/走到河边不喘气/抬得动手边的东西/走路更稳当些/多跑几步也不累/把东西扛回家/站得久一点/走得比从前远/跑完门前那条路/帮家里搬重物/比从前更有力气',
  returnHome:'回老家看看/再走一次回家的路/见到在家等我的人/回去看看旧住处/回到小时候的地方/早点回到家里/找到回家的路/走到家门口/回家见见家人/回到以前住的地方/回去坐在老家门口/在旧住处睡一晚/回家看看门前的路/走回熟悉的路口/回去看看老屋/回家吃一顿晚饭/回去看看从前的邻居/到家里歇一歇',
  learn:'弄懂眼前的事/记住今天学的事/有人教我写字/学会认自己的名字/学会算一笔小账/把不懂的地方问清/弄明白一条新规矩/看懂眼前的字/学会写几句话/听懂别人讲的话/记住一段新故事/看懂一封信/学会自己记事/知道这件事怎么办/学会读一个新字/把事情想清楚/看懂手里的书/学会写自己的名字',
  recognition:'听人夸我两句/让家里人为我高兴/把做好的东西给人看/让人记住我的名字/让别人看看我做的活/听到一句做得好/让人知道我能做好/让家人夸我一句/让身边的人看得起我/有人来看我做的东西/让别人相信我的本事/让人听我说几句/让自己的作品被人看见/把做的东西送给熟人/有个人记得我/让家人知道我做成了/让同伴认可我/有人愿意听我的故事',
  quiet:'清静一小会儿/安稳地歇几天/少听几句争吵/睡个踏实觉/找个安静处坐坐/安安静静吃顿饭/少受一点打扰/安静坐一会儿/过个安静的晚上/在门口晒晒太阳/安稳地过几天/歇到心里踏实/独自在外面坐坐/在没有吵闹的地方睡觉/让家里安静些/好好过一天/在安静处待一会儿/歇一口气',
  growUp:'长高一点/早点长大/长到够得着门框/长到和家人一样高/长大些帮家里干活/长高到看见窗外/早点穿上大人的衣服/长得比现在高/长到自己能搬东西/明年再高一点/快些长成大人/长高到够得着树枝/长大了自己出门/长到能照顾家里人/再长高一截/长得像哥哥一样高/长高到看见墙外/长到能干大人的活',
  play:'和朋友多玩一会儿/再听一个故事/多在外头待一会儿/明天出去玩/在屋外再跑一圈/和同伴去河边玩/跟朋友看星星/玩到天快黑/捡几块好看的石头/和朋友一起跑/去树下玩一会儿/做一个小玩意/听家里人讲故事/再玩一次刚才的游戏/和朋友躲一场小雨/去找朋友一起玩/和同伴去看小鸟/在门外玩到吃饭',
};
for(const [kind,goals] of Object.entries(WISH_VARIANT_GOALS)){
  wishLines('variant-'+kind,kind,'{}{}','想/盼着/希望能/只想/就想/愿能/但愿能',goals);
}
// Famous people's wishes: everyday, fitting their role and stage of life, never naming a rival.
wishLines('famous-ruler-0','famous','{}','希望长大以后不用再被人管着/想骑一匹最快的马跑到很远的地方/希望父亲能多看我一眼/想知道城墙外面是什么样子');
wishLines('famous-ruler-1','famous','{}','希望身边的人都是真心跟着我的/希望第一次做的大决定不会错/想证明自己配得上这个位置/希望能睡一个不用提防人的觉');
wishLines('famous-ruler-2','famous','{}','希望这几年风调雨顺，粮仓都是满的/希望打下的基业能稳稳传下去/希望国库别再亏空了/希望边境能安静几年/希望这一仗能赢');
wishLines('famous-ruler-3','famous','{}','希望继承的人比我做得好/希望史书上别把我写得太坏/想在闭眼前看到天下太平/希望儿孙们别为了这把椅子反目');
wishLines('famous-general-0','famous','{}','想有一把真正的剑/希望长大后跑得比所有人都快/想学会骑马射箭/希望能像故事里的英雄一样');
wishLines('famous-general-1','famous','{}','希望第一次上阵能活着回来/希望能遇到一个肯重用我的人/想带一支真正属于自己的兵/希望这次的功劳别被别人抢走');
wishLines('famous-general-2','famous','{}','希望这场战争能胜利/希望跟着我的兄弟们都能活着回家/希望粮草能按时送到/希望天气别坏了这次行军');
wishLines('famous-general-3','famous','{}','希望以后不要再打仗了/想回老家种几亩地/希望我带过的兵都有个好结局/想睡一个不被号角吵醒的觉');
wishLines('famous-minister-0','famous','{}','希望先生明天别抽查背书/想把家里的书都读完/希望能考个好名次让家里高兴');
wishLines('famous-minister-1','famous','{}','希望这次考试能中/希望有人能看懂我写的文章/想找到一个值得辅佐的人/希望能留在都城做事');
wishLines('famous-minister-2','famous','{}','希望上面能听进去我的建议/希望这项新法能推行下去/希望把手头这堆事办妥再休息/希望百姓今年的日子好过一点');
wishLines('famous-minister-3','famous','{}','希望能告老还乡，安安静静过几年/希望后来的人别把我的心血推翻/希望我辅佐的人能善终');
wishLines('famous-religious-0','famous','{}','想知道人死了以后会去哪里/希望村里生病的人都能好起来/想知道天上到底有什么');
wishLines('famous-religious-1','famous','{}','希望能找到心里那个问题的答案/希望有人愿意听我说话/希望自己的心能再静一点/想离开家去找真正的道理');
wishLines('famous-religious-2','famous','{}','希望追随我的人不要因为我受苦/希望世上少一些仇恨/希望我说的道理能传得更远/希望今天能多帮几个人');
wishLines('famous-religious-3','famous','{}','希望我走后，大家还能彼此善待/希望这些年说的话没有被误解/想平静地走完最后一段路');
wishLines('famous-scientist-0','famous','{}','想知道星星为什么不会掉下来/希望能有一间自己的小实验室/想把家里的钟拆开看看/希望有人能回答我所有的为什么');
wishLines('famous-scientist-1','famous','{}','希望这次的计算没有出错/希望能找到一个肯带我的老师/希望研究的钱能批下来/希望能进最好的学校');
wishLines('famous-scientist-2','famous','{}','希望这个实验能成功/希望有人能理解我的理论/希望再多给我几年，把这个问题想清楚/希望明天观测是个晴天');
wishLines('famous-scientist-3','famous','{}','希望学生们能接着做下去/希望后人能证明我是对的/想在走之前看到那个问题的答案');
wishLines('famous-philosopher-0','famous','{}','想知道为什么大人总说不出道理/希望有人能回答我所有的问题/想知道世界最开始是什么样子');
wishLines('famous-philosopher-1','famous','{}','希望能想通那个困扰我很久的问题/希望遇到一个能辩论到天亮的人/想把心里的想法都写下来');
wishLines('famous-philosopher-2','famous','{}','希望学生们学会自己思考，而不是只会背/希望我的书能有人读懂/希望能安安静静地想事情，没人打扰');
wishLines('famous-philosopher-3','famous','{}','希望我留下的东西对后人有用/想再和老朋友争论一次/希望死亡没有我想的那么可怕');
wishLines('famous-artist-0','famous','{}','想要一盒颜色更多的颜料/希望大人别再说画画没出息/想把看到的东西都画下来');
wishLines('famous-artist-1','famous','{}','希望能卖出第一件作品/希望有人能看懂我画的东西/想住到一个光线更好的地方/希望房租能晚几天交');
wishLines('famous-artist-2','famous','{}','希望这件作品能按时完成/希望能画出心里那种颜色/希望别再被人催着交活了/希望能有一间宽敞的工作室');
wishLines('famous-artist-3','famous','{}','希望手还能再稳几年/希望我的作品能被好好保存/想再完成最后一件作品');
wishLines('famous-musician-0','famous','{}','想要一件属于自己的乐器/希望练琴的时候没人叫我去干活/想在很多人面前表演一次');
wishLines('famous-musician-1','famous','{}','希望第一次登台不要出错/希望能写出一首大家都会哼的曲子/希望能被一个好剧院看中');
wishLines('famous-musician-2','famous','{}','希望今晚的演出座无虚席/希望耳朵和嗓子能一直这么好/希望这首新作能顺利完成/希望能有一段不用赶场的日子');
wishLines('famous-musician-3','famous','{}','希望还能再登台一次/希望年轻人还愿意听我的音乐/想把没写完的曲子写完');
wishLines('famous-writer-0','famous','{}','想把所有的书都读一遍/希望能写出一个大家都爱听的故事/想有一支好用的笔');
wishLines('famous-writer-1','famous','{}','希望第一本书能出版/希望这次稿子别被退回来/希望能靠写字养活自己');
wishLines('famous-writer-2','famous','{}','希望这本书能顺利写完/希望读者能读懂我真正想说的/希望能找到一个安静的地方写作/希望今天能写满十页');
wishLines('famous-writer-3','famous','{}','希望最后这本书能写完/希望我的书以后还会有人读/想把这一生的经历都写下来');
wishLines('famous-athlete-0','famous','{}','想要一双真正的运动鞋/希望每天都能玩到天黑再回家/希望长大能进最好的队伍/想跑得比所有人都快');
wishLines('famous-athlete-1','famous','{}','希望能被选进国家队/希望这次比赛能拿冠军/希望千万别受伤');
wishLines('famous-athlete-2','famous','{}','希望这次比赛能拿冠军/希望伤能快点好/希望状态再保持几年/希望能打破那个纪录');
wishLines('famous-athlete-3','famous','{}','希望膝盖别再疼了/希望我的纪录能多保持几年/想教孩子们运动');
wishLines('famous-actor-0','famous','{}','想在镜子前演给全家人看/希望长大能上电影/想去城里看一场真正的演出');
wishLines('famous-actor-1','famous','{}','希望能拿到第一个角色/希望这次试镜能通过/希望导演能记住我的名字');
wishLines('famous-actor-2','famous','{}','希望这部电影能大卖/希望能演一个真正有分量的角色/希望能休息一阵子，走在街上没人认出我/希望别人记住的是角色而不是我的花边新闻');
wishLines('famous-actor-3','famous','{}','希望观众还记得我/想再演一次自己真正喜欢的角色/希望能安静地生活，不被打扰');
wishLines('famous-explorer-0','famous','{}','想知道海的那边是什么/希望有一天能离开这个小地方/想要一张世界地图');
wishLines('famous-explorer-1','famous','{}','希望能找到愿意资助我的人/希望这次出发天气晴朗/希望能去一个还没人去过的地方');
wishLines('famous-explorer-2','famous','{}','希望这次能平安回来/希望补给能撑到目的地/希望能找到那条传说中的路/希望同伴们别失去信心');
wishLines('famous-explorer-3','famous','{}','希望还能再出发一次/想把走过的路都画成地图留下/希望家人原谅我常年不在家');
wishLines('famous-business-0','famous','{}','想攒够钱买下橱窗里那样东西/希望家里不用再为钱发愁/想自己做点小买卖');
wishLines('famous-business-1','famous','{}','希望第一笔生意能赚钱/希望能借到起步的钱/希望合伙人靠得住');
wishLines('famous-business-2','famous','{}','希望这笔大买卖能谈成/希望公司能撑过这一年/希望能多点时间陪家人/希望下一季的账面好看一点');
wishLines('famous-business-3','famous','{}','希望留下的产业别被败光/想把钱花在真正有用的地方/希望儿女们不只惦记着我的钱');
wishLines('famous-other-0','famous','{}','想快点长大/希望每天都有好吃的/希望明天是个晴天');
wishLines('famous-other-1','famous','{}','希望能找到自己真正想做的事/希望有人相信我/希望这次能成功');
wishLines('famous-other-2','famous','{}','希望手头的事能顺利完成/希望家人平安/希望能被更多人记住');
wishLines('famous-other-3','famous','{}','希望能活得再久一点/希望这一生没有白过/想回小时候住的地方看看');
wishLines('famous-director-0','famous','{}','想把看过的电影再看一遍/想知道银幕上的人是怎么动起来的/想把脑子里的故事演给大家看');
wishLines('famous-director-1','famous','{}','希望能进片场当上助理/希望有人肯让我拍第一部片子/希望写的剧本能被看中');
wishLines('famous-director-2','famous','{}','希望这部片子能按我想的样子拍完/希望投资方别再改我的剧本/希望明天的天气适合拍外景/希望观众能看懂这部电影');
wishLines('famous-director-3','famous','{}','希望还能再拍一部/希望我的电影以后还有人看/想把脑子里最后那个故事拍出来');
wishLines('famous-painter-youth','famous','{}','想成为一名画家/希望自己的画能入选展览/希望能靠画画养活自己');
// the best-known people each have wishes of their own, one for each stage of life (added after every other wish, so saved wish numbers keep their meaning)
const FAMOUS_OWN_WISHES={"80110003081": ["想做一个风一吹就会转的小风车", "希望瘟疫快点过去，学校能早点重新开门", "希望别人别再说那是他们先想到的", "希望造币厂的账目一笔都不出错"], "87764628863": ["想知道指南针里的针为什么总指着一个方向", "希望能找到一份工作，哪怕只是在办公室里审文件", "希望能在湖上安安静静划一下午船", "希望世上的人别再造那种可怕的武器"], "85150771076": ["希望父亲下次还给我讲那些长长的故事", "希望报纸别再被禁，文章能登出来", "希望这个月的房租和药钱都能凑齐", "希望那本书的后面几卷能写完"], "37041506715": ["想把祭祀的礼器摆得和大人一样整齐", "希望能把管仓库的差事做得一丝不差", "希望有一位国君愿意真的用我的主张", "希望学生们把这些话记下来，传下去"], "56415250727": ["希望能一直跟着叔叔的商队出远门", "希望做买卖时人人都守信用", "希望能找个安静的地方，好好想清楚一些事", "希望族人之间不再互相仇杀"], "41881359021": ["想快点离开这座城，回到自己的国家", "希望能亲手把权力拿回自己手里", "希望能找到让人长生不老的药", ""], "46744181390": ["想帮父亲把这张桌子做完", "希望湖上的渔民今天都能满载而归", "希望人们愿意原谅彼此", ""], "38152896332": ["想知道宫墙外面的人过着怎样的日子", "希望能找到让人不再受苦的办法", "希望今天走过的村子里，有人能听进去", "希望弟子们不必再依赖我"], "83538251081": ["希望军校里的同学别再笑话我的口音", "希望下一次炮兵阵地能由我来布置", "希望这部法典能比我活得更久", ""], "75374688100": ["想看清楚鸟到底是怎么飞起来的", "希望老师能让我画那幅画里的一个天使", "希望这次能把手上的画真正画完", "希望笔记本里的那些想法有人能看懂"], "78128519794": ["想看完城里来的那个戏班子的全部演出", "希望伦敦的剧场别再因为瘟疫关门", "希望新戏明天能演满场", ""], "40194117777": ["想驯服那匹谁都不敢骑的马", "希望能看见世界的尽头", "希望士兵们愿意再跟我往东走一程", ""], "68561929641": ["希望一家人能熬过这个冬天", "希望能找回被抢走的妻子", "希望草原上的部落不再互相争斗", "希望儿子们不要为了位子反目"], "44841251513": ["希望能像姑父马略那样被人记住", "希望海盗快点收到赎金，放我回去", "希望能顺利渡过那条河", "希望三月这几天平平安安"], "39723547474": ["想知道海边那些小动物身体里长什么样", "希望老师能多讲一点，哪怕我们意见不同", "希望那个学生将来别忘了我教他的东西", "希望学园里的书能保存下去"], "84816746412": ["想把收集的甲虫全部认出来", "希望这次出海不要晕船", "希望能把这本书写得让人挑不出毛病", "希望花园里的蚯蚓实验能做完"], "38991290400": ["希望能在摔跤比赛里赢一次", "希望老师能平安无事", "希望学园能一直办下去", "希望能写完最后那篇对话"], "38313557718": ["想跟父亲学好雕石头", "希望能在战场上把战友带回来", "希望今天在集市上能遇到一个愿意和我辩到底的人", "希望我走以后，朋友们别太难过"], "83577773326": ["希望父亲今晚别再逼我练琴到天亮", "希望能去维也纳，见见那位大师", "希望耳朵能再听清楚一点", "希望新写的这首曲子，有人能听得懂"], "83150908241": ["希望下一站的宫廷里也有人喜欢我弹琴", "希望大主教能放我走", "希望这首委托的曲子能按时写完", ""], "78123519997": ["希望能像父亲一样弹好琉特琴", "希望教堂里那盏吊灯再多摆一会儿", "希望明晚天晴，能再看看木星", "希望眼睛还能再看清楚一点"], "87213451893": ["希望能偷偷上完那门不让女孩上的课", "希望能攒够钱去巴黎读书", "希望那间漏雨的棚屋里的实验能有结果", "希望战场上的伤员能更快被查出伤在哪里"], "36732476290": ["想知道水为什么总是往低处流", "希望书库里的书能都读一遍", "希望少些人为了名声争来争去", "希望出了这道关就能清清静静地走"], "87896429107": ["希望父亲能把画笔交给我", "希望下个月能付得起画室的房租", "希望这幅画能让人看见那座城发生了什么", "希望还能每天画画，一直画下去"], "86696014945": ["希望家里那只猫的背上再冒一次火花", "希望能去美国，见到那位发明家", "希望能把电送到每一户人家", "希望窗台上的鸽子今天也来"], "58897792085": ["想学会舞剑，像侠客一样", "希望能走遍天下的名山", "希望能有人陪我喝酒看月亮", "希望能再一次被召回长安"], "84816783859": ["希望能借到更多的书，晚上就着火光读", "希望能在法庭上为人说句公道话", "希望这个国家不要分成两半", "希望战争结束后，大家能放下仇恨"], "87303500653": ["希望不再说谎，也不怕黑", "希望坐火车时不会再被赶下车", "希望人们不用武器也能争回公道", "希望这片土地不要因为信仰分裂"]};
for(const [id,list] of Object.entries(FAMOUS_OWN_WISHES))list.forEach((text,stage)=>{if(text)wishLines(`own-${id}-${stage}`,'famous','{}',text);});
// a few lives took a turn: [from month, to month, wish group]
const FAMOUS_WISH_SPECIAL={89369473026:[[14*12,26*12,'famous-painter-youth']]};
const FAMOUS_WISH_ROLES=[[/SOCCER|BASKETBALL|TENNIS|BOXER|MARTIAL|SWIMMER|ATHLETE|CRICKETER|RACING|SKATER|WRESTLER|GYMNAST|CYCLIST|GOLFER/,'athlete'],
  [/PAINTER|SCULPTOR|ARCHITECT|DESIGNER|COMIC ARTIST|PHOTOGRAPHER/,'artist'],[/COMPOSER|MUSICIAN|SINGER|DANCER|CONDUCTOR/,'musician'],
  [/WRITER|JOURNALIST|POET/,'writer'],[/FILM DIRECTOR|PRODUCER/,'director'],[/ACTOR|COMEDIAN/,'actor'],[/EXPLORER|PILOT|ASTRONAUT|PIRATE/,'explorer'],
  [/BUSINESS|ECONOMIST/,'business'],[/MATHEMATICIAN|PHYSICIST|ASTRONOMER|CHEMIST|BIOLOGIST|GEOLOGIST|INVENTOR|ENGINEER|PHYSICIAN|COMPUTER/,'scientist']];
const FAMOUS_WISH_BY_CATEGORY=['scientist','philosopher','ruler','general','minister','religious',null];
// Append this wish after the existing entries to keep old save and gift IDs stable.
const WU_ZETIAN_EMPRESS_WISH=catalogWish('想等陛下身子好些，一家人安安稳稳吃顿饭','famous');
const CHIANG_WISHES=["希望母亲少为家里的事操心", "想把军事课程学好，早日回国", "希望自己能带好手下的队伍", "希望手下那些将领能真正听从我的调遣", "希望今晚能少收到几封战事失利的电报", "想知道自己究竟是从哪一步开始走错的", "希望手头的事情能一件件安排妥当", "希望有一天还能回故乡看看"].map(text=>catalogWish(text,'famous'));
function famousWish({id,historical},age,year){
  const profile=historicalProfile(id);
  if(profile){
    const stage=lastWhere(profile[3],([fromAge])=>age>=fromAge);
    // The age and person already determine this wish, so gift codes do not need a new wish ID.
    return stage?{text:stage[1],kind:'famous',id:0}:null;
  }
  if(id===CHIANG_ID){const a=age/12;return CHIANG_WISHES[a<14?0:a<24?1:a<37?2:a<49?3:a<61?4:a<68?5:a<81?6:7];}
  if(historical.qid==='Q9738'&&year>=655&&year<684)return WU_ZETIAN_EMPRESS_WISH;
  const role=FAMOUS_WISH_BY_CATEGORY[historical.categoryIndex]??FAMOUS_WISH_ROLES.find(([re])=>re.test(historical.occupation||''))?.[1]??'other';
  const stage=age<14*12?0:age<30*12?1:age<55*12?2:3,special=FAMOUS_WISH_SPECIAL[id]?.find(([from,to])=>age>=from&&age<to);
  const group=special?.[2]??(FAMOUS_OWN_WISHES[id]?.[stage]?`own-${id}-${stage}`:`famous-${role}-${stage}`);
  const wish=wishChoice(group,randomFor(id,0x3a11c5^Math.imul(age,0x9e3779b9)));
  return correctedHistoricalWish(id,historical,age,year,wish);
}
const WISH_BY_ID=[null,...WISH_CATALOG.values()];
const RECENT_WISH_LIMIT=99;
function rememberWish(history,id){
  return [...history.slice(-(RECENT_WISH_LIMIT-1)),id||0];
}
function applyWish(person,id){
  // Replace the old wish on this version of the card even if a gift supplied it explicitly.
  if(historicalProfile(person.id)||person.id===CHIANG_ID||person.wishId===WU_ZETIAN_EMPRESS_WISH.id)return person;
  const wish=WISH_BY_ID[id];
  if(!wish||wish.kind!==person.wishKind)return person;
  const next=person.historical&&wish.kind==='famous'
    ? correctedHistoricalWish(person.id,person.historical,person.age,person.year,wish)
    : wish;
  return {...person,wish:next.text,wishId:next.id};
}
function availableWish(person,seen){
  if(!person.wishId||person.wishKind==='famous')return person;
  const recentGoals=new Set([...seen].map(id=>WISH_BY_ID[id]?.goal));
  if(!seen.has(person.wishId)&&!recentGoals.has(WISH_BY_ID[person.wishId].goal))return person;
  const pool=WISH_GROUPS.get('variant-'+person.wishKind);
  const rng=randomFor(person.id,0x275694a1^Math.imul(person.age,0x7feb352d));
  const start=Math.floor(rng()*pool.length);
  let fallback=seen.has(person.wishId)?0:person.wishId;
  for(let i=0;i<pool.length;i++){
    const wish=pool[(start+i)%pool.length];
    if(seen.has(wish.id))continue;
    if(!recentGoals.has(wish.goal))return applyWish(person,wish.id);
    fallback ||= wish.id;
  }
  return applyWish(person,fallback);
}

function wishChoice(group,rng){
  return pick(WISH_GROUPS.get(group),rng);
}
function commonWish(group,rng){
  return pick(COMMON_WISH_ITEMS[group],rng);
}
function wishFor(identity,age,year,attributes){
  if(age<72)return null;
  if(identity.historical)return famousWish(identity,age,year);
  const rng=randomFor(identity.id,0x51d729a3^Math.imul(age,0x9e3779b9));
  const wish=pickWish(identity,age,year,attributes,rng);
  if(attributes[1].score>=25||wish.common&&!/[，。]/.test(wish.text))return wish;
  return wishChoice((rng()<.2?'direct-':'variant-')+wish.kind,rng);
}
function pickWish(identity,age,year,attributes,rng){
  const [body,intellect,happiness,fame,,luck]=attributes.map(attribute=>attribute.score);
  const child=age<168,elder=age>=720,forage=year<-8000,modern=year>=1880,money=year>=-500&&(modern||!['tribal','woven'].includes(PROFILES[identity.profile][3]));
  const healthChance=body<=20?.40-body*.01:body<=40?.10:.027;
  if(rng()<healthChance){
    if(!child&&money&&rng()<.22)return commonWish('health',rng);
    return wishChoice(child?'healChild':money&&rng()<.38?'care':'health',rng);
  }
  const cherishChance=happiness>=80?.28+Math.min(.12,(happiness-80)*.006):.065;
  if(rng()<cherishChance){
    if(!child&&rng()<.20)return commonWish('cherish',rng);
    return wishChoice(child?'childCherish':'cherish',rng);
  }
  if(child){
    if(rng()<.16)return commonWish('child',rng);
    if(rng()<(forage?.24:.09))return rng()<.50?commonWish('food',rng):wishChoice('food',rng);
    return wishChoice('child',rng);
  }
  if(!modern&&rng()<(forage?.24:.17)){
    return rng()<.52?commonWish('food',rng):wishChoice(forage?'food':'farm',rng);
  }
  if(money&&rng()<(modern?.18:.11))return rng()<.48?commonWish('money',rng):wishChoice('money',rng);
  if(elder&&rng()<.27)return wishChoice('elder',rng);
  if(luck<=16&&rng()<.13)return wishChoice('quiet',rng);
  if(fame>=85&&rng()<.22)return wishChoice('quiet',rng);
  if(intellect>=80&&rng()<.15&&year>=-2500)return wishChoice('learn',rng);
  if(forage)return wishChoice(pick(['forage','strength','food','travel'],rng),rng);
  const choices=modern?['work','memory','travel','learn','strength','quiet','modern','modern']:
    ['farm','work','memory','travel','strength','quiet'].concat(year>=-2500?['learn']:[]);
  return wishChoice(pick(choices,rng),rng);
}


/* ===================== presentation layer: art ===================== */
const byId = id => document.getElementById(id);
const TAU=Math.PI*2;
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mixHex=(a,b,t)=>{const x=hexRgb(a),y=hexRgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const rgba=(h,a)=>{const [r,g,b]=hexRgb(h);return `rgba(${r},${g},${b},${a})`;};

function spacedText(ctx,text,x,y,track){
  const chars=[...text],widths=chars.map(c=>ctx.measureText(c).width);
  let px=x-(widths.reduce((a,b)=>a+b,0)+track*(chars.length-1))/2;
  ctx.textAlign='left';
  chars.forEach((c,i)=>{ctx.fillText(c,px,y);px+=widths[i]+track;});
}
function paperTexture(strength){
  const c=document.createElement('canvas');c.width=c.height=180;
  const ctx=c.getContext('2d'),img=ctx.createImageData(180,180),rng=randomFor(20261112,0x5eed);
  for(let i=0;i<img.data.length;i+=4){const v=rng();img.data[i]=img.data[i+1]=img.data[i+2]=v<.5?70:255;img.data[i+3]=Math.floor(rng()*22*strength);}
  ctx.putImageData(img,0,0);
  ctx.lineCap='round';
  for(let i=0;i<220;i++){
    const x=rng()*180,y=rng()*180,a=rng()*TAU,l=3+rng()*9;
    ctx.strokeStyle=rng()<.5?`rgba(90,70,40,${.1*strength})`:`rgba(255,255,255,${.3*strength})`;ctx.lineWidth=.4+rng()*.5;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a)*l*.5+rng()*2,y+Math.sin(a)*l*.5+rng()*2,x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke();
  }
  return c.toDataURL();
}
function drawCardBack(canvas){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,u=w/100;
  paintSpace(ctx,w,h,13);
  ctx.strokeStyle='rgba(225,232,255,.85)';ctx.lineWidth=1.1*u;ctx.strokeRect(5*u,5*u,w-10*u,h-10*u);
  ctx.strokeStyle='rgba(205,215,255,.35)';ctx.lineWidth=.35*u;ctx.strokeRect(7.4*u,7.4*u,w-14.8*u,h-14.8*u);
  const g=ctx.createRadialGradient(w/2,h/2,w*.2,w/2,h/2,w*.38);g.addColorStop(0,'rgba(120,190,255,.6)');g.addColorStop(1,'rgba(120,190,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  drawGlobe2D(ctx,w/2,h/2,w*.26);
}

/* ---------- portraits ---------- */
const SKIN_TONES=[['#f2d5bd','#dcb399'],['#eac4a4','#d0a184'],['#deb18b','#c18f70'],['#cf9e77','#b07d5e'],['#ba8865','#9c6b50'],['#a47556','#875a42'],['#8f5f47','#744939'],['#7a503d','#623d30'],['#6b4537','#55342c']];
const SKIN_RANGE={'东非':[4,9],'西非':[4,9],'北非':[2,7],'欧洲':[0,5],'东亚':[0,5],'南亚':[2,8],'东南亚':[2,8],'美洲':[1,8],'西亚':[1,7],'大洋洲':[2,9]};
const SCENES=[
  {sky:['#7f7fb4','#dfa39c','#f7d9b4'],disc:'#fff2d6',far:'#b58aa2',near:'#6f5b88'},
  {sky:['#7fadd0','#c4dde6','#f2ecd9'],disc:'#fffdf4',far:'#98b9bb',near:'#668d90'},
  {sky:['#6f5486','#dc8a5e','#f8d290'],disc:'#fff3c8',far:'#ae6552',near:'#66394f'},
  {sky:['#22244f','#7d5488','#eea588'],disc:'#ffdcc8',far:'#56467c',near:'#2c2a55'},
  {sky:['#0a0e2c','#1c2757','#465290'],disc:'#eef2ff',far:'#273063',near:'#131739',stars:true},
  {sky:['#96aaa8','#cbd4cb','#efe9da'],disc:'#ffffff',far:'#a3b3aa',near:'#788e87'},
  {sky:['#0d3945','#2c7b83','#c2e5d2'],disc:'#f4fff2',far:'#2a666d',near:'#143f49'},
];
const CLOTH=[['#8e3b46','#6c2934','#e6c79a'],['#2f4f6f','#213a54','#d8c08a'],['#3f6b5a','#2c4f43','#e9d7a8'],['#b8763a','#905827','#f3e1b6'],['#5b4a86','#433568','#e2cfee'],['#c9b99a','#a69577','#7a5a3a'],['#7d8a5a','#5f6b42','#efe3b8'],['#a24f3a','#7d3929','#f0d2a0'],['#3a3e47','#25282f','#c9ccd6'],['#e6dfd0','#c7beab','#8a6a3c'],['#5f7f96','#466276','#f1e6c8'],['#8a5a6e','#6a4154','#f0d6c0']];
const HAIR_DARK=['#1c1614','#2a1f1a','#231a18','#33241c','#161316'];
const HAIR_LIGHT=['#5a4032','#7a5638','#a07a4c','#c2a06a','#8a4226'];

// Pixel portraits: a tiny figure standing in a small isometric diorama of the place and time they lived. Every card is alive.
const PX_W=84,PX_H=44,ISO_OX=42,ISO_OY=-8;
const pxRgbCache=new Map();
const pxRgb=h=>{let v=pxRgbCache.get(h);if(!v){v=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];pxRgbCache.set(h,v);}return v;};
const pxMix=(a,b,t)=>{const x=pxRgb(a),y=pxRgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const pxPick=(r,list)=>list[Math.floor(r()*list.length)];
const isoX=(gx,gy)=>ISO_OX+(gx-gy)*4,isoY=(gx,gy,z=0)=>ISO_OY+(gx+gy)*2-z;
function pxBuffer(d,tint){
  const col=tint?c=>tint(c):c=>c;
  const B={d,
    raw(x,y,c){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=PX_W||y>=PX_H)return;const v=pxRgb(c),i=(y*PX_W+x)*4;d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];d[i+3]=255;},
    set(x,y,c){B.raw(x,y,col(c));},
    rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)B.set(x+i,y+j,c);},
    oval(cx,cy,rx,ry,c,c2){for(let y=-ry;y<=ry;y++)for(let x=-rx;x<=rx;x++)if((x/rx)**2+(y/ry)**2<=1.08)B.set(cx+x,cy+y,c2&&(x>rx*.25||y>ry*.45)?c2:c);},
    stamp(rows,x,y,pal){rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){const ch=row[i];if(ch!=='.'&&pal[ch])B.set(x+i,y+j,pal[ch]);}});},
    shade(x,y,f){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=PX_W||y>=PX_H)return;const i=(y*PX_W+x)*4;d[i]*=f;d[i+1]*=f;d[i+2]*=f;},
    shadow(cx,cy,rx){for(let x=-rx;x<=rx;x++){B.shade(cx+x,cy,.8);if(Math.abs(x)<rx-1)B.shade(cx+x,cy+1,.8);}},
    // A box standing on the grid: its top and the two faces turned to the viewer.
    box(gx,gy,w,d2,h,[top,left,right],z0=0,opt={}){
      const Lx=isoX(gx,gy+d2),Ly=isoY(gx,gy+d2),Bx=isoX(gx,gy),By=isoY(gx,gy),Rx=isoX(gx+w,gy),Fx=isoX(gx+w,gy+d2),Fy=isoY(gx+w,gy+d2);
      const lo=x=>Math.floor(x<Fx?Ly+(x-Lx+1)/2:Fy-(x-Fx)/2)-z0,up=x=>Math.floor(x<Bx?Ly-(x-Lx+1)/2:By+(x-Bx)/2)-z0;
      const x0=Math.round(Lx),x1=Math.round(Rx),rim=pxMix(top,'#ffffff',.22);
      for(let x=x0;x<x1;x++){
        const yb=lo(x)-h,yt=up(x)-h;
        for(let y=yt;y<yb;y++)B.set(x,y,y===yb-1&&h>0?rim:top);
        for(let y=yb;y<yb+h;y++)B.set(x,y,x<Fx?left:right);
        if(opt.crenel&&(x-x0)%2===0)B.set(x,yb-1,x<Fx?left:right);
      }
      if(h>1)for(let y=0;y<h;y++)B.set(Math.round(Fx)-1,lo(Math.round(Fx)-1)-1-y,pxMix(left,'#ffffff',.14));
      const fw=Math.round(Fx)-x0,rw=x1-Math.round(Fx);
      return {fw,rw,h,
        lf:(i,k,c,rawc)=>{const x=x0+i;(rawc?B.raw:B.set)(x,lo(x)-1-k,c);},
        rf:(i,k,c,rawc)=>{const x=Math.round(Fx)+i;(rawc?B.raw:B.set)(x,lo(x)-1-k,c);},
        topX:(Lx+Rx)/2,topY:(By+Fy)/2-z0-h};
    },
    // A hipped roof, cone or pyramid over a footprint: two visible slopes meeting at the apex.
    roof(gx,gy,w,d2,hh,[left,right],z0=0){
      const Lx=isoX(gx,gy+d2),Ly=isoY(gx,gy+d2)-z0,Rx=isoX(gx+w,gy),Ry=isoY(gx+w,gy)-z0,Fx=isoX(gx+w,gy+d2),Fy=isoY(gx+w,gy+d2)-z0;
      const Ax=isoX(gx+w/2,gy+d2/2),Ay=isoY(gx+w/2,gy+d2/2)-z0-hh;
      for(let x=Math.round(Lx);x<Math.round(Rx);x++){
        const yb=Math.floor(x<Fx?Ly+(x-Lx+1)/2:Fy-(x-Fx)/2);
        const yt=Math.round(x<Ax?Ly+(Ay-Ly)*(x-Lx)/(Ax-Lx||1):Ay+(Ry-Ay)*(x-Ax)/(Rx-Ax||1));
        for(let y=yt;y<yb;y++)B.set(x,y,x<Ax?(y===yt?pxMix(left,'#ffffff',.25):left):right);
      }
      return {x:Math.round(Ax),y:Math.round(Ay)};
    },
  };
  return B;
}
const PX_BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
// ground kinds: [tile, alternate tile, seam]
const PX_GROUND={
  g:['#8fd36a','#89cd64','#7cc058'],j:['#6cba5a','#66b454','#58a648'],y:['#dcc474','#d6be6e','#c4ac5c'],s:['#ecd49c','#e8cf96','#d8be84'],
  d:['#c8a070','#c39b6b','#b08a5c'],p:['#d4d0c8','#cecac2','#b8b4ac'],a:['#8c90a0','#888c9c','#7a7e8e'],t:['#e8dec8','#e2d8c0','#cfc2a8'],
  w:['#4aa8d8','#46a4d4','#3f98c8'],f:['#e8c860','#dcbc54','#c4a444'],r:['#8ed0a4','#86c89c','#6cb488'],n:['#f4f6fa','#eceff6','#d8dde8'],
  m:['#a8b888','#a2b282','#909f72'],k:['#b8b0a8','#b2aaa2','#9c948c'],
};
const pxF3=(top,c,k=.2)=>[top,c,pxMix(c,'#2a2440',k)];
const pxR2=(c,k=.22)=>[c,pxMix(c,'#2a2440',k)];
const PX_SPR={
  tree:['...ggg...','.gGGgggd.','gGGggggdd','gGgggggdd','ggggggddd','.ggggddd.','..dddDd..','....o....','....o....'],
  pine:['...G...','..gGd..','.ggGdd.','..gGd..','.ggGdd.','gggGddd','.ggGdd.','ggggddd','...o...'],
  cypress:['..G..','.gGd.','.gGd.','.gGd.','ggGdd','ggGdd','ggGdd','.gGd.','..o..'],
  palm:['.gg...gg.','gGGg.gGGg','..gGgGg..','.gg.o.gg.','g...o...g','....o....','...o.....','...o.....','...o.....','...o.....'],
  bamboo:['.g..G.','gG.gG.','.G..Gg','.G.gG.','gG..G.','.G..Gg','.G..G.','.G..G.','.G..G.','.G..G.'],
  acacia:['..ggGGggg...','gGGGGGGGGgd.','.ggggGggddd.','...o..o.....','....oo......','....o.......','....o.......'],
  baobab:['g.gg.gg.g','.gGgGgGg.','..o.o.o..','..ooooo..','...oOo...','...oOo...','...oOo...','..ooOoo..'],
  cactus:['..gG..','..gG.g','g.gG.g','g.gGgg','gggG..','..gG..','..gG..'],
  bush:['.gGg.','gGggd','gggdd'],
  rock:['.lll.','llrrd','lrrdd'],
  torii:['kkkkkkkkkkk','.rrrrrrrrr.','..r.....r..','.rrrrrrrrr.','..r.....r..','..r.....r..','..r.....r..','..r.....r..'],
  lamp:['.k.','yYy','.k.','.k.','.k.','.k.','.k.','.k.'],
  pole:['.kkkkk.','...k...','.kkkkk.','...k...','...k...','...k...','...k...','...k...','...k...','...k...'],
  llama:['w....','ww...','.w...','.wwww','.wwww','.w..w'],
  lantern:['.k.','rYr','rYr','.k.','.k.','.k.'],
  column:['www','.w.','.w.','.w.','.w.','www'],
  cow:['....kk','bwwwwb','bwbwwb','b....b'],
};
const PX_SPR_PAL={
  tree:{g:'#5fae4a',G:'#86d06a',d:'#3f8a3a',D:'#2f6a30',o:'#8a5a3a'},blossom:{g:'#ffa8c8',G:'#ffd0e0',d:'#e87aa8',D:'#c85a88',o:'#8a5a3a'},
  autumn:{g:'#e8923a',G:'#ffc054',d:'#c86a2a',D:'#a8501e',o:'#8a5a3a'},pine:{g:'#3f8a54',G:'#5aa86a',d:'#2a6a44',o:'#6a4a30'},
  cypress:{g:'#3f8a54',G:'#5aa86a',d:'#2a6a44',o:'#6a4a30'},palm:{g:'#3f9a4a',G:'#6cc45a',o:'#9a7a50'},bamboo:{g:'#7cc45a',G:'#5a9a44'},
  acacia:{g:'#6aa040',G:'#86ba4a',d:'#4a7a30',o:'#5a3a2a'},baobab:{g:'#5f9a3a',G:'#7cba4a',o:'#a88a68',O:'#8a6c4e'},cactus:{g:'#4a9a5a',G:'#6aba70'},
  bush:{g:'#5fae4a',G:'#86d06a',d:'#3f8a3a'},rock:{l:'#b4b4be',r:'#94949e',d:'#70707a'},torii:{k:'#3a2a2a',r:'#d8433a'},
  lamp:{k:'#3a3a44',y:'#3a3a44',Y:'#ffe08a'},pole:{k:'#5a4a40'},llama:{w:'#f4ecd8'},lantern:{k:'#5a4038',r:'#d8433a',Y:'#ffe08a'},column:{w:'#f4f0e6'},
  cow:{k:'#3a2a2a',b:'#6a4a3a',w:'#f4ecd8'},
};
// Scenery pieces. C: {T tinted buffer, r rng, anim, lit, dark}; gx,gy: back corner of a 3x3 plot (or the cell, for small pieces).
const PX_OBJ={
  sprite(C,gx,gy,name,palName){const rows=PX_SPR[name],x=isoX(gx+.5,gy+.5),y=isoY(gx+.5,gy+.5);
    C.T.shadow(x,y,Math.min(4,rows[0].length>>1));C.T.stamp(rows,x-(rows[0].length>>1),y-rows.length+1,PX_SPR_PAL[palName||name]);
    if(name==='lamp'||name==='lantern'){const ly=y-rows.length+2;if(C.dark>.2){C.T.raw(x,ly,'#fff6c0');for(const [dx,dy] of[[-2,0],[2,0],[0,-1],[-1,1],[1,1]])C.T.shade(x+dx,ly+dy,1.25);}}
  },
  windows(C,b,rowsK,o={}){const glass=C.dark>.2?null:(o.glass||'#5a7aa8');
    for(const k of rowsK){for(let i=1+(o.off||0);i<b.fw-1;i+=o.step||3){const lit=C.r()<(C.dark>.2?.7:0);b.lf(i,k,lit?'#ffe08a':glass||'#3a4468',lit);}
      for(let i=1;i<b.rw-1;i+=o.step||3){const lit=C.r()<(C.dark>.2?.6:0);b.rf(i,k,lit?'#f0c868':pxMix(glass||'#3a4468','#2a2440',.25),lit);}}},
  door(C,b,i,h=3,c='#5a3828'){for(let k=0;k<h;k++){b.lf(i,k,c);b.lf(i+1,k,c);}},
  smoke(C,x,y){C.anim.push((B,t)=>{for(let k=0;k<4;k++){const a=(t*.35+k/4)%1;const px=x+Math.round(Math.sin(a*5+k*2)*1.6+a*2),py=y-Math.round(a*9);B.raw(px,py,a<.5?'#e8e8f0':'#d0d0dc');if(a>.35)B.raw(px+1,py,'#dcdce6');if(a>.6)B.raw(px,py-1,'#d0d0dc');}});},
  fire(C,gx,gy){const x=isoX(gx+.5,gy+.5),y=isoY(gx+.5,gy+.5);C.T.rect(x-2,y,5,1,'#6a4a30');C.T.set(x-1,y+1,'#5a3a28');C.T.set(x+1,y+1,'#5a3a28');
    C.anim.push((B,t)=>{const f=Math.floor(t*6)%3;B.stamp([['.r.','ryr','ryr'],['r..','ryr','ryy'],['..r','ryr','yyr']][f],x-1,y-3,{r:'#ff7a3a',y:'#ffd866'});if(f===1)B.raw(x,y-4,'#ffb04a');
      const a=(t*.5)%1;B.raw(x+Math.round(Math.sin(a*7)*2),y-4-Math.round(a*7),a<.5?'#ffd866':'#c8c8d0');});
    if(C.dark>.1)for(let dy=-1;dy<=3;dy++)for(let dx=-5;dx<=5;dx++)if(Math.abs(dx)+Math.abs(dy*2)<7)C.T.shade(x+dx,y+dy,1.22);},
  flag(C,x,y,c){C.T.rect(x,y,1,5,'#5a4a4a');C.anim.push((B,t)=>{const f=Math.floor(t*4)%2;B.raw(x+1,y,c);B.raw(x+2,y+(f?0:1),c);B.raw(x+3,y+(f?1:0),c);B.raw(x+1,y+1,c);B.raw(x+2,y+(f?1:2),pxMix(c,'#000000',.15));});},
  eastHouse(C,gx,gy,o={}){const wall=o.wall||'#f2e8d4',roof=o.roof||'#565a6c',post=o.post||'#b8433a';
    C.T.box(gx-.15,gy+.35,3.3,2.3,1,pxF3('#d8d0c0','#c4bcac'));
    const b=C.T.box(gx,gy+.5,3,2,5,pxF3(wall,wall,.14),1);
    for(const i of[0,b.fw-1])for(let k=0;k<5;k++)b.lf(i,k,post);for(let k=0;k<5;k++)b.rf(b.rw-1,k,pxMix(post,'#2a2440',.2));
    PX_OBJ.door(C,b,5,3,'#6a4030');b.lf(2,2,C.dark>.2?'#ffe08a':'#8a6a50',C.dark>.2);b.lf(9,2,C.dark>.2?'#ffe08a':'#8a6a50',C.dark>.2);b.rf(3,2,'#7a5a44');
    const a=C.T.roof(gx-.45,gy+.05,3.9,2.9,5,pxR2(roof),6);C.T.set(a.x,a.y-1,o.tip||'#c9a04a');
    C.T.set(isoX(gx-.45,gy+2.95),isoY(gx-.45,gy+2.95)-7,roof);C.T.set(isoX(gx+3.45,gy+.05)-1,isoY(gx+3.45,gy+.05)-7,pxMix(roof,'#2a2440',.22));},
  pagoda(C,gx,gy,o={}){const wall=o.wall||'#f2e8d4',roof=o.roof||'#565a6c';let z=0;const cx=gx+1.5,cy=gy+1.5;
    C.T.box(cx-1.4,cy-1.4,2.8,2.8,1,pxF3('#d8d0c0','#c4bcac'));z=1;
    for(let k=0;k<3;k++){const s=2.1-k*.45;const b=C.T.box(cx-s/2,cy-s/2,s,s,3,pxF3(wall,wall,.14),z);b.lf(b.fw>>1,0,'#b8433a');b.lf(b.fw>>1,1,'#b8433a');
      const a=C.T.roof(cx-s/2-.4,cy-s/2-.4,s+.8,s+.8,2,pxR2(roof),z+3);z+=4;if(k===2){C.T.set(a.x,a.y-1,'#c9a04a');C.T.set(a.x,a.y-2,'#c9a04a');}}},
  torii(C,gx,gy){PX_OBJ.sprite(C,gx+1,gy+1.6,'torii');},
  cottage(C,gx,gy,o={}){const wall=o.wall||'#f0e4cc',roof=o.roof||'#c9a05a';
    const b=C.T.box(gx+.5,gy+.5,2,2,4,pxF3(wall,wall,.16));
    if(o.timber!==false){for(let k=0;k<4;k++){b.lf(0,k,'#7a5a3a');b.lf(b.fw-1,k,'#7a5a3a');}for(let i=0;i<b.fw;i++)b.lf(i,3,'#7a5a3a');}
    PX_OBJ.door(C,b,3,3);b.lf(6,2,C.dark>.2?'#ffe08a':'#6a8ab0',C.dark>.2);b.rf(3,2,'#5a6a8a');
    C.T.roof(gx+.2,gy+.2,2.6,2.6,5,pxR2(roof),4);
    if(o.chimney!==false){const cx=isoX(gx+2,gy+1.2),cy=isoY(gx+2,gy+1.2)-7;C.T.rect(cx,cy,1,3,'#8a6a5a');PX_OBJ.smoke(C,cx,cy-1);}},
  brickHouse(C,gx,gy,o={}){const wall=o.wall||'#c8785a';
    const b=C.T.box(gx+.5,gy+.5,2,2,8,pxF3(wall,wall,.2));PX_OBJ.windows(C,b,[2,5],{step:2});PX_OBJ.door(C,b,3,3,'#4a3428');
    C.T.roof(gx+.3,gy+.3,2.4,2.4,3,pxR2(o.roof||'#5a5058'),8);
    const cx=isoX(gx+2.1,gy+1.1),cy=isoY(gx+2.1,gy+1.1)-11;C.T.rect(cx,cy,1,3,'#7a5248');PX_OBJ.smoke(C,cx,cy-1);},
  rowHouse(C,gx,gy,o={}){for(let k=0;k<3;k++){const wall=k%2?'#b8644a':'#c8805e';
      const b=C.T.box(gx+k,gy+.6,1,1.8,7+k%2,pxF3('#5a5058',wall,.2));PX_OBJ.windows(C,b,[2,5],{step:2});b.lf(1,0,'#4a3428');b.lf(1,1,'#4a3428');}
    const cx=isoX(gx+1.5,gy+1),cy=isoY(gx+1.5,gy+1)-11;C.T.rect(cx,cy,1,3,'#7a5248');PX_OBJ.smoke(C,cx,cy-1);},
  mudHouse(C,gx,gy,o={}){const wall=o.wall||'#dcc098';
    const b=C.T.box(gx+.4,gy+.4,2.2,2.2,5,pxF3(pxMix(wall,'#ffffff',.12),wall,.16));PX_OBJ.door(C,b,3,3,'#4a3020');b.lf(7,3,'#4a3020');b.rf(3,3,'#3a2418');b.rf(6,3,'#3a2418');
    C.T.box(gx+.4,gy+.4,2.2,2.2,1,pxF3(pxMix(wall,'#ffffff',.12),pxMix(wall,'#ffffff',.06),.12),5,{crenel:o.crenel});
    if(C.r()<.6){const b2=C.T.box(gx+.5,gy+.5,1.1,1.1,3,pxF3(pxMix(wall,'#ffffff',.12),wall,.16),6);b2.lf(2,1,'#4a3020');}
    if(o.awning){C.T.box(gx+.2,gy+2.6,1.4,.6,1,pxF3(o.awning,o.awning,.2),4);}},
  hut(C,gx,gy,o={}){const wall=o.wall||'#b88a5a';const b=C.T.box(gx+.85,gy+.85,1.5,1.5,3,pxF3(wall,wall,.2));b.lf(2,0,'#3a2418');b.lf(2,1,'#3a2418');b.lf(3,0,'#3a2418');b.lf(3,1,'#3a2418');
    C.T.roof(gx+.4,gy+.4,2.4,2.4,6,pxR2(o.roof||'#e0b85a',.2),3);},
  stilt(C,gx,gy,o={}){for(const [px,py] of[[.6,2.4],[2.4,2.4],[2.4,.6]]){const x=isoX(gx+px,gy+py),y=isoY(gx+px,gy+py);C.T.rect(x,y-4,1,4,'#6a4a30');}
    const b=C.T.box(gx+.5,gy+.5,2,2,3,pxF3('#b8845a','#a8744a',.2),4);b.lf(3,0,'#4a3020');b.lf(3,1,'#4a3020');b.lf(6,1,'#4a3020');
    C.T.roof(gx+.1,gy+.1,2.8,2.8,6,pxR2('#c9a05a',.2),7);
    {const x=isoX(gx+1,gy+2.5),y=isoY(gx+1,gy+2.5);for(let k=0;k<4;k++)C.T.set(x-k,y-4+k,'#7a5a3a');}},
  tent(C,gx,gy,o={}){const c=o.c||'#c9a878';const a=C.T.roof(gx+.5,gy+.5,2,2,7,pxR2(c,.2));const x=isoX(gx+1.5,gy+2.5),y=isoY(gx+1.5,gy+2.5);
    C.T.set(a.x,a.y-1,'#6a4a30');C.T.set(a.x-1,a.y-2,'#6a4a30');C.T.set(a.x+1,a.y-2,'#6a4a30');for(let k=0;k<3;k++){C.T.set(x-3,y-2-k,'#4a3428');if(k<2)C.T.set(x-2,y-2-k,'#4a3428');}
    if(o.stripe)for(let k=1;k<6;k+=2)C.T.set(a.x-k,a.y+k+1,o.stripe);},
  cave(C,gx,gy){const rock=pxF3('#a8a4b0','#8c8894',.2);const b=C.T.box(gx,gy,3,3,6,rock);C.T.box(gx+.4,gy+.3,2.1,2.1,4,pxF3('#b4b0bc','#98949f',.2),6);C.T.box(gx+.9,gy+.7,1,1,3,pxF3('#bcb8c4','#a09ca8',.2),10);
    for(let i=3;i<8;i++)for(let k=0;k<(i===3||i===7?3:4);k++)b.lf(i,k,'#2a2430');
    for(const [i,k] of[[1,4],[9,3],[10,1]])b.lf(i,k,'#78747f');b.rf(4,3,'#5f5b66');b.rf(8,2,'#5f5b66');},
  hill(C,gx,gy,o={}){const top=o.top||'#8fd36a',side=o.side||'#9a7a54';
    C.T.box(gx,gy,3,3,4,pxF3(top,side,.2));C.T.box(gx+.5,gy+.4,2,2,4,pxF3(top,side,.2),4);C.T.box(gx+1,gy+.8,1,1,3,pxF3(o.cap||top,o.capSide||side,.2),8);
    if(o.tree){PX_OBJ.sprite(C,gx+2.2,gy+2.2,o.tree==='pine'?'pine':'tree',o.tree);}},
  peak(C,gx,gy,o={}){const c=o.c||'#8a94b0';C.T.roof(gx-.5,gy-.5,4,4,o.h||19,pxR2(c,.22));const k=4*5/(o.h||19);C.T.roof(gx+1.5-k/2,gy+1.5-k/2,k,k,5,pxR2('#ffffff',.1),(o.h||19)-5);},
  pyramid(C,gx,gy,o={}){const s=o.s||4;C.T.roof(gx,gy,s,s,s*3.3,pxR2(o.c||'#ecc880',.2));if(s>3){const cx=isoX(gx+s/2,gy+s/2);for(let k=3;k<s*3;k+=3)C.T.set(cx-k*.6,isoY(gx+s/2,gy+s/2)-s*3.3+k+2,'#d8b468');}},
  ziggurat(C,gx,gy,o={}){const c=o.c||'#d4a86a',cs=[c,pxMix(c,'#ffffff',.1),pxMix(c,'#ffffff',.18)];let z=0;
    for(let k=0;k<3;k++){const s=4-k*1.1,off=k*.55;const b=C.T.box(gx+off,gy+off,s,s,3,pxF3(pxMix(cs[k],'#ffffff',.15),cs[k],.2),z);for(let q=0;q<3;q++){b.lf((b.fw>>1)-1,q,'#f0d8a8');b.lf(b.fw>>1,q,'#f0d8a8');}z+=3;}
    const t=C.T.box(gx+1.6,gy+1.6,.8,.8,3,pxF3('#8ab8d8','#6a98c0',.2),z);t.lf(1,0,'#3a2a2a');t.lf(1,1,'#3a2a2a');},
  stepPyramid(C,gx,gy){let z=0;for(let k=0;k<4;k++){const s=4-k*.85,off=k*.425;const c=k%2?'#a4a894':'#b0b4a0';const b=C.T.box(gx+off,gy+off,s,s,3,pxF3(pxMix(c,'#ffffff',.14),c,.22),z);for(let q=0;q<3;q++){b.lf((b.fw>>1)-1,q,'#d4d8c4');b.lf(b.fw>>1,q,'#d4d8c4');}z+=3;}
    const t=C.T.box(gx+1.55,gy+1.55,.9,.9,3,pxF3('#c8584a','#b8483c',.2),z);t.lf(1,0,'#2a2420');t.lf(1,1,'#2a2420');t.lf(2,0,'#2a2420');},
  temple(C,gx,gy,o={}){C.T.box(gx-.1,gy+.3,3.2,2.4,1,pxF3('#ece6d8','#d8d2c4',.14));C.T.box(gx+.05,gy+.45,2.9,2.1,1,pxF3('#f4f0e6','#e0dace',.14),1);
    const b=C.T.box(gx+.3,gy+.7,2.4,1.6,6,pxF3('#f4f0e6','#b8b0a0',.2),2);
    for(let i=0;i<b.fw;i++)if(i%3===0)for(let k=0;k<6;k++)b.lf(i,k,'#fbf8f0');for(let i=0;i<b.rw;i++)if(i%3===0)for(let k=0;k<6;k++)b.rf(i,k,'#dcd6c8');
    C.T.box(gx+.2,gy+.6,2.6,1.8,1,pxF3('#f4f0e6','#ece6d8',.14),8);C.T.roof(gx+.2,gy+.6,2.6,1.8,3,pxR2(o.roof||'#e8e2d4',.16),9);},
  church(C,gx,gy,o={}){const wall=o.wall||'#e4dccc',roof=o.roof||'#7a5a4a';
    const b=C.T.box(gx+.3,gy+.8,2.4,1.6,6,pxF3(wall,wall,.16));for(const i of[2,5,8]){b.lf(i,2,C.dark>.2?'#ffe08a':'#6a8ab0',C.dark>.2);b.lf(i,3,C.dark>.2?'#ffe08a':'#6a8ab0',C.dark>.2);}
    C.T.roof(gx+.1,gy+.6,2.8,2,4,pxR2(roof),6);
    const t=C.T.box(gx+.3,gy+1.4,1,1,12,pxF3(wall,wall,.16));t.lf(1,0,'#4a3428');t.lf(1,1,'#4a3428');t.lf(2,0,'#4a3428');t.lf(2,1,'#4a3428');t.lf(2,8,'#4a3428');t.lf(1,8,'#4a3428');
    const a=C.T.roof(gx+.15,gy+1.25,1.3,1.3,7,pxR2(roof),12);C.T.set(a.x,a.y-1,'#c9a04a');C.T.set(a.x,a.y-2,'#c9a04a');C.T.set(a.x-1,a.y-2,'#c9a04a');C.T.set(a.x+1,a.y-2,'#c9a04a');C.T.set(a.x,a.y-3,'#c9a04a');},
  castle(C,gx,gy,o={}){const st=o.c||'#b4b0ac';const b=C.T.box(gx,gy+.3,3,2.7,6,pxF3(pxMix(st,'#ffffff',.12),st,.2),0,{crenel:true});
    for(let k=0;k<4;k++){b.lf(5,k,'#3a2a24');b.lf(6,k,'#3a2a24');}b.lf(4,0,'#3a2a24');b.lf(4,1,'#3a2a24');b.lf(7,0,'#3a2a24');b.lf(7,1,'#3a2a24');b.lf(2,3,'#4a4450');b.lf(10,3,'#4a4450');b.rf(3,3,'#3a3440');b.rf(7,3,'#3a3440');
    const k2=C.T.box(gx+.9,gy+.9,1.3,1.3,13,pxF3(pxMix(st,'#ffffff',.18),pxMix(st,'#ffffff',.06),.2),0,{crenel:true});k2.lf(2,9,'#4a4450');k2.rf(2,9,'#3a3440');
    const t=C.T.box(gx-.1,gy+2.3,.9,.9,9,pxF3(pxMix(st,'#ffffff',.18),pxMix(st,'#ffffff',.06),.2),0,{crenel:true});t.lf(1,6,'#4a4450');
    PX_OBJ.flag(C,Math.round(k2.topX),Math.round(k2.topY)-6,o.flag||'#d8433a');},
  mosque(C,gx,gy,o={}){const wall=o.wall||'#ecdcb8',dome=o.dome||'#4aa8b8';
    const b=C.T.box(gx+.3,gy+.3,2.4,2.4,5,pxF3(pxMix(wall,'#ffffff',.14),wall,.16));for(let k=0;k<4;k++){b.lf(4,k,'#5a4030');b.lf(5,k,'#5a4030');}b.lf(3,0,'#5a4030');b.lf(3,1,'#5a4030');b.lf(3,2,'#5a4030');b.lf(6,0,'#5a4030');b.lf(6,1,'#5a4030');b.lf(6,2,'#5a4030');b.lf(1,3,'#4a6a8a');b.lf(8,3,'#4a6a8a');b.rf(3,3,'#3a5a7a');b.rf(6,3,'#3a5a7a');
    C.T.oval(Math.round(b.topX),Math.round(b.topY)-2,4,4,dome,pxMix(dome,'#2a2440',.22));C.T.set(Math.round(b.topX)-1,Math.round(b.topY)-5,pxMix(dome,'#ffffff',.4));C.T.rect(Math.round(b.topX),Math.round(b.topY)-8,1,2,'#e8c048');
    if(o.minaret!==false){const m=C.T.box(gx+2.5,gy+2.5,.6,.6,14,pxF3(pxMix(wall,'#ffffff',.14),wall,.16));const a=C.T.roof(gx+2.35,gy+2.35,.9,.9,3,pxR2(dome),14);C.T.set(a.x,a.y-1,'#e8c048');m.lf(1,10,'#5a4030');}},
  shikhara(C,gx,gy,o={}){const c=o.c||'#d8a070';const b=C.T.box(gx+.3,gy+.3,2.4,2.4,4,pxF3(pxMix(c,'#ffffff',.14),c,.2));for(let k=0;k<3;k++){b.lf(4,k,'#4a2a1c');b.lf(5,k,'#4a2a1c');}
    let z=4;for(let k=0;k<5;k++){const s=1.9-k*.33;C.T.box(gx+1.5-s/2,gy+1.5-s/2,s,s,2,pxF3(pxMix(c,'#ffffff',.2),k%2?c:pxMix(c,'#ffffff',.1),.2),z);z+=2;}
    const x=isoX(gx+1.5,gy+1.5),y=isoY(gx+1.5,gy+1.5)-z;C.T.rect(x-1,y-1,2,1,'#e8c048');C.T.set(x,y-2,'#e8c048');},
  stupa(C,gx,gy){const b=C.T.box(gx+.3,gy+.3,2.4,2.4,2,pxF3('#fbf7ee','#e8e2d4',.14));C.T.box(gx+.7,gy+.7,1.6,1.6,1,pxF3('#fbf7ee','#e8e2d4',.14),2);
    const x=Math.round(b.topX),y=Math.round(b.topY);C.T.oval(x,y-3,4,3,'#fbf7ee','#dcd6c8');C.T.rect(x-1,y-8,2,2,'#e8e2d4');for(let k=0;k<4;k++)C.T.set(x,y-9-k,'#e8c048');},
  factory(C,gx,gy,o={}){const wall=o.wall||'#9a6a5a';const b=C.T.box(gx,gy+.5,3,2,6,pxF3('#6a6068',wall,.2));PX_OBJ.windows(C,b,[2,3],{step:3});PX_OBJ.door(C,b,5,2,'#3a2a2a');
    for(let k=0;k<3;k++)C.T.roof(gx+k,gy+.5,1,2,2,['#7a7078','#5a5058'],6);
    const ch=C.T.box(gx+2.2,gy+.7,.6,.6,15,pxF3('#8a5a4c','#8a5a4c',.2));ch.lf(0,13,'#d8d0c8');ch.lf(1,13,'#d8d0c8');ch.rf(0,13,'#b8b0a8');ch.rf(1,13,'#b8b0a8');PX_OBJ.smoke(C,Math.round(ch.topX),Math.round(ch.topY)-1);},
  apartment(C,gx,gy,o={}){const wall=o.wall||'#e8e0d8';const b=C.T.box(gx+.4,gy+.4,2.2,2.2,o.h||15,pxF3('#a89a94',wall,.16));PX_OBJ.windows(C,b,[2,5,8,11].filter(k=>k<(o.h||15)-1),{step:2,glass:'#6aa8d8'});PX_OBJ.door(C,b,4,2,'#5a4a4a');
    C.T.box(gx+1,gy+1,.6,.6,2,pxF3('#b8aaa4','#988a84',.2),o.h||15);},
  tower(C,gx,gy,o={}){const h=o.h||22,c=o.c||'#7a9ac8';const b=C.T.box(gx+.5,gy+.5,2,2,h,pxF3(pxMix(c,'#ffffff',.3),c,.24));
    for(let k=1;k<h-1;k+=2){for(let i=0;i<b.fw;i++){const lit=C.dark>.2&&C.r()<.45;b.lf(i,k,lit?'#ffe9a8':pxMix(c,'#ffffff',i%3?.28:.5),lit);}for(let i=0;i<b.rw;i++){const lit=C.dark>.2&&C.r()<.35;b.rf(i,k,lit?'#f0c868':pxMix(c,'#1a2040',i%3?.1:.28),lit);}}
    const x=Math.round(b.topX),y=Math.round(b.topY);C.T.rect(x,y-4,1,4,'#5a5a68');C.anim.push((B,t)=>{if(Math.floor(t*1.2)%2)B.raw(x,y-5,'#ff5a5a');});},
  farmhouse(C,gx,gy,o={}){const b=C.T.box(gx+.5,gy+.5,2,2,4,pxF3('#f8f4ec','#f0ece4',.16));PX_OBJ.door(C,b,3,3,'#6a4a30');b.lf(6,2,C.dark>.2?'#ffe08a':'#6aa8d8',C.dark>.2);b.rf(3,2,'#5a8ab8');
    C.T.roof(gx+.25,gy+.25,2.5,2.5,5,pxR2(o.roof||'#c8544a'),4);const cx=isoX(gx+2,gy+1.2),cy=isoY(gx+2,gy+1.2)-7;C.T.rect(cx,cy,1,3,'#8a6a5a');PX_OBJ.smoke(C,cx,cy-1);},
  barn(C,gx,gy){const b=C.T.box(gx+.4,gy+.6,2.2,1.8,5,pxF3('#b8483c','#b8483c',.22));for(let k=0;k<4;k++){b.lf(3,k,'#f4ecd8');b.lf(6,k,'#f4ecd8');}for(let i=3;i<7;i++)b.lf(i,3,'#f4ecd8');b.lf(4,0,'#6a2a24');b.lf(5,0,'#6a2a24');b.lf(4,1,'#6a2a24');b.lf(5,1,'#6a2a24');
    C.T.roof(gx+.2,gy+.4,2.6,2.2,4,pxR2('#6a6470'),5);
    const s=C.T.box(gx+2.5,gy+2.3,.7,.7,9,pxF3('#d8dce4','#c4c8d4',.2));C.T.oval(Math.round(s.topX),Math.round(s.topY)-1,1,1,'#e4e8f0','#b4b8c4');},
  windmill(C,gx,gy,o={}){const b=C.T.box(gx+1,gy+1,1.2,1.2,9,pxF3('#f4ecdc','#ece4d4',.18));b.lf(2,0,'#5a3828');b.lf(2,1,'#5a3828');b.lf(2,5,'#5a6a8a');C.T.roof(gx+.85,gy+.85,1.5,1.5,3,pxR2('#8a5a4a'),9);
    const x=isoX(gx+1,gy+2.2)+2,y=isoY(gx+1,gy+2.2)-9;
    C.anim.push((B,t)=>{const f=Math.floor(t*3)%4,c='#6a4a30',s='#f4ecd8';const arms=[[[1,0],[0,1],[-1,0],[0,-1]],[[1,1],[-1,1],[-1,-1],[1,-1]]][f%2];
      for(const [dx,dy] of arms)for(let k=1;k<=4;k++){B.raw(x+dx*k,y+dy*k*(dx&&dy?1:1),c);if(k>1)B.raw(x+dx*k+(dy?1:0)*(dx?0:1),y+dy*k+(dx?1:0)*(dy?0:1),s);}B.raw(x,y,'#3a2a2a');});},
  moai(C,gx,gy){const b=C.T.box(gx+.3,gy+.3,.8,.8,9,pxF3('#8c8c94','#7a7a84',.24));for(let i=0;i<b.fw;i++)b.lf(i,6,'#4a4a54');b.lf(2,5,'#4a4a54');b.lf(2,4,'#94949c');b.lf(1,2,'#4a4a54');b.lf(2,2,'#4a4a54');C.T.box(gx+.25,gy+.25,.9,.9,1,pxF3('#a0584a','#904838',.2),9);},
  obelisk(C,gx,gy){C.T.box(gx+.1,gy+.1,.8,.8,1,pxF3('#e0c890','#c8b078',.2));const b=C.T.box(gx+.3,gy+.3,.45,.45,12,pxF3('#f0d8a0','#e0c488',.22),1);C.T.roof(gx+.3,gy+.3,.45,.45,2,pxR2('#e8c048'),13);for(const k of[3,6,9])b.lf(0,k,'#b89858');},
  sphinx(C,gx,gy){C.T.box(gx,gy+.3,2,.9,2,pxF3('#e8c880','#d8b468',.2));const h=C.T.box(gx,gy+.9,.8,.6,5,pxF3('#f0d090','#e0bc74',.2));h.lf(1,3,'#5a4030');C.T.box(gx-.05,gy+.85,.9,.7,1,pxF3('#e8b830','#4a6ab8',.2),5);},
  ruins(C,gx,gy){for(const [dx,dy,h] of[[0,.6,7],[.9,.6,4],[1.8,.6,6]]){C.T.box(gx+dx,gy+dy,.5,.5,h,pxF3('#f4f0e6','#e4dfd2',.18));}C.T.box(gx,gy+.6,1.4,.5,1,pxF3('#f4f0e6','#e4dfd2',.18),7);},
  well(C,gx,gy){const b=C.T.box(gx+.15,gy+.15,.7,.7,2,pxF3('#3a5a8a','#a8a4a0',.2));C.T.rect(Math.round(b.topX)-2,Math.round(b.topY)-4,1,4,'#6a4a30');C.T.rect(Math.round(b.topX)+2,Math.round(b.topY)-4,1,4,'#6a4a30');C.T.rect(Math.round(b.topX)-2,Math.round(b.topY)-5,5,1,'#8a5a3a');},
  haystack(C,gx,gy){C.T.shadow(isoX(gx+.5,gy+.5),isoY(gx+.5,gy+.5)+1,3);C.T.roof(gx,gy,1,1,4,pxR2('#f0d070',.18));},
  stall(C,gx,gy,o={}){const b=C.T.box(gx+.1,gy+.2,.9,.6,2,pxF3('#b8845a','#a8744a',.2));b.lf(1,1,'#e85a5a');b.lf(2,1,'#f0b83a');
    const x0=isoX(gx+.1,gy+.8),y0=isoY(gx+.1,gy+.8);C.T.rect(x0,y0-5,1,5,'#6a4a30');C.T.rect(isoX(gx+1,gy+.8)-1,isoY(gx+1,gy+.8)-5,1,5,'#6a4a30');
    const c=o.c||pxPick(C.r,['#d8433a','#4a8ad8','#e8a030']);const t=C.T.box(gx-.1,gy,1.3,1,1,pxF3(c,'#fbf7ee',.1),5);for(let i=0;i<t.fw;i+=2)t.lf(i,0,c);},
  boat(C,gx,gy,o={}){const x=isoX(gx+.5,gy+.5),y=isoY(gx+.5,gy+.5),sail=o.sail||'#f4f0e6';
    C.anim.push((B,t)=>{const b=Math.floor(t*1.5+gx)%2;B.stamp(['....m..','...sm..','..ssm..','.sssm..','....m..','hhhhhhh','.hhhhh.'],x-3,y-6+b,{m:'#6a4a30',s:sail,h:'#8a5a3a'});B.raw(x-4,y+1,'#a8d8f0');B.raw(x+4,y+1,'#a8d8f0');});},
  wall(C,gx,gy,o={}){for(let i=0;i<o.n;i++){const tower=i%4===1;C.T.box(gx+i,gy,1,.7,tower?6:4,pxF3('#c8b89a','#b8a88a',.2),0,{crenel:true});}},
  fence(C,gx,gy,o={}){for(let i=0;i<o.n;i++){const x=isoX(gx+i+.5,gy),y=isoY(gx+i+.5,gy);C.T.rect(x,y-2,1,2,'#a87a4a');C.T.set(x+1,y-1,'#c49a6a');C.T.set(x+2,y,'#c49a6a');C.T.set(x-1,y-2,'#c49a6a');}},
  flowers(C,gx,gy){const x=isoX(gx+.5,gy+.5),y=isoY(gx+.5,gy+.5);for(let k=0;k<3;k++){const dx=Math.floor(C.r()*7)-3,dy=Math.floor(C.r()*3)-1;C.T.set(x+dx,y+dy,pxPick(C.r,['#ffffff','#ff9ab8','#ffe066','#ff7a6a']));C.T.set(x+dx,y+dy+1,'#4f9e38');}},
  reeds(C,gx,gy){const x=isoX(gx+.5,gy+.5),y=isoY(gx+.5,gy+.5);for(const dx of[-2,0,2]){C.T.rect(x+dx,y-3,1,3,'#5a9a44');C.T.set(x+dx,y-4,'#8a5a3a');}},
  lotus(C,gx,gy){const x=isoX(gx+.5,gy+.5),y=isoY(gx+.5,gy+.5);C.T.rect(x-1,y,3,1,'#5aae5a');C.T.set(x,y-1,'#ffa8c8');C.T.rect(x+3,y+1,2,1,'#5aae5a');},
};
for(const name of ['tree','pine','cypress','palm','bamboo','acacia','baobab','cactus','bush','rock','lamp','pole','llama','lantern','column','cow'])PX_OBJ[name]=(C,gx,gy)=>PX_OBJ.sprite(C,gx,gy,name);
PX_OBJ.blossom=(C,gx,gy)=>PX_OBJ.sprite(C,gx,gy,'tree','blossom');PX_OBJ.autumn=(C,gx,gy)=>PX_OBJ.sprite(C,gx,gy,'tree','autumn');
function pxCulture(p){
  if(p.id===CHIANG_ID&&p.year>=1912)return 'republic';
  const k=p.profile,y=p.year,c=p.historical?.country;
  if(y>=1945)return /农|牧|渔|采集|猎/.test(p.role||'')?'modernRural':'modern';
  if(k==='early'||y<-8000)return 'stone';
  if(c==='KR'||c==='KP'||k==='korea')return 'korea';
  if(k==='eastafrica')return 'eastafrica';
  if(k==='vietnam'||k==='thai'||k==='filipino')return 'seasia';
  if(k==='southasiaMuslim')return 'india';
  if(k==='turkish')return y>=1450&&y<1923?'ottoman':'arab';
  if(c==='JP'||k==='japan')return y>=1890?'interwar':'japan';
  if(k==='chinaEarly'||k==='chinaImperial'||k==='chinaModern')return y>=1912?'republic':y>=1645?'qing':'china';
  if(k==='india'||k==='tamil')return 'india';
  if(k==='southeast'||k==='indoModern')return 'seasia';
  if(k==='westAncient')return 'mesopotamia';
  if(k==='iran'||k==='persian')return 'persia';
  if(k==='west')return y>=1450&&y<1923?'ottoman':'arab';
  if(k==='swahili')return 'swahili';
  if(k==='africa')return p.region==='东非'?'eastafrica':'westafrica';
  if(k==='egypt')return 'egypt';
  if(k==='nileLate')return y<400?'classical':'arab';
  if(k==='mediterranean')return y<500?'classical':'medieval';
  if(k==='americaEarly')return 'mesoamerica';
  if(k==='andes')return 'andes';
  if(k==='ocean')return 'oceania';
  return y<1500?'medieval':y<1690?'renaissance':y<1800?'georgian':y<1914?'victorian':'interwar';
}
// ---- figures: half templates, mirrored. k outline, h/H hair, s skin, e eye, p cheek, a/A headwear, c/C cloth, d trim, t legs, o shoes ----
const PX_HEADS={
  short:['.....','..kkk','.khhh','khhHh','khhhh','khsss','ksses','kpsss','.ksss'],
  crop:['.....','..kkk','.khhh','khHhh','khsss','kssss','ksses','kpsss','.ksss'],
  bald:['.....','..kkk','.ksss','kssss','kssss','kssss','ksses','kpsss','.ksss'],
  topknot:['....k','...kh','..kkh','.khhh','khhHh','khsss','ksses','kpsss','.ksss'],
  bun:['...kk','..khh','.kkhh','.khhh','khhHh','khsss','ksses','kpsss','.ksss'],
  long:['.....','..kkk','.khhh','khHhh','khhhh','khhss','khses','khpss','khkss'],
  bob:['.....','..kkk','.khhh','khHhh','khhhh','khhss','khses','khpss','.kkss'],
  afro:['.kkkk','khhhh','khhhh','khhHh','khhhh','khsss','ksses','kpsss','.ksss'],
  tails:['.....','..kkk','kkhhh','khHhh','khhhh','khsss','kkses','khpss','khkss'],
  scarf:['.....','..kkk','.kaaa','kaaAa','kaaaa','kasss','kases','kapss','kakss'],
  turban:['..kkk','.kaaa','kaaAa','kaaaa','kkaaa','khsss','ksses','kpsss','.ksss'],
  helmet:['....k','..kka','.kaaa','kaaAa','kaaaa','kasss','kases','kpsss','.ksss'],
  hood:['.....','..kkk','.kaaa','kaaAa','kaass','kasss','kases','kapss','.kass'],
  nemes:['.....','..kkk','.kaaa','kaAaa','kaaaa','kasss','kAses','kapss','kAkss'],
};
const PX_BODIES={
  robe:['kcccd','kcCcc','kcCcc','.kCcc','..kok'],
  sash:['kcccd','kcCcc','kdddd','.kCcc','..kok'],
  shirt:['.kccd','kccCc','kscCc','..ktt','..kok'],
  dress:['.kccd','kccCc','.kcCc','kccCc','..kok'],
  bare:['.ksss','kssss','kssss','..kcc','..ksk'],
  wrap:['.kscc','kscCc','ksccc','..kCc','..ksk'],
  toga:['kccds','kcCcd','kcCcc','.kCcc','..ksk'],
  armor:['kaaad','kaAaa','ksccc','..ktt','..kok'],
  suit:['.kccd','kccCd','kscCc','..ktt','..kok'],
  child:['.kccd','.kcCc','..kok'],
  childBare:['.kssc','.kscc','..ksk'],
  baby:['.kccc','.kkkk'],
};
const PX_SKIN={'东亚':['#ffe0c4','#f8d0ac','#f0c49c'],'东南亚':['#e8b88c','#d8a478','#c8946a'],'南亚':['#d8a070','#c08a5c','#a8744c'],'西亚':['#f0c8a0','#e0b088','#d09c74'],
  '北非':['#e0b088','#c8946a','#b88058'],'东非':['#8a5a40','#74482f','#5f3a26'],'西非':['#7a4a32','#643a26','#52301f'],'欧洲':['#ffe4cc','#ffd8bc','#f4c8a8'],
  '美洲':['#d8a074','#c88c60','#e8b890'],'大洋洲':['#c08a5c','#a8744c','#d8a070']};
const PX_CLOTH={
  plain:['#f4ecd8','#e0d4b8','#c8b890','#a89878','#d8c8a8'],earth:['#a8744a','#8a6a44','#c49a6a','#7a5a3a','#b8946a'],
  bright:['#e85a5a','#4a8ad8','#f0b83a','#5ab86a','#b86ad8','#f08a4a','#3ab8b8'],soft:['#f4a6b8','#a8c8ec','#f8d88a','#b8e0a8','#d8b8ec','#ffc8a0'],
  deep:['#3a4a7a','#7a2a3a','#2a5a4a','#4a3a6a','#5a4a3a'],dark:['#3a3a48','#4a4a5a','#5a4a44','#2a3a54'],white:['#fbf7ee','#f0ece0'],
  royal:['#b8283a','#6a3aa8','#e8b830','#2a4aa8'],
};
// per culture: [male heads, female heads, male bodies, female bodies, cloth groups, hat chance list]
const PX_DRESS={
  stone:[['short','crop','long'],['long','tails'],['bare','wrap'],['wrap'],['earth'],[]],
  china:[['topknot'],['bun','long'],['robe','sash'],['robe','sash'],['plain','soft','deep'],[['conical',.25,'farm']]],
  qing:[['crop','bald'],['bun'],['robe','sash'],['robe','sash'],['deep','plain','soft'],[['conical',.25,'farm'],['skullcap',.3]]],
  republic:[['short','crop'],['bob','bun'],['robe','suit'],['dress','robe'],['deep','dark','plain','soft'],[]],
  korea:[['topknot'],['bun','long'],['robe'],['robe','dress'],['white','soft'],[['gat',.35]]],
  japan:[['topknot','crop'],['bun','long'],['sash'],['sash'],['deep','plain','soft'],[['conical',.2,'farm']]],
  india:[['short','turban'],['long','scarf'],['wrap','robe'],['robe','dress'],['bright','white'],[]],
  seasia:[['short','crop'],['long','bun'],['wrap','bare'],['dress','robe'],['bright','earth'],[['conical',.3,'farm']]],
  mesopotamia:[['short','long'],['long','scarf'],['wrap','toga'],['robe'],['plain','earth'],[]],
  persia:[['turban','short'],['scarf','long'],['robe','sash'],['robe'],['bright','deep'],[]],
  arab:[['turban','hood'],['scarf'],['robe'],['robe'],['white','plain','deep'],[]],
  ottoman:[['turban','short'],['scarf'],['robe','sash'],['robe'],['bright','deep'],[['fez',.3]]],
  swahili:[['crop','turban'],['scarf','bun'],['robe','wrap'],['dress','robe'],['white','bright'],[]],
  eastafrica:[['crop','bald'],['crop','bun'],['wrap','toga'],['dress','wrap'],['bright','earth'],[]],
  westafrica:[['crop','afro'],['afro','scarf'],['robe','wrap'],['dress'],['bright'],[]],
  egypt:[['short','crop','bald'],['long','bob'],['bare','wrap'],['dress'],['white'],[]],
  classical:[['short','crop'],['bun','long'],['toga'],['robe','toga'],['white','plain'],[]],
  medieval:[['short','bob','hood'],['long','scarf','hood'],['shirt','robe'],['dress'],['earth','deep','plain'],[]],
  renaissance:[['bob','short'],['bun','long'],['shirt','suit'],['dress'],['deep','royal','earth'],[['beret',.3]]],
  georgian:[['bob','short'],['bun','long'],['suit'],['dress'],['deep','soft','royal'],[['tricorn',.3]]],
  victorian:[['short','crop'],['bun'],['suit','shirt'],['dress'],['dark','deep'],[['tophat',.3],['flatcap',.25]]],
  interwar:[['short','crop'],['bob','bun'],['suit','shirt'],['dress'],['dark','deep','earth'],[['flatcap',.25],['fedora',.2]]],
  modern:[['short','crop'],['long','bob','tails','bun'],['shirt'],['shirt','dress'],['bright','soft','dark','white'],[['cap',.12]]],
  modernRural:[['short','crop'],['long','bob','scarf'],['shirt'],['shirt','dress'],['earth','bright','plain'],[['straw',.4]]],
  mesoamerica:[['short','long'],['long','tails'],['bare','wrap'],['dress'],['white','bright'],[['feather',.2]]],
  andes:[['short','bob'],['tails','long'],['robe','shirt'],['dress'],['bright','earth'],[['chullo',.4]]],
  oceania:[['afro','short','long'],['long','afro'],['bare','wrap'],['wrap','dress'],['earth','bright'],[['flower',.3]]],
};
const PX_HATS={ // drawn over the head; x offset from figure left, y offset from head top
  conical:[['....yy....','..yyyyyy..','yyyYYYYyyy'],0,2,{y:'#e8c878',Y:'#c8a458'}],
  straw:[['...yyyy...','...yYYy...','yyyyyyyyyy'],0,1,{y:'#f0d078',Y:'#b8433a'}],
  skullcap:[['...kkkk...','..kaaaak..'],0,1,{k:'#2a2430',a:'#3a3448'}],
  gat:[['...kkkk...','...kkkk...','kkkkkkkkkk'],0,0,{k:'#2a2430'}],
  fez:[['...rrrr...','...rrrr...'],0,0,{r:'#c8343a'}],
  beret:[['..aaaaa...','.aaaaaaa..'],0,1,{a:'#7a2a3a'}],
  tricorn:[['..kkkkkk..','kkkkkkkkkk'],0,1,{k:'#2a2430'}],
  tophat:[['...kkkk...','...kkkk...','...kkkk...','.kkkkkkkk.'],0,-1,{k:'#2a2430'}],
  flatcap:[['..aaaaaa..','.aaaaaaaaa'],0,1,{a:'#6a5a4a'}],
  fedora:[['...aaaa...','...AAAA...','.aaaaaaaa.'],0,0,{a:'#5a4a44',A:'#2a2430'}],
  cap:[['..aaaaaa..','.aaaaaaaaa'],0,1,{a:'#e85a5a'}],
  feather:[['.g.r.y.r.g','.g.r.y.r.g','..gggggg..'],0,-1,{g:'#3ab86a',r:'#e85a5a',y:'#f0b83a'}],
  chullo:[['...rrrr...','..ryyyyr..','.rrrrrrrr.'],0,1,{r:'#d8433a',y:'#f0b83a'}],
  flower:[['.t........','tyt.......','.t........'],1,3,{t:'#ff7aa8',y:'#ffe066'}],
  crown:[['..g.gg.g..','..gggggg..'],0,0,{g:'#f0c040'}],
  laurel:[['..g....g..','.g......g.'],0,2,{g:'#5ab86a'}],
  wig:[['..wwwwww..','.wwwwwwww.','wwww..wwww','ww......ww','ww......ww'],0,1,{w:'#f0ece4'}],
};
const PX_ITEMS={ // right-hand side
  hoe:[['.mm','.n.','.n.','.n.','.n.','.n.'],10,7,{m:'#9aa3a8',n:'#8a6a44'}],
  spear:[['.m.','.m.','.n.','.n.','.n.','.n.','.n.','.n.','.n.'],10,4,{m:'#c8d0d8',n:'#8a6a44'}],
  rod:[['...n','..n.','.n..','.n..','.n..','.n..'],9,7,{n:'#8a6a44'}],
  staff:[['.n.','.n.','.n.','.n.','.n.','.n.','.n.'],10,6,{n:'#8a6a44'}],
  book:[['kkk','kbk','kkk'],9,10,{k:'#3b2433',b:'#c8443a'}],
  fan:[['.kkk.','kfffk','kfFfk','.kfk.','..n..'],8,8,{k:'#3b2433',f:'#ffffff',F:'#dcd8e8',n:'#a0703f'}],
  brush:[['.k.','.n.','.n.'],10,9,{k:'#3b2433',n:'#a0703f'}],
  cane:[['kk.','.k.','.k.','.k.','.k.'],9,9,{k:'#6a4a30'}],
  sword:[['.m.','.m.','.m.','.m.','ggg','.n.'],10,6,{m:'#d8e0e8',g:'#e8b830',n:'#6a4a30'}],
  lyre:[['g.g','ggg','.g.'],9,9,{g:'#e8b830'}],
  ball:[['.w.','wkw','.w.'],9,11,{w:'#ffffff',k:'#3a3a44'}],
  flask:[['.w.','.w.','gGg','ggg'],9,9,{w:'#e4f0f8',g:'#6ad0a8',G:'#a8f0d0'}],
  slate:[['nnnn','nkwn','nwkn','nnnn'],9,10,{n:'#a0703f',k:'#2f3a34',w:'#f4f0e6'}], // a small chalk slate
  scroll:[['www','wkw','www'],9,10,{w:'#f4ecd8',k:'#8a6a44'}],
  palette:[['.nn','nrb','nny'],9,10,{n:'#c49a6a',r:'#e85a5a',b:'#4a8ad8',y:'#f0b83a'}],
  note:[['.kk','.k.','kk.'],10,8,{k:'#3b2433'}],
};
function pxFigure(p){
  const r=randomFor(p.id,0x7f3a91c5),culture=pxCulture(p),ageY=p.age/12,male=!p.female,H=p.historical,cat=H?.categoryIndex,occ=H?.occupation||'',role=p.role||'';
  const D=PX_DRESS[culture]||PX_DRESS.modern;
  const skin=pxPick(r,PX_SKIN[p.region]||PX_SKIN['欧洲']);
  const darkHair=p.region!=='欧洲'&&!(p.region==='美洲'&&['north','spanish'].includes(p.profile))&&!(p.region==='大洋洲'&&p.profile==='north');
  let hair=darkHair?pxPick(r,['#2a2228','#3a2a2a','#2a2228','#33262a']):pxPick(r,['#3a2a2a','#6a4630','#9a5236','#c89a4a','#e0c070','#b85a34','#4a3428']);
  const grayRoll=r();
  if(ageY>=68||ageY>=52&&grayRoll<(ageY-48)/22)hair=ageY>=66?'#eceaf0':'#a8a4b0';
  let head=pxPick(r,male?D[0]:D[1]),body=pxPick(r,male?D[2]:D[3]);
  const group=pxPick(r,D[4]);let cloth=pxPick(r,PX_CLOTH[group]);
  let trim=pxPick(r,['#fbf7ee','#f0c040','#3a4a7a','#b8283a','#fbf7ee']),legs=pxPick(r,['#4a6aa8','#5a4a44','#3a3a48','#8a7a5a']),accent=pxPick(r,PX_CLOTH.bright),hat=null,item=null;
  if(ageY>=40&&male&&!['bald','turban','hood','nemes','helmet','scarf','topknot'].includes(head)&&r()<(ageY-35)/90)head='bald';
  for(const [name,chance,cond] of D[5]){if(cond==='farm'&&!/农|耕|渔|牧/.test(role))continue;if(r()<chance){hat=name;break;}}
  if(culture==='georgian'&&male&&H&&cat!==3)hat='wig';
  // role
  const pre=p.year<1900;
  if(H){
    if(cat===2&&p.year<1800&&!['north','spanish'].includes(p.profile)){hat=culture==='classical'&&male?'laurel':'crown';if(culture==='egypt'&&male){head='nemes';hat=null;}cloth=pxPick(r,PX_CLOTH.royal);trim='#f0c040';if(body==='bare'||body==='wrap')body='robe';}
    else if(cat===3){if(pre){head='helmet';body='armor';item=culture==='china'||culture==='japan'||culture==='korea'?'spear':'sword';hat=null;}else{cloth=pxPick(r,['#5a6a4a','#4a5a7a','#6a6a5a']);hat='flatcap';}}
    else if(cat===5){cloth=pxPick(r,[...PX_CLOTH.plain,...PX_CLOTH.white,'#e8923a','#8a2a3a']);if(body!=='robe'&&body!=='toga')body='robe';item='staff';hat=null;}
    else if(cat===1){item='scroll';}
    else if(cat===4){item=pre?'scroll':null;}
    if(/SOCCER|BASKETBALL|TENNIS|ATHLETE|CRICKET|BOXER|SWIMMER|FOOTBALL/.test(occ)){body='shirt';cloth=pxPick(r,PX_CLOTH.bright);legs='#fbf7ee';item='ball';hat=null;}
    else if(/PAINTER|SCULPTOR|COMIC|ARCHITECT|DESIGNER/.test(occ))item='palette';
    else if(/COMPOSER|MUSICIAN|SINGER/.test(occ))item=culture==='classical'?'lyre':'note';
    else if(/WRITER|JOURNALIST|PHILOSOPHER|HISTORIAN/.test(occ))item=pre&&['china','qing','japan','korea','classical','medieval','arab','persia','india'].includes(culture)?'scroll':'book';
    else if(/CHEMIST|BIOLOGIST|PHYSICIAN/.test(occ))item=p.year<1600?'scroll':'flask'; // only lab sciences hold a flask
    else if(/PHYSICIST|INVENTOR|ENGINEER|MATHEMATICIAN|ASTRONOMER|COMPUTER/.test(occ)||cat===0&&!item)item=p.year<1600?'scroll':'slate';
    if(H.qid==='Q8581'||/诸葛亮/.test(p.name))item='fan';
  }else if(ageY>=14){
    if(/农|耕/.test(role))item='hoe';else if(/渔/.test(role))item='rod';else if(/兵|士卒|武士|卫|军/.test(role)){item='spear';if(pre&&p.year>-3000){head='helmet';body='armor';hat=null;}}
    else if(/牧|猎/.test(role))item=pre?'spear':'staff';else if(/书|学|师|文|僧|吏/.test(role)&&pre)item='scroll';
  }
  if(ageY>=70&&!item)item='cane';
  if(p.id===CHIANG_ID&&ageY>=24){head='bald';body='suit';cloth='#59634a';trim='#c5b28a';legs='#454d3b';hat=null;item=ageY>=70?'cane':null;}
  const buffett=p.id===BUFFETT_ID&&ageY>=24;
  if(buffett){head='crop';body='suit';cloth='#293c58';trim='#b83b50';legs='#2a344b';hat=null;item='book';}
  // assemble
  let rows,beard=false;
  if(ageY<1.5){rows=[...PX_HEADS.bald.slice(1),...PX_BODIES.baby];hat=null;item=null;head='bald';}
  else if(ageY<12){
    if(['helmet','turban','nemes','bald'].includes(head))head=male?'crop':'tails';if(head==='topknot'||head==='bun')head=male?'crop':'tails';
    rows=[...PX_HEADS[head],...(body==='bare'||body==='wrap'?PX_BODIES.childBare:PX_BODIES.child)];if(hat!=='conical'&&hat!=='straw')hat=null;item=null;
  }else{
    rows=[...PX_HEADS[head],...PX_BODIES[body]];
    beard=male&&ageY>=24&&r()<(['arab','persia','ottoman','mesopotamia','medieval','classical','china','victorian'].includes(culture)?.55:.2)+(ageY>=55?.2:0);
  }
  if(p.id===CHIANG_ID||buffett)beard=false;
  const full=rows.map(row=>row+[...row].reverse().join(''));
  if(buffett){
    full[5]='ksggssggsk';
    full[6]='ksgeggegsk';
    full[7]='ksggssggsk';
  }
  const headCloth=['scarf','hood','turban'].includes(head)?pxPick(r,[...PX_CLOTH[group],...PX_CLOTH.white]):head==='nemes'?'#e8b830':'#aab4c0';
  const pal={k:'#3b2433',h:hair,H:pxMix(hair,'#ffffff',.22),s:skin,S:pxMix(skin,'#b8604a',.25),e:'#3b2433',p:pxMix(skin,'#ff7a8a',.45),
    a:headCloth,A:head==='nemes'?'#3a5aa8':pxMix(headCloth,'#ffffff',.3),c:cloth,C:pxMix(cloth,'#3b2433',.16),d:trim,t:legs,o:'#5a4038'};
  if(body==='armor'){pal.a=head==='helmet'?'#aab4c0':'#aab4c0';pal.A='#d8e0e8';if(head!=='helmet'){pal.a='#aab4c0';}}
  if(buffett){pal.g='#514442';pal.s='#f2be94';pal.p='#d99479';}
  if(ageY<1.5)pal.h=skin;
  return {full,pal,hat,item,beard,hair,accent,culture,headRows:ageY<1.5?8:9,baby:ageY<1.5,ageY,headStyle:head};
}
// culture -> diorama. g: ground kind; mods: ground features; M/L/R: landmark choices for the back, left and right plots; props: small pieces.
const PX_SCENES={
  stone:{g:'g',mods:['pondL'],M:[['peak'],['hill',{tree:'pine'}]],L:['cave','tent'],R:['tent',['hill',{tree:'tree'}]],near:'fire',props:['rock','pine','tree','bush','flowers','rock'],amb:['bird','butterfly']},
  china:{g:'g',mods:['path','pondR','paddyL'],M:[['hill',{top:'#9ad0a0',tree:'pine'}],['wall',{n:9}],null],L:['eastHouse','pagoda'],R:['eastHouse','pagoda'],near:'lantern',props:['bamboo','pine','blossom','bamboo','rock','flowers'],water:['lotus'],amb:['petal','bird']},
  qing:{g:'g',mods:['plaza','path'],M:[null,['wall',{n:9}]],L:['eastHouse'],R:['pagoda','eastHouse'],near:'lantern',props:['pine','blossom','rock','lantern','tree'],amb:['bird'],house:{roof:'#c8a040',post:'#b8433a',wall:'#c8443a'}},
  republic:{g:'p',mods:['road'],M:[null],L:['brickHouse','eastHouse'],R:['rowHouse','eastHouse'],near:'lamp',props:['tree','lamp','pole','bush'],amb:['bird'],house:{roof:'#4a4a58',post:'#6a4a3a',wall:'#e0d8c8'}},
  korea:{g:'g',mods:['path','pondR'],M:[['hill',{tree:'pine'}],['peak',{c:'#8a9cb0',h:16}]],L:['eastHouse'],R:['pagoda','eastHouse'],near:'lantern',props:['pine','autumn','rock','pine','flowers'],water:['lotus'],amb:['leaf','bird'],house:{wall:'#f4ecd8',roof:'#5a5a64',post:'#7a4a34'}},
  japan:{g:'g',mods:['path','pondL'],M:[['peak',{c:'#8a9ac8',h:20}]],L:['eastHouse','torii'],R:['pagoda','eastHouse'],near:'lantern',props:['blossom','pine','blossom','bamboo','rock','flowers'],water:['lotus'],amb:['petal','bird'],house:{wall:'#f4ecd8',roof:'#4a4a5a',post:'#6a4a34'}},
  india:{g:'d',mods:['plaza','pondR'],M:[null],L:['shikhara','stupa'],R:['mudHouse','stupa'],near:'cow',props:['palm','tree','palm','bush','stall'],water:['lotus'],amb:['bird','butterfly'],mud:{wall:'#e8c8a0',awning:'#e85a5a'}},
  seasia:{g:'j',mods:['river','paddyR'],M:[['hill',{top:'#6cba5a',tree:'tree'}],null],L:['stilt','stupa'],R:['stilt'],near:'bush',props:['palm','palm','tree','bush','palm','flowers'],water:['reeds','lotus'],amb:['bird','butterfly']},
  mesopotamia:{g:'s',mods:['river','fieldR'],M:['ziggurat'],L:['mudHouse'],R:['mudHouse'],near:'well',props:['palm','palm','bush','rock','stall'],water:['reeds','boat'],amb:['bird','sand'],mud:{wall:'#dcc098'}},
  persia:{g:'s',mods:['plaza','pondR'],M:[['peak',{c:'#c8a888',h:15}],null],L:[['mosque',{minaret:false,dome:'#3ab0c0'}]],R:['ruins','mudHouse'],near:'well',props:['cypress','cypress','palm','bush','stall'],amb:['bird'],mud:{wall:'#e4cca0',awning:'#4a8ad8'}},
  arab:{g:'s',mods:['pondR'],M:[['pyramid',{s:2.6,c:'#e8cc90'}],null],L:[['tent',{c:'#e8e0d0',stripe:'#b8433a'}],'mudHouse'],R:['mosque','mudHouse'],near:'well',props:['palm','palm','rock','palm','stall'],water:['reeds'],amb:['sand','bird'],mud:{wall:'#e8d4a8',crenel:true}},
  ottoman:{g:'p',mods:['plaza'],M:[null],L:[['mosque',{wall:'#f0e8dc',dome:'#6a8ac8'}]],R:['mudHouse','brickHouse'],near:'stall',props:['cypress','tree','cypress','stall','lamp'],amb:['bird'],mud:{wall:'#f0e4d0',awning:'#d8433a'}},
  swahili:{g:'s',mods:['sea'],M:[null],L:['mudHouse'],R:['hut'],near:'stall',props:['palm','palm','palm','bush','rock'],amb:['bird'],mud:{wall:'#f4f0e4',crenel:true},boats:'#f4ecd8'},
  eastafrica:{g:'y',mods:['pondL'],M:[['hill',{top:'#dcc474',side:'#b08a5c'}],null],L:['hut'],R:['hut'],near:'cow',props:['acacia','acacia','bush','rock','baobab','cow'],amb:['bird'],hut:{wall:'#b8845a',roof:'#d8b060'}},
  westafrica:{g:'d',mods:['fieldL'],M:[null],L:['hut','mudHouse'],R:['hut'],near:'stall',props:['baobab','palm','bush','hut','tree'],amb:['bird','butterfly'],hut:{wall:'#c88a54',roof:'#e0b85a'},mud:{wall:'#c89868',crenel:true}},
  egypt:{g:'s',mods:['river','fieldR'],M:['pyramid'],L:['mudHouse','sphinx'],R:[['pyramid',{s:2.8}],'obelisk'],near:'obelisk',props:['palm','palm','bush','palm','rock'],water:['reeds','boat'],amb:['sand','bird'],mud:{wall:'#e8d4a8'}},
  classical:{g:'m',mods:['sea','plaza'],M:[null],L:['temple'],R:[['cottage',{wall:'#f8f4ec',roof:'#d8744a',timber:false,chimney:false}],'ruins'],near:'column',props:['cypress','tree','cypress','bush','rock'],amb:['bird'],boats:'#f4f0e6'},
  medieval:{g:'g',mods:['path','fieldR'],M:[['hill',{tree:'tree'}],null],L:['castle','church'],R:['cottage','windmill'],near:'haystack',props:['tree','tree','bush','haystack','well','flowers','cow'],amb:['bird','butterfly']},
  renaissance:{g:'g',mods:['plaza','path'],M:[['hill',{tree:'tree'}],null],L:['church'],R:[['cottage',{wall:'#f0e0c4',roof:'#c8644a'}],'windmill'],near:'well',props:['cypress','tree','bush','stall','flowers'],amb:['bird','butterfly']},
  georgian:{g:'g',mods:['path','fieldL'],M:[null],L:['church',['brickHouse',{wall:'#e8dcc8',roof:'#6a5a5a'}]],R:[['cottage',{wall:'#e8dcc8',roof:'#6a5a5a'}],'windmill'],near:'well',props:['tree','autumn','bush','haystack','flowers','cow'],amb:['bird','leaf']},
  victorian:{g:'k',mods:['road'],M:[null],L:['factory'],R:['rowHouse'],near:'lamp',props:['lamp','tree','lamp','pole'],amb:['bird']},
  interwar:{g:'k',mods:['road'],M:[null],L:['factory',['apartment',{h:11,wall:'#d8c8b0'}]],R:['rowHouse','brickHouse'],near:'lamp',props:['lamp','pole','tree','tree'],amb:['bird']},
  modern:{g:'p',mods:['road'],M:[['tower',{h:26,c:'#8a9ac8'}]],L:[['tower',{h:18}],'apartment'],R:[['tower',{h:21,c:'#6ab0b8'}],'apartment'],near:'lamp',props:['tree','lamp','bush','tree'],amb:['bird']},
  modernRural:{g:'g',mods:['fieldR','path'],M:[['hill',{tree:'tree'}],null],L:['farmhouse'],R:['barn'],near:'haystack',props:['pole','tree','haystack','cow','bush','flowers'],amb:['bird','butterfly']},
  mesoamerica:{g:'j',mods:['fieldL','pondR'],M:['stepPyramid'],L:['hut'],R:['hut'],near:'stall',props:['palm','cactus','palm','bush','tree'],amb:['bird','butterfly'],hut:{wall:'#e8dcc0',roof:'#c8a050'}},
  andes:{g:'m',mods:['path'],M:[['peak',{h:21}]],L:[['hut',{wall:'#a89a8a',roof:'#c8a868'}]],R:[['hill',{top:'#a8b888',side:'#8a7a64',cap:'#f4f6fa'}]],near:'llama',props:['cactus','llama','rock','bush','rock','llama'],amb:['bird']},
  oceania:{g:'s',mods:['sea'],M:[null],L:['hut'],R:['moai','hut'],near:'fire',props:['palm','palm','palm','bush','rock'],amb:['bird'],boats:'#e8c890',hut:{wall:'#c8a070',roof:'#d8b868'}},
};
const PX_SKIES=[[['#7ec8ff','#c9ecff'],6,'day'],[['#8fd3ff','#e4f6ff'],3,'day'],[['#5a4a98','#e87a7a','#ffcf8a'],3,'dusk'],[['#ffb8c8','#ffe4b8'],2,'dawn'],[['#141a44','#34407e'],2,'night']];
const PX_SLOTS=[[1,7],[7,1],[2,6],[6,2],[0,9],[9,0],[12,5],[5,12],[12,7],[7,12],[14,6],[6,14],[13,10],[10,13],[15,9],[9,15],[16,8],[8,16]];
function pxGroundKind(S,cx,cy){
  const m=S.mods||[];
  if(m.includes('sea')){if(cx+cy<=8)return 'w';if(cx+cy===9)return 's';}
  if(m.includes('river')&&(cx+cy===17||cx+cy===18))return 'w';
  if(m.includes('pondR')&&(cx-13.6)**2+(cy-6.8)**2<2.9)return 'w';
  if(m.includes('pondL')&&(cx-6.8)**2+(cy-13.6)**2<2.9)return 'w';
  if(m.includes('road')&&(cy===12||cy===13))return 'a';
  if(m.includes('plaza')&&Math.abs(cx-10)<=2&&Math.abs(cy-10)<=2)return S.g==='p'||S.g==='k'?'t':'p';
  if(m.includes('path')&&cx===10&&cy<10)return 't';
  if(cx>=12&&cy>=9&&cy<=14){if(m.includes('fieldR'))return 'f';if(m.includes('paddyR'))return 'r';}
  if(cy>=12&&cx>=6&&cx<=10){if(m.includes('fieldL'))return 'f';if(m.includes('paddyL'))return 'r';}
  return S.g;
}
function pxBuild(p){
  const F=pxFigure(p),S=PX_SCENES[F.culture]||PX_SCENES.modern,r=randomFor(p.id,0x49ca4fc1);
  let total=0;for(const s of PX_SKIES)total+=s[1];let roll=r()*total,sky=PX_SKIES[0];
  for(const s of PX_SKIES){if((roll-=s[1])<0){sky=s;break;}}
  const [stops,,time]=sky,dark=time==='night'?.3:0;
  const tint=time==='night'?c=>pxMix(c,'#22307a',.34):time==='dusk'?c=>pxMix(c,'#e8785a',.13):time==='dawn'?c=>pxMix(c,'#ffc8c0',.08):null;
  const d=new Uint8ClampedArray(PX_W*PX_H*4),T=pxBuffer(d,tint),anim=[],C={T,r,anim,dark,time};
  // sky behind the far edge of the land
  for(let y=0;y<16;y++){const t=y/15*(stops.length-1),i=Math.min(Math.floor(t),stops.length-2),f=t-i;
    for(let x=0;x<PX_W;x++){const q=f*3,lv=Math.min(1,(Math.floor(q)+(q-Math.floor(q)>PX_BAYER[(y%4)*4+x%4]/16?1:0))/3);T.raw(x,y,pxMix(stops[i],stops[i+1],lv));}}
  const sunX=r()<.5?7:76;
  if(time==='night'){T.oval(sunX,4,2,2,'#fff3b0');T.raw(sunX+1,3,'#141a44');}else T.oval(sunX,time==='day'?4:8,time==='day'?2:3,time==='day'?2:3,time==='day'?'#fff6c8':'#ffe9a8');
  const skyCopy=d.slice(0,16*PX_W*4);
  // ground
  const water=[],kinds=new Map(),kindAt=(cx,cy)=>{const k=cx*64+cy;let v=kinds.get(k);if(!v){v=pxGroundKind(S,cx,cy);kinds.set(k,v);}return v;};
  for(let y=0;y<PX_H;y++)for(let x=0;x<PX_W;x++){
    const u=(x+.5-ISO_OX)/4,v=(y+.5-ISO_OY)/2,gx=(u+v)/2,gy=(v-u)/2;if(gx<0||gy<0)continue;
    const cx=Math.floor(gx),cy=Math.floor(gy),fx=gx-cx,fy=gy-cy,kind=kindAt(cx,cy),G=PX_GROUND[kind];
    let c=(cx+cy)%2?G[1]:G[0];
    if(kind==='w'){
      if(fy<.34&&cy>0&&kindAt(cx,cy-1)!=='w'||fx<.34&&cx>0&&kindAt(cx-1,cy)!=='w')c=pxMix(PX_GROUND[S.g][2],'#5a4030',.45);
      else{water.push(y*PX_W+x);if((fy<.6&&cy>0&&kindAt(cx,cy-1)!=='w')||(fx<.6&&cx>0&&kindAt(cx-1,cy)!=='w'))c=G[2];}
    }else if(fx<.13||fy<.13)c=G[2];
    else if(kind==='f'&&Math.floor(gy*4)%2)c=G[2];
    else if(kind==='r'&&Math.floor(gx*4)%2===0&&Math.floor(gy*3)%2===0)c='#5aa878';
    else if(kind==='a'&&cy===12&&fy>.8&&Math.floor(gx*1.5)%2)c='#e8e4d8';
    else if(kind==='a'&&((cy===12&&fy<.26)||(cy===13&&fy>.8)))c='#b8b4ac';
    else if((kind==='g'||kind==='j'||kind==='m'||kind==='y')&&r()<.035)c=pxMix(G[0],'#ffffff',.2);
    else if((kind==='s'||kind==='d')&&r()<.03)c=pxMix(G[2],'#7a5a30',.2);
    T.set(x,y,c);
  }
  // back edge of the land: a thin lip against the sky
  for(let x=0;x<PX_W;x++){const y=Math.floor(Math.abs(x+.5-ISO_OX)/2+ISO_OY);if(y>=0&&y<PX_H)T.set(x,y,pxMix(PX_GROUND[S.g][0],'#ffffff',.25));}
  // landmarks and props, drawn back to front
  const list=[],taken=new Set();
  const put=(entry,gx,gy,depth)=>{if(!entry)return;const [name,o]=Array.isArray(entry)?entry:[entry,null];
    const opt=o||(name==='eastHouse'||name==='pagoda'?S.house:name==='mudHouse'?S.mud:name==='hut'?S.hut:undefined)||{};
    list.push([depth,()=>PX_OBJ[name](C,gx,gy,opt)]);return name;};
  const mid=pxPick(r,S.M),left=pxPick(r,S.L),right=pxPick(r,S.R);
  const midName=Array.isArray(mid)?mid[0]:mid;
  if(mid){if(midName==='wall')put(mid,0,3,3);else if(['pyramid','ziggurat','stepPyramid'].includes(midName))put(mid,3.3,3.3,8);else put(mid,4,4,8.5);}
  put(left,2,8,12);put(right,8,2,12.01);
  if(!mid)for(const [x,y] of[[5,5],[6,4],[4,6],[3,3]])if(r()<.7)put(pxPick(r,S.props.filter(n=>!['stall','cow','llama','haystack','well','lantern','lamp'].includes(n))),x,y,x+y);
  const small=n=>['stall','well','haystack','obelisk','moai','fire'].includes(n);
  if(S.near&&kindAt(12,9)!=='w')put(S.near,small(S.near)?12.1:12,small(S.near)?9.1:9,21);
  for(const [x,y] of PX_SLOTS){
    const kind=kindAt(x,y);
    if(kind==='w'){if(S.water&&r()<.7){const n=pxPick(r,S.water);put(n,x,y,x+y+.5);}continue;}
    if(kind==='a')continue;
    if(r()<(x+y>20?.62:.8)){let n=pxPick(r,S.props);if((kind==='f'||kind==='r')&&!['haystack','cow'].includes(n))continue;put(n,x,y,x+y+.5);}
  }
  if(S.mods?.includes('sea')){put(['boat',{sail:S.boats}],2+Math.floor(r()*2),4,1);if(r()<.6)put(['boat',{sail:S.boats}],5,1,1.1);}
  list.sort((a,b)=>a[0]-b[0]);for(const [,draw] of list)draw();
  // what is still open sky
  const skyMask=new Uint8Array(16*PX_W);for(let i=0;i<16*PX_W;i++)skyMask[i]=d[i*4]===skyCopy[i*4]&&d[i*4+1]===skyCopy[i*4+1]&&d[i*4+2]===skyCopy[i*4+2]?1:0;
  const skyPx=(B,x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<PX_W&&y>=0&&y<16&&skyMask[y*PX_W+x])B.raw(x,y,c);};
  const pre=[];
  if(time==='night'){const stars=[];for(let i=0;i<26;i++)stars.push([Math.floor(r()*PX_W),Math.floor(r()*14),r()*6]);
    pre.push((B,t)=>{for(const [x,y,ph] of stars){const k=Math.sin(t*1.8+ph);if(k>-.5)skyPx(B,x,y,k>.5?'#ffffff':'#a8b0e0');}});}
  else{const clouds=[[r()*90,2+Math.floor(r()*3),1.1],[r()*90,6+Math.floor(r()*4),.7]],cc=time==='day'?'#ffffff':'#ffe4d8';
    pre.push((B,t)=>{for(const [x0,y,sp] of clouds){const x=Math.floor((x0+t*sp)%(PX_W+26))-13;for(let i=0;i<10;i++){skyPx(B,x+i,y,cc);skyPx(B,x+i,y+1,cc);}for(let i=2;i<7;i++)skyPx(B,x+i,y-1,cc);for(let i=4;i<6;i++)skyPx(B,x+i,y-2,cc);}});}
  if(water.length){const hi=time==='night'?'#7a9ad8':'#b8e4f8',lo=tint?tint('#3f98c8'):'#3f98c8';
    pre.push((B,t)=>{const f=Math.floor(t*2.2);for(const n of water){const x=n%PX_W,y=(n/PX_W)|0,k=(x*3+y*11+f*5)%31;if(k<2)B.raw(x,y,hi);else if(k===9)B.raw(x,y,lo);}});}
  // ambient life
  const amb=(S.amb||[]).slice();if(time==='night'&&'gjmy'.includes(S.g))amb.push('firefly');
  for(const kind of amb){
    if(kind==='bird'&&time!=='night'){const n=1+Math.floor(r()*2),y0=3+r()*5,sp=4+r()*3,off=r()*100,dir=r()<.5?1:-1;
      anim.push((B,t)=>{for(let i=0;i<n;i++){let x=((off+t*sp+i*7)%(PX_W+20))-10;if(dir<0)x=PX_W-x;const y=Math.round(y0+i*2+Math.sin(t*1.3+i)*1.2),up=Math.floor(t*5+i)%2;x=Math.round(x);
        B.raw(x,y,'#3a3440');B.raw(x-1,y+(up?-1:0),'#3a3440');B.raw(x+1,y+(up?-1:0),'#3a3440');}});}
    else if(kind==='butterfly'&&time!=='night'){const pts=[[14+r()*14,30+r()*8],[56+r()*16,28+r()*10]],cs=['#ffffff','#ffd866','#ff9ab8'];
      anim.push((B,t)=>{pts.forEach(([x,y],i)=>{const px=x+Math.sin(t*.9+i*2)*5,py=y+Math.sin(t*1.7+i)*3,c=cs[i%3];B.raw(px,py,c);if(Math.floor(t*8+i)%2)B.raw(px+1,py-1,c);else B.raw(px-1,py-1,c);});});}
    else if(kind==='firefly'){const pts=[];for(let i=0;i<7;i++)pts.push([8+r()*68,20+r()*20,r()*6]);
      anim.push((B,t)=>{for(const [x,y,ph] of pts){if(Math.sin(t*2.2+ph)>0)B.raw(x+Math.sin(t*.6+ph)*3,y+Math.cos(t*.5+ph)*2,'#f8ff9a');}});}
    else if(kind==='petal'||kind==='leaf'){const pts=[];for(let i=0;i<7;i++)pts.push([r()*PX_W,r()*PX_H,.6+r()*.6]);const c=kind==='petal'?'#ffc0d8':'#f0a040';
      anim.push((B,t)=>{for(const [x,y,sp] of pts){B.raw((x+t*sp*3+Math.sin(t*2+y)*2)%PX_W,(y+t*sp*4)%PX_H,c);}});}
    else if(kind==='sand'){const pts=[];for(let i=0;i<5;i++)pts.push([r()*PX_W,22+r()*20,r()*9]);
      anim.push((B,t)=>{for(const [x,y,ph] of pts){const a=((t*.5+ph)%3);if(a<1){const px=(x+a*16)%PX_W;B.raw(px,y,'#fff0c8');B.raw(px+1,y,'#fff0c8');B.raw(px+2,y+(a>.5?-1:0),'#f8e4b0');}}});}
  }
  // the person
  const absent=p.historical?.qid==='Q9458';
  if(!absent){
    const x=37,ground=isoY(10.5,10.5),ft=dark?c=>pxMix(c,'#1a2050',.16):time==='dusk'?c=>pxMix(c,'#e8785a',.06):c=>c;
    T.shadow(x+5,ground,4);
    const map=pal=>Object.fromEntries(Object.entries(pal).map(([k,v])=>[k,ft(v)]));
    const pal=map(F.pal),palBlink={...pal,e:pal.s},rows=F.full,h=rows.length,legs=F.baby?0:Math.min(2,h-F.headRows);
    const upper=rows.slice(0,h-legs),lower=rows.slice(h-legs),hat=F.hat&&PX_HATS[F.hat],item=F.item&&PX_ITEMS[F.item],hair=ft(F.hair);
    const hatPal=hat&&map(hat[3]),itemPal=item&&map(item[3]),phase=(p.id%977)/97;
    anim.push((B,t0)=>{const t=t0+phase,bob=Math.floor(t*1.5)%2,blink=(t%3.7)<.16,y=ground-h+1;
      B.stamp(lower,x,y+h-legs,pal);B.stamp(upper,x,y+bob,blink?palBlink:pal);
      if(F.beard){const by=y+bob+F.headRows-1;for(let i=3;i<7;i++)B.raw(x+i,by,hair);B.raw(x+4,by+1,hair);B.raw(x+5,by+1,hair);}
      if(F.baby){B.raw(x+4,y+bob,'#3a2a2a');B.raw(x+5,y+bob,'#3a2a2a');}
      if(hat)B.stamp(hat[0],x+hat[1],y+bob+hat[2],hatPal);
      if(item)B.stamp(item[0],x+item[1],ground-13+item[2]+bob,itemPal);});
  }
  return {base:d,anim:[...pre,...anim],phase:(p.id%613)/61};
}
// ---- drawing and the shared clock ----
// Each card canvas is the scene's own 84x44 bitmap, scaled up by CSS. Nothing is shared between cards,
// so one card can never show another card's frame.
const pxFrameData=new Uint8ClampedArray(PX_W*PX_H*4),pxFrameBuffer=pxBuffer(pxFrameData);
function pxPaint(canvas,scene,t){
  if(canvas.width!==PX_W||canvas.height!==PX_H){canvas.width=PX_W;canvas.height=PX_H;}
  pxFrameData.set(scene.base);for(const step of scene.anim)step(pxFrameBuffer,t+scene.phase);
  const ctx=canvas.getContext('2d');
  canvas._pxImage??=ctx.createImageData(PX_W,PX_H);
  canvas._pxImage.data.set(pxFrameData);ctx.putImageData(canvas._pxImage,0,0);
}
const portraitCache=new Map(),pxLive=new Map();
let pxTimer=0;
const pxSeen=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries){const live=pxLive.get(e.target);if(live)live.visible=e.isIntersecting;}}):null;
function pxTick(){
  const t=performance.now()/1000;
  for(const [canvas,live] of pxLive){
    if(!canvas.isConnected){pxLive.delete(canvas);pxSeen?.unobserve(canvas);continue;}
    if(live.visible&&!document.hidden&&!canvas.closest('[hidden]')&&(pxSeen||canvas.offsetParent!==null))pxPaint(canvas,live.scene,t);
  }
  if(!pxLive.size){clearInterval(pxTimer);pxTimer=0;}
}
function portrait(canvas,p){
  const key=`${p.id}:${p.age}`;let scene=portraitCache.get(key);
  if(!scene){scene=pxBuild(p);cachePut(portraitCache,key,scene,mobileRender?48:120);}
  pxPaint(canvas,scene,performance.now()/1000);
  if(motion.matches)return;
  pxLive.set(canvas,{scene,visible:true});pxSeen?.observe(canvas);
  if(!pxTimer)pxTimer=setInterval(pxTick,110);
}


/* ===================== presentation layer: 3D foil pack (WebGL, no assets) ===================== */
const EARTH_LAND=[
 [[-168,66],[-156,71],[-140,70],[-125,70],[-110,68],[-95,72],[-82,73],[-78,68],[-64,60],[-55,52],[-66,45],[-70,42],[-75,36],[-81,31],[-80,25],[-84,30],[-90,29],[-97,26],[-97,20],[-91,18],[-87,21],[-87,15],[-83,10],[-78,8],[-80,7],[-86,11],[-92,14],[-97,16],[-105,20],[-110,24],[-112,30],[-117,33],[-123,38],[-124,46],[-130,55],[-140,60],[-152,59],[-162,55],[-165,62]],
 [[-55,60],[-44,60],[-22,70],[-20,78],[-35,83],[-58,82],[-70,77],[-55,70]],
 [[-78,8],[-72,12],[-62,10],[-52,5],[-50,0],[-35,-6],[-38,-14],[-41,-22],[-48,-27],[-54,-34],[-58,-38],[-65,-42],[-68,-52],[-72,-53],[-75,-46],[-72,-36],[-71,-20],[-76,-14],[-81,-5],[-80,1]],
 [[-17,21],[-10,30],[-6,35],[10,37],[20,32],[32,31],[35,28],[38,18],[43,12],[51,12],[48,4],[40,-3],[40,-15],[35,-22],[32,-28],[27,-34],[19,-35],[15,-28],[12,-17],[13,-8],[9,0],[9,4],[-4,5],[-10,5],[-16,12]],
 [[-9,37],[-9,43],[-1,44],[-4,48],[2,51],[8,54],[8,57],[12,56],[5,60],[8,63],[15,69],[28,71],[40,67],[45,68],[60,69],[70,73],[90,76],[105,78],[115,74],[140,73],[160,70],[180,69],[180,65],[172,61],[162,58],[156,51],[142,54],[140,48],[132,43],[128,36],[126,34],[122,31],[121,25],[115,22],[108,21],[109,12],[105,9],[102,13],[99,8],[103,2],[101,6],[98,10],[97,17],[92,22],[87,21],[80,15],[78,8],[73,16],[72,21],[66,25],[57,25],[52,28],[48,30],[56,26],[59,22],[52,17],[45,13],[43,17],[39,22],[35,28],[34,31],[36,36],[30,37],[27,37],[23,36],[22,40],[19,42],[14,45],[18,40],[16,38],[12,42],[8,44],[3,43],[0,39],[-5,36]],
 [[114,-22],[122,-17],[130,-12],[136,-12],[137,-16],[142,-11],[146,-19],[153,-26],[151,-34],[146,-39],[140,-38],[135,-35],[129,-32],[123,-34],[115,-34]],
 [[-5,50],[1,51],[0,54],[-2,57],[-5,58],[-6,55],[-3,53],[-5,52]],[[-10,52],[-6,52],[-6,55],[-10,54]],[[-24,65],[-14,66],[-14,64],[-22,63]],
 [[130,32],[135,34],[140,36],[142,40],[141,43],[145,44],[143,42],[140,40],[138,36],[133,34]],[[44,-16],[50,-15],[47,-25],[44,-23]],
 [[109,1],[117,7],[118,1],[114,-4],[110,-2]],[[95,5],[104,-3],[106,-6],[100,-1]],[[106,-7],[114,-7],[114,-8],[106,-8]],[[131,-1],[141,-3],[150,-6],[146,-9],[138,-8],[132,-4]],
 [[173,-35],[178,-38],[175,-41],[171,-44],[167,-46],[170,-42],[173,-40]],[[120,18],[124,14],[126,8],[122,7],[120,14]],[[80,9],[82,7],[81,6],[80,7]],[[-84,22],[-75,20],[-78,22]],[[-74,19],[-68,18],[-71,20]],
];
let earthCanvas=null;
function paintEarth(){
  if(earthCanvas)return earthCanvas;
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const ctx=c.getContext('2d'),X=lon=>(lon+180)/360*1024,Y=lat=>(90-lat)/180*512,rng=randomFor(4543,0xea27);
  let g=ctx.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#0c3f8f');g.addColorStop(.3,'#0f58b8');g.addColorStop(.5,'#1668c9');g.addColorStop(.7,'#0f58b8');g.addColorStop(1,'#0c3f8f');
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  const land=()=>{ctx.beginPath();for(const poly of EARTH_LAND){poly.forEach(([lon,lat],i)=>i?ctx.lineTo(X(lon),Y(lat)):ctx.moveTo(X(lon),Y(lat)));ctx.closePath();}ctx.rect(0,Y(-70),1024,60);};
  ctx.save();ctx.shadowColor='#4fb3f0';ctx.shadowBlur=9;ctx.fillStyle='#2f8fd8';land();ctx.fill();ctx.restore();
  ctx.save();land();ctx.clip();
  g=ctx.createLinearGradient(0,0,0,512);
  for(const [lat,color] of [[90,'#f4f8fb'],[74,'#e3ecec'],[66,'#7f9a78'],[56,'#3f7d46'],[42,'#5f9650'],[33,'#a9a866'],[25,'#d1b77b'],[17,'#b3a862'],[10,'#4f9648'],[0,'#2a7a3c'],[-12,'#4f9648'],[-22,'#b9a765'],[-30,'#c5ad72'],[-38,'#5c9450'],[-55,'#6f8f6a'],[-66,'#e9f0f2'],[-90,'#ffffff']])g.addColorStop((90-lat)/180,color);
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  for(let i=0;i<2600;i++){ctx.fillStyle=rng()<.5?'rgba(20,60,25,.16)':'rgba(240,230,170,.12)';ctx.beginPath();ctx.ellipse(rng()*1024,rng()*512,1+rng()*5,1+rng()*3,rng()*3,0,TAU);ctx.fill();}
  ctx.restore();
  ctx.fillStyle='#f6fafc';ctx.fillRect(0,0,1024,Y(82));
  ctx.save();ctx.filter='blur(3px)';
  for(let i=0;i<150;i++){
    const lat=(rng()*2-1)*72,x=rng()*1024,w=14+rng()*46,h=2+rng()*7;
    ctx.fillStyle=`rgba(255,255,255,${.16+rng()*.42})`;
    for(const dx of [-1024,0,1024]){ctx.beginPath();ctx.ellipse(x+dx,Y(lat),w,h,(rng()-.5)*.5,0,TAU);ctx.fill();}
  }
  ctx.restore();
  return earthCanvas=c;
}
function drawGlobe2D(ctx,cx,cy,R,spin=1.9){
  const src=paintEarth().getContext('2d').getImageData(0,0,1024,512).data,size=Math.ceil(R*2),img=ctx.createImageData(size,size);
  const L=[-.5,-.62,.6],ct=Math.cos(.41),st=Math.sin(.41),ca=Math.cos(spin),sa=Math.sin(spin);
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
    const x=(px+.5-R)/R,y=-(py+.5-R)/R,r2=x*x+y*y;
    if(r2>1)continue;
    const z=Math.sqrt(1-r2),tx=x*ct-y*st,ty=x*st+y*ct,qx=tx*ca+z*sa,qz=-tx*sa+z*ca;
    const u=((Math.atan2(qx,qz)/TAU+.5)*1024|0)&1023,v=Math.min(511,(.5-Math.asin(ty)/Math.PI)*512|0),k=(v*1024+u)*4,o=(py*size+px)*4;
    const day=.3+.85*Math.max(0,Math.min(1,(x*L[0]-y*L[1]+z*L[2]+.25)/.8)),rim=Math.pow(1-z,2.4)*.7;
    img.data[o]=Math.min(255,src[k]*day*(1-rim)+128*rim);img.data[o+1]=Math.min(255,src[k+1]*day*(1-rim)+190*rim);img.data[o+2]=Math.min(255,src[k+2]*day*(1-rim)+255*rim);
    img.data[o+3]=255*Math.min(1,(1-Math.sqrt(r2))*R);
  }
  const tmp=document.createElement('canvas');tmp.width=tmp.height=size;tmp.getContext('2d').putImageData(img,0,0);
  ctx.drawImage(tmp,cx-R,cy-R);
}
// Each pack kind has its own night-sky palette: base gradient stops, then five nebula colours.
const PACK_SKIES={
  base:[['#2a2f74','#1a1c52','#0e1136'],['#7b52d6','#2f7fc0','#c25aa6','#3a4fd0','#5ad0d0']],
  africa:[['#5a2e3a','#3a1d2c','#1c0f1c'],['#e07a3a','#c2462e','#f0b04a','#8a3a6a','#f6d08a']],
  asia:[['#4a1f3c','#2c1430','#140b1e'],['#d6405a','#2fa58a','#f08aa6','#6a3aa6','#7ad6b8']],
  europe:[['#1f3f66','#142a4a','#0a1530'],['#3a8ad6','#6a5ad6','#7ad0e6','#2f5fb0','#c0d8ff']],
  americas:[['#1f4a46','#12302e','#081a1c'],['#2fc28a','#7a4ad6','#e6c04a','#2f7fa6','#8af0c0']],
  oceania:[['#0f4a5e','#0a3044','#051a28'],['#2fd6d0','#3a7ae6','#8af0e6','#1f9ab0','#d6fff8']],
  rare:[['#3a2458','#24163e','#120b22'],['#f0b43a','#b45ae6','#ffd97a','#7a3ac2','#ffe9b0']],
  gold:[['#8a5a14','#5e3a0c','#2e1c06'],['#ffd060','#f0a020','#fff0b0','#c87a18','#ffe9a0']],
  namesake:[['#5e2a3c','#42182a','#220a14'],['#ff9ab0','#ffc890','#ffe8ec','#c84a70','#ffd0d8']],
  past:[['#1c4a5e','#123244','#081a26'],['#7ae0e8','#b0a0ff','#e0fbff','#4a8ac8','#c8f4ff']],
};
function paintSpace(ctx,w,h,seed,kind='base'){
  const u=w/104,r=randomFor(seed,0x57a2c3),[base,neb]=PACK_SKIES[kind]??PACK_SKIES.base;
  let g=ctx.createLinearGradient(0,0,w*.6,h);
  g.addColorStop(0,base[0]);g.addColorStop(.5,base[1]);g.addColorStop(1,base[2]);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  for(const [x,y,rad,c,a] of [[.18,.22,.6,neb[0],.45],[.88,.72,.62,neb[1],.38],[.62,.12,.42,neb[2],.24],[.22,.88,.5,neb[3],.32],[.8,.35,.3,neb[4],.14]]){
    const n=ctx.createRadialGradient(x*w,y*h,0,x*w,y*h,rad*w);n.addColorStop(0,rgba(c,a));n.addColorStop(1,rgba(c,0));ctx.fillStyle=n;ctx.fillRect(0,0,w,h);
  }
  const count=Math.round((w/u)*(h/u)*.034);
  for(let i=0;i<count;i++){const big=r()>.92;ctx.fillStyle=`rgba(255,255,255,${.25+r()*.75})`;ctx.beginPath();ctx.arc(r()*w,r()*h,(big?.32+r()*.3:.1+r()*.2)*u,0,TAU);ctx.fill();}
  for(let i=0;i<7;i++){
    const x=r()*w,y=r()*h,k=(.7+r()*1.3)*u;
    const glow=ctx.createRadialGradient(x,y,0,x,y,k*3);glow.addColorStop(0,'rgba(200,215,255,.5)');glow.addColorStop(1,'rgba(200,215,255,0)');ctx.fillStyle=glow;ctx.fillRect(x-k*3,y-k*3,k*6,k*6);
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(x,y-k*2);ctx.quadraticCurveTo(x,y,x+k*2,y);ctx.quadraticCurveTo(x,y,x,y+k*2);ctx.quadraticCurveTo(x,y,x-k*2,y);ctx.quadraticCurveTo(x,y,x,y-k*2);ctx.fill();
  }
}
const PACK_CHIPS={N:['#d9d1c1','#f3ede1','#5a5046'],R:['#1d4590','#4a86e6','#eef6ff'],SR:['#4f2796','#9c6cf0','#f8efff'],SSR:['#a86c0d','#f6d470','#3a2500'],UR:['#ff3d7f','#f5c400','#ffffff']};
function paintTierRow(ctx,cx,y,keys,scale=1){
  ctx.font=`750 ${3.3*scale}px Archive,sans-serif`;
  const pad=1.3*scale,gap=1.4*scale,h=4.8*scale,widths=keys.map(k=>ctx.measureText(k).width+pad*2);
  let x=cx-(widths.reduce((a,b)=>a+b,0)+gap*(keys.length-1))/2;
  keys.forEach((k,i)=>{
    const [a,b,ink]=PACK_CHIPS[k],w=widths[i];
    let g=ctx.createLinearGradient(x,0,x+w,0);
    if(k==='UR')['#ff3d7f','#ff9f0a','#f5c400','#18c98f','#2f9bff','#a855f7'].forEach((c,j,arr)=>g.addColorStop(j/(arr.length-1),c));
    else{g.addColorStop(0,a);g.addColorStop(.5,b);g.addColorStop(1,a);}
    ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,y-h/2,w,h,1);ctx.fill();
    ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(k,x+w/2,y+.2);
    x+=w+gap;
  });
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
}
// Packs drawn with a symbol instead of the globe, on a patterned ground instead of the night sky.
const SYMBOL_PACKS=new Set(['past','namesake']);
function paintPattern(ctx,w,h,kind){
  if(kind==='past'){ // 前世回忆: dusk teal and indigo, overlapping waves (seigaiha)
    let g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#16324f');g.addColorStop(.55,'#1d4b5e');g.addColorStop(1,'#0c1c30');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const R=8;ctx.lineWidth=.32;
    for(let row=0,y=-R;y<h+R;row++,y+=R*.5)for(let x=(row%2?R:0)-R;x<w+R;x+=R*2)for(let k=0;k<3;k++){
      ctx.strokeStyle=`rgba(150,230,235,${.16-k*.035})`;ctx.beginPath();ctx.arc(x,y,R-k*2.4,Math.PI,TAU);ctx.stroke();}
    const fog=ctx.createRadialGradient(52,64,4,52,64,48);fog.addColorStop(0,'rgba(190,240,250,.32)');fog.addColorStop(1,'rgba(190,240,250,0)');ctx.fillStyle=fog;ctx.fillRect(0,0,w,h);
    return;
  }
  // 同名之缘: rose red, a lattice of small four-petal flowers
  let g=ctx.createLinearGradient(0,0,w*.5,h);g.addColorStop(0,'#7a1f3d');g.addColorStop(.5,'#9c2a48');g.addColorStop(1,'#4a0f24');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const S=9;ctx.strokeStyle='rgba(255,205,215,.13)';ctx.lineWidth=.3;
  for(let x=-h;x<w+h;x+=S){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke();ctx.beginPath();ctx.moveTo(x+h,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=0;y<h+S;y+=S)for(let x=((y/S)%2?S/2:0);x<w+S;x+=S){
    ctx.fillStyle='rgba(255,215,190,.22)';for(let a=0;a<4;a++){ctx.beginPath();ctx.ellipse(x+Math.cos(a*Math.PI/2)*1.1,y+Math.sin(a*Math.PI/2)*1.1,.9,.55,a*Math.PI/2,0,TAU);ctx.fill();}
    ctx.fillStyle='rgba(255,230,160,.5)';ctx.beginPath();ctx.arc(x,y,.35,0,TAU);ctx.fill();}
  const glow=ctx.createRadialGradient(52,64,4,52,64,46);glow.addColorStop(0,'rgba(255,200,170,.3)');glow.addColorStop(1,'rgba(255,200,170,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
}
function paintSymbol(ctx,kind){
  const cx=52,cy=64.6;
  if(kind==='past'){ // an hourglass inside a ring of twelve hours
    ctx.strokeStyle='rgba(210,245,250,.85)';ctx.lineWidth=.6;ctx.beginPath();ctx.arc(cx,cy,23,0,TAU);ctx.stroke();
    ctx.lineWidth=.25;ctx.beginPath();ctx.arc(cx,cy,20.6,0,TAU);ctx.stroke();
    for(let i=0;i<12;i++){const a=i*Math.PI/6,big=i%3===0;ctx.fillStyle=big?'#ffe7a6':'rgba(210,245,250,.8)';ctx.beginPath();ctx.arc(cx+Math.sin(a)*21.8,cy-Math.cos(a)*21.8,big?.85:.45,0,TAU);ctx.fill();}
    const gold=ctx.createLinearGradient(cx-8,0,cx+8,0);gold.addColorStop(0,'#c8913a');gold.addColorStop(.5,'#ffe7a6');gold.addColorStop(1,'#b07a2a');
    ctx.fillStyle=gold;ctx.fillRect(cx-9,cy-15.5,18,2);ctx.fillRect(cx-9,cy+13.5,18,2);
    ctx.fillStyle='rgba(200,240,250,.22)';ctx.strokeStyle='rgba(225,250,255,.9)';ctx.lineWidth=.45;
    ctx.beginPath();ctx.moveTo(cx-7,cy-13.5);ctx.bezierCurveTo(cx-7,cy-4,cx-1.2,cy-2,cx-1,cy);ctx.bezierCurveTo(cx-1.2,cy+2,cx-7,cy+4,cx-7,cy+13.5);
    ctx.lineTo(cx+7,cy+13.5);ctx.bezierCurveTo(cx+7,cy+4,cx+1.2,cy+2,cx+1,cy);ctx.bezierCurveTo(cx+1.2,cy-2,cx+7,cy-4,cx+7,cy-13.5);ctx.closePath();ctx.fill();ctx.stroke();
    const sand=ctx.createLinearGradient(0,cy-10,0,cy+13);sand.addColorStop(0,'#ffd27a');sand.addColorStop(1,'#e8a040');ctx.fillStyle=sand;
    ctx.beginPath();ctx.moveTo(cx-5.2,cy-7.5);ctx.quadraticCurveTo(cx,cy-6,cx+5.2,cy-7.5);ctx.bezierCurveTo(cx+4,cy-3.5,cx+1,cy-1.6,cx,cy);ctx.bezierCurveTo(cx-1,cy-1.6,cx-4,cy-3.5,cx-5.2,cy-7.5);ctx.fill();
    ctx.fillRect(cx-.25,cy,.5,9.5);
    ctx.beginPath();ctx.moveTo(cx-6.6,cy+13.4);ctx.quadraticCurveTo(cx,cy+6.5,cx+6.6,cy+13.4);ctx.fill();
    for(const [x,y,s] of [[cx-15,cy-24,1],[cx+17,cy-19,.7],[cx+21,cy+18,.9],[cx-20,cy+15,.6]]){ctx.fillStyle='#e8fbff';ctx.beginPath();ctx.moveTo(x,y-s*2);ctx.quadraticCurveTo(x,y,x+s*2,y);ctx.quadraticCurveTo(x,y,x,y+s*2);ctx.quadraticCurveTo(x,y,x-s*2,y);ctx.quadraticCurveTo(x,y,x,y-s*2);ctx.fill();}
    return;
  }
  // two golden rings bound by one red thread
  const ring=(x,c1,c2)=>{const g=ctx.createLinearGradient(x-11,cy-11,x+11,cy+11);g.addColorStop(0,c1);g.addColorStop(.5,'#fff4c8');g.addColorStop(1,c2);ctx.strokeStyle=g;ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(x,cy,10.5,0,TAU);ctx.stroke();};
  ring(cx-6.5,'#e0a43a','#a8661c');ring(cx+6.5,'#f0b84a','#b87422');
  // re-draw the left ring over the right one at the top crossing so they interlock
  {const g=ctx.createLinearGradient(cx-17,cy-11,cx+4,cy+11);g.addColorStop(0,'#e0a43a');g.addColorStop(.5,'#fff4c8');g.addColorStop(1,'#a8661c');ctx.strokeStyle=g;ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(cx-6.5,cy,10.5,-.65,.05);ctx.stroke();}
  ctx.strokeStyle='#ff3a4a';ctx.lineWidth=.75;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(cx-30,cy+20);ctx.bezierCurveTo(cx-24,cy+4,cx-14,cy+24,cx-6.5,cy+10.5);ctx.bezierCurveTo(cx,cy-2,cx+2,cy+18,cx+6.5,cy+10.5);ctx.bezierCurveTo(cx+14,cy-4,cx+22,cy+22,cx+30,cy+14);ctx.stroke();
  ctx.lineCap='butt';
  for(const [x,y,s] of [[cx-20,cy-20,1],[cx+20,cy-17,.8],[cx+2,cy-24,.6]]){ctx.fillStyle='#ffe2ea';ctx.beginPath();ctx.moveTo(x,y-s*2);ctx.quadraticCurveTo(x,y,x+s*2,y);ctx.quadraticCurveTo(x,y,x,y+s*2);ctx.quadraticCurveTo(x,y,x-s*2,y);ctx.quadraticCurveTo(x,y,x,y-s*2);ctx.fill();}
}
// ---- pack faces: every family of pack has its own look, and foil packs never look like plain ones ----
const PACK_ART={ // ground, emblem, ink, accent, shape
  cn:['#c4161c','#ffd84a','#b0121a','#ffd84a','disc'],jp:['#f3efe6','#d7263d','#ffffff','#d7263d','disc'],kr:['#f3efe6','#1f4fa3','#ffffff','#d7263d','disc'],
  in:['#f08a24','#ffffff','#138808','#1c3f94','disc'],pk:['#0b5d3b','#ffffff','#0b5d3b','#ffffff','diamond'],vn:['#d62a1e','#ffde3a','#c41f14','#ffde3a','diamond'],
  th:['#2d3a8c','#ffffff','#c8102e','#c8102e','band'],ph:['#1846a8','#ffd23f','#c8102e','#ffffff','disc'],id:['#d6202a','#ffffff','#d6202a','#ffffff','band'],
  tr:['#d81f2a','#ffffff','#d81f2a','#ffffff','disc'],ir:['#1f8a4c','#ffffff','#c8102e','#c8102e','band'],ar:['#0f6b4a','#f3ecd8','#0f6b4a','#1a1a1a','diamond'],
  eg:['#1c5fa8','#f0c860','#f0c860','#ffe9a0','disc'],ng:['#118a4e','#ffffff','#118a4e','#ffffff','band'],et:['#1c8a3c','#ffd23f','#d62a1e','#d62a1e','disc'],
  ke:['#1c6b3a','#c8102e','#ffffff','#1a1a1a','band'],gb:['#1c2f6e','#ffffff','#c8102e','#c8102e','diamond'],fr:['#1f3fa0','#ffffff','#e1343f','#e1343f','band'],
  de:['#1a1a1a','#ffce00','#1a1a1a','#c8102e','band'],it:['#128c4a','#ffffff','#cf2a36','#cf2a36','disc'],es:['#c8102e','#ffc400','#8a1020','#ffc400','band'],
  gr:['#1464b4','#ffffff','#1464b4','#ffffff','diamond'],ru:['#f1f1f1','#1c4fb0','#ffffff','#d62a1e','band'],us:['#1c2f6e','#ffffff','#c8102e','#c8102e','disc'],
  mx:['#e9d29c','#1c8a3c','#1c8a3c','#c8102e','diamond'],br:['#159a48','#ffd400','#1c3f94','#1c3f94','diamond'],pe:['#d62a1e','#ffffff','#d62a1e','#ffffff','disc'],
  au:['#14285a','#ffffff','#14285a','#c8102e','diamond'],
  kid:['#ffb53a','#ffffff','','#ff5f7a',''],youth:['#2f9bff','#ffffff','','#ffe066',''],elder:['#6b5a4a','#f3e6c8','','#c9a24a',''],women:['#e0558a','#ffffff','','#ffd0e0',''],men:['#2f6fd0','#ffffff','','#bfe0ff',''],
  genius:['#3a2a7a','#ffe066','','#c9c2e8',''],beauty:['#b03a6a','#ffe9f0','','#f6c84e',''],lucky:['#1c8a4c','#b9f27a','','#ffe066',''],strong:['#7a2a1a','#f0d9c0','','#c9a24a',''],happy:['#ff8a3a','#ffe066','','#7a3a08',''],warrior:['#3a3f4a','#e3e8f0','','#c8102e',''],
  africa:['#b5541e','#2a1408','#f6c56a','#f6c56a','disc'],asia:['#8c1f4a','#ffd0dc','#8c1f4a','#2fa58a','disc'],europe:['#234f8a','#e8f0ff','#234f8a','#f0c860','disc'],
  americas:['#1f6f8a','#ffd23f','#167a5c','#9bd45a','disc'],oceania:['#0e7f9a','#ffe9b0','#0e6a86','#bff6ff','disc'],
};
const ERA_ART={ancient:['#6a4124','#2b170c','#f0c987'],antiquity:['#147078','#082e34','#f4ead0'],medieval:['#6e1d3a','#2a0a18','#efd2a6'],earlymodern:['#27497a','#0c1c36','#f3e3bd'],modern:['#1d4a5c','#08202a','#8fecf6']};
const FOILS={
  blue:[['#bfe0ff','#5b93f0','#1f4db8','#7fb4ff','#cfe8ff','#3f73d8'],'#0f2a6e'],
  purple:[['#e2c8ff','#9a63ee','#4a1ba6','#b488fa','#ecd8ff','#7038d0'],'#2a0d5e'],
  gold:[['#ffe9a0','#eab53a','#a66a08','#f2cc5e','#ffefb8','#c98a18'],'#4a2c05'],
};
const JEWEL_PACKS=new Set(['superRare','mega','gold']);
function packLook(key){
  const name=String(key).split(':')[0],kind=packKind(key),base=name!=='superRare'&&name.endsWith('Rare')?name.slice(0,-4):name;
  const family=kind.famous?'famous':SYMBOL_PACKS.has(name)?'symbol':PACK_ART[base]?'nation':ERA_ART[base]?'era':JEWEL_PACKS.has(name)?'jewel':'globe';
  const foil=kind.famous?kind.shelf:name==='gold'?'gold':name==='superRare'||name==='mega'?'purple':kind.shelf==='blue'?'blue':null;
  return {name,base,kind,family,foil};
}
const packSpin=key=>{const look=packLook(key);return look.family==='symbol'?-999:look.family!=='globe'?-2000:look.kind.lon===null?-99:look.kind.lon*Math.PI/180;};
function paintFoil(ctx,w,h,tone,seed){
  const [stops]=FOILS[tone],r=randomFor(seed,0x51f0);
  const g=ctx.createLinearGradient(0,0,w,h);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  // prismatic bands
  const hues=['#ff7ad0','#7ad8ff','#fff3a0','#9dffd0','#c9a0ff'];
  ctx.save();ctx.globalCompositeOperation='soft-light';
  for(let i=0;i<14;i++){const x=-h+i*(w+h)/13,bw=3+r()*7;ctx.fillStyle=rgba(hues[i%hues.length],.5);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+bw,0);ctx.lineTo(x+bw+h*.6,h);ctx.lineTo(x+h*.6,h);ctx.closePath();ctx.fill();}
  ctx.restore();
  for(let i=0;i<5;i++){const x=-h*.4+i*(w+h)/4;const s=ctx.createLinearGradient(x,0,x+16,0);s.addColorStop(0,'rgba(255,255,255,0)');s.addColorStop(.5,'rgba(255,255,255,.32)');s.addColorStop(1,'rgba(255,255,255,0)');ctx.save();ctx.transform(1,0,.6,1,0,0);ctx.fillStyle=s;ctx.fillRect(x-h*.3,0,16,h);ctx.restore();}
  for(let i=0;i<26;i++){const x=r()*w,y=r()*h,k=.5+r()*1.1;ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.moveTo(x,y-k*2);ctx.quadraticCurveTo(x,y,x+k*2,y);ctx.quadraticCurveTo(x,y,x,y+k*2);ctx.quadraticCurveTo(x,y,x-k*2,y);ctx.quadraticCurveTo(x,y,x,y-k*2);ctx.fill();}
}
function paintGround(ctx,w,h,c1,c2){
  const g=ctx.createLinearGradient(0,0,w*.3,h);g.addColorStop(0,c1);g.addColorStop(1,c2);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const v=ctx.createRadialGradient(w/2,h*.42,10,w/2,h*.42,h*.7);v.addColorStop(0,'rgba(255,255,255,.14)');v.addColorStop(1,'rgba(0,0,0,.22)');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
}
const shade=(hex,k)=>{const [r,g,b]=hexRgb(hex).map(v=>Math.round(k<0?v*(1+k):v+(255-v)*k));return `rgb(${r},${g},${b})`;};
// One picture per country or continent, drawn around (0,0) inside ±30. c: main colour, a: accent.
const NATION_ICONS={
  kid(x,c,a,T){x.fillRect(-1.3,0,2.6,30);for(let i=0;i<4;i++){x.save();x.rotate(i*Math.PI/2);x.fillStyle=i%2?a:c;T.poly([[0,0],[0,-24],[15,-13]]);x.restore();}x.fillStyle=a;T.dot(0,0,3);},
  youth(x,c,a,T){T.poly([[-28,0],[29,-20],[4,26],[-2,8]]);x.fillStyle='rgba(0,0,0,.22)';T.poly([[29,-20],[4,26],[-2,8]]);x.strokeStyle=a;x.lineWidth=1.4;x.lineCap='round';x.setLineDash([3,4]);x.beginPath();x.moveTo(-30,24);x.quadraticCurveTo(-22,12,-10,14);x.stroke();x.setLineDash([]);},
  elder(x,c,a,T){x.beginPath();x.ellipse(-2,8,19,14,0,0,TAU);x.fill();T.poly([[14,2],[30,-8],[29,-2],[16,12]]);x.beginPath();x.ellipse(-2,-7,9,3,0,0,TAU);x.fill();T.dot(-2,-11,2.6);x.strokeStyle=c;x.lineWidth=3;x.beginPath();x.arc(-22,7,8,.7,TAU-.9);x.stroke();x.fillStyle=a;x.fillRect(-17,3,30,2.4);x.strokeStyle=a;x.lineWidth=1.6;x.lineCap='round';for(const k of [-8,3]){x.beginPath();x.moveTo(k,-18);x.bezierCurveTo(k+5,-23,k-5,-27,k,-32);x.stroke();}},
  women(x,c,a,T){x.strokeStyle=c;x.lineWidth=6;x.lineCap='round';x.beginPath();x.arc(0,-10,14,0,TAU);x.stroke();x.beginPath();x.moveTo(0,4);x.lineTo(0,29);x.moveTo(-11,17);x.lineTo(11,17);x.stroke();},
  men(x,c,a,T){x.strokeStyle=c;x.lineWidth=6;x.lineCap='round';x.lineJoin='round';x.beginPath();x.arc(-6,8,14,0,TAU);x.stroke();x.beginPath();x.moveTo(4,-2);x.lineTo(23,-21);x.moveTo(9,-22);x.lineTo(23.5,-21.5);x.lineTo(23,-7);x.stroke();},
  genius(x,c,a,T){for(let i=0;i<7;i++){const q=Math.PI+i*Math.PI/6;x.strokeStyle=c;x.lineWidth=2;x.lineCap='round';x.beginPath();x.moveTo(Math.cos(q)*23,-8+Math.sin(q)*23);x.lineTo(Math.cos(q)*29,-8+Math.sin(q)*29);x.stroke();}T.dot(0,-8,16);T.poly([[-9,4],[9,4],[7,12],[-7,12]]);x.fillStyle=a;x.fillRect(-7,13,14,4);x.fillRect(-5,18.500,10,3.500);T.dot(0,24,3);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=1.5;x.beginPath();x.moveTo(-5,2);x.lineTo(-3,-8);x.lineTo(0,-3);x.lineTo(3,-8);x.lineTo(5,2);x.stroke();},
  beauty(x,c,a,T){x.fillStyle=a;x.beginPath();x.roundRect(-3.500,6,7,24,3.500);x.fill();x.beginPath();x.ellipse(0,-9,17,20,0,0,TAU);x.fill();x.fillStyle=c;x.beginPath();x.ellipse(0,-9,13,16,0,0,TAU);x.fill();x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=2;x.lineCap='round';x.beginPath();x.moveTo(-7,-14);x.lineTo(-1,-20);x.moveTo(-6,-6);x.lineTo(3,-15);x.stroke();},
  lucky(x,c,a,T){x.strokeStyle=c;x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(0,4);x.quadraticCurveTo(4,20,-6,30);x.stroke();for(let i=0;i<4;i++){x.save();x.translate(0,-4);x.rotate(i*Math.PI/2+Math.PI/4);x.fillStyle=c;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(-16,-6,-12,-24,0,-15);x.bezierCurveTo(12,-24,16,-6,0,0);x.fill();x.restore();}x.fillStyle=a;T.dot(0,-4,2.6);},
  strong(x,c,a,T){x.fillRect(-18,-2.800,36,5.600);for(const s of [-1,1]){x.fillStyle=c;x.beginPath();x.roundRect(s<0?-29:21,-15,8,30,2.500);x.fill();x.fillStyle=a;x.beginPath();x.roundRect(s<0?-21:16,-10.500,5,21,2);x.fill();}},
  happy(x,c,a,T){T.dot(0,0,25);x.fillStyle=a;T.dot(-9,-6,3.200);T.dot(9,-6,3.200);x.strokeStyle=a;x.lineWidth=3.200;x.lineCap='round';x.beginPath();x.arc(0,1,14,.25,Math.PI-.25);x.stroke();},
  warrior(x,c,a,T){for(const s of [-1,1]){x.save();x.rotate(s*.72);x.fillStyle=c;T.poly([[-3,-26],[0,-33],[3,-26],[3,10],[-3,10]]);x.fillStyle=a;x.fillRect(-10,10,20,3.600);x.fillStyle=c;x.fillRect(-2.200,13.600,4.400,10);T.dot(0,25.500,3);x.restore();}},
  cn(x,c,a,T){for(let i=0;i<3;i++){const w=22+i*13,y=-19+i*11;T.poly([[-w/2-4,y+5],[-w/2+3,y],[w/2-3,y],[w/2+4,y+5]]);x.fillRect(-w/2+2,y+5,w-4,6);}T.dot(0,-22,2.6);x.fillRect(-27,16,54,4);x.fillRect(-31,21,62,4);x.fillStyle=a;x.fillRect(-3,7,6,9);},
  jp(x,c,a,T){T.dot(0,-7,20);x.fillStyle='#1a1a1a';T.poly([[-29,-8],[29,-8],[25,-2],[-25,-2]]);x.fillRect(-21,3,42,4);x.fillRect(-17,-2,5,30);x.fillRect(12,-2,5,30);},
  kr(x,c,a,T){x.rotate(-.55);T.dot(0,0,23);x.fillStyle=a;x.beginPath();x.arc(0,0,23,Math.PI,TAU);x.arc(11.5,0,11.5,0,Math.PI);x.arc(-11.5,0,11.5,0,Math.PI,true);x.fill();},
  in(x,c,a,T){x.fillRect(-28,-12,4,30);x.fillRect(24,-12,4,30);T.dot(-26,-13,3);T.dot(26,-13,3);x.fillRect(-17,-3,34,21);T.dot(0,-8,11);T.dot(-12,-5,4.5);T.dot(12,-5,4.5);x.fillRect(-.8,-27,1.6,9);x.fillRect(-31,18,62,4);x.fillStyle=a;x.beginPath();x.moveTo(-5,18);x.lineTo(-5,8);x.quadraticCurveTo(0,0,5,8);x.lineTo(5,18);x.fill();},
  pk(x,c,a,T){T.crescent(-3,0,22,9,-4,18);T.star(11,-4,8);},
  vn(x,c,a,T){x.beginPath();x.moveTo(0,-18);x.lineTo(30,10);x.quadraticCurveTo(0,20,-30,10);x.closePath();x.fill();x.strokeStyle='rgba(0,0,0,.28)';x.lineWidth=.8;for(const k of [-.6,-.2,.2,.6]){x.beginPath();x.moveTo(0,-18);x.lineTo(k*30,13.5-Math.abs(k)*4);x.stroke();}x.strokeStyle=c;x.lineWidth=1.6;x.beginPath();x.moveTo(-14,14);x.quadraticCurveTo(0,34,14,14);x.stroke();},
  th(x,c,a,T){x.fillRect(-25,19,50,5);x.fillRect(-20,13,40,6);x.beginPath();x.moveTo(-15,13);x.quadraticCurveTo(-15,-6,-4,-8);x.lineTo(4,-8);x.quadraticCurveTo(15,-6,15,13);x.fill();T.poly([[-3.5,-8],[0,-32],[3.5,-8]]);x.fillStyle=a;x.fillRect(-15,8,30,2);x.fillRect(-5,-12,10,2);},
  ph(x,c,a,T){T.dot(0,0,11);for(let i=0;i<8;i++){x.save();x.rotate(i*Math.PI/4);T.poly([[-4,-14],[0,-28],[4,-14]]);x.restore();}},
  id(x,c,a,T){for(let i=0;i<4;i++)x.fillRect(-29+i*6.5,16-i*8,58-i*13,7);x.beginPath();x.moveTo(-7,-8);x.quadraticCurveTo(-7,-20,0,-22);x.quadraticCurveTo(7,-20,7,-8);x.fill();x.fillRect(-1,-30,2,9);},
  tr(x,c,a,T){x.beginPath();x.moveTo(-6,14);x.bezierCurveTo(-30,-2,-22,-30,0,-30);x.bezierCurveTo(22,-30,30,-2,6,14);x.closePath();x.fill();x.fillStyle=a;x.beginPath();x.moveTo(-3,13);x.bezierCurveTo(-13,-2,-10,-28,0,-30);x.bezierCurveTo(10,-28,13,-2,3,13);x.closePath();x.globalAlpha=.35;x.fill();x.globalAlpha=1;x.fillStyle=c;x.fillRect(-5,20,10,8);x.strokeStyle=c;x.lineWidth=.9;x.beginPath();x.moveTo(-6,14);x.lineTo(-5,20);x.moveTo(6,14);x.lineTo(5,20);x.stroke();},
  ir(x,c,a,T){x.beginPath();x.moveTo(-12,-26);x.lineTo(12,-26);x.quadraticCurveTo(14,6,28,26);x.lineTo(-28,26);x.quadraticCurveTo(-14,6,-12,-26);x.moveTo(-9,26);x.lineTo(-9,6);x.quadraticCurveTo(-9,-8,0,-14);x.quadraticCurveTo(9,-8,9,6);x.lineTo(9,26);x.closePath();x.fill('evenodd');x.fillStyle=a;x.fillRect(-12,-22,24,2.5);},
  ar(x,c,a,T){x.beginPath();x.ellipse(-2,8,18,9,0,0,TAU);x.fill();T.poly([[12,3],[31,-9],[30,-3],[15,13]]);T.poly([[-9,0],[-2,-11],[5,0]]);T.dot(-2,-12,2.2);T.poly([[-10,16],[6,16],[10,22],[-14,22]]);x.strokeStyle=c;x.lineWidth=2.4;x.beginPath();x.arc(-22,6,7,.6,TAU-.9);x.stroke();x.strokeStyle=a;x.lineWidth=1.2;x.beginPath();x.moveTo(30,-12);x.bezierCurveTo(36,-20,22,-22,28,-30);x.stroke();},
  eg(x,c,a,T){x.fillStyle=a;T.dot(19,-19,6.5);x.fillStyle=c;T.poly([[-6,-22],[25,20],[-31,20]]);T.poly([[16,-2],[31,20],[1,20]]);x.fillStyle='rgba(0,0,0,.25)';T.poly([[-6,-22],[25,20],[4,20]]);T.poly([[16,-2],[31,20],[21,20]]);},
  ng(x,c,a,T){T.poly([[-17,-15],[17,-15],[6,6],[11,26],[-11,26],[-6,6]]);x.fillStyle=a;x.beginPath();x.ellipse(0,-15,17,5.5,0,0,TAU);x.fill();x.strokeStyle='rgba(0,0,0,.4)';x.lineWidth=1;x.beginPath();for(let i=0;i<5;i++){x.moveTo(-15+i*7.5,-11);x.lineTo(-5+i*2.5,6);x.lineTo(-11+i*7.5,-11);}x.stroke();x.fillStyle='rgba(0,0,0,.4)';x.fillRect(-7,4.5,14,2.4);},
  et(x,c,a,T){x.beginPath();x.moveTo(-17,-4);x.lineTo(17,-4);x.quadraticCurveTo(17,20,0,20);x.quadraticCurveTo(-17,20,-17,-4);x.fill();x.beginPath();x.ellipse(0,24,23,3,0,0,TAU);x.fill();x.strokeStyle=c;x.lineWidth=3;x.beginPath();x.arc(19,5,6.5,-1.2,1.4);x.stroke();x.strokeStyle=a;x.lineWidth=2;x.lineCap='round';for(const k of [-7,2,11]){x.beginPath();x.moveTo(k-2,-10);x.bezierCurveTo(k+4,-16,k-6,-20,k,-28);x.stroke();}},
  ke(x,c,a,T){x.strokeStyle='#f3efe6';x.lineWidth=2.2;x.lineCap='round';for(const s of [-1,1]){x.beginPath();x.moveTo(-26*s,26);x.lineTo(24*s,-24);x.stroke();x.fillStyle='#f3efe6';T.poly([[24*s,-24],[29*s,-31],[20*s,-27]]);T.poly([[24*s,-24],[29*s,-31],[27*s,-20]]);}x.fillStyle=c;x.beginPath();x.moveTo(0,-28);x.quadraticCurveTo(19,-8,0,28);x.quadraticCurveTo(-19,-8,0,-28);x.moveTo(0,-28);x.bezierCurveTo(20,-14,20,14,0,28);x.bezierCurveTo(-20,14,-20,-14,0,-28);x.fill();x.fillStyle='#f3efe6';x.beginPath();x.ellipse(0,0,3.6,13,0,0,TAU);x.fill();x.fillStyle=a;T.dot(0,-19,2.4);T.dot(0,19,2.4);},
  gb(x,c,a,T){x.fillRect(-8,-10,16,36);x.fillRect(-10.5,-24,21,15);T.poly([[-10,-24],[10,-24],[1.2,-38],[-1.2,-38]]);x.fillRect(-13,26,26,3.5);x.fillStyle=a;T.dot(0,-16.5,5.6);x.fillStyle=c;T.dot(0,-16.5,4);x.strokeStyle=a;x.lineWidth=1;x.beginPath();x.moveTo(0,-16.5);x.lineTo(0,-19.5);x.moveTo(0,-16.5);x.lineTo(2.4,-15.6);x.stroke();x.fillStyle='rgba(0,0,0,.3)';for(let i=0;i<4;i++)x.fillRect(-5.5+i*3,-4,1.4,26);},
  fr(x,c,a,T){x.beginPath();x.moveTo(-1.8,-32);x.lineTo(1.8,-32);x.quadraticCurveTo(4,2,20,28);x.lineTo(11,28);x.quadraticCurveTo(0,6,-11,28);x.lineTo(-20,28);x.quadraticCurveTo(-4,2,-1.8,-32);x.fill();x.fillRect(-7,-9,14,2.6);x.fillRect(-11.5,7,23,3.2);x.fillRect(-.6,-38,1.2,7);},
  de(x,c,a,T){x.fillRect(-29,-12,58,7);x.fillRect(-25,-16,50,4);x.fillRect(-7,-25,14,9);T.poly([[-4,-25],[0,-31],[4,-25]]);for(let i=0;i<6;i++)x.fillRect(-27+i*9.9,-5,4.5,25);x.fillRect(-31,20,62,4.5);},
  it(x,c,a,T){x.rotate(.1);x.fillRect(-10,-20,20,44);x.fillRect(-8,-28,16,8);x.fillStyle='rgba(0,0,0,.3)';for(let j=0;j<6;j++)for(let i=0;i<4;i++){x.beginPath();x.moveTo(-8.4+i*4.4,-13+j*7+4.6);x.lineTo(-8.4+i*4.4,-13+j*7+1.6);x.arc(-7+i*4.4,-13+j*7+1.6,1.4,Math.PI,0);x.lineTo(-5.6+i*4.4,-13+j*7+4.6);x.fill();}x.rotate(-.1);x.fillStyle=a;x.fillRect(-28,24,56,3);},
  es(x,c,a,T){x.rotate(.62);T.dot(0,13,13);T.dot(0,-2,9.5);x.fillRect(-2.4,-30,4.8,24);x.fillRect(-4,-37,8,8);x.fillStyle='rgba(0,0,0,.45)';T.dot(0,5,4);x.fillRect(-5,17,10,2.2);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=.5;for(const k of [-1.2,0,1.2]){x.beginPath();x.moveTo(k,-30);x.lineTo(k,18);x.stroke();}},
  gr(x,c,a,T){x.strokeStyle=c;x.lineWidth=2.6;for(const s of [-1,1]){x.beginPath();x.moveTo(4*s,-21);x.quadraticCurveTo(17*s,-22,11*s,-6);x.stroke();}x.beginPath();x.moveTo(-6,-27);x.lineTo(6,-27);x.lineTo(4.5,-17);x.bezierCurveTo(19,-10,16,14,4,22);x.lineTo(7,28);x.lineTo(-7,28);x.lineTo(-4,22);x.bezierCurveTo(-16,14,-19,-10,-4.5,-17);x.closePath();x.fill();x.fillStyle=a;x.globalAlpha=.55;x.fillRect(-13,-3,26,2);x.fillRect(-13,3,26,2);x.globalAlpha=1;},
  ru(x,c,a,T){x.fillRect(-5.5,-6,11,30);x.fillRect(-20,4,8,20);x.fillRect(12,4,8,20);x.fillRect(-27,24,54,4);T.onion(0,-10,8.5);x.fillRect(-.7,-34,1.4,7);x.fillStyle=a;T.onion(-16,1,6);T.onion(16,1,6);},
  us(x,c,a,T){T.poly([[-4,6],[4,6],[2.6,30],[-2.6,30]]);T.poly([[-13,-3],[13,-3],[7,7],[-7,7]]);x.fillRect(-14,-6,28,3.4);x.fillStyle=a;x.beginPath();x.moveTo(0,-34);x.bezierCurveTo(4,-24,13,-20,9,-9);x.bezierCurveTo(8,-6,-8,-6,-9,-9);x.bezierCurveTo(-12,-17,-4,-18,-4,-25);x.bezierCurveTo(-2,-23,-1,-28,0,-34);x.fill();},
  mx(x,c,a,T){x.beginPath();x.roundRect(-5.5,-28,11,54,5.5);x.fill();x.strokeStyle=c;x.lineWidth=8;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(-5,8);x.lineTo(-18,8);x.lineTo(-18,-8);x.moveTo(5,0);x.lineTo(18,0);x.lineTo(18,-17);x.stroke();x.fillStyle=a;T.dot(0,-29,3);T.dot(18,-21,2.4);x.fillStyle='rgba(0,0,0,.3)';x.beginPath();x.ellipse(0,27,24,2.6,0,0,TAU);x.fill();},
  br(x,c,a,T){x.fillStyle=a;x.beginPath();x.moveTo(-31,30);x.quadraticCurveTo(0,6,31,30);x.fill();x.fillStyle=c;T.dot(0,-24,4.2);x.fillRect(-29,-17,58,5.6);T.poly([[-6,-17],[6,-17],[8.5,19],[-8.5,19]]);},
  pe(x,c,a,T){x.beginPath();x.roundRect(-18,0,28,13,5);x.fill();x.fillRect(-16,10,4,17);x.fillRect(-9,10,3.6,16);x.fillRect(0,10,3.6,16);x.fillRect(5.5,10,4,17);x.beginPath();x.roundRect(4,-22,7.5,28,3);x.fill();x.beginPath();x.roundRect(4,-28,15,8,3.4);x.fill();T.poly([[5,-27],[6.5,-35],[9.5,-27]]);T.dot(-18.5,3,3);x.fillStyle=a;x.fillRect(-12,0,15,7.5);x.fillStyle='rgba(0,0,0,.4)';T.dot(14.5,-25,1);},
  au(x,c,a,T){const sail=(px,h)=>{x.beginPath();x.moveTo(px,18);x.quadraticCurveTo(px-3,18-h*.95,px+h*.6,18-h);x.quadraticCurveTo(px+h*.42,18-h*.35,px+h*.8,18);x.closePath();x.fill();};sail(-30,22);sail(-17,34);sail(2,25);sail(14,15);x.fillRect(-31,18,62,4);x.strokeStyle=a;x.lineWidth=1.5;x.lineCap='round';x.beginPath();for(let i=0;i<4;i++){x.moveTo(-28+i*15,28);x.quadraticCurveTo(-24+i*15,24.5,-20+i*15,28);}x.stroke();},
  africa(x,c,a,T){x.fillStyle=a;T.dot(13,-13,11);x.fillStyle=c;T.poly([[-2.5,26],[2.5,26],[3.5,-2],[-3.5,-2]]);x.strokeStyle=c;x.lineWidth=2.4;x.lineCap='round';x.beginPath();x.moveTo(0,6);x.lineTo(-14,-8);x.moveTo(0,4);x.lineTo(14,-6);x.stroke();x.beginPath();x.ellipse(0,-9,28,7,0,0,TAU);x.fill();x.beginPath();x.ellipse(-9,-15,13,5,0,0,TAU);x.fill();x.fillRect(-31,26,62,2.4);},
  asia(x,c,a,T){x.fillStyle=a;x.beginPath();x.ellipse(0,20,29,6,0,0,TAU);x.fill();const petal=(r,l,w,col)=>{x.save();x.rotate(r);x.fillStyle=col;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(-w,-l*.4,-w*.7,-l*.8,0,-l);x.bezierCurveTo(w*.7,-l*.8,w,-l*.4,0,0);x.fill();x.strokeStyle='rgba(0,0,0,.18)';x.lineWidth=.6;x.stroke();x.restore();};x.translate(0,19);for(const r of [-1.25,1.25])petal(r,27,9,c);for(const r of [-.7,.7])petal(r,33,10,c);petal(0,38,11,c);},
  europe(x,c,a,T){T.poly([[-9,28],[9,28],[5,-6],[-5,-6]]);T.dot(0,-8,6);x.fillStyle='rgba(0,0,0,.4)';x.fillRect(-2.5,18,5,10);x.fillStyle=a;x.translate(0,-8);x.rotate(.42);for(let i=0;i<4;i++){x.rotate(Math.PI/2);T.poly([[2,-1.2],[27,-1.2],[27,5.5],[6,5.5]]);x.fillRect(0,-1.2,27,1.6);}T.dot(0,0,2.4);},
  americas(x,c,a,T){x.beginPath();x.ellipse(0,-5,9.5,24,0,0,TAU);x.fill();x.fillStyle='rgba(0,0,0,.2)';for(let j=0;j<9;j++)for(let i=0;i<3;i++)T.dot(-5+i*5+(j%2?2.2:0)*.4,-24+j*5,.9);x.fillStyle=a;for(const s of [-1,1]){x.beginPath();x.moveTo(0,30);x.quadraticCurveTo(-25*s,16,-15*s,-12);x.quadraticCurveTo(-9*s,10,0,30);x.fill();}},
  oceania(x,c,a,T){x.beginPath();x.moveTo(-26,22);x.quadraticCurveTo(-2,6,24,22);x.fill();x.strokeStyle=c;x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(-4,14);x.quadraticCurveTo(-6,-6,4,-16);x.stroke();x.lineWidth=2.6;for(const [ex,ey,cx2,cy2] of [[24,-12,16,-26],[-16,-12,-8,-26],[22,-24,12,-30],[-8,-28,0,-26],[10,-2,14,-14]]){x.beginPath();x.moveTo(4,-16);x.quadraticCurveTo(cx2,cy2,ex,ey);x.stroke();}x.strokeStyle=a;x.lineWidth=1.6;x.beginPath();for(let i=0;i<4;i++){x.moveTo(-30+i*16,28);x.quadraticCurveTo(-26+i*16,24.5,-22+i*16,28);}x.stroke();},
};
function paintNation(ctx,look){
  const [ground,c,,a]=PACK_ART[look.base],cx=52,cy=look.foil?68:62;
  const T={
    poly(p){ctx.beginPath();p.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.fill();},
    dot(px,py,r){ctx.beginPath();ctx.arc(px,py,r,0,TAU);ctx.fill();},
    star(px,py,r){ctx.beginPath();for(let i=0;i<10;i++){const q=i*Math.PI/5-Math.PI/2,k=i%2?r*.42:r;ctx.lineTo(px+Math.cos(q)*k,py+Math.sin(q)*k);}ctx.closePath();ctx.fill();},
    crescent(px,py,R,dx,dy,r){ctx.save();ctx.beginPath();ctx.rect(-60,-60,120,120);ctx.arc(px+dx,py+dy,r,0,TAU,true);ctx.clip('evenodd');T.dot(px,py,R);ctx.restore();},
    onion(px,py,r){ctx.beginPath();ctx.moveTo(px,py-2.3*r);ctx.bezierCurveTo(px+.3*r,py-1.3*r,px+1.45*r,py-.8*r,px+.8*r,py+.4*r);ctx.lineTo(px-.8*r,py+.4*r);ctx.bezierCurveTo(px-1.45*r,py-.8*r,px-.3*r,py-1.3*r,px,py-2.3*r);ctx.fill();},
  };
  if(look.foil){ // on foil the picture sits in a medallion of the country's own colour
    ctx.save();ctx.shadowColor='rgba(0,0,30,.45)';ctx.shadowBlur=6;ctx.shadowOffsetY=2;const g=ctx.createRadialGradient(cx-8,cy-10,3,cx,cy,33);g.addColorStop(0,shade(ground,.14));g.addColorStop(1,shade(ground,-.22));ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,31,0,TAU);ctx.fill();ctx.restore();
    ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(cx,cy,31,0,TAU);ctx.stroke();
  }else{const glow=ctx.createRadialGradient(cx,cy,4,cx,cy,44);glow.addColorStop(0,'rgba(255,255,255,.2)');glow.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=glow;ctx.fillRect(0,14,104,100);}
  ctx.save();ctx.translate(cx,cy);const k=look.foil?.74:1.06;ctx.scale(k,k);
  if(!look.foil){ctx.shadowColor='rgba(0,0,0,.3)';ctx.shadowBlur=3;ctx.shadowOffsetY=1.5;}
  ctx.fillStyle=c;ctx.strokeStyle=c;ctx.lineJoin='round';
  NATION_ICONS[look.base](ctx,c,a,T);
  ctx.restore();
}
function paintEraIcon(ctx,era,c){
  const cx=52,cy=62;ctx.fillStyle=c;ctx.strokeStyle=c;ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
  const glow=ctx.createRadialGradient(cx,cy,4,cx,cy,40);glow.addColorStop(0,rgba(c,.3));glow.addColorStop(1,rgba(c,0));ctx.fillStyle=glow;ctx.fillRect(0,18,104,90);ctx.fillStyle=c;
  if(era==='ancient'){ // a fire on crossed logs
    ctx.beginPath();ctx.moveTo(cx,cy-30);ctx.bezierCurveTo(cx+8,cy-18,cx+20,cy-10,cx+16,cy+6);ctx.bezierCurveTo(cx+14,cy+17,cx-14,cy+17,cx-16,cy+6);ctx.bezierCurveTo(cx-19,cy-4,cx-9,cy-8,cx-8,cy-18);ctx.bezierCurveTo(cx-4,cy-14,cx-2,cy-22,cx,cy-30);ctx.fill();
    ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.moveTo(cx,cy-10);ctx.bezierCurveTo(cx+9,cy-2,cx+8,cy+12,cx,cy+12);ctx.bezierCurveTo(cx-8,cy+12,cx-7,cy+2,cx,cy-10);ctx.fill();
    ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(cx-24,cy+16);ctx.lineTo(cx+24,cy+28);ctx.moveTo(cx+24,cy+16);ctx.lineTo(cx-24,cy+28);ctx.stroke();
  }else if(era==='antiquity'){ // a temple front
    ctx.beginPath();ctx.moveTo(cx,cy-30);ctx.lineTo(cx+30,cy-12);ctx.lineTo(cx-30,cy-12);ctx.closePath();ctx.fill();
    ctx.fillRect(cx-28,cy-9,56,4);for(let i=0;i<5;i++)ctx.fillRect(cx-25+i*11.5,cy-3,5,24);
    ctx.fillRect(cx-29,cy+22,58,4);ctx.fillRect(cx-33,cy+27,66,4);
  }else if(era==='medieval'){ // a castle
    const tower=(x,w,top)=>{ctx.fillRect(x,top+5,w,cy+30-top-5);for(let i=0;i<3;i++)ctx.fillRect(x+i*(w-4)/2,top,4,6);};
    tower(cx-30,16,cy-26);tower(cx+14,16,cy-26);tower(cx-14,28,cy-8);
    ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.moveTo(cx-6,cy+30);ctx.lineTo(cx-6,cy+16);ctx.arc(cx,cy+16,6,Math.PI,0);ctx.lineTo(cx+6,cy+30);ctx.fill();
    ctx.fillRect(cx-24,cy-12,4,8);ctx.fillRect(cx+20,cy-12,4,8);
  }else if(era==='earlymodern'){ // a ship under sail
    ctx.beginPath();ctx.moveTo(cx-30,cy+12);ctx.lineTo(cx+32,cy+12);ctx.quadraticCurveTo(cx+24,cy+28,cx+10,cy+28);ctx.lineTo(cx-16,cy+28);ctx.quadraticCurveTo(cx-26,cy+26,cx-30,cy+12);ctx.fill();
    ctx.fillRect(cx-1.5,cy-32,3,44);
    ctx.beginPath();ctx.moveTo(cx+4,cy-30);ctx.quadraticCurveTo(cx+30,cy-12,cx+26,cy+7);ctx.lineTo(cx+4,cy+7);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(cx-4,cy-22);ctx.quadraticCurveTo(cx-24,cy-8,cx-22,cy+7);ctx.lineTo(cx-4,cy+7);ctx.closePath();ctx.fill();
    ctx.lineWidth=1.6;ctx.beginPath();for(let i=0;i<3;i++){ctx.moveTo(cx-36+i*24,cy+34);ctx.quadraticCurveTo(cx-30+i*24,cy+30,cx-24+i*24,cy+34);}ctx.stroke();
  }else{ // a skyline
    const b=[[cx-32,cy-2,12],[cx-18,cy-22,13],[cx-3,cy-10,11],[cx+10,cy-30,12],[cx+24,cy+2,10]];
    for(const [x,top,w] of b)ctx.fillRect(x,top,w,cy+30-top);
    ctx.fillRect(cx+15.2,cy-38,1.6,9);
    ctx.fillStyle='rgba(0,0,0,.4)';for(const [x,top,w] of b)for(let y=top+4;y<cy+26;y+=6)for(let k=0;k<2;k++)ctx.fillRect(x+2.2+k*(w-6.4),y,2,3);
  }
}
function paintJewel(ctx,name){
  const cx=52,cy=62,dark=name==='gold'?'#3a2206':'#1e0b45',rim=name==='gold'?'#ffe9a0':'#e9d2ff';
  ctx.save();ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=6;ctx.shadowOffsetY=2;
  const d=ctx.createRadialGradient(cx-8,cy-10,2,cx,cy,30);d.addColorStop(0,shade(dark,.25));d.addColorStop(1,dark);ctx.fillStyle=d;ctx.beginPath();ctx.arc(cx,cy,29,0,TAU);ctx.fill();ctx.restore();
  ctx.strokeStyle=rim;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(cx,cy,29,0,TAU);ctx.stroke();ctx.lineWidth=.4;ctx.beginPath();ctx.arc(cx,cy,25.6,0,TAU);ctx.stroke();
  if(name==='gold'){ // crown
    const g=ctx.createLinearGradient(0,cy-18,0,cy+16);g.addColorStop(0,'#fff3b8');g.addColorStop(.5,'#f5c64e');g.addColorStop(1,'#c9891a');ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(cx-19,cy+10);ctx.lineTo(cx-21,cy-10);ctx.lineTo(cx-10,cy);ctx.lineTo(cx,cy-17);ctx.lineTo(cx+10,cy);ctx.lineTo(cx+21,cy-10);ctx.lineTo(cx+19,cy+10);ctx.closePath();ctx.fill();
    ctx.fillRect(cx-19,cy+12,38,4.5);
    for(const [x,y] of [[cx-21,cy-11],[cx,cy-18],[cx+21,cy-11]]){ctx.beginPath();ctx.arc(x,y,2.6,0,TAU);ctx.fill();}
    ctx.fillStyle='#d7263d';ctx.beginPath();ctx.arc(cx,cy+3,2.6,0,TAU);ctx.fill();ctx.fillStyle='#2f7bff';for(const x of [cx-10,cx+10]){ctx.beginPath();ctx.arc(x,cy+5,1.8,0,TAU);ctx.fill();}
  }else if(name==='superRare'){ // a cut gem
    const P=[[cx-10,cy-16],[cx+10,cy-16],[cx+20,cy-5],[cx,cy+20],[cx-20,cy-5]],F=[['#ffffff','#d9b8ff',[0,1,5]],['#c79bff','#8a4df0',[1,2,5]],['#9a5cf5','#5a22c0',[2,3,5]],['#b98cff','#6a30d0',[3,4,5]],['#f1e2ff','#b98cff',[4,0,5]]],Q=[...P,[cx,cy-5]];
    for(const [a,b,idx] of F){const g=ctx.createLinearGradient(cx-20,cy-16,cx+20,cy+20);g.addColorStop(0,a);g.addColorStop(1,b);ctx.fillStyle=g;ctx.beginPath();idx.forEach((i,k)=>k?ctx.lineTo(...Q[i]):ctx.moveTo(...Q[i]));ctx.closePath();ctx.fill();}
    ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=.5;ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.stroke();
  }else{ // ten cards: a fan and the number
    for(const [a,c] of [[-.42,'#8a55e0'],[-.14,'#b888f8'],[.14,'#d9b8ff'],[.42,'#f7e8ff']]){ctx.save();ctx.translate(cx,cy+16);ctx.rotate(a);ctx.fillStyle=c;ctx.strokeStyle='#2a0d5e';ctx.lineWidth=.6;ctx.beginPath();ctx.roundRect(-7,-33,14,20,1.6);ctx.fill();ctx.stroke();ctx.restore();}
    ctx.font='750 17px Archive,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.4;ctx.strokeStyle='#1e0b45';ctx.strokeText('×10',cx,cy+10);ctx.fillStyle='#ffe9a0';ctx.fillText('×10',cx,cy+10);ctx.textAlign='left';ctx.textBaseline='alphabetic';
  }
}
const FAMOUS_REGION_EMBLEMS={
  europe:'M-7 2L-5-2-2-4-3-7 1-11 4-9 3-5 6-7 10-5 9 0 6 1 5 4 2 3 1 8-2 5-4 7-8 5Z M-8-5L-7-9-5-6-6-3Z',
  asia:'M-11-4L-7-7-2-6 1-9 7-8 11-5 8-2 7 2 4 5 2 3 4 8 2 9-2 3-4 7-8 4-11 1Z M8 3L10 0 11 2 9 5Z',
  americas:'M-10-9L-4-11 3-9 6-11 9-8 5-6 3-2-1 0 2 2 2 4-2 2-6-2-8-5Z M2 3L7 3 10 6 7 9 5 11 3 10 3 7 1 5Z',
};
function paintFamousEmblem(ctx,kind){
  const gold=kind.shelf==='gold',rim=gold?'#fff0b1':'#ebd7ff',ink=gold?'#4a2c05':'#2a0d5e';
  ctx.save();ctx.translate(52,63);
  const field=ctx.createRadialGradient(-8,-11,3,0,0,30);
  field.addColorStop(0,gold?'#9b5815':'#6938a3');field.addColorStop(1,ink);
  ctx.fillStyle=field;ctx.strokeStyle=rim;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(0,0,29,0,TAU);ctx.fill();ctx.stroke();
  ctx.lineWidth=.55;ctx.beginPath();ctx.arc(0,0,25.8,0,TAU);ctx.stroke();
  const relief=ctx.createLinearGradient(-12,-19,13,20);
  relief.addColorStop(0,'#ffffff');relief.addColorStop(.44,rim);relief.addColorStop(1,gold?'#cd8c35':'#a171e8');
  ctx.fillStyle=relief;
  ctx.beginPath();
  ctx.moveTo(-16,18);ctx.quadraticCurveTo(-14,12,-6,9);ctx.lineTo(-5,3);
  ctx.bezierCurveTo(-12,0,-13,-12,-7,-17);ctx.bezierCurveTo(-2,-22,7,-19,9,-13);
  ctx.lineTo(10,-7);ctx.lineTo(14,-3);ctx.lineTo(11,-1);ctx.lineTo(10,3);
  ctx.quadraticCurveTo(9,5,5,4);ctx.lineTo(5,10);ctx.quadraticCurveTo(14,12,17,18);
  ctx.closePath();ctx.fill();
  ctx.fillStyle=ink;ctx.beginPath();ctx.arc(7,-8,1,0,TAU);ctx.fill();
  ctx.fillStyle=rim;
  if(kind.region){
    ctx.fillStyle=ink;ctx.beginPath();ctx.arc(22,16,12.5,0,TAU);ctx.fill();ctx.stroke();
    ctx.translate(22,16);ctx.scale(.82,.82);ctx.fillStyle=rim;
    ctx.fill(new Path2D(FAMOUS_REGION_EMBLEMS[kind.region]));
  }else if(gold){
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      for(let i=0;i<5;i++){
        const angle=.55+i*.25;
        const x=22*Math.sin(angle),y=22*Math.cos(angle);
        ctx.beginPath();ctx.ellipse(x,y,1.15,3.25,angle-.6,0,TAU);ctx.fill();
      }
      ctx.restore();
    }
  }else{
    for(const x of [-19,19]){
      ctx.beginPath();ctx.moveTo(x,-9);ctx.lineTo(x+3,-5);ctx.lineTo(x,-1);ctx.lineTo(x-3,-5);ctx.closePath();ctx.fill();
    }
  }
  ctx.restore();
}
function paintFamousTitle(ctx,title,ink,back){
  const words=title.split(/\s+/),lines=[title];
  let size=8.5;
  ctx.font=`750 ${size}px Archive,sans-serif`;
  if(ctx.measureText(title).width>84&&words.length>1){
    let best=Infinity;
    for(let split=1;split<words.length;split++){
      const first=words.slice(0,split).join(' '),second=words.slice(split).join(' ');
      const width=Math.max(ctx.measureText(first).width,ctx.measureText(second).width);
      if(width<best){best=width;lines.splice(0,lines.length,first,second);}
    }
  }
  const width=Math.max(...lines.map(line=>ctx.measureText(line).width));
  if(width>84){size*=84/width;ctx.font=`750 ${size}px Archive,sans-serif`;}
  const center=back?77:106;
  if(!back){
    const w=Math.min(width,84)+10;
    ctx.fillStyle=rgba(ink,.93);ctx.strokeStyle='#ffffffbf';ctx.lineWidth=.5;
    ctx.beginPath();ctx.roundRect(52-w/2,96,w,21,4);ctx.fill();ctx.stroke();
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=back?ink:'#ffffff';
  lines.forEach((line,i)=>ctx.fillText(line,52,center+(i-(lines.length-1)/2)*10));
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
}
function paintLabel(canvas,back,flatGlobe,packKey=pack3d.packKey){
  const ctx=canvas.getContext('2d'),s=canvas.width/104,look=packLook(packKey),{name:kindName,kind,family,foil}=look;
  ctx.setTransform(s,0,0,s,0,0);
  if(foil)paintFoil(ctx,104,150,foil,back?11:7);
  else if(family==='symbol')paintPattern(ctx,104,150,kindName);
  else if(family==='nation')paintGround(ctx,104,150,PACK_ART[look.base][0],shade(PACK_ART[look.base][0],-.32));
  else if(family==='era')paintGround(ctx,104,150,ERA_ART[look.base][0],ERA_ART[look.base][1]);
  else paintSpace(ctx,104,150,back?11:7,kind.sky??kindName);
  const edge=foil?rgba(FOILS[foil][1],.62):'rgba(4,5,24,.4)',line=foil?'rgba(255,255,255,.9)':'rgba(225,232,255,.7)';
  for(const y of [0,137]){ctx.fillStyle=edge;ctx.fillRect(0,y,104,13);}
  ctx.fillStyle=line;ctx.fillRect(0,13,104,.35);ctx.fillRect(0,136.65,104,.35);
  ctx.textBaseline='alphabetic';
  if(foil){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=.9;ctx.strokeRect(4.5,17.5,95,115);ctx.strokeStyle=rgba(FOILS[foil][1],.5);ctx.lineWidth=.35;ctx.strokeRect(6.3,19.3,91.4,111.4);}
  if(back){
    ctx.strokeStyle=line;ctx.lineWidth=.35;if(!foil)ctx.strokeRect(8,24,88,104);
    if(kind.famous)paintFamousTitle(ctx,tr(kind.name),FOILS[foil][1],true);
    else{ctx.fillStyle=foil?FOILS[foil][1]:'#ffffff';ctx.font='750 7px Archive,sans-serif';spacedText(ctx,tr(kind.name),52,78,2);}
    return;
  }
  if(family==='symbol')paintSymbol(ctx,kindName);
  else if(family==='nation')paintNation(ctx,look);
  else if(family==='era')paintEraIcon(ctx,look.base,ERA_ART[look.base][2]);
  else if(family==='jewel')paintJewel(ctx,kindName);
  else if(family==='famous')paintFamousEmblem(ctx,kind);
  else{let g=ctx.createRadialGradient(52,64.6,22,52,64.6,32);g.addColorStop(0,'rgba(120,190,255,.6)');g.addColorStop(1,'rgba(120,190,255,0)');ctx.fillStyle=g;ctx.fillRect(0,20,104,100);
    if(foil){ctx.fillStyle='#0a1638';ctx.beginPath();ctx.arc(52,64.6,26.5,0,TAU);ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=1.2;ctx.stroke();}}
  if(flatGlobe&&family==='globe'){ctx.save();ctx.setTransform(1,0,0,1,0,0);drawGlobe2D(ctx,52*s,64.6*s,23.9*s,kind.lon===null?1.9:kind.lon*Math.PI/180);ctx.restore();}
  // name plate
  const title=tr(kind.name),count=tr(packCards(packKey)+'张');
  if(kind.famous)paintFamousTitle(ctx,title,FOILS[foil][1],false);
  else{
    const n=[...title].length;let size=n<=3?12:n===4?10.5:n===5?9:7.6,sp=n<=3?1.4:.5;
    ctx.font=`750 ${size}px Archive,sans-serif`;let tw=ctx.measureText(title).width+(n-1)*sp;
    while(tw>86&&size>5){size*=.92;sp=0;ctx.font=`750 ${size}px Archive,sans-serif`;tw=ctx.measureText(title).width;} // longer names in other languages
    ctx.fillStyle=foil?rgba(FOILS[foil][1],.86):'rgba(6,6,26,.5)';ctx.beginPath();ctx.roundRect(52-tw/2-5,100,tw+10,15,3);ctx.fill();
    if(foil){ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=.4;ctx.stroke();}
    ctx.fillStyle='#ffffff';ctx.textAlign='left';{let x=52-tw/2;for(const ch of title){ctx.fillText(ch,x,107.5+size*.36);x+=ctx.measureText(ch).width+sp;}}
  }
  // how many cards
  ctx.font='750 7px Archive,sans-serif';const cw=ctx.measureText(count).width+6;
  ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(98-cw,17,cw,10.5,2.4);ctx.fill();
  ctx.fillStyle=foil?FOILS[foil][1]:'#1a1830';ctx.fillText(count,101-cw,25);
  paintTierRow(ctx,52,123.5,packTiers(packKey),kind.famous?1.65:1);
}
const PACK_VS=`
attribute vec3 aP;
uniform mat3 uM;uniform float uTear,uPass,uFly,uAspect,uKappa,uScale;
varying vec2 vUV;varying float vSide,vTheta;
const float HH=1.4423;const float V0=.118;
float pillow(vec2 uv){float x=abs(uv.x*2.-1.);float fu=pow(max(1.-x*x*x,0.),.7);float gv=smoothstep(.085,.22,uv.y)*smoothstep(.915,.78,uv.y);return .17*fu*gv+.004;}
void main(){
  vec2 uv=aP.xy;
  vec3 p=vec3(uv.x*2.-1.,(1.-2.*uv.y)*HH,aP.z*pillow(uv));
  float th=0.;
  if(uPass>.5){
    float px=uTear*2.-1.,yl=(1.-2.*V0)*HH,d=max(0.,px-p.x),k=max(uKappa,.001),h=p.y-yl;
    th=k*d;
    if(d>0.){p.xy=vec2(px,yl)+vec2(-sin(th)/k,(1.-cos(th))/k)+h*vec2(sin(th),cos(th));p.z+=d*.24;}
    p.xy+=uFly*vec2(1.5,2.4);p.z+=uFly*.9;
  }
  vTheta=th;vUV=uv;vSide=aP.z;
  vec3 q=uM*(p*uScale);
  float w=9.-q.z;
  gl_Position=vec4(q.x*4.333/uAspect,q.y*4.333,-q.z*.3,w);
}`;
const PACK_FS=`
precision highp float;
uniform sampler2D uTex,uTexB,uTexE;uniform mat3 uM;uniform float uTear,uPass,uTime,uAlpha,uSpin;uniform vec3 uGlow;
varying vec2 vUV;varying float vSide,vTheta;
const float HH=1.4423;const float V0=.118;
float tri(float x){return abs(fract(x)-.5)*2.;}
float pillow(vec2 uv){float x=abs(uv.x*2.-1.);float fu=pow(max(1.-x*x*x,0.),.7);float gv=smoothstep(.085,.22,uv.y)*smoothstep(.915,.78,uv.y);return .17*fu*gv+.004;}
vec2 globe(vec2 uv){return (vec2(uv.x*2.-1.,(1.-2.*uv.y)*HH)-vec2(0.,.2))/.46;}
float height(vec2 uv,float side){
  float h=pillow(uv);
  float seal=1.-smoothstep(.083,.092,uv.y)*smoothstep(.917,.908,uv.y);
  h+=seal*.0055*sin(uv.x*276.46);
  float dS=min(abs(uv.y-.09),abs(uv.y-.91));
  h+=(1.-seal)*.0024*sin(uv.x*58.+sin(uv.y*9.)*1.6)*exp(-dS*11.);
  h+=.0035*sin(uv.x*7.+uv.y*5.+sin(uv.y*11.)*2.);
  if(side>0.&&uSpin>-1500.){float r2=dot(globe(uv),globe(uv));if(r2<1.)h+=.21*sqrt(1.-r2);}
  return h;
}
void main(){
  vec2 uv=vUV;
  float zz=.011*tri(uv.x*26.);
  if(uv.y<zz||uv.y>1.-zz)discard;
  float jag=V0+.008*(tri(uv.x*23.7)-.5)+.005*(tri(uv.x*61.3+.3)-.5);
  bool strip=uv.y<jag;
  if(uPass<.5){if(strip&&uv.x<uTear)discard;}else{if(!strip||uv.x>uTear)discard;}
  float e=.0022;
  float hx=(height(uv+vec2(e,0.),vSide)-height(uv-vec2(e,0.),vSide))/(4.*e);
  float hy=-(height(uv+vec2(0.,e),vSide)-height(uv-vec2(0.,e),vSide))/(4.*e*HH);
  vec3 N=normalize(vec3(-hx,-hy,1.));
  if(uPass>.5){float c=cos(vTheta),s=sin(vTheta);N.xy=vec2(N.x*c+N.y*s,-N.x*s+N.y*c);}
  if(vSide<0.)N=-N;
  vec3 Nw=normalize(uM*N);
  bool inner=Nw.z<0.;
  if(inner)Nw=-Nw;
  vec3 alb=vSide>0.?texture2D(uTex,uv).rgb:texture2D(uTexB,vec2(1.-uv.x,uv.y)).rgb;
  vec3 L1=normalize(vec3(-.5,.75,.8)),L2=normalize(vec3(.75,.15,.5)),V=vec3(0.,0.,1.);
  float diff=.5+.5*max(dot(Nw,L1),0.)+.12*max(dot(Nw,L2),0.);
  float sp=pow(max(dot(Nw,normalize(L1+V)),0.),70.)*1.1+pow(max(dot(Nw,normalize(L2+V)),0.),22.)*.22;
  vec3 R=reflect(-V,Nw);
  float env=pow(.5+.5*sin(R.y*7.+R.x*3.5+1.2),7.)*.27+pow(.5+.5*sin(R.x*5.-R.y*2.+3.),10.)*.12;
  float fres=pow(1.-Nw.z,3.);
  vec3 col=alb*diff+(sp+env)*vec3(1.,.97,.92)+fres*vec3(.62,.68,1.)*.38;
  if(vSide>0.){
    vec2 e=globe(uv);float r=length(e);
    if(r<1.&&uSpin>-500.){
      vec3 n=vec3(e,sqrt(1.-r*r));
      vec3 t=vec3(n.x*.917-n.y*.399,n.x*.399+n.y*.917,n.z);
      float a=uSpin<-9.?uTime*.2+1.9:uSpin+.32*sin(uTime*.35);
      vec3 q=vec3(t.x*cos(a)+t.z*sin(a),t.y,-t.x*sin(a)+t.z*cos(a));
      vec3 tex=texture2D(uTexE,vec2(atan(q.x,q.z)/6.2832+.5,.5-asin(clamp(q.y,-1.,1.))/3.1416)).rgb;
      vec3 Ns=normalize(uM*n);if(Ns.z<0.)Ns=-Ns;
      float day=smoothstep(-.3,.55,dot(Ns,L1));
      float sea=step(tex.r*1.45,tex.b)*step(tex.g,tex.b);
      vec3 ec=tex*(.26+.9*day)+sea*pow(max(dot(Ns,normalize(L1+V)),0.),34.)*.7+pow(max(dot(Ns,normalize(L1+V)),0.),120.)*.5;
      ec=mix(ec,vec3(.5,.76,1.),pow(1.-Ns.z,2.3)*.8);
      col=mix(col,ec,smoothstep(1.,.965,r));
    }
  }
  if(inner)col=vec3(.74,.76,.9)*(.3+.45*diff)+uGlow*.75+sp*.3;
  float edge=smoothstep(.0055,.0,abs(uv.y-jag))*step(uv.x,uTear+.004);
  col=mix(col,vec3(.96,.95,1.),edge*.85);
  gl_FragColor=vec4(col*uAlpha,uAlpha);
}`;
// Bounded rendering caches and mobile GPU budget; no changes to card or reward generation.
const mobileRender=matchMedia('(pointer:coarse)').matches||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const limitedRender=mobileRender&&(olderEngine||(navigator.deviceMemory>0&&navigator.deviceMemory<=4));
const renderDpr=()=>Math.min(devicePixelRatio||1,mobileRender?1.25:2,Math.sqrt((mobileRender?1100000:3500000)/Math.max(1,innerWidth*innerHeight)));
function cachePut(map,key,value,limit,dispose){if(map.has(key))map.delete(key);map.set(key,value);while(map.size>limit){const k=map.keys().next().value;const old=map.get(k);map.delete(k);if(dispose)dispose(old);}return value;}
function cacheGet(map,key){if(!map.has(key))return undefined;const v=map.get(key);map.delete(key);map.set(key,v);return v;}
const pack3d={packKey:'base:1',ok:false,gl:null,face:0,spin:1,fly:0,flyStart:0,glow:[.5,.55,.8],last:0,raf:0,count:0};
function initPack3d(){
  const canvas=byId('pack3d');
  try{
    const gl=canvas.getContext('webgl',{failIfMajorPerformanceCaveat:true,alpha:true,antialias:true,premultipliedAlpha:true});
    if(!gl)return false;
    const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;};
    const prog=gl.createProgram();
    gl.attachShader(prog,compile(gl.VERTEX_SHADER,PACK_VS));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,PACK_FS));
    gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const NU=44,NV=72,verts=[];
    for(const side of [1,-1])for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){
      const u0=i/NU,u1=(i+1)/NU,v0=j/NV,v1=(j+1)/NV;
      verts.push(u0,v0,side,u1,v0,side,u1,v1,side,u0,v0,side,u1,v1,side,u0,v1,side);
    }
    pack3d.count=verts.length/3;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    pack3d.u={};
    for(const name of ['uM','uTear','uPass','uFly','uAspect','uKappa','uScale','uTime','uAlpha','uGlow','uTex','uTexB','uTexE','uSpin'])pack3d.u[name]=gl.getUniformLocation(prog,name);
    pack3d.tex=[gl.createTexture(),gl.createTexture(),gl.createTexture()];
    gl.uniform1i(pack3d.u.uTex,0);gl.uniform1i(pack3d.u.uTexB,1);gl.uniform1i(pack3d.u.uTexE,2);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,pack3d.tex[2]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paintEarth());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
    pack3d.gl=gl;pack3d.canvas=canvas;pack3d.ok=true;
    paintPackTextures();
    if(!canvas._recoverBound){canvas._recoverBound=true;canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pack3d.ok=false;showPackFallback();});canvas.addEventListener('webglcontextrestored',()=>{if(initPack3d()){hidePackFallback();wakePack();}});}
    return true;
  }catch(error){pack3d.ok=false;return false;}
}
// Painted pack labels (front, back), kept for the packs the player owns so a swap never has to paint mid-animation.
const packLabels=new Map();
function packLabelPair(key){
  let pair=cacheGet(packLabels,key);
  if(!pair){pair=[false,true].map(back=>{const c=document.createElement('canvas');c.width=c.height=limitedRender?512:1024;paintLabelSquare(c,back,key);return c;});cachePut(packLabels,key,pair,mobileRender?4:6);}
  return pair;
}
let labelWarmTimer=0;
function warmPackLabels(keys){
  clearTimeout(labelWarmTimer);
  if(limitedRender||document.hidden)return;
  const warm=[pack3d.packKey,...keys.filter(k=>k!==pack3d.packKey)].slice(0,4);
  const next=()=>{
    if(document.hidden||screen!=='home')return;
    if(opening||grip||swapping||chestBusy||dialog.open||performance.now()<miniInputUntil){labelWarmTimer=setTimeout(next,300);return;}
    const key=warm.find(k=>!packLabels.has(k));
    if(key){packLabelPair(key);labelWarmTimer=setTimeout(next,220);return;}
  };
  labelWarmTimer=setTimeout(next,1000);
}
function uploadPackTexture(gl,tex,source){
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
}
function paintPackTextures(){
  if(!pack3d.ok){if(pack3d.fallback)showPackFallback();return;}
  const gl=pack3d.gl,pair=packLabelPair(pack3d.packKey);
  [false,true].forEach((back,i)=>{
    const c=pair[i];
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,pack3d.tex[i]);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  });
}
function paintLabelSquare(square,back,key=pack3d.packKey){
  const label=document.createElement('canvas');label.width=Math.round(square.width*.8125);label.height=Math.round(square.width*1.171875);
  paintLabel(label,back,false,key);
  square.getContext('2d').drawImage(label,0,0,square.width,square.height);
}
function showPackFallback(){const c=byId('pack3d');if(!pack3d.fallback){const img=document.createElement('img');img.className='pack-fallback';img.alt='';c.insertAdjacentElement('afterend',img);pack3d.fallback=img;}pack3d.canvas=c;pack3d.fallback.src=packThumb(pack3d.packKey);pack3d.fallback.hidden=false;c.style.visibility='hidden';}
function hidePackFallback(){if(pack3d.fallback){pack3d.fallback.remove();pack3d.fallback=null;}byId('pack3d').style.visibility='';}
function sizePack3d(){
  if(!pack3d.ok)return;
  const c=pack3d.canvas,dpr=renderDpr();
  const w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);
  if(w&&h&&(c.width!==w||c.height!==h)){c.width=w;c.height=h;}
}
function drawPack3d(now){
  const gl=pack3d.gl,u=pack3d.u,c=pack3d.canvas;
  sizePack3d();
  if(!c.width||!c.height)return;
  const t=now/1000,dt=Math.min(.05,Math.max(0,(now-pack3d.last)/1000));pack3d.last=now;
  const still=motion.matches;
  const target=grip||progress>0||opening?1:0;
  pack3d.face+=(target-pack3d.face)*(still?1:1-Math.exp(-dt*11));
  pack3d.spin*=still?0:Math.exp(-dt*3.4);
  if(pack3d.spin<.001)pack3d.spin=0;
  const loose=1-pack3d.face;
  const yaw=(still?0:.44*Math.sin(t*.85))*loose-6.2*pack3d.spin*pack3d.spin;
  const pitch=(still?0:.09*Math.sin(t*.6+1)-.05)*loose,roll=-.07*loose;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  // M = Ry * Rx * Rz, column-major
  const m=[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz, -cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz, sy*cx,-sx,cy*cx];
  pack3d.fly=pack3d.flyStart?Math.min(1,Math.pow((now-pack3d.flyStart)/430,1.4)):0;
  gl.viewport(0,0,c.width,c.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM,false,m);
  gl.uniform1f(u.uAspect,c.width/c.height);gl.uniform1f(u.uTear,progress);gl.uniform1f(u.uKappa,.55+1.25*progress);
  gl.uniform1f(u.uScale,1-.45*pack3d.spin);gl.uniform1f(u.uTime,t);
  gl.uniform1f(u.uSpin,packSpin(pack3d.packKey));
  const shine=Math.min(1,progress*3);
  gl.uniform3f(u.uGlow,pack3d.glow[0]*shine,pack3d.glow[1]*shine,pack3d.glow[2]*shine);
  gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);
  gl.drawArrays(gl.TRIANGLES,0,pack3d.count);
  if(progress>0&&pack3d.fly<1){
    gl.uniform1f(u.uPass,1);gl.uniform1f(u.uFly,pack3d.fly);gl.uniform1f(u.uAlpha,1-pack3d.fly);
    gl.drawArrays(gl.TRIANGLES,0,pack3d.count);
  }
}
/* light and motes pouring out of the torn mouth, drawn behind the pack */
const MOUTH_COLORS=[['#c9d3e6','#e6ecf6','#a9b7d0'],['#2f7bff','#6fb0ff','#9ccbff'],['#8b4dff','#b98cff','#ff6fd0'],['#ff9f0a','#ffc93c','#ff7a1a'],['#ff3d7f','#ff9f0a','#ffd60a','#22d39a','#2f9bff','#a855f7']];
let motes=[],moteLast=0,moteBurst=0;
function drawMouthLight(now){
  const c=byId('ribbons'),ctx=c.getContext('2d'),dpr=Math.min(window.devicePixelRatio||1,2);
  const w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,c.clientWidth,c.clientHeight);
  const dt=Math.min(.05,Math.max(0,(now-moteLast)/1000));moteLast=now;
  if(motion.matches||(progress<=0&&!motes.length))return;
  const box=c.getBoundingClientRect(),pr=pouch.getBoundingClientRect();
  const colors=MOUTH_COLORS[glowTier()],burst=pack3d.flyStart?Math.min(1,(now-pack3d.flyStart)/420):0,eb=1-Math.pow(1-burst,3);
  const x0=pr.x-box.x+pr.width*.04,x1=pr.x-box.x+pr.width*Math.max(.1,progress*.97),y=pr.y-box.y+pr.height*.135;
  if(progress>0){
    const shine=Math.min(1,progress*3)*(1-burst*.5),rays=11,span=x1-x0;
    for(let i=0;i<rays;i++){
      const f=(i+.5)/rays,bx=x0+span*f,color=colors[i%colors.length];
      const angle=-Math.PI/2+(f-.5)*(.55+eb*1.5)+Math.sin(now*.0014+i*2.1)*.07;
      const length=pr.height*(.3+.55*progress)*(1+.25*Math.sin(now*.003+i*1.7))+eb*innerHeight*.9;
      const dx=Math.cos(angle),dy=Math.sin(angle),near=span/rays*.6,far=near+length*(.07+eb*.05);
      const g=ctx.createLinearGradient(bx,y,bx+dx*length,y+dy*length);
      g.addColorStop(0,rgba(color,.62*shine));g.addColorStop(.35,rgba(color,.3*shine));g.addColorStop(1,rgba(color,0));
      ctx.fillStyle=g;ctx.beginPath();
      ctx.moveTo(bx+dy*near,y-dx*near);ctx.lineTo(bx+dx*length+dy*far,y+dy*length-dx*far);ctx.lineTo(bx+dx*length-dy*far,y+dy*length+dx*far);ctx.lineTo(bx-dy*near,y+dx*near);
      ctx.closePath();ctx.fill();
    }
    const cxm=(x0+x1)/2,glow=ctx.createRadialGradient(cxm,y,0,cxm,y,span*.7+20);
    glow.addColorStop(0,`rgba(255,255,255,${.9*shine})`);glow.addColorStop(.3,rgba(colors[0],.5*shine));glow.addColorStop(1,rgba(colors[0],0));
    ctx.fillStyle=glow;ctx.fillRect(x0-60,y-70,span+120,110);
    let spawn=dt*(30+90*progress)*(grip||opening?1:.4);
    if(pack3d.flyStart&&moteBurst!==pack3d.flyStart){moteBurst=pack3d.flyStart;spawn+=110;}
    for(let n=Math.floor(spawn)+(Math.random()<spawn%1?1:0);n>0;n--){
      const fast=!!pack3d.flyStart,a=-Math.PI/2+(Math.random()-.5)*(fast?2.2:1),v=(fast?260:70)+Math.random()*(fast?620:170);
      motes.push({x:x0+Math.random()*span,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,age:0,life:.5+Math.random()*.9,size:1.2+Math.random()*3.4,color:colors[Math.floor(Math.random()*colors.length)],star:Math.random()<.22});
    }
  }
  motes=motes.filter(m=>(m.age+=dt)<m.life);if(motes.length>(mobileRender?110:230))motes.splice(0,motes.length-(mobileRender?110:230));
  for(const m of motes){
    m.vx*=Math.exp(-1.6*dt);m.vy=m.vy*Math.exp(-1.6*dt)+60*dt;m.x+=m.vx*dt;m.y+=m.vy*dt;
    const t=m.age/m.life,alpha=t<.15?t/.15:1-(t-.15)/.85,r=m.size*(1.2-.5*t);
    ctx.globalAlpha=alpha;ctx.fillStyle=m.color;ctx.beginPath();
    if(m.star){const k=r*2.4;ctx.moveTo(m.x,m.y-k);ctx.quadraticCurveTo(m.x,m.y,m.x+k,m.y);ctx.quadraticCurveTo(m.x,m.y,m.x,m.y+k);ctx.quadraticCurveTo(m.x,m.y,m.x-k,m.y);ctx.quadraticCurveTo(m.x,m.y,m.x,m.y-k);}
    else ctx.arc(m.x,m.y,r,0,TAU);
    ctx.fill();
  }
  ctx.globalAlpha=1;
}
function packFrame(now){
  pack3d.raf=0;
  if(screen!=='home'||document.hidden)return;
  // while nobody touches the pack it only sways, so it is drawn at 30 frames a second to keep the phone cool
  const idle=progress<=0&&!grip&&!motes.length&&!stage.classList.contains('opening')&&!stage.classList.contains('swapping');
  if(!idle||!pack3d.active)pack3d.active=now;
  if(idle&&!pack3d.ok&&!pack3d.mouthDirty)return;
  if(idle&&now-(pack3d.drawn??0)<(limitedRender?72:40)){pack3d.raf=requestAnimationFrame(packFrame);return;}
  pack3d.drawn=now;
  if(pack3d.ok&&!stage.classList.contains('swapping'))drawPack3d(now);
  if(progress>0||motes.length||pack3d.mouthDirty){drawMouthLight(now);pack3d.mouthDirty=progress>0||motes.length>0;}
  if(pack3d.ok&&!motion.matches||progress>0||motes.length||pack3d.face>.01&&pack3d.face<.99)pack3d.raf=requestAnimationFrame(packFrame);
}
function wakePack(){pack3d.active=performance.now();stage?.classList.remove('resting');if(!pack3d.raf)pack3d.raf=requestAnimationFrame(packFrame);}

// Flat pictures of a pack's front, for the tray and the market shelf.
const packThumbs=new Map();
function packThumb(key){
  if(!packThumbs.has(key)){const c=document.createElement('canvas');c.width=312;c.height=450;paintLabel(c,false,true,key);cachePut(packThumbs,key,c.toDataURL(),mobileRender?18:36);}
  return packThumbs.get(key);
}

/* Small packs (tray, market) use the same foil shader: one hidden WebGL canvas draws each of them in turn. */
const miniPack={ok:false,items:new Set(),tex:new Map(),raf:0,W:300,H:400};
function initMiniPack(){
  if(miniPack.tried)return miniPack.ok;miniPack.tried=true;
  if(limitedRender)return false;
  try{
    const canvas=miniPack.canvas||document.createElement('canvas');canvas.width=miniPack.W;canvas.height=miniPack.H;
    const gl=canvas.getContext('webgl',{failIfMajorPerformanceCaveat:true,alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
    if(!gl)return false;
    const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;};
    const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,PACK_VS));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,PACK_FS));
    gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const NU=30,NV=48,verts=[];
    for(const side of [1,-1])for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const u0=i/NU,u1=(i+1)/NU,v0=j/NV,v1=(j+1)/NV;verts.push(u0,v0,side,u1,v0,side,u1,v1,side,u0,v0,side,u1,v1,side,u0,v1,side);}
    miniPack.count=verts.length/3;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    miniPack.u={};for(const name of ['uM','uTear','uPass','uFly','uAspect','uKappa','uScale','uTime','uAlpha','uGlow','uTex','uTexB','uTexE','uSpin'])miniPack.u[name]=gl.getUniformLocation(prog,name);
    gl.uniform1i(miniPack.u.uTex,0);gl.uniform1i(miniPack.u.uTexB,1);gl.uniform1i(miniPack.u.uTexE,2);
    const earth=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,earth);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paintEarth());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
    Object.assign(miniPack,{ok:true,gl,canvas});
    if(!canvas._recoverBound){canvas._recoverBound=true;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();miniPack.ok=false;miniPack.tex.clear();});
    canvas.addEventListener('webglcontextrestored',()=>{miniPack.tried=false;miniPack.ok=false;miniPack.tex.clear();if(initMiniPack()){for(const item of miniPack.items)if(item.fallback||!item.drawnAt)item.drawnAt=0;kickMini();}});}
    return true;
  }catch(error){miniPack.ok=false;return false;}
}
function miniTextures(key){
  if(miniPack.tex.has(key))return cacheGet(miniPack.tex,key);
  const gl=miniPack.gl,pair=[false,true].map(back=>{
    const c=document.createElement('canvas');c.width=c.height=512;paintLabelSquare(c,back,key);
    const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;});
  cachePut(miniPack.tex,key,pair,mobileRender?8:16,old=>old.forEach(t=>gl.deleteTexture(t)));return pair;
}
function drawMini(item,now){
  const gl=miniPack.gl,u=miniPack.u,t=now/1000,ph=item.phase,still=motion.matches;
  const [front,back]=miniTextures(item.key);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back);
  const lift=item.canvas.matches?.(':hover')?1:0;
  const yaw=still?0:.38*Math.sin(t*.8+ph),pitch=still?0:.08*Math.sin(t*.55+ph*1.7)-.05,roll=item.roll;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  gl.viewport(0,0,miniPack.W,miniPack.H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM,false,[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz,-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz,sy*cx,-sx,cy*cx]);
  gl.uniform1f(u.uAspect,miniPack.W/miniPack.H);gl.uniform1f(u.uTear,0);gl.uniform1f(u.uKappa,.55);gl.uniform1f(u.uScale,1.32+lift*.05);gl.uniform1f(u.uTime,t+ph*3);
  gl.uniform3f(u.uGlow,0,0,0);gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);
  gl.uniform1f(u.uSpin,packSpin(item.key));
  gl.drawArrays(gl.TRIANGLES,0,miniPack.count);
  const c=item.canvas,ctx=item.ctx;
  if(c.width!==Math.round(c.clientWidth*2)){c.width=Math.round(c.clientWidth*2);c.height=Math.round(c.clientHeight*2);}
  ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(miniPack.canvas,0,0,c.width,c.height);
  // keep the finished picture, so the tray can be rebuilt without reading the GPU again
  const keep=document.createElement('canvas');keep.width=c.width;keep.height=c.height;keep.getContext('2d').drawImage(c,0,0);cachePut(miniCache,item.key+'|'+item.phase+'|'+c.width,keep,mobileRender?24:48);
}
// Small packs are rendered once each (a 3D render copied off the GPU every frame was what made phones hot);
// their gentle sway is a CSS animation on the finished picture. A pack is redrawn only when it first shows or changes size.
const miniSeen=new WeakMap(),miniWatch='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries)miniSeen.set(e.target,e.isIntersecting);kickMini();}):null;
const miniCache=new Map();
// Let touch/click processing run before optional thumbnail work. This is independent of the chest lock.
let miniInputUntil=0,miniInputTimer=0;
for(const event of ['touchstart','touchend','pointerdown','pointerup'])document.addEventListener(event,()=>{miniInputUntil=performance.now()+160;},{capture:true,passive:true});
function kickMini(){if(!miniPack.raf&&miniPack.items.size&&!document.hidden)miniPack.raf=requestAnimationFrame(miniLoop);}
function miniLoop(now){
  miniPack.raf=0;let left=false,rendered=0,more=false;
  for(const item of [...miniPack.items]){
    if(!item.canvas.isConnected){miniPack.items.delete(item);miniWatch?.unobserve(item.canvas);continue;}
    const c=item.canvas;
    // Hidden views are not measured, painted, or used to invalidate a previously drawn canvas.
    if(c.closest('[hidden]'))continue;
    if(miniSeen.get(c)===false){left=true;continue;}
    const w=Math.round(c.clientWidth*2);
    if(item.drawnAt===w&&w)continue;
    if(c.offsetParent===null||!w){left=true;continue;}
    if(performance.now()<miniInputUntil){clearTimeout(miniInputTimer);miniInputTimer=setTimeout(kickMini,Math.ceil(miniInputUntil-performance.now())+1);continue;}
    const kept=cacheGet(miniCache,item.key+'|'+item.phase+'|'+w);
    if(kept){if(c.width!==w){c.width=w;c.height=Math.round(c.clientHeight*2);}item.ctx.clearRect(0,0,c.width,c.height);item.ctx.drawImage(kept,0,0);item.fallback=false;}
    else if(rendered>=(mobileRender?1:2)){more=true;continue;}
    else{
      rendered++;if(!miniPack.tried)initMiniPack();
      if(miniPack.ok&&!miniPack.gl.isContextLost()){drawMini(item,(item.phase*1.3+.6)*1000);item.fallback=false;}
      else{const img=new Image(),key=item.key,h=Math.round(c.clientHeight*2);item.fallback=true;img.onload=()=>{if(c.isConnected&&item.key===key&&key===c.dataset.mini&&item.fallback){if(c.width!==w){c.width=w;c.height=h;}item.ctx.clearRect(0,0,c.width,c.height);item.ctx.drawImage(img,c.width*.10,c.height*.05,c.width*.8,c.height*.9);}};img.src=packThumb(key);}
    }
    item.drawnAt=w;
  }
  if(more)kickMini();
  if(left&&!miniWatch&&!document.hidden){clearTimeout(miniPack.retry);miniPack.retry=setTimeout(kickMini,400);} // IntersectionObserver wakes visible items
}
document.addEventListener('visibilitychange',kickMini);
addEventListener('resize',kickMini);
function unmountMiniPack(canvas){
  if(!canvas)return;
  for(const item of miniPack.items)if(item.canvas===canvas){miniPack.items.delete(item);miniWatch?.unobserve(canvas);break;}
}
function mountMiniPack(canvas,key,phase=0,roll=0){
  miniPack.items.add({canvas,ctx:canvas.getContext('2d'),key,phase,roll});miniWatch?.observe(canvas);
  canvas.classList.add('mini-sway');canvas.style.setProperty('--ph',(-phase*1.7%5).toFixed(2)+'s');
  if(!miniPack.raf)miniPack.raf=requestAnimationFrame(miniLoop);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&miniPack.items.size&&!miniPack.raf)miniPack.raf=requestAnimationFrame(miniLoop);});

/* Pack swap: both packs stay real 3D the whole way. Each flies on its own full-screen layer with the same shader,
   starting from exactly the pose it had and ending on exactly the pose it will have, so the hand-off is invisible. */
const swap3d={layers:null,busy:false};
function swapLayer(forChest=false){
  const canvas=document.createElement('canvas');canvas.className='swap-layer';canvas.hidden=true;document.body.appendChild(canvas);
  const gl=canvas.getContext('webgl',{failIfMajorPerformanceCaveat:true,alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl){canvas.remove();return null;}
  try{
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;};
  const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,PACK_VS));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,PACK_FS));
  gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const NU=44,NV=72,verts=[];
  for(const side of [1,-1])for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const u0=i/NU,u1=(i+1)/NU,v0=j/NV,v1=(j+1)/NV;verts.push(u0,v0,side,u1,v0,side,u1,v1,side,u0,v0,side,u1,v1,side,u0,v1,side);}
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const u={};for(const name of ['uM','uTear','uPass','uFly','uAspect','uKappa','uScale','uTime','uAlpha','uGlow','uTex','uTexB','uTexE','uSpin'])u[name]=gl.getUniformLocation(prog,name);
  gl.uniform1i(u.uTex,0);gl.uniform1i(u.uTexB,1);gl.uniform1i(u.uTexE,2);
  const tex=[gl.createTexture(),gl.createTexture()],earth=gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,earth);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paintEarth());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(forChest){cancelChestFlights();canvas.remove();chestFx.layer=null;}else{const old=swap3d.layers;if(!Array.isArray(old)||!old.some(L=>L.canvas===canvas))return;swap3d.finish?.();swap3d.layers=null;for(const L of old)L.canvas.remove();}});
  return {canvas,gl,u,tex,key:null};
  }catch(error){canvas.remove();gl.getExtension('WEBGL_lose_context')?.loseContext();throw error;}
}
function initSwap3d(){
  if(swap3d.layers===null){let a=null,b=null;try{a=swapLayer();b=a&&swapLayer();swap3d.layers=a&&b?[a,b]:false;}catch(e){swap3d.layers=false;}if(!swap3d.layers){a?.canvas.remove();b?.canvas.remove();}}
  return swap3d.layers||null;
}
function swapLayerKey(layer,key){
  if(layer.key===key)return;
  const gl=layer.gl,pair=packLabelPair(key);
  pair.forEach((c,i)=>{gl.activeTexture(gl.TEXTURE0+i);uploadPackTexture(gl,layer.tex[i],c);});
  layer.key=key;
}
// Poses, matching drawPack3d (big) and drawMini (tray) exactly.
const bigPose=t=>({yaw:.44*Math.sin(t*.85),pitch:.09*Math.sin(t*.6+1)-.05,roll:-.07,scale:1,time:t});
const miniPose=(t,mini,lift)=>({yaw:.38*Math.sin(t*.8+mini.phase),pitch:.08*Math.sin(t*.55+mini.phase*1.7)-.05,roll:mini.roll,scale:1.32+lift*.05,time:t+mini.phase*3});
function drawSwapLayer(layer,rect,aspect,pose,key){
  const {gl,u,canvas}=layer,dpr=canvas.width/innerWidth;
  const {yaw,pitch,roll}=pose,cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.viewport(Math.round(rect.x*dpr),Math.round(canvas.height-(rect.y+rect.h)*dpr),Math.max(1,Math.round(rect.w*dpr)),Math.max(1,Math.round(rect.h*dpr)));
  gl.uniformMatrix3fv(u.uM,false,[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz,-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz,sy*cx,-sx,cy*cx]);
  gl.uniform1f(u.uAspect,aspect);gl.uniform1f(u.uTear,0);gl.uniform1f(u.uKappa,.55);gl.uniform1f(u.uScale,pose.scale);gl.uniform1f(u.uTime,pose.time);
  gl.uniform3f(u.uGlow,0,0,0);gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);
  gl.uniform1f(u.uSpin,packSpin(key));
  gl.drawArrays(gl.TRIANGLES,0,6*44*72*2);
}
const SWAP_SHADOW_BIG=[0,16,14,.24,'58,42,26'],SWAP_SHADOW_TRAY=[0,6,5,.33,'42,26,58'];
function swapShadow(k){
  const a=SWAP_SHADOW_BIG,b=SWAP_SHADOW_TRAY,l=i=>a[i]+(b[i]-a[i])*k,rgb=a[4].split(',').map((v,i)=>Math.round(+v+(+b[4].split(',')[i]-v)*k));
  return `drop-shadow(0 ${l(1).toFixed(1)}px ${l(2).toFixed(1)}px rgba(${rgb},${l(3).toFixed(3)}))`;
}
/* outKey leaves the big spot for trayCanvas; inKey leaves trayRect for the big spot. bigCanvas is #pack3d. */
function runPackSwap({outKey,inKey,bigCanvas,trayCanvas,trayRect,fromMini,toMini,onStart,onEnd}){
  if(limitedRender)return false;
  const layers=initSwap3d();if(!layers)return false;
  const [outL,inL]=layers;
  swap3d.busy=true;
  const finish=()=>{if(!swap3d.busy)return;swap3d.busy=false;swap3d.finish=null;for(const L of layers){L.canvas.hidden=true;L.canvas.style.filter='';L.canvas.width=L.canvas.height=1;}onEnd();};
  swap3d.finish=finish;
  try{swapLayerKey(outL,outKey);swapLayerKey(inL,inKey);}catch(e){finish();return false;}
  const dpr=renderDpr();
  for(const L of layers){const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);if(L.canvas.width!==w||L.canvas.height!==h){L.canvas.width=w;L.canvas.height=h;}}
  const start=performance.now(),total=swap3d.total||760;
  const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
  const box=r=>({x:r.x,y:r.y,w:r.width,h:r.height});
  const lerpRect=(a,b,e,side)=>{const x=a.x+(b.x-a.x)*e,y=a.y+(b.y-a.y)*e,w=a.w+(b.w-a.w)*e,h=a.h+(b.h-a.h)*e,arc=Math.sin(Math.PI*e)*side;return {x:x+arc,y,w,h};};
  const lerpPose=(a,b,e,turn)=>({yaw:a.yaw+(b.yaw-a.yaw)*e+turn*Math.PI*2*e,pitch:a.pitch+(b.pitch-a.pitch)*e,roll:a.roll+(b.roll-a.roll)*e,scale:a.scale+(b.scale-a.scale)*e,time:a.time+(b.time-a.time)*e});
  let started=false;
  const frame=now=>{
    if(swap3d.finish!==finish)return;
    if(screen!=='home'||document.hidden||layers.some(L=>L.gl.isContextLost())){finish();return;}
    try{
    const T=swap3d.forceT??Math.min(1,(performance.now()-start)/total),e=ease(T),t=now/1000;
    const big=box(bigCanvas.getBoundingClientRect()),bigAspect=big.w/big.h,tray=box(trayCanvas.getBoundingClientRect()),lift=trayCanvas.matches(':hover')?1:0;
    const side=Math.min(90,innerWidth*.18);
    // outgoing: big -> tray
    drawSwapLayer(outL,lerpRect(big,tray,e,-side),bigAspect+(.75-bigAspect)*e,lerpPose(bigPose(t),miniPose(t,toMini,lift),e,-1),outKey);
    outL.canvas.style.filter=swapShadow(e);
    // incoming: tray slot -> big
    drawSwapLayer(inL,lerpRect(box(trayRect),big,e,side),.75+(bigAspect-.75)*e,lerpPose(miniPose(t,fromMini,0),bigPose(t),e,1),inKey);
    inL.canvas.style.filter=swapShadow(1-e);
    if(!started){started=true;for(const L of layers)L.canvas.hidden=false;onStart();}
    if(T<1){requestAnimationFrame(frame);return;}
    // the real packs take over on this same frame
    finish();
    }catch(e){console.warn('Pack swap interrupted',e);finish();}
  };
  requestAnimationFrame(frame);
  return true;
}

/* ---------- where and when: every card names a present-day country and that country's own period, like 「中国 · 唐代」 ---------- */
// code: [name, timeline key, (later name, from year)]
const NATIONS={
  CN:['中国','CN'],JP:['日本','JP'],KR:['朝鲜','KR','韩国',1948],KP:['朝鲜','KR'],VN:['越南','VN'],MM:['缅甸','MM'],KH:['柬埔寨','KH'],LA:['老挝','LA'],TH:['泰国','TH'],
  PH:['菲律宾','PH'],ID:['印度尼西亚','ID'],MY:['马来西亚','MY'],UG:['乌干达','UG'],TZ:['坦桑尼亚','TZ'],RW:['卢旺达','RW'],BI:['布隆迪','BI'],KE:['肯尼亚','KE'],ET:['埃塞俄比亚','ET'],
  TR:['土耳其','TR'],EG:['埃及','EG'],SD:['苏丹','SD'],MA:['摩洛哥','MA'],DZ:['阿尔及利亚','DZ'],TN:['突尼斯','TN'],LY:['利比亚','LY'],
  IN:['印度','IN'],INS:['印度','INS'],IND:['印度','IND'],PK:['巴基斯坦','PK'],BD:['孟加拉国','BD'],NP:['尼泊尔','NP'],LK:['斯里兰卡','LK'],
  AU:['澳大利亚','AU'],NZ:['新西兰','NZ'],POLY:['波利尼西亚','POLY'],GB:['英国','GB'],IE:['爱尔兰','IE'],RU:['俄罗斯','RU'],UA:['乌克兰','UA'],BY:['白俄罗斯','BY'],
  DE:['德国','DE'],PL:['波兰','PL'],CZ:['捷克','CZ'],AT:['奥地利','AT'],HU:['匈牙利','HU'],RO:['罗马尼亚','RO'],RS:['塞尔维亚','RS'],SK:['斯洛伐克','SK'],NL:['荷兰','NL'],CH:['瑞士','CH'],
  ES:['西班牙','ES'],PT:['葡萄牙','PT'],GR:['希腊','GR'],BG:['保加利亚','BG'],AL:['阿尔巴尼亚','AL'],IT:['意大利','IT'],FR:['法国','FR'],
  MX:['墨西哥','MX'],GT:['危地马拉','CAM'],HN:['洪都拉斯','CAM'],SV:['萨尔瓦多','CAM'],NI:['尼加拉瓜','CAM'],CU:['古巴','CU'],HT:['海地','HT'],DO:['多米尼加','DO'],JM:['牙买加','JM'],
  US:['美国','US'],USN:['美国','NAM'],CA:['加拿大','CA'],BR:['巴西','BR'],PE:['秘鲁','PE'],BO:['玻利维亚','BO'],EC:['厄瓜多尔','EC'],CO:['哥伦比亚','CO'],CL:['智利','CL'],
  IQ:['伊拉克','IQ'],SY:['叙利亚','SY'],LB:['黎巴嫩','LB'],JO:['约旦','JO'],PS:['巴勒斯坦','PS'],IL:['以色列','IL'],SA:['沙特阿拉伯','SA'],YE:['也门','YE'],OM:['阿曼','OM'],
  IR:['伊朗','IR'],AF:['阿富汗','AF'],NG:['尼日利亚','NG'],GH:['加纳','GH'],CI:['科特迪瓦','CI'],BJ:['贝宁','BJ'],ML:['马里','ML'],NE:['尼日尔','NE'],BF:['布基纳法索','BF'],SN:['塞内加尔','SN'],
};
// Additional countries that appear in the Wikipedia people pool. Codes without
// a NATION_TL entry still show the Chinese country name with an empty period.
Object.assign(NATIONS,{
  AE:['阿联酋','AE'],AM:['亚美尼亚','AM'],AO:['安哥拉','AO'],AR:['阿根廷','AR'],AZ:['阿塞拜疆','AZ'],BA:['波黑','BA'],BB:['巴巴多斯','BB'],BE:['比利时','BE'],BH:['巴林','BH'],BN:['文莱','BN'],
  BS:['巴哈马','BS'],BT:['不丹','BT'],BW:['博茨瓦纳','BW'],BZ:['伯利兹','BZ'],CD:['刚果民主共和国','CD'],CF:['中非','CF'],CG:['刚果','CG'],CM:['喀麦隆','CM'],CR:['哥斯达黎加','CR'],CV:['佛得角','CV'],
  DJ:['吉布提','DJ'],DK:['丹麦','DK'],EE:['爱沙尼亚','EE'],ER:['厄立特里亚','ER'],FI:['芬兰','FI'],FJ:['斐济','FJ'],GA:['加蓬','GA'],GE:['格鲁吉亚','GE'],GM:['冈比亚','GM'],GN:['几内亚','GN'],
  GQ:['赤道几内亚','GQ'],GW:['几内亚比绍','GW'],GY:['圭亚那','GY'],HK:['香港','HK'],HR:['克罗地亚','HR'],IS:['冰岛','IS'],KG:['吉尔吉斯斯坦','KG'],KI:['基里巴斯','KI'],KM:['科摩罗','KM'],KW:['科威特','KW'],
  KZ:['哈萨克斯坦','KZ'],LR:['利比里亚','LR'],LS:['莱索托','LS'],LT:['立陶宛','LT'],LU:['卢森堡','LU'],LV:['拉脱维亚','LV'],MD:['摩尔多瓦','MD'],ME:['黑山','ME'],MG:['马达加斯加','MG'],MK:['北马其顿','MK'],
  MN:['蒙古','MN'],MO:['澳门','MO'],MR:['毛里塔尼亚','MR'],MT:['马耳他','MT'],MU:['毛里求斯','MU'],MV:['马尔代夫','MV'],MW:['马拉维','MW'],MZ:['莫桑比克','MZ'],NA:['纳米比亚','NA'],NC:['新喀里多尼亚','NC'],
  NO:['挪威','NO'],PA:['巴拿马','PA'],PF:['法属波利尼西亚','PF'],PG:['巴布亚新几内亚','PG'],PR:['波多黎各','PR'],PY:['巴拉圭','PY'],QA:['卡塔尔','QA'],SB:['所罗门群岛','SB'],SC:['塞舌尔','SC'],SE:['瑞典','SE'],
  SG:['新加坡','SG'],SI:['斯洛文尼亚','SI'],SL:['塞拉利昂','SL'],SO:['索马里','SO'],SR:['苏里南','SR'],SS:['南苏丹','SS'],ST:['圣多美和普林西比','ST'],SZ:['斯威士兰','SZ'],TD:['乍得','TD'],TG:['多哥','TG'],
  TJ:['塔吉克斯坦','TJ'],TL:['东帝汶','TL'],TM:['土库曼斯坦','TM'],TO:['汤加','TO'],TT:['特立尼达和多巴哥','TT'],TW:['台湾','TW'],UY:['乌拉圭','UY'],UZ:['乌兹别克斯坦','UZ'],VE:['委内瑞拉','VE'],VU:['瓦努阿图','VU'],
  WS:['萨摩亚','WS'],ZA:['南非','ZA'],ZM:['赞比亚','ZM'],ZW:['津巴布韦','ZW'],
});
// each place: [code, weight, from year, to year, name culture]; the culture of the person's name settles it where it can
const PLACE_NATIONS={
  关中:[['CN',1]],四川盆地:[['CN',1]],江淮:[['CN',1]],珠江流域:[['CN',1]],长江流域:[['CN',1]],黄河流域:[['CN',1]],
  日本列岛:[['JP',1]],朝鲜半岛:[['KR',3],['KP',1,1948]],
  中南半岛:[['VN',1,,,'vietnam'],['MM',4],['KH',2],['LA',1]],湄公河流域:[['TH',1,,,'thai'],['KH',3],['LA',2]],
  菲律宾群岛:[['PH',1]],马来群岛:[['ID',8],['MY',2]],
  东非大湖区:[['UG',3],['TZ',3],['KE',2],['RW',1],['BI',1]],东非沿岸:[['TZ',2],['KE',1]],东非高原:[['ET',5],['KE',2]],
  安纳托利亚:[['TR',1]],尼罗河流域:[['EG',6],['SD',2]],马格里布:[['MA',3],['DZ',3],['TN',1],['LY',1]],
  南印度沿岸:[['INS',9],['LK',1]],德干高原南缘:[['INS',1]],德干高原:[['IND',1]],印度河流域:[['PK',8],['IN',2]],恒河平原:[['IN',7],['BD',2],['NP',1]],
  南太平洋沿岸:[['AU',2],['NZ',1]],波利尼西亚群岛:[['POLY',1]],澳洲东岸:[['AU',1]],
  不列颠群岛:[['GB',8],['IE',2]],东欧平原:[['RU',6],['UA',3],['BY',1]],中欧平原:[['DE',5],['PL',4],['CZ',1]],伊比利亚半岛:[['ES',4],['PT',1]],
  地中海北岸:[['GR',1]],多瑙河流域:[['AT',3],['HU',3],['RO',2],['RS',1],['SK',1]],巴尔干半岛:[['GR',3],['BG',3],['AL',1]],
  意大利半岛:[['IT',1]],法兰西:[['FR',1]],莱茵河流域:[['DE',5],['NL',2],['CH',1]],
  中美洲:[['MX',4],['GT',3],['HN',1],['SV',1],['NI',1]],加勒比海沿岸:[['CU',3],['HT',2],['DO',2],['JM',1]],
  北美东岸:[['US',9],['CA',1]],北美内陆:[['US',8],['CA',2]],北美西岸:[['US',8],['CA',2]],北美大陆:[['USN',1]],
  南美大西洋沿岸:[['BR',1]],墨西哥高原:[['MX',1]],安第斯山地:[['PE',4],['BO',2],['EC',2],['CO',2],['CL',1]],
  两河流域:[['IQ',7],['SY',2]],伊朗高原:[['IR',8],['AF',1]],阿拉伯半岛:[['SA',6],['YE',3],['OM',1]],黎凡特:[['SY',3],['LB',1],['JO',1],['PS',2],['IL',2,1948]],
  几内亚湾沿岸:[['NG',5],['GH',3],['CI',1],['BJ',1]],尼日尔河流域:[['ML',3],['NG',3],['NE',2]],西非草原:[['ML',3],['BF',2],['SN',2],['NE',1]],
};
const NATION_TL={
  CN:[[-3300,'新石器时代'],[-2070,'夏代'],[-1600,'商代'],[-1046,'西周'],[-770,'东周'],[-221,'秦代'],[-206,'西汉'],[9,'新朝'],[25,'东汉'],[220,'三国时期'],[280,'西晋'],[317,'东晋十六国'],[420,'南北朝'],[589,'隋代'],[618,'唐代'],[907,'五代十国'],[960,'宋代'],[1279,'元代'],[1368,'明代'],[1644,'清代'],[1912,'民国时期'],[1949,'现代']],
  JP:[[-14000,'绳文时代'],[-300,'弥生时代'],[250,'古坟时代'],[592,'飞鸟时代'],[710,'奈良时代'],[794,'平安时代'],[1185,'镰仓时代'],[1336,'室町时代'],[1573,'安土桃山时代'],[1603,'江户时代'],[1868,'明治时代'],[1912,'大正时代'],[1926,'昭和时代'],[1989,'平成时代'],[2019,'令和时代']],
  KR:[[-1000,'古朝鲜时期'],[-57,'三国时代'],[668,'统一新罗时期'],[918,'高丽'],[1392,'朝鲜王朝'],[1897,'大韩帝国'],[1910,'日本殖民时期'],[1945,'现代']],
  VN:[[-3300,'新石器时代'],[-2000,'文郎国时期'],[-111,'北属时期'],[939,'吴朝与前黎朝'],[1009,'李朝'],[1225,'陈朝'],[1428,'后黎朝'],[1802,'阮朝'],[1887,'法属时期'],[1945,'现代']],
  MM:[[-3300,'新石器时代'],[-1000,'青铜时代'],[-200,'骠国时期'],[849,'蒲甘王朝'],[1287,'诸王国时期'],[1510,'东吁王朝'],[1752,'贡榜王朝'],[1885,'英属时期'],[1948,'现代']],
  KH:[[-3300,'新石器时代'],[-1000,'青铜时代'],[100,'扶南时期'],[550,'真腊时期'],[802,'吴哥王朝'],[1431,'后吴哥时期'],[1863,'法属时期'],[1953,'现代']],
  LA:[[-3300,'新石器时代'],[-1000,'青铜时代'],[1353,'澜沧王国'],[1707,'诸王国时期'],[1893,'法属时期'],[1953,'现代']],
  TH:[[-3300,'新石器时代'],[-1500,'班清文化时期'],[650,'堕罗钵底时期'],[1238,'素可泰王朝'],[1351,'阿瑜陀耶王朝'],[1767,'吞武里王朝'],[1782,'曼谷王朝'],[1932,'现代']],
  PH:[[1565,'西班牙殖民时期'],[1898,'美国殖民时期'],[1946,'现代']],
  ID:[[-3300,'新石器时代'],[-500,'东山文化时期'],[650,'室利佛逝时期'],[1293,'满者伯夷时期'],[1500,'苏丹国时期'],[1800,'荷属时期'],[1945,'现代']],
  MY:[[-3300,'新石器时代'],[-500,'东山文化时期'],[650,'室利佛逝时期'],[1400,'马六甲苏丹国'],[1511,'葡荷殖民时期'],[1824,'英属时期'],[1957,'现代']],
  UG:[[-3300,'新石器时代'],[-500,'铁器时代'],[1300,'诸王国时期'],[1894,'英国保护国时期'],[1962,'现代']],
  TZ:[[-3300,'新石器时代'],[-500,'铁器时代'],[900,'斯瓦希里城邦时期'],[1500,'葡萄牙与阿曼时期'],[1885,'德属时期'],[1919,'英国托管时期'],[1961,'现代']],
  RW:[[-3300,'新石器时代'],[-500,'铁器时代'],[1500,'卢旺达王国'],[1897,'殖民时期'],[1962,'现代']],BI:[[-3300,'新石器时代'],[-500,'铁器时代'],[1680,'布隆迪王国'],[1897,'殖民时期'],[1962,'现代']],
  KE:[[-3300,'新石器时代'],[-500,'铁器时代'],[900,'斯瓦希里城邦时期'],[1500,'葡萄牙与阿曼时期'],[1895,'英属时期'],[1963,'现代']],
  ET:[[-3300,'新石器时代'],[-980,'达蒙特王国'],[100,'阿克苏姆王国'],[960,'扎格维王朝'],[1270,'所罗门王朝'],[1769,'王子时代'],[1855,'埃塞俄比亚帝国'],[1974,'现代']],
  TR:[[-3300,'青铜时代'],[-1650,'赫梯时期'],[-1180,'诸国时期'],[-550,'波斯统治时期'],[-334,'希腊化时期'],[-133,'罗马时期'],[395,'拜占庭时期'],[1071,'塞尔柱时期'],[1299,'奥斯曼帝国'],[1923,'现代']],
  EG:[[-3300,'前王朝时期'],[-3100,'早王朝'],[-2686,'古王国'],[-2125,'第一中间期'],[-2055,'中王国'],[-1773,'第二中间期'],[-1550,'新王国'],[-1069,'第三中间期'],[-664,'后期王朝'],[-332,'希腊化时期'],[-305,'托勒密王朝'],[-30,'罗马统治时期'],[395,'拜占庭时期'],[642,'早期伊斯兰时期'],[969,'法蒂玛王朝'],[1171,'阿尤布王朝'],[1250,'马穆鲁克王朝'],[1517,'奥斯曼统治时期'],[1867,'赫迪夫时期'],[1922,'埃及王国'],[1953,'现代']],
  SD:[[-3300,'新石器时代'],[-2500,'库施王国'],[350,'努比亚诸王国'],[1504,'芬吉苏丹国'],[1821,'奥斯曼-埃及统治时期'],[1899,'英埃共管时期'],[1956,'现代']],
  MA:[[-800,'迦太基与毛里塔尼亚时期'],[40,'罗马时期'],[700,'早期伊斯兰时期'],[1040,'穆拉比特王朝'],[1147,'穆瓦希德王朝'],[1244,'马林王朝'],[1549,'萨阿德王朝'],[1631,'阿拉维王朝'],[1912,'法国保护国时期'],[1956,'现代']],
  DZ:[[-800,'努米底亚时期'],[-46,'罗马时期'],[700,'早期伊斯兰时期'],[1050,'柏柏尔诸王朝'],[1516,'奥斯曼统治时期'],[1830,'法属时期'],[1962,'现代']],
  TN:[[-814,'迦太基时期'],[-146,'罗马时期'],[700,'早期伊斯兰时期'],[909,'法蒂玛与齐里时期'],[1229,'哈夫斯王朝'],[1574,'奥斯曼统治时期'],[1881,'法国保护国时期'],[1956,'现代']],
  LY:[[-630,'昔兰尼时期'],[-74,'罗马时期'],[700,'早期伊斯兰时期'],[1551,'奥斯曼统治时期'],[1911,'意属时期'],[1951,'现代']],
  IN:[[-3300,'新石器时代'],[-2600,'印度河文明'],[-1500,'吠陀时期'],[-600,'列国时期'],[-322,'孔雀王朝'],[-185,'诸王国时期'],[320,'笈多王朝'],[550,'诸王国时期'],[1206,'德里苏丹国'],[1526,'莫卧儿帝国'],[1858,'英属时期'],[1947,'现代']],
  INS:[[-300,'桑伽姆时期'],[600,'帕拉瓦与朱罗时期'],[1336,'维查耶那加尔帝国'],[1650,'诸邦时期'],[1800,'英属时期'],[1947,'现代']],
  IND:[[-3300,'新石器时代'],[-1000,'铁器时代'],[-230,'萨塔瓦哈纳王朝'],[250,'诸王国时期'],[1347,'巴赫曼尼苏丹国'],[1527,'德干苏丹国时期'],[1674,'马拉塔帝国'],[1818,'英属时期'],[1947,'现代']],
  PK:[[-2600,'印度河文明'],[-1900,'印度河文明晚期'],[-1500,'吠陀时期'],[-518,'波斯统治时期'],[-326,'希腊化时期'],[-322,'孔雀王朝'],[-180,'印度-希腊时期'],[30,'贵霜帝国'],[375,'诸王国时期'],[712,'早期伊斯兰时期'],[1206,'德里苏丹国'],[1526,'莫卧儿帝国'],[1799,'锡克帝国'],[1849,'英属时期'],[1947,'现代']],
  BD:[[-300,'孔雀王朝'],[750,'波罗王朝'],[1204,'孟加拉苏丹国'],[1576,'莫卧儿帝国'],[1757,'英属时期'],[1947,'东巴基斯坦时期'],[1971,'现代']],
  NP:[[400,'李查维王朝'],[1200,'马拉王朝'],[1768,'沙阿王朝'],[2008,'现代']],
  LK:[[-377,'阿努拉德普勒王国'],[1017,'波隆纳鲁沃王国'],[1232,'诸王国时期'],[1505,'葡荷殖民时期'],[1796,'英属时期'],[1948,'现代']],
  AU:[[-60000,'原住民时期'],[1788,'英国殖民时期'],[1901,'现代']],NZ:[[1250,'毛利时期'],[1840,'英国殖民时期'],[1907,'现代']],POLY:[[900,'酋邦时期'],[1840,'殖民时期'],[1960,'现代']],
  GB:[[-800,'铁器时代'],[43,'罗马统治时期'],[410,'盎格鲁-撒克逊时期'],[1066,'诺曼与金雀花王朝'],[1485,'都铎王朝'],[1603,'斯图亚特王朝'],[1714,'乔治时代'],[1837,'维多利亚时代'],[1901,'爱德华时代'],[1914,'现代']],
  IE:[[400,'早期基督教时期'],[795,'维京时期'],[1169,'诺曼时期'],[1541,'爱尔兰王国'],[1801,'联合王国时期'],[1922,'现代']],
  RU:[[500,'东斯拉夫部落时期'],[862,'基辅罗斯'],[1240,'蒙古统治时期'],[1480,'莫斯科大公国'],[1547,'沙皇俄国'],[1721,'俄罗斯帝国'],[1917,'苏联时期'],[1991,'现代']],
  UA:[[500,'东斯拉夫部落时期'],[882,'基辅罗斯'],[1240,'蒙古统治时期'],[1362,'立陶宛与波兰统治时期'],[1648,'哥萨克国'],[1764,'俄罗斯帝国时期'],[1922,'苏联时期'],[1991,'现代']],
  BY:[[500,'东斯拉夫部落时期'],[882,'基辅罗斯'],[1240,'立陶宛大公国'],[1569,'波兰-立陶宛联邦'],[1795,'俄罗斯帝国时期'],[1922,'苏联时期'],[1991,'现代']],
  DE:[[500,'法兰克王国'],[962,'神圣罗马帝国'],[1806,'德意志诸邦'],[1871,'德意志帝国'],[1918,'魏玛共和国'],[1933,'纳粹时期'],[1945,'现代']],
  PL:[[500,'西斯拉夫部落时期'],[966,'皮雅斯特王朝'],[1386,'雅盖隆王朝'],[1569,'波兰-立陶宛联邦'],[1795,'瓜分时期'],[1918,'第二共和国'],[1939,'二战占领时期'],[1945,'现代']],
  CZ:[[500,'斯拉夫部落时期'],[870,'波希米亚公国'],[1198,'波希米亚王国'],[1526,'哈布斯堡统治时期'],[1918,'捷克斯洛伐克'],[1993,'现代']],
  AT:[[500,'中世纪早期'],[976,'奥地利边疆区'],[1282,'哈布斯堡时期'],[1804,'奥地利帝国'],[1867,'奥匈帝国'],[1918,'现代']],
  HU:[[500,'阿瓦尔汗国'],[895,'马扎尔部落时期'],[1000,'匈牙利王国'],[1526,'奥斯曼与哈布斯堡时期'],[1867,'奥匈帝国'],[1918,'现代']],
  RO:[[500,'中世纪早期'],[1330,'瓦拉几亚与摩尔达维亚'],[1859,'联合公国'],[1881,'罗马尼亚王国'],[1947,'现代']],
  RS:[[500,'斯拉夫部落时期'],[1166,'塞尔维亚王国'],[1459,'奥斯曼统治时期'],[1815,'塞尔维亚公国'],[1918,'南斯拉夫时期'],[2006,'现代']],
  SK:[[500,'中世纪早期'],[1000,'匈牙利王国时期'],[1918,'捷克斯洛伐克'],[1993,'现代']],
  NL:[[500,'法兰克王国'],[962,'神圣罗马帝国时期'],[1581,'荷兰共和国'],[1795,'法国统治时期'],[1815,'荷兰王国'],[1945,'现代']],
  CH:[[500,'法兰克王国'],[1291,'旧瑞士邦联'],[1798,'海尔维第共和国'],[1848,'现代']],
  ES:[[-218,'罗马统治时期'],[418,'西哥特王国'],[711,'安达卢斯时期'],[1479,'西班牙王国'],[1700,'波旁王朝'],[1931,'第二共和国'],[1939,'佛朗哥时期'],[1975,'现代']],
  PT:[[-218,'罗马统治时期'],[418,'西哥特王国'],[711,'安达卢斯时期'],[1139,'葡萄牙王国'],[1910,'第一共和国'],[1933,'新国家时期'],[1974,'现代']],
  GR:[[-3200,'爱琴海青铜时代'],[-1600,'迈锡尼时期'],[-1100,'黑暗时代'],[-800,'古风时期'],[-480,'古典时期'],[-323,'希腊化时期'],[-146,'罗马统治时期'],[395,'拜占庭时期'],[1453,'奥斯曼统治时期'],[1830,'希腊王国'],[1974,'现代']],
  BG:[[-3200,'青铜时代'],[-1000,'色雷斯时期'],[46,'罗马统治时期'],[395,'拜占庭时期'],[681,'第一保加利亚帝国'],[1185,'第二保加利亚帝国'],[1396,'奥斯曼统治时期'],[1878,'保加利亚公国'],[1946,'现代']],
  AL:[[-3200,'青铜时代'],[-1000,'伊利里亚时期'],[-168,'罗马统治时期'],[395,'拜占庭时期'],[1479,'奥斯曼统治时期'],[1912,'现代']],
  IT:[[-3200,'青铜时代'],[-900,'伊特鲁里亚时期'],[-509,'罗马共和国'],[-27,'罗马帝国'],[476,'中世纪早期'],[1000,'城邦时期'],[1350,'文艺复兴时期'],[1559,'外国统治时期'],[1861,'意大利王国'],[1922,'法西斯时期'],[1946,'现代']],
  FR:[[-600,'高卢时期'],[-50,'罗马高卢'],[481,'墨洛温王朝'],[751,'加洛林王朝'],[987,'卡佩王朝'],[1328,'瓦卢瓦王朝'],[1589,'波旁王朝'],[1789,'大革命时期'],[1804,'第一帝国'],[1815,'复辟时期'],[1848,'第二共和国与第二帝国'],[1870,'第三共和国'],[1940,'二战时期'],[1946,'现代']],
  MX:[[-3300,'古代期'],[-2000,'前古典期'],[250,'古典期'],[900,'后古典期'],[1428,'阿兹特克帝国'],[1521,'新西班牙时期'],[1821,'独立初期'],[1876,'波菲里奥时期'],[1910,'墨西哥革命时期'],[1920,'现代']],
  CAM:[[-3300,'古代期'],[-2000,'前古典期'],[250,'玛雅古典期'],[900,'玛雅后古典期'],[1524,'西班牙殖民时期'],[1821,'独立时期'],[1950,'现代']],
  CU:[[1511,'西班牙殖民时期'],[1902,'共和国时期'],[1959,'现代']],HT:[[1492,'殖民时期'],[1804,'独立时期'],[1950,'现代']],DO:[[1492,'西班牙殖民时期'],[1844,'独立时期'],[1950,'现代']],JM:[[1494,'西班牙殖民时期'],[1655,'英国殖民时期'],[1962,'现代']],
  US:[[1607,'殖民地时期'],[1776,'建国初期'],[1861,'内战与重建时期'],[1877,'镀金时代'],[1917,'现代']],
  NAM:[[-8000,'古代期'],[-1000,'林地期'],[800,'密西西比时期']],
  CA:[[1608,'新法兰西时期'],[1763,'英属北美时期'],[1867,'加拿大自治领'],[1931,'现代']],
  BR:[[1500,'葡萄牙殖民时期'],[1822,'巴西帝国'],[1889,'旧共和国'],[1930,'瓦加斯时期'],[1946,'现代']],
  PE:[[-3300,'前陶器时期'],[-3000,'卡拉尔时期'],[-900,'查文时期'],[-200,'纳斯卡与莫切时期'],[600,'瓦里帝国'],[1000,'奇穆时期'],[1438,'印加帝国'],[1532,'西班牙殖民时期'],[1821,'共和国时期'],[1950,'现代']],
  BO:[[-3300,'古代期'],[-1500,'早期村落时期'],[500,'蒂瓦纳库时期'],[1000,'艾马拉诸国时期'],[1450,'印加帝国'],[1538,'西班牙殖民时期'],[1825,'共和国时期'],[1950,'现代']],
  EC:[[-3500,'瓦尔迪维亚时期'],[1460,'印加帝国'],[1534,'西班牙殖民时期'],[1830,'共和国时期'],[1950,'现代']],
  CO:[[-3300,'古代期'],[600,'穆伊斯卡时期'],[1538,'西班牙殖民时期'],[1819,'共和国时期'],[1950,'现代']],CL:[[-3300,'古代期'],[1000,'马普切时期'],[1541,'西班牙殖民时期'],[1818,'共和国时期'],[1950,'现代']],
  IQ:[[-3300,'乌鲁克时期'],[-2900,'苏美尔早王朝'],[-2334,'阿卡德帝国'],[-2112,'乌尔第三王朝'],[-1894,'古巴比伦'],[-1595,'加喜特巴比伦'],[-911,'新亚述帝国'],[-626,'新巴比伦'],[-539,'波斯统治时期'],[-331,'希腊化时期'],[-141,'安息与萨珊统治时期'],[637,'早期伊斯兰时期'],[750,'阿拔斯王朝'],[1258,'蒙古统治时期'],[1534,'奥斯曼统治时期'],[1921,'伊拉克王国'],[1958,'现代']],
  SY:[[-3300,'青铜时代'],[-2500,'埃布拉时期'],[-1200,'阿拉姆诸国时期'],[-539,'波斯统治时期'],[-312,'塞琉古王国'],[-64,'罗马统治时期'],[395,'拜占庭时期'],[634,'早期伊斯兰时期'],[661,'倭马亚王朝'],[750,'阿拔斯时期'],[1098,'十字军与阿尤布时期'],[1260,'马穆鲁克时期'],[1516,'奥斯曼统治时期'],[1920,'法国托管时期'],[1946,'现代']],
  LB:[[-3300,'青铜时代'],[-3000,'腓尼基时期'],[-539,'波斯统治时期'],[-64,'罗马统治时期'],[395,'拜占庭时期'],[636,'早期伊斯兰时期'],[1516,'奥斯曼统治时期'],[1920,'法国托管时期'],[1943,'现代']],
  JO:[[-312,'纳巴泰时期'],[106,'罗马统治时期'],[395,'拜占庭时期'],[636,'早期伊斯兰时期'],[1516,'奥斯曼统治时期'],[1921,'外约旦时期'],[1946,'现代']],
  PS:[[-312,'希腊化时期'],[-63,'罗马统治时期'],[395,'拜占庭时期'],[636,'早期伊斯兰时期'],[1099,'十字军时期'],[1260,'马穆鲁克时期'],[1516,'奥斯曼统治时期'],[1920,'英国托管时期'],[1948,'现代']],IL:[[1948,'现代']],
  SA:[[632,'正统哈里发时期'],[661,'倭马亚与阿拔斯时期'],[1258,'诸埃米尔国时期'],[1517,'奥斯曼统治时期'],[1744,'沙特诸国时期'],[1932,'现代']],
  YE:[[632,'早期伊斯兰时期'],[897,'栽德伊玛目时期'],[1538,'奥斯曼统治时期'],[1918,'也门王国'],[1962,'现代']],
  OM:[[632,'早期伊斯兰时期'],[1507,'葡萄牙统治时期'],[1650,'亚鲁巴王朝'],[1744,'赛义德王朝'],[1970,'现代']],
  IR:[[-1000,'米底时期'],[-550,'阿契美尼德帝国'],[-330,'希腊化时期'],[-247,'安息帝国'],[224,'萨珊帝国'],[651,'早期伊斯兰时期'],[1037,'塞尔柱帝国'],[1256,'伊儿汗国'],[1501,'萨非王朝'],[1736,'阿夫沙尔与赞德时期'],[1789,'恺加王朝'],[1925,'巴列维王朝'],[1979,'现代']],
  AF:[[-550,'波斯统治时期'],[-330,'希腊化时期'],[30,'贵霜帝国'],[650,'诸王国时期'],[977,'伽色尼王朝'],[1219,'蒙古统治时期'],[1747,'杜兰尼帝国'],[1919,'现代']],
  NG:[[-3300,'新石器时代'],[-1000,'诺克文化时期'],[700,'诸王国时期'],[1450,'贝宁与奥约王国'],[1804,'索科托哈里发国'],[1900,'英国殖民时期'],[1960,'现代']],
  GH:[[-3300,'新石器时代'],[-1000,'铁器时代'],[1200,'阿肯诸国时期'],[1701,'阿散蒂帝国'],[1874,'英国殖民时期'],[1957,'现代']],
  CI:[[-3300,'新石器时代'],[-1000,'铁器时代'],[1700,'孔王国'],[1893,'法国殖民时期'],[1960,'现代']],BJ:[[-3300,'新石器时代'],[-1000,'铁器时代'],[1600,'达荷美王国'],[1894,'法国殖民时期'],[1960,'现代']],
  ML:[[-3300,'新石器时代'],[-1000,'铁器时代'],[-250,'杰内-杰诺时期'],[700,'加纳帝国'],[1235,'马里帝国'],[1464,'桑海帝国'],[1591,'诸王国时期'],[1892,'法国殖民时期'],[1960,'现代']],
  NE:[[-3300,'新石器时代'],[-1000,'铁器时代'],[1000,'卡奈姆与豪萨诸国'],[1500,'桑海与豪萨诸国'],[1900,'法国殖民时期'],[1960,'现代']],
  BF:[[-3300,'新石器时代'],[-1000,'铁器时代'],[1100,'莫西王国'],[1896,'法国殖民时期'],[1960,'现代']],SN:[[-3300,'新石器时代'],[-1000,'铁器时代'],[1350,'若洛夫帝国'],[1549,'沃洛夫诸王国'],[1850,'法国殖民时期'],[1960,'现代']],
};
// famous people from these places share a timeline (their own country name is kept)
const NATION_ALIAS={TW:'CN',HK:'CN',MO:'CN',KP:'KR'};
Object.assign(NATION_TL,{
  SE:[[793,'维京时代'],[1050,'瑞典王国早期'],[1397,'卡尔马联合'],[1523,'瓦萨王朝'],[1611,'瑞典帝国时期'],[1721,'自由时代'],[1772,'古斯塔夫时代'],[1809,'近代'],[1945,'现代']],
  NO:[[793,'维京时代'],[1050,'挪威王国'],[1397,'卡尔马联合'],[1536,'丹麦-挪威时期'],[1814,'瑞典-挪威联合'],[1905,'现代']],
  DK:[[793,'维京时代'],[1050,'丹麦王国'],[1397,'卡尔马联合'],[1536,'丹麦-挪威时期'],[1849,'君主立宪时期'],[1945,'现代']],
  FI:[[1150,'瑞典统治时期'],[1809,'芬兰大公国'],[1917,'现代']],
  BE:[[-50,'罗马高卢'],[481,'法兰克王国'],[1384,'勃艮第尼德兰'],[1482,'哈布斯堡尼德兰'],[1795,'法国统治时期'],[1815,'荷兰联合王国'],[1830,'比利时王国'],[1945,'现代']],
  AR:[[1536,'西班牙殖民时期'],[1816,'独立初期'],[1880,'寡头共和国'],[1946,'庇隆时期'],[1955,'现代']],
  UY:[[1726,'西班牙殖民时期'],[1828,'共和国时期'],[1950,'现代']],PY:[[1537,'西班牙殖民时期'],[1811,'共和国时期'],[1950,'现代']],VE:[[1522,'西班牙殖民时期'],[1811,'独立时期'],[1950,'现代']],
  ZA:[[1652,'荷兰开普殖民地'],[1806,'英国殖民时期'],[1910,'南非联邦'],[1948,'种族隔离时期'],[1994,'现代']],
  GE:[[-550,'科尔基斯与伊比利亚'],[337,'基督教王国时期'],[1008,'格鲁吉亚王国'],[1490,'诸王国时期'],[1801,'俄罗斯帝国时期'],[1921,'苏联时期'],[1991,'现代']],
  AM:[[-860,'乌拉尔图'],[-331,'亚美尼亚王国'],[428,'诸国统治时期'],[1828,'俄罗斯帝国时期'],[1920,'苏联时期'],[1991,'现代']],
  AZ:[[651,'早期伊斯兰时期'],[1501,'萨非王朝'],[1828,'俄罗斯帝国时期'],[1920,'苏联时期'],[1991,'现代']],
  UZ:[[-550,'粟特与花剌子模时期'],[651,'早期伊斯兰时期'],[1220,'蒙古统治时期'],[1370,'帖木儿帝国'],[1500,'诸汗国时期'],[1865,'俄罗斯帝国时期'],[1924,'苏联时期'],[1991,'现代']],
  TM:[[-247,'安息帝国'],[651,'早期伊斯兰时期'],[1037,'塞尔柱帝国'],[1220,'蒙古统治时期'],[1881,'俄罗斯帝国时期'],[1924,'苏联时期'],[1991,'现代']],
  KZ:[[552,'突厥汗国时期'],[1220,'蒙古统治时期'],[1465,'哈萨克汗国'],[1847,'俄罗斯帝国时期'],[1920,'苏联时期'],[1991,'现代']],KG:[[552,'突厥汗国时期'],[1220,'蒙古统治时期'],[1876,'俄罗斯帝国时期'],[1924,'苏联时期'],[1991,'现代']],
  MN:[[-209,'匈奴时期'],[552,'突厥汗国时期'],[1206,'蒙古帝国'],[1368,'北元时期'],[1691,'清朝统治时期'],[1911,'博格多汗国'],[1924,'现代']],
  HR:[[925,'克罗地亚王国'],[1102,'匈牙利联合时期'],[1527,'哈布斯堡时期'],[1918,'南斯拉夫时期'],[1991,'现代']],
  SI:[[1335,'哈布斯堡时期'],[1918,'南斯拉夫时期'],[1991,'现代']],MK:[[-808,'马其顿王国'],[-146,'罗马统治时期'],[395,'拜占庭时期'],[1395,'奥斯曼统治时期'],[1912,'南斯拉夫时期'],[1991,'现代']],
  LT:[[1236,'立陶宛大公国'],[1569,'波兰-立陶宛联邦'],[1795,'俄罗斯帝国时期'],[1918,'第一共和国'],[1940,'苏联时期'],[1990,'现代']],
  LV:[[1201,'利沃尼亚时期'],[1561,'波兰与瑞典统治时期'],[1721,'俄罗斯帝国时期'],[1918,'第一共和国'],[1940,'苏联时期'],[1991,'现代']],
  EE:[[1219,'丹麦与利沃尼亚时期'],[1561,'瑞典统治时期'],[1721,'俄罗斯帝国时期'],[1918,'第一共和国'],[1940,'苏联时期'],[1991,'现代']],
  CY:[[-1200,'希腊化城邦时期'],[-58,'罗马统治时期'],[395,'拜占庭时期'],[1192,'吕西尼昂王国'],[1571,'奥斯曼统治时期'],[1878,'英国统治时期'],[1960,'现代']],
  SG:[[1819,'英国殖民时期'],[1965,'现代']],
});
const PREHISTORY=year=>year<-10000?'旧石器时代':'新石器时代';
const nationCache=new Map();
// which present-day country an ordinary person comes from: fixed for the person, settled by place, year and name culture
function nationOf(identity){
  const key=identity.id;if(nationCache.has(key))return nationCache.get(key);
  let code=null;
  if(identity.historical)code=identity.historical.country||null;
  else{
    const list=(PLACE_NATIONS[identity.place]??[]).filter(([,,from,to])=>(from===undefined||identity.birth>=from)&&(to===undefined||identity.birth<to));
    const byName=list.find(entry=>entry[4]&&entry[4]===identity.profile);
    if(byName)code=byName[0];
    else{const pool=list.filter(entry=>!entry[4]),total=pool.reduce((s,e)=>s+e[1],0);let x=randomFor(identity.id,0x7a11e5)()*total;for(const e of pool){if((x-=e[1])<0){code=e[0];break;}}code??=pool[0]?.[0]??null;}
  }
  nationCache.set(key,code);return code;
}
// the label pair shown on a card: [country, period]
function originOf(identity){
  if(identity.historical?.qid==='Q9312')return ['哥尼斯堡','普鲁士王国'];
  const code=nationOf(identity),year=identity.birth;
  if(!code)return [identity.place,year<-3000?PREHISTORY(year):'史前时期'];
  const nation=NATIONS[code],[name,tl,later,from]=nation??[identity.place,NATION_ALIAS[code]??code],rows=NATION_TL[tl];
  if(!rows)return [name,''];
  const entry=lastWhere(rows,([start])=>year>=start);
  return [later&&year>=from?later:name,entry?entry[1]:year<-3000?PREHISTORY(year):'史前时期'];
}

const LOCAL_TIMELINES={
  china:[[-1600,'商代'],[-1046,'西周'],[-770,'东周'],[-221,'秦代'],[-206,'西汉'],[9,'新朝'],[25,'东汉'],[220,'三国时期'],[280,'西晋'],[317,'东晋与十六国'],[420,'南北朝'],[589,'隋代'],[618,'唐代'],[907,'五代十国'],[960,'宋辽金时期'],[1279,'元代'],[1368,'明代'],[1644,'清代'],[1912,'民国时期'],[1949,'现代']],
  japan:[[250,'古坟时期'],[592,'飞鸟时代'],[710,'奈良时代'],[794,'平安时代'],[1185,'镰仓时代'],[1333,'建武新政时期'],[1336,'室町时代'],[1573,'安土桃山时代'],[1603,'江户时代'],[1868,'明治时代'],[1912,'大正时代'],[1926,'昭和时代'],[1989,'平成时代'],[2019,'令和时代']],
  egypt:[[-3100,'古埃及早王朝时期'],[-2686,'古埃及古王国'],[-2125,'古埃及第一中间期'],[-2055,'古埃及中王国'],[-1773,'古埃及第二中间期'],[-1550,'古埃及新王国'],[-1069,'古埃及第三中间期'],[-664,'古埃及后期'],[-332,'希腊化埃及'],[-305,'托勒密王朝'],[-30,'罗马治下的埃及'],[395,'东罗马治下的埃及'],[642,'早期伊斯兰时期'],[969,'法蒂玛王朝'],[1171,'阿尤布王朝'],[1250,'马穆鲁克时期'],[1517,'奥斯曼治下的埃及'],[1867,'埃及赫迪夫时期'],[1914,'埃及苏丹国'],[1922,'埃及王国'],[1953,'埃及共和国时期']],
  italy:[[-753,'罗马王政时期'],[-509,'罗马共和国时期'],[-27,'罗马帝国时期'],[476,'意大利早期中世纪'],[1000,'意大利城邦兴起时期'],[1350,'意大利文艺复兴'],[1600,'意大利诸邦时期'],[1861,'意大利王国'],[1946,'意大利共和国时期']],
  greece:[[-800,'古希腊古风时期'],[-480,'古希腊古典时期'],[-323,'希腊化时期'],[-146,'罗马治下的希腊'],[395,'东罗马时期'],[1204,'希腊中世纪晚期'],[1500,'奥斯曼时代的希腊'],[1830,'近代希腊'],[1974,'希腊第三共和国']],
  mesopotamia:[[-3300,'两河城市兴起时期'],[-2900,'苏美尔早王朝'],[-2334,'阿卡德时期'],[-2112,'乌尔第三王朝'],[-2004,'两河诸王国时期'],[-1894,'古巴比伦时期'],[-1595,'两河晚青铜时代'],[-911,'新亚述时期'],[-626,'新巴比伦时期'],[-539,'阿契美尼德时期'],[-331,'希腊化两河流域'],[-141,'安息时期'],[224,'萨珊时期'],[637,'早期伊斯兰时期'],[750,'阿拔斯时期'],[1258,'蒙古伊儿汗时期'],[1335,'两河中世纪晚期'],[1638,'奥斯曼时代的两河流域'],[1921,'伊拉克王国'],[1958,'伊拉克共和国时期']],
  iran:[[-550,'阿契美尼德时期'],[-330,'伊朗希腊化时期'],[-247,'安息时期'],[224,'萨珊时期'],[651,'早期伊斯兰时期'],[1050,'塞尔柱时期'],[1220,'伊朗蒙古时期'],[1335,'伊朗诸王朝时期'],[1501,'萨法维王朝'],[1736,'伊朗后萨法维时期'],[1796,'卡扎尔王朝'],[1925,'巴列维时期'],[1979,'伊朗伊斯兰共和国时期']],
  indus:[[-2600,'印度河文明成熟期'],[-1900,'印度河文明晚期'],[-1300,null]],
  northIndia:[[-1500,'吠陀时期'],[-600,'列国时期'],[-322,'孔雀王朝时期'],[-185,'南亚古典早期'],[320,'笈多王朝时期'],[550,'北印度诸王国时期'],[1206,'德里苏丹国时期'],[1526,'莫卧儿时代'],[1858,'英属印度时期'],[1947,null]],
  southIndia:[[-300,'南印度早期诸王国'],[600,'南印度中世纪早期'],[850,'南印度中世纪诸王国'],[1350,'南印度诸邦时期'],[1800,'南印度殖民时期'],[1947,null]],
  mesoamerica:[[-2000,'中美洲前古典期'],[250,'中美洲古典期'],[900,'中美洲后古典期'],[1521,'中美洲殖民时期'],[1821,null]],
  andes:[[-900,'安第斯早期地平线'],[-200,'安第斯早期中间期'],[600,'安第斯中地平线'],[1000,'安第斯晚期中间期'],[1470,'安第斯晚期地平线'],[1532,'安第斯殖民时期'],[1825,null]],
  deccan:[[-100,'萨塔瓦哈纳时期'],[250,'德干诸王国时期'],[1300,'德干苏丹国时代'],[1700,'德干近世诸邦时期'],[1858,'南亚殖民时期'],[1947,null]],
  mainlandSEA:[[1,'中南半岛早期港市时期'],[700,'中南半岛早期诸王国'],[900,'中南半岛中世纪诸王国'],[1500,'中南半岛近世诸王国'],[1800,'中南半岛殖民时代'],[1954,null]],
  maritimeSEA:[[650,'东南亚海上王国时期'],[1400,'东南亚港口贸易兴盛期'],[1700,'马来群岛殖民时代'],[1950,null]],
  iberia:[[-200,'罗马时代的伊比利亚'],[500,'伊比利亚中世纪早期'],[711,'伊比利亚中世纪诸王国'],[1500,'伊比利亚大航海时代'],[1700,'伊比利亚近世王国'],[1800,null]],
  rhine:[[800,'莱茵地区中世纪早期'],[1000,'神圣罗马帝国时代'],[1806,'莱茵地区近代早期'],[1871,null]],
  maghreb:[[-800,'马格里布古典早期'],[-146,'罗马时代的马格里布'],[700,'马格里布早期伊斯兰时期'],[1050,'马格里布中世纪诸王朝'],[1500,'马格里布近世诸邦'],[1800,'马格里布殖民时代'],[1962,null]],
  westAfrica:[[700,'西非萨赫勒诸王国时期'],[1500,'西非近世诸国'],[1800,null]],
  swahili:[[900,'斯瓦希里沿海城镇兴起时期'],[1200,'斯瓦希里城邦时期'],[1500,null]],
  britain:[[43,'罗马不列颠时期'],[410,'不列颠早期中世纪'],[1066,'不列颠中世纪'],[1485,'都铎时代'],[1603,'斯图亚特时代'],[1714,'乔治时代'],[1837,'维多利亚时代'],[1901,'爱德华时代'],[1910,null]],
  france:[[843,'西法兰克时期'],[987,'卡佩王朝时期'],[1328,'瓦卢瓦时代'],[1589,'波旁王朝时期'],[1789,'法国革命时期'],[1799,'法国执政府时期'],[1804,'法兰西第一帝国'],[1815,'波旁复辟时期'],[1830,'七月王朝'],[1848,'法兰西第二共和国'],[1852,'法兰西第二帝国'],[1870,'法兰西第三共和国'],[1940,'法国战时时期'],[1946,'法兰西第四共和国'],[1958,'法兰西第五共和国']],
  korea:[[-57,'朝鲜半岛三国时代'],[668,'朝鲜半岛南北国时代'],[918,'高丽时代'],[1392,'朝鲜王朝'],[1897,'大韩帝国时期'],[1910,'日本殖民统治时期'],[1945,null]],
};
const TIMELINE_BY_COUNTRY={CN:'china',JP:'japan',EG:'egypt',IT:'italy',GR:'greece',IQ:'mesopotamia',IR:'iran',GB:'britain',FR:'france',KR:'korea',KP:'korea'};
const TIMELINE_BY_PLACE={
  '日本列岛':'japan','尼罗河流域':'egypt','意大利半岛':'italy','两河流域':'mesopotamia','伊朗高原':'iran',
  '恒河平原':'northIndia','印度河流域':'indus','南印度沿岸':'southIndia','德干高原南缘':'southIndia',
  '中美洲':'mesoamerica','墨西哥高原':'mesoamerica','安第斯山地':'andes','东非沿岸':'swahili','不列颠群岛':'britain',
  '德干高原':'deccan','中南半岛':'mainlandSEA','湄公河流域':'mainlandSEA','马来群岛':'maritimeSEA',
  '伊比利亚半岛':'iberia','莱茵河流域':'rhine','马格里布':'maghreb','西非草原':'westAfrica','尼日尔河流域':'westAfrica',
};
function centuryLabel(year){
  if(year<=-9999)return '史前时期';
  return ''; // a bare century or millennium only repeats the birth year
}
function eraFor(person){const period=originOf(person)[1];return period||oldEraFor(person);}
function oldEraFor(person){
  const country=person.historical?.country;
  const timeline=country?TIMELINE_BY_COUNTRY[country]:
    person.profile.startsWith('china')?'china':TIMELINE_BY_PLACE[person.place];
  const rows=LOCAL_TIMELINES[timeline];
  const entry=lastWhere(rows,([start])=>person.birth>=(start<0?start+1:start));
  return entry?.[1]??centuryLabel(person.birth);
}

// Population: HYDE 3.3 (2023), Gapminder Population v7, and UN WPP 2024, via Our World in Data.
// https://ourworldindata.org/population-sources
// https://ourworldindata.org/grapher/number-of-births-per-year
// Before 1950, period birth mass is allocated by estimated population share; from 1950, by annual live births.
// Before 10,000 BCE the game retains its migration model. Birthplaces are represented by broad geographic groups.
const BIRTH_GEOGRAPHY_MASS=[[6684310890,0,0,0,0,0,0,0,0,0,0],[501096219,116168160,76999232,0,68158494,43400910,46027791,36647135,28664791,22308789,28609599],[365141586,4273882109,12938022304,5757914382,1377571091,4201698547,1885870051,6392340390,836539297,338762809,792606022],[362811639,1819793776,9004082816,3624607321,440019089,2603081400,910763744,2293691392,595963899,88173578,882077669],[289783114,535077072,3481829346,1989650207,361697985,1750030279,298892434,1033218261,384344389,35315524,715641818],[73389974,120507233,887886663,491709882,156725580,524870854,59258951,61037484,108888832,8261769,206278506],[99309958,110758708,830802599,1067952631,149153899,670702011,49293423,115922249,116649474,90975919,141195756],[95561627,77671190,545650749,658846536,95948445,585274610,38210966,169922897,106536654,6672453,87353954],[90090796,92324843,573186782,673673278,127122703,673173621,52214165,322615209,167041469,12225621,100860833],[338811579,273249549,1362602278,980628903,138679201,415137778,168304458,626219689,453082372,20192016,383448931],[115872267,64849144,333872062,142327420,18884984,64588480,43344257,129423438,98040206,5247615,144100534],[162957687,92084841,379007935,159501784,20094350,76625532,62060715,147401051,115453763,7070132,215905803],[57840701,29376281,117626240,28750025,5124056,20404366,19336418,43577656,33315005,2275815,76303575]];
const BIRTH_GEOGRAPHY_ACCEPT=[[0.882538,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0],[0.815746,0.886275,0.571764,0.0,0.467635,0.864465,1.0,0.0,0.786894,0.431706,0.44911],[0.091434,0.604547,1.0,0.603997,0.341569,0.689632,0.633048,1.0,0.5677,0.324118,0.307584],[0.283045,0.648058,0.95361,0.489564,0.608345,0.682614,0.846657,0.372634,0.700018,0.146017,0.592475],[0.470314,0.484507,0.736464,0.604059,0.592453,0.82742,0.72255,0.349206,0.704389,0.121666,1.0],[0.59998,0.49468,0.8226,0.581519,1.0,0.88237,0.577274,0.103913,0.64334,0.114697,0.871154],[0.642816,0.359983,0.637129,1.0,0.753508,0.843136,0.380199,0.125004,0.545674,1.0,0.472124],[0.683539,0.464943,0.605542,0.913044,0.717383,0.962815,0.542806,0.140616,0.688408,0.101311,0.537962],[0.551276,0.472788,0.544169,0.931778,0.948618,1.0,0.634532,0.171292,0.769482,0.1588,0.398531],[0.827778,0.782173,0.632718,0.827087,0.63105,0.564079,0.857467,0.171558,1.0,0.146607,0.677535],[0.979054,0.825398,0.661772,0.618045,0.442439,0.536564,0.785523,0.157657,0.841881,0.169415,0.943462],[1.0,0.945808,0.606223,0.62468,0.424592,0.513683,0.907612,0.144896,0.800038,0.184193,0.977759],[0.980316,1.0,0.649539,0.453147,0.435733,0.518114,0.781028,0.141974,0.765122,0.196504,0.890751]];

const BIRTH_GROUPS=['东非','西亚','南亚','中国','东亚其他','欧洲','北非','美洲','东南亚','大洋洲','西非'];
const BIRTH_GROUP_WEIGHTS=BIRTH_GROUPS.map((_,i)=>[BIRTH_GEOGRAPHY_MASS.reduce((sum,year)=>sum+year[i],0),i]);
function birthGroup(person){
  if(person.region==='东亚')return person.profile.startsWith('china')?3:4;
  return BIRTH_GROUPS.indexOf(person.region);
}
function acceptsBirthDate(person,group,rng=Math.random){
  return rng()<BIRTH_GEOGRAPHY_ACCEPT[person.birthPeriod][group];
}
function rollBirthGroup(rng=Math.random){
  return weighted(BIRTH_GROUP_WEIGHTS,rng);
}

const {BASE_CARD_WEIGHTS,NAME_PACK_WEIGHTS,PACK_KINDS,FAMOUS_PACK_ODDS,packKind,packCards,packTiers,rollCardTier}=createPackRules(RARITIES,weighted);
function inverseRankMultiplier(value){
  let coefficient=0n,nextCoefficient=1n,divisor=TOTAL_BIG,nextDivisor=value;
  while(nextDivisor){
    const quotient=divisor/nextDivisor;
    [divisor,nextDivisor]=[nextDivisor,divisor-quotient*nextDivisor];
    [coefficient,nextCoefficient]=[nextCoefficient,coefficient-quotient*nextCoefficient];
  }
  return (coefficient+TOTAL_BIG)%TOTAL_BIG;
}
const RANK_SOURCES=ABILITIES.concat(ATTRIBUTES).map(entry=>({
  offset:entry.offset,inverse:inverseRankMultiplier(entry.multiplier),
}));
const INNATE_RANK_SOURCES=RANK_SOURCES.slice(0,TRAITS.length);
const HISTORICAL_TIERS=Array.from({length:RARITIES.length},()=>[]);
// Every curated identity that has a card in a tier, so a filtered pack can
// offer the same pool as an unfiltered one instead of only the few curated names.
const HISTORICAL_TIER_IDS=Array.from({length:RARITIES.length},()=>new Set());
for(const [id] of HISTORICAL_ROWS){
  const identity=identityOf(id),ages=historicalAgeBoundaries(identity);
  for(let i=1;i<ages.length;i++){
    const start=ages[i-1],span=ages[i]-start;
    const {tier,score}=snapshot(identity,start);
    HISTORICAL_TIERS[tier].push([span/(identity.maxAge+1),{identity,start,span,score}]);
    HISTORICAL_TIER_IDS[tier].add(identity.id);
  }
}
const drawFamousPack=createFamousDraw(HISTORICAL_TIERS,retiredHistoricalIds,birthGroup,snapshot);
const HISTORICAL_TIER_MASS=HISTORICAL_TIERS.map(pool=>pool.reduce((sum,[weight])=>sum+weight,0));
// CBDB cards are drawn from their own pool and never enter HISTORICAL_TIERS,
// so the startup snapshot pass and the famous/UR pools stay exactly as before.
// The binary exposes each tier as a contiguous range of CARD records.
function historicalStage(identity,age){
  let start=0;
  for(const boundary of historicalAgeBoundaries(identity))if(boundary<=age)start=boundary;
  return identity.id+':'+start;
}
// Collection rules: the exact same person at the exact same age counts as a duplicate.
// The same person at a different age is a different card and can be collected again.
function ownedHistoricalStages(keys){
  return new Set(Array.isArray(keys)?keys.filter(validKey):[]);
}
// A CBDB or Wikipedia person is drawn at a random lived age inside the pack's
// age range. Both pools expose each rarity as a contiguous range of CARD rows.
function drawExtraCandidate(countAt,rowAt,tier,{groups=null,owned=new Set(),accepts=()=>true,ageRange=null,rng=Math.random,tries=80,excludeIds=null}={}){
  const count=countAt(tier);
  if(!count)return null;
  for(let n=0;n<tries;n++){
    const row=rowAt(tier,Math.floor(rng()*count));
    const identity=historicalIdentity(row);
    if(retiredHistoricalIds.has(identity.id)||excludeIds?.has(identity.id)||groups&&!groups.includes(birthGroup(identity)))continue;
    const min=ageRange?Math.max(0,ageRange[0]):0;
    const max=ageRange?Math.min(identity.maxAge,ageRange[1]):identity.maxAge;
    if(min>max)continue;
    const person=snapshot(identity,min+Math.floor(rng()*(max-min+1)));
    if(person.tier!==tier||owned.has(personKey(person))||!accepts(person))continue;
    return person;
  }
  return null;
}
function drawCbdbCandidate(tier,options){
  return drawExtraCandidate(cbdbTierCount,cbdbRowAt,tier,options);
}
function drawWikiCandidate(tier,options){
  return drawExtraCandidate(wikiTierCount,wikiRowAt,tier,options);
}
// The real card pool has no N: every recorded person is R or better. Draws
// below only ever return people that exist in cards.bin. The simulated 100
// billion population is still readable for old saves, but never drawn.
const NORMAL_POOL_TRIES=1200;
function drawCuratedCandidate(tier,{groups=null,owned=new Set(),accepts=()=>true,ageRange=null,rng=Math.random,tries=120,excludeIds=null}={}){
  const base=HISTORICAL_TIERS[tier];
  if(!base?.length)return null;
  const pool=groups?base.filter(([,entry])=>groups.includes(birthGroup(entry.identity))):base;
  if(!pool.length)return null;
  for(let n=0;n<tries;n++){
    const {identity,start,span}=weighted(pool,rng);
    if(retiredHistoricalIds.has(identity.id)||excludeIds?.has(identity.id))continue;
    const min=ageRange?Math.max(0,ageRange[0]):0;
    const max=ageRange?Math.min(identity.maxAge,ageRange[1]):identity.maxAge;
    if(min>max)continue;
    const person=snapshot(identity,min+Math.floor(rng()*(max-min+1)));
    if(person.tier!==tier||owned.has(personKey(person))||!accepts(person))continue;
    return person;
  }
  return null;
}
function drawRealCandidate(tier,{groups=null,owned=new Set(),accepts=()=>true,ageRange=null,rng=Math.random,tries=NORMAL_POOL_TRIES,excludeIds=null}={}){
  const t=Math.max(1,Math.min(4,tier));
  if(t===4)return drawHistoricalUR(owned,{groups,accepts,ageRange,rng,excludeIds});
  const options={groups,owned,accepts,ageRange,rng,tries,excludeIds};
  const sources=[];
  if(HISTORICAL_TIERS[t]?.length)sources.push([HISTORICAL_TIER_MASS[t],()=>drawCuratedCandidate(t,options)]);
  if(cbdbTierCount(t))sources.push([cbdbTierCount(t),()=>drawCbdbCandidate(t,options)]);
  if(wikiTierCount(t))sources.push([wikiTierCount(t),()=>drawWikiCandidate(t,options)]);
  const left=sources.slice();
  while(left.length){
    const index=weighted(left.map(([weight],i)=>[weight,i]),rng);
    const person=left[index][1]();
    if(person)return person;
    left.splice(index,1);
  }
  return null;
}
function drawNamedCandidate(tier,weights,owned=new Set(),groups=null,excludeIds=null){
  if(!weights[tier])return null;
  return drawRealCandidate(tier,{groups,owned,excludeIds});
}
// Filtered (country / era / themed) packs need a stable pool to sample from.
// Build a light id index lazily the first time one is opened.
let REAL_INDEX=null;
function realIndex(){
  if(REAL_INDEX)return REAL_INDEX;
  const list=[];
  for(let tier=1;tier<=3;tier++){
    for(const id of HISTORICAL_TIER_IDS[tier]){
      if(retiredHistoricalIds.has(id))continue;
      const identity=identityOf(id);
      list.push({id,tier,country:identity.historical?.country,region:identity.region,birthMonth:identity.birthMonth,female:identity.female?1:0});
    }
    for(let i=0;i<cbdbTierCount(tier);i++){
      const row=cbdbRowAt(tier,i);
      if(!retiredHistoricalIds.has(row[0]))list.push({id:row[0],tier,country:row[11],region:row[10],birthMonth:row[4],female:row[12]?1:0});
    }
    for(let i=0;i<wikiTierCount(tier);i++){
      const row=wikiRowAt(tier,i);
      if(!retiredHistoricalIds.has(row[0]))list.push({id:row[0],tier,country:row[11],region:row[10],birthMonth:row[4],female:row[12]?1:0});
    }
  }
  REAL_INDEX=list;
  return list;
}
const FILTER_POOLS=new Map();
function filterPool(tier,f){
  const key=[tier,f.countries?f.countries.join(','):'',f.from??'',f.to??'',f.female===undefined?'':String(f.female)].join('|');
  let pool=FILTER_POOLS.get(key);
  if(pool)return pool;
  pool=realIndex().filter(entry=>entry.tier===tier
    &&(!f.countries||f.countries.includes(entry.country))
    &&(f.from===undefined||f.from===null||entry.birthMonth>=f.from*12)
    &&(f.to===undefined||f.to===null||entry.birthMonth<f.to*12)
    &&(f.female===undefined||!!entry.female===f.female));
  FILTER_POOLS.set(key,pool);
  return pool;
}
function drawFilteredReal(tier,f,owned,fits,rng=Math.random,excludeIds=null){
  const t=Math.max(1,Math.min(4,tier));
  // The pool mixes the curated people with CBDB and Wikipedia, so a country
  // pack no longer draws from the handful of curated names in that country.
  const pool=filterPool(t,f);
  if(!pool.length)return null;
  // Prefer someone new, but a thin country or theme should still honour its
  // own filter rather than fall through to an unrelated base-pack person.
  for(const allowOwned of [false,true]){
    const start=Math.floor(rng()*pool.length),tries=Math.min(pool.length,f.test?600:240);
    for(let n=0;n<tries;n++){
      const entry=pool[(start+n)%pool.length];
      const identity=identityOf(entry.id);
      if(excludeIds?.has(identity.id))continue;
      if(f.countries){if(!f.countries.includes(identity.historical.country))continue;}
      else if(!filterAccepts(f,identity))continue;
      for(const age of filterAges(f,identity,true)){
        const person=snapshot(identity,age);
        if(person.tier!==t||!allowOwned&&owned.has(personKey(person))||!fits(person))continue;
        return person;
      }
    }
  }
  return null;
}
const REAL_NAME_INDEX=new Map();
let REAL_NAMES_READY=false;
const normName=name=>String(name||'').normalize('NFKC').toLowerCase().replace(/[\s·•・.\-]/g,'');
function realNames(){
  if(REAL_NAMES_READY)return REAL_NAME_INDEX;
  const add=(name,id)=>{
    if(!name||retiredHistoricalIds.has(id))return;
    const key=normName(name);if(!key)return;
    let list=REAL_NAME_INDEX.get(key);
    if(!list){list=[];REAL_NAME_INDEX.set(key,list);}
    list.push(id);
  };
  const addRow=row=>{add(row[1],row[0]);add(row[16],row[0]);add(row[20],row[0]);};
  for(const row of HISTORICAL_ROWS)addRow(row);
  for(let tier=1;tier<=3;tier++){
    for(let i=0;i<cbdbTierCount(tier);i++)addRow(cbdbRowAt(tier,i));
    for(let i=0;i<wikiTierCount(tier);i++)addRow(wikiRowAt(tier,i));
  }
  REAL_NAMES_READY=true;
  return REAL_NAME_INDEX;
}
function namesakeIds(name){
  return realNames().get(normName(name))??[];
}

function drawTierId(tier){
  if(tier<2||Math.random()<.18)return 1+Math.floor(Math.random()*TOTAL);
  const longLife=LONGEVITY_IDS[tier];
  if(longLife.length&&Math.random()<.17)return pick(longLife,Math.random);
  const source=pick(Math.random()<.64?INNATE_RANK_SOURCES:RANK_SOURCES,Math.random);
  const minimum=RARITIES[tier+1]?.threshold??0;
  const rank=minimum+1+Math.floor(Math.random()*(RARITIES[tier].threshold-minimum));
  const rankIndex=(BigInt(rank-1)-source.offset+TOTAL_BIG)%TOTAL_BIG;
  return Number(rankIndex*source.inverse%TOTAL_BIG)+1;
}
// SR and above come from the gifted blocks: hundreds of thousands of SSR, tens of millions of SR, each a fixed person.
const GIFT_INVERSE=inverseRankMultiplier(GIFT_MULT);
const giftId=slot=>Number(((BigInt(slot)-GIFT_OFFSET+TOTAL_BIG)%TOTAL_BIG)*GIFT_INVERSE%TOTAL_BIG)+1;
function drawGifted(tier,group,owned){
  const block=GIFT_BLOCKS.find(([t])=>t===tier);if(!block)return null;
  const id=giftId(giftSlotAt(tier,Math.random()));
  const identity=identityOf(id);
  if(identity.historical||group!==undefined&&(birthGroup(identity)!==group||!acceptsBirthDate(identity,group)))return null;
  for(let n=0;n<10;n++){
    const p=drawSnapshot(identity);
    if(p.tier===tier&&!owned?.has(personKey(p)))return p;
  }
  for(const f of [.3,.5,.7,.9]){
    const p=snapshot(identity,Math.floor(identity.maxAge*f));
    if(p.tier===tier&&!owned?.has(personKey(p)))return p;
  }
  return null;
}
function drawTierCandidate(tier,group,owned,excludeIds=null){
  return drawRealCandidate(tier,{groups:group===undefined?null:[group],owned:owned??new Set(),excludeIds});
}

// Weighted simulated population score frequencies, excluding named records.
const SCORE_HISTOGRAM=[0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01,0.01003,0,0.001733,0.001461,0.001221,0.001031,0.0008497,0.0007033,0.0005773,0.00049,0.0003823,0.0003257,0.000263,0.0001973,0.0001637,0.0001287,9.5e-05,8.567e-05,6.833e-05,4.833e-05,3.033e-05,2.867e-05,2.467e-05,1.333e-05,1.2e-05,8.667e-06,5.333e-06,6.333e-06,3.667e-06,3e-06,2e-06,1.667e-06,6.667e-07,6.667e-07,1e-06,1e-06,1e-06,3.333e-07,1e-06,3.333e-07,3.333e-07];

const ORDINARY_POPULATION=TOTAL-HISTORICAL_FAME_ORDER.length;
const HISTORICAL_LIFETIMES=HISTORICAL_ROWS.flatMap(row=>row[7]===null?[]:[Math.max(1,row[7]-row[4])]);
const HISTORICAL_SCORE_HISTOGRAM=[];
for(const [weight,{score}] of HISTORICAL_TIERS.flat()){
  HISTORICAL_SCORE_HISTOGRAM[score]=(HISTORICAL_SCORE_HISTOGRAM[score]??0)+weight;
}

function scorePlacement(score){
  let above=0,below=0,tied=0;
  const length=Math.max(SCORE_HISTOGRAM.length,HISTORICAL_SCORE_HISTOGRAM.length);
  for(let i=0;i<length;i++){
    const ordinary=(SCORE_HISTOGRAM[i]??0)*ORDINARY_POPULATION,famous=HISTORICAL_SCORE_HISTOGRAM[i]??0;
    const ordinaryScore=Math.min(i,CARD_SCORE_THRESHOLDS[4]-1);
    if(ordinaryScore>score)above+=ordinary;
    else if(ordinaryScore<score)below+=ordinary;
    else tied+=ordinary;
    if(i>score)above+=famous;
    else if(i<score)below+=famous;
    else tied+=famous;
  }
  return {above,below,tied,total:TOTAL};
}

// Distribution of the sum of the twelve uniform draws in the lifespan model.
const UNIFORM_12_COEFFICIENTS=[1,-12,66,-220,495,-792,924];
function uniformSumCdf(x){
  if(x<=0)return 0;
  if(x>=12)return 1;
  if(x>6)return 1-uniformSumCdf(12-x);
  let sum=0;
  for(let k=0;k<=Math.floor(x);k++)sum+=UNIFORM_12_COEFFICIENTS[k]*(x-k)**12;
  return clamp(sum/479001600,0,1);
}
function lifespanSurvival(months){
  if(months<1)return 1;
  if(months>=122*12)return 0;
  const underFive=1-Math.sqrt(Math.min(1,months/59));
  const youth=(clamp((months-59)/120,0,1));
  const young=1-(Math.sqrt(.64+.8*youth)-.8)/.4;
  const years=(months+.5)/12;
  let last=0,survival=0;
  for(const {epoch,last:end} of BIRTH_PERIODS){
    const [start,,,,,infantRate,youngRate,mean]=epoch;
    const spread=start>=1951?13:16;
    const adult=months<180?1:.491*gompertzSurvival(years,mean+1.8)+.509*gompertzSurvival(years,mean-1.8);
    survival+=(end-last)/TOTAL*(infantRate*underFive+youngRate*young+(1-infantRate-youngRate)*adult);
    last=end;
  }
  return clamp(survival,0,1);
}
function lifespanPlacement(months){
  const longer=lifespanSurvival(months);
  const asLong=lifespanSurvival(months-1);
  let above=longer*ORDINARY_POPULATION;
  let below=(1-asLong)*ORDINARY_POPULATION;
  let tied=(asLong-longer)*ORDINARY_POPULATION;
  for(const life of HISTORICAL_LIFETIMES){
    if(life>months)above++;
    else if(life<months)below++;
    else tied++;
  }
  return {above,below:TOTAL-above-tied,tied,total:TOTAL};
}

// Verified fallback snapshots grouped by tier, birthplace, and drama requirement.


// At least one card of drama 6+ every 3-6 packs, and one of 9+ every 9-12 packs.
const DRAMA_WINDOWS=[
  {low:6,high:7,minimum:3,maximum:6},
  {low:9,high:9,minimum:9,maximum:12},
];
const DRAMA_RESERVE_LEVELS=[0,2,4,6,7,9];
const reserveLevel=drama=>Math.max(0,DRAMA_RESERVE_LEVELS.findIndex(level=>level>=drama));
const normalizeName=name=>name.normalize('NFKC').replace(/[\s·・.'’\-]/g,'').toLowerCase();
const famousNames=new Set(HISTORICAL_ROWS.map(row=>normalizeName(row[1])));
const vividBynames=new Set(['岩雀','赤石','小鹿','北风','芦苇','细雨','白羽','星火','稻香','雨季','白鹭','河湾','木棉','玉米','雨水','白云','山谷','白石']);
function nameDrama(person){
  if(person.historical)return 0;
  const full=normalizeName(person.name);
  if(famousNames.has(full))return 3;
  const parts=person.name.split('·');
  if(new Set(parts).size<parts.length)return 3;
  if(/(.{2,})\1/u.test(full))return 2;
  if(parts.length>1&&parts.some(part=>vividBynames.has(part)))return 1;
  return 0;
}
function serialDrama(id){
  const digits=String(id);
  let score=0;
  const repeated=/(\d)\1{3,}/g;for(let match;(match=repeated.exec(digits));)score=Math.max(score,Math.min(3,match[0].length-3));
  for(let i=0;i<digits.length-3;i++){
    for(let length=4;length<=7&&i+length<=digits.length;length++){
      const run=digits.slice(i,i+length);
      if('0123456789'.includes(run)||'9876543210'.includes(run))score=Math.max(score,Math.min(3,length-3));
      if(length>=5&&run===[...run].reverse().join(''))score=Math.max(score,length>=7?2:1);
    }
  }
  if(/(\d{2})\1\1\1|(\d{3})\2\2|123321|314159|5201314/.test(digits))score=Math.max(score,3);
  else if(/(\d{2})\1\1|(\d{3})\2|12121|89898|24680|13579|8888|6666/.test(digits))score=Math.max(score,2);
  else if(/(\d{2})\1|1314|520520|250250|6767/.test(digits))score=Math.max(score,1);
  return score;
}
function wishDrama(person){
  const [body,intellect,happiness,fame]=person.attributes.map(item=>item.score);
  const {remaining,life,wishKind,age}=person;
  if(!wishKind)return 0;
  const future=['longLife','familyLives','stayTogether','seeFuture','returnHome','growUp'].includes(wishKind);
  if(remaining!==null){
    if(remaining<=12&&future)return remaining<=1?9:remaining<=3?8:5;
    if(remaining<=36&&['longLife','growUp','stayTogether'].includes(wishKind))return 3;
    if(remaining<=6&&['heal','care'].includes(wishKind))return body<=20?5:3;
    if(remaining<=6&&['money','recognition'].includes(wishKind))return 3;
    if(life>=1128&&age>=1080&&wishKind==='longLife')return 2;
  }
  if(wishKind==='quiet'&&fame>=95)return fame>=119?4:3;
  if(wishKind==='strength'&&body<=12)return body<=4?3:2;
  if(wishKind==='recognition'&&fame<=12&&intellect>=80)return 3;
  if(wishKind==='learn'&&intellect<=9)return 2;
  if(wishKind==='food'&&happiness<=20)return 1;
  return 0;
}
function talentDrama(person){
  if(person.historical)return 0;
  let score=0;
  for(const tag of person.tags)if(tag.early)score=Math.max(score,Math.min(6,3+tag.tier));
  const talent=careerTalent(person.tags,person.year,person.age);
  if(talent&&!talent.fits.test(person.role))score=Math.max(score,Math.min(6,2+talent.tag.tier));
  return score;
}
function dramaScore(person){
  const [body,intellect,happiness,fame,looks,luck]=person.attributes.map(attribute=>attribute.score);
  const high=Math.max(body,intellect,happiness,fame,looks,luck),low=Math.min(body,intellect,happiness,fame,looks,luck);
  const {life,remaining,age,wishKind,tags}=person;
  let score=nameDrama(person)+serialDrama(person.id)+wishDrama(person)+talentDrama(person);
  if(high>=99&&low<=4)score+=3;
  else if(high>=95&&low<=8)score+=2;
  else if(high>=88&&low<=14||happiness>=78&&body<=28||intellect>=84&&fame<=22)score+=1;
  else if(looks>=93&&luck<=10||luck>=96&&happiness<=8)score+=1;

  if(life!==null){
    if(life<=24&&age<12&&tags.length>=2){
      score+=3+Math.min(2,tags.length-2);
    }
    if(happiness>=99&&remaining<=12){
      score+=remaining<=3?(age<360?5:4):3;
    }
    if(life>=984&&body<=38)score+=body<=10?3:body<=23?2:1;
    if(life>=72&&life<=360&&body>=70)score+=body>=91?2:1;
    if(remaining<=3&&age>=72)score++;
  }
  if(happiness<=26&&['stayTogether','familyLives','returnHome','quiet','play'].includes(wishKind))score++;
  if(age>=768&&happiness>=78)score+=1;
  return Math.min(score,10);
}
function dramaRoll(low,high){
  return low+Math.floor(Math.random()*(high-low+1));
}
function dramaState(raw){
  const left=DRAMA_WINDOWS.map((window,i)=>{
    const value=raw?.left?.[i];
    return Number.isInteger(value)&&value>0&&value<=window.maximum?value:dramaRoll(window.minimum,window.maximum);
  });
  const targets=DRAMA_WINDOWS.map(({low,high},i)=>{
    const value=raw?.targets?.[i];
    return Number.isInteger(value)&&value>=low&&value<=high?value:dramaRoll(low,high);
  });
  return {left,targets,queue:validDramaQueue(raw?.queue)};
}
function validDramaQueue(keys){
  return Array.isArray(keys)?keys.filter(key=>validKey(key)&&historicalById.has(Number(key.split(':')[0]))):[];
}
function requiredDrama(state){
  return Math.max(0,...state.targets.map((target,i)=>state.left[i]===1?target:0));
}
function drawDramaticPack(state,seenWishes,weights=BASE_CARD_WEIGHTS,recentNames=new Set(),owned=new Set(),groups=null,keepUR=false,cbdbChance=0,wikiChance=0,excludeIds=null){
  if(!weights.some(w=>w>0))weights=[0,1,0,0,0];
  const tier=rollCardTier(weights);
  const minimum=requiredDrama(state);
  const group=groups?weighted(BIRTH_GROUP_WEIGHTS.filter(([,g])=>groups.includes(g)),Math.random):rollBirthGroup();
  const named=tier===4?drawHistoricalUR(owned,{groups,allowOutside:keepUR,excludeIds}):drawNamedCandidate(tier,weights,owned,groups,excludeIds);
  const queue=state.queue.slice();
  if(named)queue.push(personKey(named));
  if(cbdbChance&&tier>0&&tier<4&&!named&&(!groups||groups.includes(3))&&Math.random()<cbdbChance){
    const person=drawCbdbCandidate(tier,{groups,owned,excludeIds,accepts:p=>!recentNames.has(p.name)&&dramaScore(p)>=minimum});
    if(person)return {person:availableWish(person,new Set(seenWishes.slice(-RECENT_WISH_LIMIT))),queue};
  }
  if(wikiChance&&tier>0&&tier<4&&!named&&Math.random()<wikiChance){
    const person=drawWikiCandidate(tier,{groups,owned,excludeIds,accepts:p=>!recentNames.has(p.name)&&dramaScore(p)>=minimum});
    if(person)return {person:availableWish(person,new Set(seenWishes.slice(-RECENT_WISH_LIMIT))),queue};
  }
  for(const [i,key] of queue.entries()){
    const person=loadPerson(key);
    if(!person.historical||person.tier!==tier||owned.has(personKey(person))||excludeIds?.has(person.id)||groups&&!groups.includes(birthGroup(person)))continue;
    if(dramaScore(person)<minimum){
      const nearEnd=snapshot(person,person.maxAge);
      if(nearEnd.tier!==tier||dramaScore(nearEnd)<minimum)continue;
      queue.splice(i,1);
      return {person:nearEnd,queue};
    }
    queue.splice(i,1);
    return {person,queue};
  }
  if(tier===4){
    if(named)return {person:named,queue:queue.filter(key=>key!==personKey(named))};
    return drawDramaticPack(state,seenWishes,weights.map((w,i)=>i<4?w:0),recentNames,owned,groups,false,cbdbChance,wikiChance,excludeIds);
  }
  const seen=new Set(seenWishes.slice(-RECENT_WISH_LIMIT));
  const preferred=minimum||(Math.random()<.48?2:0);
  // candidates from another birthplace are rejected cheaply, so a small region gets many more of them
  for(let i=0,tried=0;i<8000&&tried<480;i++){
    const person=drawTierCandidate(tier,group,owned,excludeIds);
    if(person)tried++;
    if(!person||person.tier!==tier||recentNames.has(person.name)||owned.has(personKey(person))||excludeIds?.has(person.id))continue;
    if(dramaScore(person)<preferred){
      if(preferred<6||person.life===null)continue;
      const late=snapshot(person,person.maxAge);
      if(late.tier!==tier||dramaScore(late)<preferred)continue;
      return {person:availableWish(late,seen),queue};
    }
    return {person:availableWish(person,seen),queue};
  }
  // Real pools only: a thin region falls back to its own tier, then lower
  // tiers, then any recorded person. Never a simulated 100-billion person.
  for(let t=tier;t>=1;t--){
    const person=drawRealCandidate(t,{groups,owned,excludeIds});
    if(person)return {person:availableWish(person,seen),queue};
  }
  for(let t=4;t>=1;t--){
    const person=drawRealCandidate(t,{owned,excludeIds});
    if(person)return {person:availableWish(person,seen),queue};
  }
  // Every recorded person is already in this pack: repeat one rather than fail.
  const person=drawRealCandidate(1,{owned:new Set()});
  return {person:availableWish(person,seen),queue};
}
function advanceDrama(state,person,queue){
  const score=dramaScore(person);
  const completed=state.left.map((left,i)=>score>=(left===1?state.targets[i]:DRAMA_WINDOWS[i].low));
  const left=DRAMA_WINDOWS.map((window,i)=>completed[i]?dramaRoll(window.minimum,window.maximum):Math.max(1,state.left[i]-1));
  const targets=DRAMA_WINDOWS.map(({low,high},i)=>completed[i]?dramaRoll(low,high):state.targets[i]);
  return {left,targets,queue};
}

const STORE='human-archive-pixel-2';
let storageIssue=false;
function validKey(key){
  if(typeof key!=='string'||!/^\d{1,12}:\d{1,4}$/.test(key))return false;
  const [id,age]=key.split(':').map(Number);
  return supportedPersonId(id)&&age<122*12&&!retiredHistoricalIds.has(id);
}
function validPackKey(key){
  if(typeof key!=='string')return false;
  const [kind,cards,extra]=key.split(':');
  if(!owns(PACK_KINDS,kind))return false;
  return PACK_KINDS[kind].famous?cards==='1'&&extra===undefined:
    [1,3,5,10].includes(Number(cards));
}
function validPack(keys){
  return Array.isArray(keys)&&[1,5].includes(keys.length)&&keys.every(validKey);
}
const BASIC_PACK='base:1',BASE_START=10;
// a pity that was never saved belongs to a player who started before it existed: off
const readPity=(p,cap,keys)=>p&&typeof p==='object'&&!p.off?{off:false,boost:Math.max(0,Math.min(cap,Number(p.boost)||0))}:{off:p?true:keys.length>0,boost:0};
function readUrPity(value,keys,gifted){
  if(value===-1||Number.isInteger(value)&&value>=0&&value<=500)return value;
  const gifts=new Set(gifted);
  return keys.some(key=>!gifts.has(key)&&loadPerson(key).tier===4)?-1:0;
}
const QUEST_METRICS=['packs','ten','gold','blue','market','share','gift','fav','cards'];
const readQuestBase=base=>{
  if(!base||typeof base!=='object')return null;
  const out={};
  for(const key of QUEST_METRICS)if(Number.isSafeInteger(base[key])&&base[key]>=0)out[key]=base[key];
  return out;
};
function readQuests(raw){
  const q=raw&&typeof raw==='object'?raw:{};
  const ids=value=>Array.isArray(value)?[...new Set(value.filter(id=>typeof id==='string'&&QUEST_BY_ID[id]))].slice(0,3):[];
  return {day:typeof q.day==='string'?q.day.slice(0,12):'',week:typeof q.week==='string'?q.week.slice(0,12):'',
    dailyBase:readQuestBase(q.dailyBase),weeklyBase:readQuestBase(q.weeklyBase),
    dailyClaimed:ids(q.dailyClaimed),weeklyClaimed:ids(q.weeklyClaimed),
    dailyBonus:q.dailyBonus===true,weeklyBonus:q.weeklyBonus===true};
}
function readSets(raw){
  const claimed={};
  for(const [id,n] of Object.entries(raw?.claimed&&typeof raw.claimed==='object'?raw.claimed:{}))
    if(SET_BY_ID[id]&&Number.isInteger(n)&&n>=0&&n<=SET_BY_ID[id].milestones.length)claimed[id]=n;
  return {claimed};
}
function readTitles(raw){
  const owned=Array.isArray(raw?.owned)?[...new Set(raw.owned.filter(id=>typeof id==='string'&&SET_TITLE_IDS.has(id)))]:[];
  const equipped=typeof raw?.equipped==='string'&&owned.includes(raw.equipped)?raw.equipped:null;
  return {owned,equipped};
}
const freshQuests=()=>({day:'',week:'',dailyBase:null,weeklyBase:null,dailyClaimed:[],weeklyClaimed:[],dailyBonus:false,weeklyBonus:false});
const freshSave=()=>({keys:[],favorites:[],pending:null,draws:0,sound:true,guideSeen:false,wishHistory:[],cardWishes:{},drama:dramaState(),packs:{'base:1':BASE_START},baseLimited:true,chests:0,pity:{off:false,boost:0},pitySR:{off:false,boost:0},urPity:0,currentPack:'base:1',market:null,gifted:[],pastLives:{},nameOverrides:{},freeUsed:[],giftDay:null,trophy:null,level:{lv:1,charge:0},parked:{},quests:freshQuests(),sets:{claimed:{}},titles:{owned:[],equipped:null}});
function normalizeSave(raw){
  const keys=Array.isArray(raw.keys)?[...new Set(raw.keys.filter(validKey))]:[];
  const present=new Set(keys);
  const favorites=Array.isArray(raw.favorites)?[...new Set(raw.favorites.filter(key=>present.has(key)))]:[];
  const validWish=id=>Number.isInteger(id)&&id>=0&&id<WISH_BY_ID.length;
  const cardWishes=Object.fromEntries(Object.entries(raw.cardWishes??{}).filter(([key,id])=>present.has(key)&&validWish(id)&&id>0));
  const wishHistory=Array.isArray(raw.wishHistory)?raw.wishHistory.slice(-RECENT_WISH_LIMIT).map(id=>validWish(id)?id:0):
    keys.slice(-RECENT_WISH_LIMIT).map(key=>applyWish(loadPerson(key),cardWishes[key]).wishId);
  const drama=dramaState(raw.drama);
  const packs=Object.fromEntries(Object.entries(raw.packs??{}).filter(([key,count])=>validPackKey(key)&&Number.isInteger(count)&&count>0));
  if(raw.baseLimited!==true)packs['base:1']=BASE_START; // the basic pack used to be endless: every player starts the limited version with ten
  const currentPack=validPackKey(raw.currentPack)&&packs[raw.currentPack]?raw.currentPack:(Object.keys(packs)[0]??'base:1');
  const rm=raw.market,str=v=>typeof v==='string'?v.slice(0,24):'';
  const market=rm&&Array.isArray(rm.offers)&&rm.offers.length===6&&rm.offers.every(validPackKey)?{slot:str(rm.slot),offers:rm.offers.slice(),claimed:Array.isArray(rm.claimed)?rm.claimed.filter(i=>Number.isInteger(i)&&i>=0&&i<6):[],goldClaimLevel:readGoldClaimLevel(rm),baseAt:Number.isFinite(rm.baseAt)?rm.baseAt:0}:null;
  const rt=raw.trophy,cnt=v=>Number.isSafeInteger(v)&&v>=0?v:0,cmap=(o,max)=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k,v])=>k.length<12&&Number.isSafeInteger(v)&&v>=0&&v<max).slice(0,80));
  const trophy=rt&&typeof rt==='object'?{seen:cmap(rt.seen,20),n:rt.n&&typeof rt.n==='object'?cmap(rt.n,1e9):null,legacy:rt.n?undefined:{market:cnt(rt.market),gifts:cnt(rt.gifts),ads:cnt(rt.ads),streak:cnt(rt.streak)},kinds:Array.isArray(rt.kinds)?rt.kinds.filter(k=>typeof k==='string'&&!!PACK_KINDS[k]).slice(0,200):[],day:typeof rt.day==='string'?rt.day.slice(0,12):''}:null;
  const level=raw.level&&Number.isSafeInteger(raw.level.lv)&&raw.level.lv>=1&&Number.isInteger(raw.level.charge)&&raw.level.charge>=0&&raw.level.charge<10?{lv:raw.level.lv,charge:raw.level.charge,tints:Array.isArray(raw.level.tints)?raw.level.tints.slice(0,raw.level.charge).map(t=>Math.max(0,Math.min(4,t|0))):[]}:{lv:1,charge:0,tints:[]};
  const freeUsed=Array.isArray(raw.freeUsed)?raw.freeUsed.filter(k=>typeof k==='string'&&k.length<20).slice(0,20):[];
  const giftDay=raw.giftDay&&typeof raw.giftDay.day==='string'&&Number.isInteger(raw.giftDay.count)?{day:raw.giftDay.day.slice(0,12),count:Math.max(0,raw.giftDay.count)}:null;
  const pastLives=Object.fromEntries(Object.entries(raw.pastLives??{}).filter(([key,name])=>present.has(key)&&typeof name==='string').map(([key,name])=>[key,name.slice(0,20)]));
  const nameOverrides=Object.fromEntries(Object.entries(raw.nameOverrides??{}).filter(([key,name])=>present.has(key)&&typeof name==='string').map(([key,name])=>[key,name.slice(0,20)]));
  const gifted=Array.isArray(raw.gifted)?raw.gifted.filter(key=>present.has(key)):[];
  const urPity=readUrPity(raw.urPity,keys,gifted);
  // a pre-drawn pack keeps all of its cards, so neither a reload nor a detour can redraw it
  const readPending=p=>validPack(p?.cards)?{cards:p.cards.slice(0,1),queue:validDramaQueue(p.queue),name:typeof p.name==='string'?p.name.slice(0,20):undefined,wishId:p.wishId,pack:validPackKey(p.pack)?p.pack:'base:1',
    rest:Array.isArray(p.rest)&&p.rest.length<10&&p.rest.every(c=>c&&validPack([c.key])&&Number.isInteger(c.tier))?p.rest.map(c=>({key:c.key,wishId:c.wishId,queue:validDramaQueue(c.queue),tier:c.tier===4?loadPerson(c.key).tier:c.tier})):undefined}:null;
  // Older saves could store the same person twice in one pack at different ages.
  // Drop the pre-drawn rest; it is redrawn once, without repeats, when collected.
  const uniqueRest=p=>{
    if(!p?.rest?.length)return p;
    const seen=new Set([String(p.cards[0]).split(':')[0]]);
    for(const card of p.rest){
      const id=String(card.key).split(':')[0];
      if(seen.has(id))return {...p,rest:undefined};
      seen.add(id);
    }
    return p;
  };
  let pending=uniqueRest(readPending(raw.pending));
  const parked=Object.fromEntries(Object.entries(raw.parked&&typeof raw.parked==='object'?raw.parked:{}).filter(([k])=>validPackKey(k)).map(([k,p])=>[k,uniqueRest(readPending(p))]).filter(([,p])=>p).slice(0,80));
  if(pending){
    const person=availableWish(applyWish(loadPerson(pending.cards[0]),pending.wishId),new Set(wishHistory));
    pending.wishId=person.wishId;
    if(!pending.rest&&packCards(pending.pack)<=1)pending.rest=[];
    if(!packKind(pending.pack).famous&&dramaScore(person)<requiredDrama(drama)&&!pending.rest?.length){
      const carried=pending.queue.concat(person.historical?pending.cards:[]);
      drama.queue=[...new Set([...drama.queue,...carried])];
      pending=null;
    }
  }
  return {keys,favorites,wishHistory,cardWishes,pending,draws:Number.isSafeInteger(raw.draws)&&raw.draws>=0?raw.draws:0,sound:raw.sound!==false,guideSeen:raw.guideSeen===true,drama,packs,currentPack,market,gifted,pastLives,nameOverrides,freeUsed,giftDay,trophy,level,parked,baseLimited:true,chests:Number.isSafeInteger(raw.chests)&&raw.chests>=0?raw.chests:0,pity:readPity(raw.pity,.8,keys),pitySR:readPity(raw.pitySR,.5,keys),urPity,quests:readQuests(raw.quests),sets:readSets(raw.sets),titles:readTitles(raw.titles)};
}
const saveStorage=createSaveStorage(STORE,normalizeSave,freshSave);
let save=saveStorage.load();
storageIssue=saveStorage.blocked?'read':false;
const isNamesakeCard=key=>owns(save.nameOverrides,key);
const loadCollectedPerson=key=>{const person=applyWish(loadPerson(key),save.cardWishes[key]),name=save.nameOverrides?.[key];return name&&!person.historical?{...person,name}:person;};
function storeSave(){
  try{saveStorage.write(save);storageIssue=false;}
  catch{storageIssue=saveStorage.blocked?'read':'write';}
}
const levelWeights=createLevelWeights(BASE_CARD_WEIGHTS);
function applyLevel(){BASE_CARD_WEIGHTS.splice(0,5,...levelWeights(save.level.lv));}
save.level??={lv:1,charge:0};
applyLevel();

// Romanized given and family names by language, for guessing where a typed Latin-letter name comes from.
const NAME_LANGS={
  en:['british','north'],es:['iberian','spanish'],pt:['brazil'],fr:['french'],it:['italian'],de:['europe'],ru:['russian'],tr:['turkish'],
  vi:['vietnam'],th:['thai'],tl:['filipino'],id:['indoModern','southeast'],ko:['korea'],ja:['japan'],zh:['chinaEarly','chinaImperial','chinaModern'],
  ar:['west'],fa:['persian','iran'],hi:['india','tamil'],ur:['southasiaMuslim'],ea:['eastafrica','swahili'],wa:['africa'],
};
const NAME_DICT={
  en:'john james william thomas george henry richard edward charles robert michael david daniel matthew andrew christopher joseph mark paul steven kevin brian jason ryan jack harry oliver charlie noah liam ethan mason logan tyler austin brandon justin mary elizabeth sarah emily emma olivia jessica jennifer ashley amanda megan lauren hannah grace chloe lily sophie charlotte amelia ella jane anne margaret susan karen nancy linda patricia barbara helen ruth smith jones williams brown taylor davies evans wilson johnson roberts walker wright thompson white hughes green hall wood harris clarke jackson miller davis moore anderson martin clark lewis young allen king scott baker adams nelson hill campbell mitchell carter phillips parker cook morgan bell murphy bailey cooper richardson cox howard ward peterson gray watson brooks kelly sanders price bennett barnes ross henderson coleman jenkins perry powell long patterson butler simmons foster bryant alexander russell griffin hayes myers ford hamilton graham sullivan wallace west cole stewart',
  es:'jose juan antonio francisco manuel pedro diego miguel luis fernando alonso rodrigo javier pablo carlos alejandro sergio jorge alberto raul ruben enrique ramon andres santiago mateo sebastian valentina camila sofia lucia maria carmen isabel ana juana ines catalina teresa rosa pilar dolores mercedes elena paula laura marta cristina guadalupe ximena daniela gabriela fernanda alejandra garcia fernandez gonzalez rodriguez lopez martinez sanchez perez gomez martin jimenez ruiz hernandez diaz moreno alvarez munoz romero navarro torres dominguez vazquez ramos gil ramirez serrano blanco molina morales ortega delgado castro ortiz rubio marin sanz nunez iglesias medina garrido cortes castillo santos guerrero lozano cano prieto mendez cruz flores herrera pena leon marquez cabrera gallego calvo vidal campos reyes vega fuentes carrasco diez caballero nieto aguilar pascual herrero montero lorenzo hidalgo gimenez ibanez ferrer duran santiago benitez mora vicente vargas arias carmona crespo roman pastor soto saez velasco moya soler parra esteban bravo gallardo rojas',
  pt:'joao jose antonio francisco carlos paulo pedro lucas gabriel rafael marcos luiz felipe thiago tiago danilo mateus matheus guilherme gustavo bruno rodrigo leonardo eduardo vinicius caio enzo heitor davi arthur maria ana francisca antonia adriana juliana marcia fernanda patricia aline camila bruna leticia larissa beatriz mariana gabriela vitoria isabela manuela silva santos oliveira souza sousa rodrigues ferreira alves pereira lima gomes costa ribeiro martins carvalho araujo melo barbosa cardoso rocha dias nascimento andrade moreira nunes marques machado mendes freitas cavalcanti ramos monteiro moura correia teixeira vieira pinto azevedo goncalves fernandes',
  fr:'jean pierre louis michel philippe francois jacques henri andre rene guillaume nicolas hubert etienne julien mathieu thierry olivier pascal laurent bernard christophe sebastien vincent antoine maxime alexandre benoit yves gerard marie jeanne catherine isabelle sophie camille marguerite louise antoinette claire mathilde juliette josephine helene nathalie sylvie veronique chantal brigitte celine aurelie amelie manon chloe lea martin bernard dubois thomas robert richard petit durand leroy moreau simon laurent lefebvre michel garcia david bertrand roux vincent fournier morel girard andre lefevre mercier dupont lambert bonnet francois martinez legrand garnier faure rousseau blanc guerin muller henry roussel nicolas perrin morin mathieu clement gauthier dumont lopez fontaine chevalier robin',
  it:'giuseppe giovanni antonio marco luca francesco pietro paolo lorenzo alessandro andrea matteo giulio enrico carlo filippo stefano roberto massimo davide riccardo leonardo gabriele salvatore vincenzo domenico mario luigi angelo maria giulia sofia chiara francesca lucia rosa anna eleonora bianca caterina isabella alda giuseppina giovanna valentina martina alessia federica elisa silvia rossi russo ferrari esposito bianchi romano colombo ricci marino greco bruno gallo conti deluca costa giordano mancini rizzo lombardi moretti barbieri fontana santoro mariani rinaldi caruso ferrara galli martini leone longo gentile martinelli vitale lombardo serra coppola desantis dangelo marchetti parisi villa conte ferraro ferri fabbri bianco marchi grasso valentini messina sala deangelis gatti pellegrini palumbo sanna farina rizzi monti cattaneo moretti',
  de:'hans peter klaus jurgen wolfgang dieter gunter helmut heinz karl friedrich wilhelm heinrich otto hermann ernst walter fritz ludwig johann lukas leon finn jonas felix maximilian paul elias ben noah luis emil anton jan stefan andreas thomas michael markus florian tobias sebastian matthias dirk uwe sven ursula ingrid helga gisela renate monika sabine petra claudia andrea birgit brigitte heike anja katrin julia lena hanna mia emma lea sophie marie anna laura lara greta frieda muller schmidt schneider fischer weber meyer wagner becker schulz hoffmann schafer koch bauer richter klein wolf schroder neumann schwarz zimmermann braun kruger hofmann hartmann lange schmitt werner schmitz krause meier lehmann schmid schulze maier kohler herrmann konig walter mayer huber kaiser fuchs peters lang scholz moller weiss jung hahn vogel friedrich keller gunther frank berger winkler roth beck lorenz baumann franke albrecht schuster simon ludwig bohm winter kraus martin schumacher kramer vogt stein jager otto sommer gross seidel heinrich brandt haas schreiber graf schulte dietrich ziegler kuhn kuhn pohl engel horn busch bergmann thomas voigt sauer arnold wolff pfeiffer de van der den jansen janssen visser smit bakker vries meijer bos mulder dekker brouwer kowalski nowak wisniewski wojcik kowalczyk kaminski lewandowski zielinski szymanski wozniak dabrowski kozlowski andersson johansson karlsson nilsson eriksson larsson olsson persson svensson gustafsson hansen nielsen jensen pedersen olsen larsen novak svoboda dvorak nagy kovacs toth szabo horvath',
  ru:'ivan dmitry dmitri sergey sergei alexei alexey mikhail nikolai andrei andrey vladimir boris yuri yury vasily petr pyotr alexander grigory fyodor pavel leonid viktor oleg igor anatoly evgeny yevgeny maxim artem denis roman vitaly natasha natalia olga irina tatiana tatyana anastasia ekaterina yekaterina svetlana ludmila lyudmila galina elena yelena valentina nina daria darya ksenia oksana yulia marina larisa vera nadezhda polina sofia alina ivanov petrov smirnov popov sokolov kuznetsov morozov volkov lebedev kozlov novikov fedorov mikhailov pavlov semenov stepanov orlov makarov nikolaev zakharov zaitsev solovyov borisov yakovlev grigoriev romanov vorobyov sergeev frolov alexandrov dmitriev korolev gusev kiselev ilyin maksimov polyakov sorokin vinogradov kovalev belov medvedev antonov tarasov zhukov baranov filippov komarov davydov belyaev gerasimov bogdanov osipov sidorov matveev titov markov mironov krylov kulikov karpov vlasov melnikov denisov gavrilov tikhonov kazakov afanasyev danilov savelyev timofeev fomin chernov abramov martynov efimov fedotov shcherbakov nazarov kalinin isaev chernyshev bykov maslov rodionov konovalov lazarev voronin klimov filatov ponomarev golubev kudryavtsev prokhorov naumov potapov zhuravlev ovchinnikov trofimov leonov sobolev ermakov kolesnikov goncharov emelyanov nikiforov grachev kotov grishin efremov arkhipov gromov kirillov malyshev panov moiseev rumyantsev akimov kondratyev biryukov gorbunov anisimov eremin tikhomirov galkin lukyanov mikheev skvortsov yudin belousov nesterov simonov prokofyev kharitonov knyazev tsvetkov levin mitrofanov voronov shevchenko kovalenko bondarenko tkachenko kravchenko boyko melnyk',
  tr:'mustafa ahmet ahmed mehmet hasan osman emre burak kemal arslan hakan cetin omer selim ibrahim yildirim murat bayram tarkan huseyin ali halil suleyman yusuf ismail recep ramazan kadir orhan erdogan serkan volkan baris tolga can efe kerem berk eren ayse fatma zeynep elif merve hatice emine gul sevim esra demet yurda tuba gulten feride nazli ozlem sibel derya burcu ebru gamze yasemin selin ceren yilmaz kaya demir sahin celik aydin ozturk aslan dogan koc yildiz ozkan cakir korkmaz ozdemir arslan kilic sari aksoy polat erdem kurt ozer bulut keskin unal guler tekin yavuz cetin gunes karaca tas uysal akin bozkurt durmaz kaplan',
  vi:'nguyen tran le pham hoang huynh phan vu vo dang bui do ho ngo duong ly van thi minh duc quang thanh hung tuan anh dung long nam hai son trung hieu khanh phuong linh huong lan mai hoa thu trang ngoc thuy hien tuyet hang',
  th:'somchai somsak prasert prayut thaksin chuan banharn surayud anand sarit chatchai suchinda thanom samak somkid wichai anan supachai kittisak siriporn somsri malee suda nipa yingluck pranee wanna kanya ratana boonmee srisuk chaiyaporn thongchai saengthong wongsuwan sukhum charoen kaewkla rattanakorn',
  tl:'dela delacruz cruz reyes bautista ocampo mendoza aquino marcos ramos santos villanueva castillo navarro macapagal estrada duterte rizal bonifacio aguinaldo mabini dimaculangan dimagiba bayani maganda ligaya marites jhun rommel arnel jomar mylene rowena maricel jocelyn analyn',
  id:'agung budi adi bayu hasan riza farid dharma wayan made nyoman ketut putu gede dewi sri ayu rani tika yuli wida tiwi maya rina putra saputra wijaya sari susanto setiawan hidayat kurniawan pratama santoso wibowo gunawan siregar nasution hutapea simanjuntak sitompul lubis harahap',
  ko:'kim lee park choi jung jeong kang cho yoon yun jang chang lim im han oh seo shin kwon hwang ahn an song ryu yoo hong jeon jun ko moon mun yang son bae baek huh heo nam noh roh minsu minjun jihoon seojun doyun siwoo yejun hajun jiho jiwon jieun seoyeon seoyun jiwoo hayoon minseo eunji sooyoung soojin hyejin yuna jimin taehyung jungkook hoseok namjoon seokjin yoongi',
  ja:'tanaka sato suzuki takahashi watanabe ito yamamoto nakamura kobayashi kato yoshida yamada sasaki yamaguchi matsumoto inoue kimura hayashi shimizu yamazaki mori abe ikeda hashimoto ishikawa ogawa okada goto hasegawa murakami kondo ishii saito sakamoto endo aoki fujii nishimura fukuda ota miura fujiwara okamoto matsuda nakagawa nakano harada ono tamura takeuchi kaneko wada nakayama ishida ueda morita hara shibata sakai kudo yokoyama miyazaki miyamoto uchida takagi taro ichiro jiro hiroshi takashi kenji yuki haruto sota yuto hinata riku kaito ren yamato sora hana yui aoi sakura himari mei rin yuna akari koharu mio emi yoko keiko yumiko naoko akiko tomoko hiroko kazuko michiko',
  zh:'wang li zhang liu chen yang huang zhao wu zhou xu sun ma zhu hu guo he gao lin luo zheng liang xie song tang han feng deng cao peng zeng xiao tian dong yuan pan cai jiang yu du ye cheng wei su lu ding ren shen yao jin xue jia xia fu fang zou xiong bai meng qin qiu hou jiang yin xiaoming wei jun hao yi ming hua jian ping lei jie tao bin bo chao gang qiang xin yong long fei lan mei ling hong fang yan xia na jing ting xiu juan qing xiaohong lili yuxuan zihan haoran yichen zixuan',
  ar:'mohammed muhammad mohamed ahmed ahmad ali omar umar hassan hussein hussain youssef yusuf ibrahim ismail khalid salim musa karim abdullah abdul abdel mahmoud mustafa hamza bilal tariq faisal saad nasser fahad sultan rashid saeed fatima fatma laila leila maryam mariam zainab aisha aysha amina salma yasmin nadia khadija huda noor nour rania layla sara hala dina rana alhassan alsaud almansour elsayed abdelaziz haddad khoury nasr saleh salah hamdan qasim jaber mansour aziz hamid habib',
  fa:'reza hossein abbas majid bahram hamid farhad nasser mehdi amir ali dariush kourosh cyrus babak arash kamran parviz shirin farideh leila parisa yasaman maryam sara niloufar golnar azadeh roya mahsa nasrin hosseini rahimi karimi amini nouri ahmadi mohammadi rezaei moradi hashemi jafari ghorbani sadeghi tehrani esfahani shirazi',
  hi:'anand ravi gopal nanda aditya vijay vishnu ashok vikram chandra pawan arjun karan rajan surya ramesh mahesh krishna vinay rahul rohit amit sunil anil sanjay raj raju rakesh suresh dinesh mukesh deepak manoj rajesh priya pooja neha anjali kavita kamala lata sita meera uma padma sunita anita rekha geeta asha lakshmi divya shreya sharma verma gupta kumar singh patel shah mehta desai joshi reddy rao nair iyer menon pillai das sen dutta bose chatterjee banerjee mukherjee agarwal jain yadav mishra pandey tiwari dubey chauhan thakur kapoor malhotra khanna chopra bhatt naidu',
  ur:'imran farooq hamid rashid naveed tariq usman zafar irfan nadeem shahid asif kamran waseem saima nasreen razia shabana rukhsana zahida tasleem firdous shireen sadia khan chaudhry chaudhary sheikh shaikh hussain malik rahman qazi mirza butt bhutto islam kabir afridi qureshi siddiqui ansari abbasi akhtar baig chughtai',
  ea:'abebe haile tesfaye getachew otieno kamau mwangi kipchoge ochola isaias yohannes mugo kibaki ngugi wainaina opeka ruto museveni kagame mbugua aster meseret tirunesh wanjiru akinyi nakato atieno zahra mercy wambui nyambura chebet jepchirchir gebre mekonnen kiprono mugabe nkata okon wamala abera desta kahinde mbaga nyerere odinga kenyatta kariuki njoroge omondi ochieng onyango wekesa kiplagat cheruiyot juma baraka amani neema zawadi rehema',
  wa:'kofi kwame kojo kwaku olu ade sanu yakubu chinedu chukwuemeka emeka obinna ikenna uche tunde femi segun bayo kayode babatunde oluwaseun ama akua adwoa abena akosua aminata fatou ngozi chioma adaeze amara funmilayo folake yetunde bisi adeyemi balogun okoro diallo sanogo okafor okonkwo nwosu eze obi adebayo ogunleye mensah asante boateng owusu osei traore keita toure coulibaly diop ndiaye fall sow ba',
};
const NAME_SUFFIXES=[ // ending, language, weight
  ['son','en',1.2],['ton','en',.8],['ford','en',1],['ley','en',1],['worth','en',1.4],['field','en',1],['ez','es',1.6],['az','es',.8],['ero','es',.8],['inho','pt',1.6],['eira','pt',1.4],['ao','pt',1.2],['oes','pt',1.2],
  ['eau','fr',1.6],['eux','fr',1.6],['ier','fr',1.2],['ault','fr',1.6],['ette','fr',1.4],['ini','it',1.6],['etti','it',1.6],['ucci','it',1.8],['elli','it',1.6],['one','it',.8],['ino','it',.8],['ese','it',1],
  ['mann','de',1.6],['berg','de',1.2],['stein','de',1.4],['ski','de',1.4],['wicz','de',1.8],['sson','de',1.6],['sen','de',1.2],['escu','de',1.8],['ovic','de',1.6],['ic','de',.6],['ova','ru',1.6],['ov','ru',1.6],['ev','ru',1.4],['eva','ru',1.4],['in','ru',.5],['enko','ru',1.6],['sky','ru',1],
  ['oglu','tr',2],['kaya','tr',1.4],['oglu','tr',2],['chai','th',1.6],['porn','th',1.6],['sak','th',1.2],['wong','th',.8],['akorn','th',1.6],
  ['moto','ja',1.6],['mura','ja',1.6],['yama','ja',1.6],['kawa','ja',1.6],['shi','ja',.8],['ko','ja',.6],['ro','ja',.6],['ta','ja',.3],
  ['adeh','fa',1.6],['ian','fa',.6],['pour','fa',1.6],['ullah','ur',1.4],['uddin','ur',1.6],['ani','hi',.6],['esh','hi',1.2],['endra','hi',1.6],['ajan','hi',1],['oye','wa',1.2],['wu','wa',1.2],['enge','ea',.8],
];
const NAME_INDEX=(()=>{const map=new Map();for(const [lang,list] of Object.entries(NAME_DICT))for(const word of new Set(list.split(' ')))if(word){(map.get(word)??map.set(word,[]).get(word)).push(lang);}return map;})();
const deaccent=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/[đĐ]/g,'d').replace(/ı/g,'i').replace(/ł/g,'l').toLowerCase();
// Scores every language by how likely its people are to carry this Latin-letter name; the phone language only tips close calls.
function latinNameLanguage(name){
  const score={};const add=(lang,w)=>{score[lang]=(score[lang]??0)+w;};
  const letters=[[/[ñ]/i,'es',2.5],[/[ãõ]/i,'pt',3],[/[ç]/i,'pt',.8],[/[ç]/i,'fr',.8],[/[ç]/i,'tr',.6],[/[ğşı]/i,'tr',4],[/[äöüß]/i,'de',1.6],[/[öü]/i,'tr',.8],[/[éèêëàâîôûùœ]/i,'fr',1.6],[/[ìòù]/i,'it',1.2],[/[ąęłżźśćń]/i,'de',3],[/[őű]/i,'de',3],[/[åæø]/i,'de',3],[/[ăâđêôơư]|[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i,'vi',5]];
  for(const [re,lang,w] of letters)if(re.test(name))add(lang,w);
  const words=deaccent(name).split(/[^a-z]+/).filter(Boolean);
  for(const [i,word] of words.entries()){
    const known=NAME_INDEX.get(word)??NAME_INDEX.get(word.replace(/-/g,''));
    if(known)for(const lang of known)add(lang,3/known.length);
    else for(const [end,lang,w] of NAME_SUFFIXES)if(word.length>end.length+1&&word.endsWith(end)){add(lang,w);break;}
    if(i===0&&words.length>1&&NAME_INDEX.get(words.slice(0,2).join(''))){for(const lang of NAME_INDEX.get(words.slice(0,2).join('')))add(lang,1);}
  }
  // two Chinese syllables or a Korean/Japanese structure tell more than single words
  if(words.length&&words.every(w=>/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(i|u|v|a|o|e|ai|ei|ao|ou|an|en|ang|eng|ong|ia|ie|iao|iu|ian|in|iang|ing|iong|ua|uo|uai|ui|uan|un|uang|ueng|ve|van|vn|er)+$/.test(w)&&w.length<=12))add('zh',1.2);
  const langs=(navigator.languages?.length?navigator.languages:[navigator.language||'']).map(l=>l.toLowerCase().slice(0,2));
  const phone={en:'en',es:'es',pt:'pt',fr:'fr',it:'it',de:'de',nl:'de',pl:'de',sv:'de',da:'de',nb:'de',fi:'de',cs:'de',hu:'de',ro:'de',ru:'ru',uk:'ru',tr:'tr',vi:'vi',th:'th',tl:'tl',fil:'tl',id:'id',ms:'id',ko:'ko',ja:'ja',zh:'zh',ar:'ar',fa:'fa',hi:'hi',ur:'ur',bn:'hi',sw:'ea',am:'ea',yo:'wa',ig:'wa',ha:'wa'};
  const prior=phone[langs[0]];if(prior)add(prior,.7);
  const best=Object.entries(score).sort((a,b)=>b[1]-a[1]);
  if(!best.length||best[0][1]<=.7&&!prior)return 'en';
  return best[0][0];
}

/* ---------- languages: translate explicitly when rendering text and labels ----------
   Exact phrases first, then patterns
   (numbers, 「国家 · 时期」 lines, trophy goals), each captured piece translated in turn. */
const LANGS=[['en','English'],['zh','简体中文'],['zh-Hant','繁體中文'],['ja','日本語'],['ko','한국어'],['es','Español'],['pt','Português'],['fr','Français'],['de','Deutsch'],['it','Italiano'],['ru','Русский'],['ar','العربية'],['hi','हिन्दी'],['id','Bahasa Indonesia'],['tr','Türkçe'],['vi','Tiếng Việt'],['th','ไทย']];
// Each language owns its phrases, patterns and interface labels.
const I18N=Object.fromEntries(LANGS.filter(([code])=>code!=='zh').map(([code])=>[code,{ready:false,words:{},pats:{}}]));
I18N.zh={ready:true,words:{},pats:{},ui:{"trophy":{"stop":["停止连抽","下一张后停止"],"centuries":["跨世纪","收集 {n} 张在抽到时已跨越世纪的卡"],"silver":["银发传奇","收集 {n} 张已满 70 岁且有 SSR 及以上天赋的卡"]},"binderSort":["图鉴排序","从高到低排序","最新收录","体质","智力","幸福","名气","相貌","运气","一生寿命"]}};
const loadLanguage=createLanguageLoader(I18N,WISH_CALLS,i18nWishes);
// Goal copy is kept in one shared file so every language gets the same keys.
function mergeGoalCopy(code){
  const pack=I18N[code],copy=goalCopy(code);
  if(!pack||!copy)return;
  Object.assign(pack.words,copy.words);
  Object.assign(pack.pats,copy.pats);
}
// wishes are built from templates: fill a language's templates with the same picks as the Chinese
function i18nWishes(lang,M){
  const W=I18N[lang].words;
  for(const [pattern,opts] of WISH_CALLS){
    const ep=M[pattern];if(!ep||pattern==='{}')continue;
    const zo=opts.map(o=>o.split('/')),eo=opts.map(o=>M[o]?.split('/'));
    if(eo.some(x=>!x))continue;
    const indexed=/\{\d\}/.test(ep);
    const walk=(k,zt,picks)=>{
      if(k===zo.length){let n=0;W[zt]=indexed?ep.replace(/\{(\d)\}/g,(_,d)=>eo[d][picks[d]]):ep.replace(/\{\}/g,()=>eo[n][picks[n++]]);return;}
      zo[k].forEach((z,i)=>walk(k+1,zt.replace('{}',z),[...picks,i]));
    };
    walk(0,pattern,[]);
  }
}
// patterns: id, regex over the Chinese text. $1.. in a language's template are filled with the (translated) captures.
const I18N_PATS=[
  ['lv',/^([\d,]+) 级$/],['lvSplash',/^([\d,]+)级$/],['pts',/^([\d,]+) 分$/],['cards',/^([\d,]+)张$/],['times',/^([\d,]+) ?次$/],['countX',/^×([\d,]+)$/],
  ['birthplace',/^出生于(.+)$/],
  ['bornDBC',/^公元前([\d,]+)年([\d,]+)月([\d,]+)日出生$/],['bornD',/^公元([\d,]+)年([\d,]+)月([\d,]+)日出生$/],['yearAD',/^公元([\d,]+)年$/],['yearsM',/^年([\d,]+)个月$/],['quote',/^「(.+)」$/],['rankOf',/^第 ([\d,]+) 名 \/ ([\d,]+) 人$/],['rankN',/^第 ([\d,]+) 名$/],['examRank',/^第([\d,]+)名$/],['peopleN',/^([\d,]+) 人$/],['beyond',/^超越了 ([\d.]+)% 的人类。$/],['tooEarly',/^(.+)要到 (-?\d+) 年前后才出现。$/],
  ['bornBC',/^公元前([\d,]+)年出生$/],['bornMBC',/^公元前([\d,]+)年([\d,]+)月出生$/],['bornM',/^公元([\d,]+)年([\d,]+)月出生$/],['topOf',/^全人类排名前([\d,]+)分之一$/],['born',/^(?:公元)?([\d,]+)年出生$/],['yearBC',/^公元前([\d,]+)年$/],['year',/^([\d,]+)年$/],
  ['ageY',/^([\d,]+)岁$/],['ageYM',/^([\d,]+)岁([\d,]+)个月$/],['ageM',/^([\d,]+)个月$/],['yearsMonths',/^岁([\d,]+)个月$/],
  ['collected',/^已收录 ([\d,]+) 张卡 · ([\d,]+) 张已收藏$/],['rankAria',/^(\w+) ([\d,]+)，查看卡片排名$/],
  ['attrAria',/^(.+)，([\d,]+) 分(?:，(\w+)级)?，超越了 ([\d.]+)% 的人类，查看排名$/],
  ['giftQuota',/^今日已领取 (\d+) \/ (\d+) 份礼物$/],
  ['shelfReset',/^货架重置$/],['goldLv',/^([\d,]+)级可免费领取$/],
  ['g_open',/^开启 ([\d,]+) 包$/],['g_cards',/^拥有 ([\d,]+) 张卡$/],['g_level',/^升到 ([\d,]+) 级$/],['g_tier',/^拥有 ([\d,]+) 张 (R|SR|SSR|UR)$/],['g_rainbow',/^集齐 ([\d,]+) 种稀有度$/],
  ['g_places',/^收集 ([\d,]+) 个地区的人$/],['g_home',/^同一个地区收集 ([\d,]+) 人$/],['g_eras',/^五个时代各收集 ([\d,]+) 人$/],['g_old',/^收集 ([\d,]+) 个公元前 5000 年以前出生的人$/],
  ['g_now',/^收集 ([\d,]+) 个 1950 年以后出生的人$/],['g_roles',/^收集 ([\d,]+) 种职业$/],['g_elders',/^收集 ([\d,]+) 位活过 80 岁的人$/],['g_century',/^收集 ([\d,]+) 位活过 100 岁的人$/],
  ['g_babies',/^收集 ([\d,]+) 个不满 1 岁的人$/],['g_talents',/^收集 ([\d,]+) 种不同的天赋$/],['g_gifted',/^拥有 ([\d,]+) 张带 3 个以上天赋的卡$/],['g_genius',/^拥有 ([\d,]+) 个 SSR 以上的天赋$/],
  ['g_peak',/^拥有 ([\d,]+) 张单项属性达到 SSR 的卡$/],['g_hex',/^拥有 ([\d,]+) 张六项属性都不低于 60 的卡$/],['g_attr',/^拥有 ([\d,]+) 张(.+)达到 R 的卡$/],
  ['g_kinds',/^开过 ([\d,]+) 种卡包$/],['g_ten',/^开启 ([\d,]+) 个 10 张的卡包$/],['g_gold',/^开启 ([\d,]+) 个黄金包$/],['g_blue',/^开启 ([\d,]+) 个稀有类卡包$/],
  ['g_twin',/^([\d,]+) 次在一包里开出 2 张以上 SR$/],['g_hot',/^连续 ([\d,]+) 包都开出 SR 以上$/],['g_dry',/^连续 ([\d,]+) 包只开出 R$/],['g_night',/^在凌晨 0–5 点开启 ([\d,]+) 包$/],
  ['g_dawn',/^在清晨 5–8 点开启 ([\d,]+) 包$/],['g_streak',/^连续 ([\d,]+) 天开包$/],['g_market',/^在市场领取 ([\d,]+) 包$/],['g_refresh',/^刷新货架 ([\d,]+) 次$/],
  ['g_past',/^回忆起 ([\d,]+) 个前世$/],['g_namesake',/^找到 ([\d,]+) 个同名的人$/],['g_fav',/^收藏 ([\d,]+) 张卡$/],['g_shares',/^分享 ([\d,]+) 次卡片$/],['g_gifts',/^领取 ([\d,]+) 份礼物$/],
  ['g_total',/^获得 ([\d,]+) 个奖杯$/],
  ['q_cards',/^收集 ([\d,]+) 张卡$/],['titleRegion',/^(.+)行者$/],['titleEra',/^(.+)守望者$/],
  ['expGain',/^(.+) exp\+([\d,]+)$/],['pastOf',/^(.+)的前世是：$/],
  ['packN',/^(.+包) ([\d,]+)张$/],['rarePack',/^稀有(.+)包$/],['pack',/^(.+)包$/], // the generic ones last
];
let LANG='zh';
const LANG_KEY='archive-lang';
function detectLang(){
  const supported=code=>LANGS.some(([available])=>available===code);
  try{
    const saved=localStorage.getItem(LANG_KEY);
    if(supported(saved))return saved;
  }catch{}
  const preferred=navigator.languages?.length?navigator.languages:[navigator.language];
  for(const locale of preferred){
    if(!locale)continue;
    const [base,variant]=locale.toLowerCase().split(/[-_]/);
    const code=base==='zh'&&['hant','tw','hk','mo'].includes(variant)?'zh-Hant':base;
    if(supported(code))return code;
  }
  return 'en';
}
const HAN=/[一-鿿]/;
function trIn(lang,s){
  const pack=I18N[lang];if(!pack)return null;
  const hit=pack.words[s];if(hit!==undefined)return hit;
  if(s.startsWith('「')&&s.endsWith('」')){
    const wish=s.slice(1,-1);
    const translation=(lang==='en'?historicalProfileWishes.get(wish):null)??pack.words[wish];
    // A missing wish must fall through to the English lookup, not just change its quotation marks.
    return translation&&translation!==wish?pack.pats.quote.replace('$1',()=>translation):null;
  }
  for(const [id,re] of I18N_PATS){
    const m=s.match(re);if(!m)continue;
    const tpl=pack.pats[id];if(tpl===undefined)continue;
    const num=x=>/^\d{1,3}(,\d{3})+$/.test(x)?Number(x.replace(/,/g,'')).toLocaleString(lang==='zh-Hant'?'zh':lang):x; // grouped numbers follow the language
    return typeof tpl==='function'?tpl(...m.slice(1).map(x=>x===undefined?x:HAN.test(x)?tr(x,lang):(/^[\d,]+$/.test(x)?x.replace(/,/g,''):x))):tpl.replace(/\$(\d)/g,(_,i)=>{const x=m[i]??'';return HAN.test(x)?tr(x,lang):num(x);});
  }
  if(s.includes(' · ')){const parts=s.split(' · ').map(p=>tr(p,lang));return parts.join(' · ');}
  return null;
}
// translate one piece of Chinese text into the current language (English, then the original, when a phrase is missing)
function tr(s,lang=LANG){
  if(lang==='zh'||!s||!HAN.test(s))return s;
  if(lang==='zh-Hant')return I18N[lang].words[s]??toHant(s);
  const t=s.trim();if(!t)return s;
  if(lang!=='zh-Hant'){const latin=NAME_LATIN.get(t);if(latin){const n=localName(t,lang)??latin;return t===s?n:s.replace(t,n);}}
  let out=trIn(lang,t)??(lang!=='en'?trIn('en',t):null);
  if(out===null)return s;
  const post=I18N[lang]?.post;if(post)out=post(out);
  return t===s?out:s.replace(t,out);
}
const domI18n=createDomTranslator(tr);
let langRequest=0;
async function setLang(code,save=true){
  const request=++langRequest;
  try{await loadLanguage(code);}
  catch(error){if(request!==langRequest)return false;throw error;}
  if(request!==langRequest)return false;
  mergeGoalCopy(code);
  domI18n.restore(document.body);
  LANG=code;document.documentElement.lang=code;
  const heading=byId('gameTitle');
  domI18n.text(heading.firstElementChild,tr('人类群星'));
  heading.lastChild.nodeValue=tr('闪耀时');
  domI18n.text(byId('gameTagline'),tr('从历史长河中，抽出一段闪耀的人生'));
  document.title=tr('人类群星闪耀时');
  if(save)try{localStorage.setItem(LANG_KEY,code);}catch{}
  domI18n.translate(document.body);
  document.dispatchEvent(new Event('langchange'));
  return true;
}
const LANG_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3.5" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 12.6 8.5 6.3l2.9 6.3M6.6 10.5h3.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="9.5" y="8.5" width="12" height="12" rx="3" fill="#fffdf8" stroke="currentColor" stroke-width="1.5"/><text x="15.5" y="18.3" text-anchor="middle" font-size="8.6" font-weight="700" fill="currentColor" font-family="system-ui,sans-serif">文</text></svg>';

// Traditional Chinese: converted from the Simplified text as it is shown.


S2T_PHRASES['出生于']='出生於';

const S2T_RE=new RegExp(Object.keys(S2T_PHRASES).sort((a,b)=>b.length-a.length).join('|')+'|里','g');
const s2tInner=/[这那哪家心村城夜屋手梦眼地田水山林河院锅嘴怀肚脑队店厂园营库包箱袋镇宫寺庙子窑洞壶碗杯桶车船海湖池井泉巷街路房楼厅床柜窗门坑圈群这]/;
const s2tChars=s=>{let o='';for(const ch of s)o+=S2T[ch]??ch;return o;};
const S2T_CACHE=new Map();
let S2T_FAMOUS=null;
function toHant(s){
  let out=S2T_CACHE.get(s);if(out!==undefined)return out;
  if(isHantName(s))return s;
  {const hant=hantOf(s);if(hant){S2T_CACHE.set(s,hant);return hant;}}
  S2T_FAMOUS??=new Set(typeof HISTORICAL_ROWS!=='undefined'?HISTORICAL_ROWS.map(r=>r[1]):[]);
  if(NAME_LATIN.has(s)||S2T_FAMOUS.has(s)){out='';for(const ch of s)out+=S2T_NAME[ch]??S2T[ch]??ch;}
  else{
    out='';let last=0;
    const re=new RegExp(S2T_RE);
    for(let m;(m=re.exec(s));){out+=s2tChars(s.slice(last,m.index))+(m[0]==='里'?(m.index&&s2tInner.test(s[m.index-1])?'裡':s2tChars('里')):S2T_PHRASES[m[0]]);last=m.index+m[0].length;}
    out+=s2tChars(s.slice(last));
  }
  if(S2T_CACHE.size>20000)S2T_CACHE.clear();
  S2T_CACHE.set(s,out);return out;
}

/* ===================== presentation layer: sound, motion, interface ===================== */
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const shapes={
  star:'<path fill="currentColor" stroke="none" d="M12 1c.7 5.6 4.4 9.3 11 11-6.6 1.7-10.3 5.4-11 11-.7-5.6-4.4-9.3-11-11C7.6 10.3 11.300 6.600 12 1Z"/>',
  arrow:'<path d="M4 12h15m-5.500-5.500L19 12l-5.500 5.500"/>',
  back:'<path d="M20 12H5m5.500 5.500L5 12l5.500-5.500"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.300 9.200a2.800 2.800 0 0 1 5.500.700c0 1.900-2.800 2.200-2.800 4.100m0 2.900h.010"/>',
  book:'<rect x="4.500" y="3.500" width="15" height="17" rx="2"/><path d="M8.500 3.500v17m3-12.500h4.500m-4.500 3.500h3.500"/>',
  heart:'<path d="M20.500 8.700c0 4.300-8.500 9.800-8.500 9.800s-8.500-5.500-8.500-9.800A4.300 4.300 0 0 1 12 7.100a4.300 4.300 0 0 1 8.500 1.600Z"/>',
  sound:'<path d="M4 9.500v5h3.500l4.500 3.800V5.700L7.500 9.500H4Zm11.500 0a4 4 0 0 1 0 5m2.700-7.300a7.500 7.500 0 0 1 0 9.600"/>',
  mute:'<path d="M4 9.500v5h3.500l4.500 3.800V5.700L7.500 9.500H4Zm12 .500 4 4m0-4-4 4"/>',
  shield:'<path d="M12 3 4 6v6c0 4.5 4 7.5 8 9 4-1.5 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  archive:'<path d="M4 9h16v11H4zM3 4h18v5H3zM9 13h6"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 10.300v5.200m0-8.100h.010"/>',
};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>domI18n.html(el,icon(el.dataset.icon)));

const gameAudio=createGameAudio(()=>save.sound);
const {audio,sfx,tearStart,tearDrive,tearStop}=gameAudio;

/* ---------- starfield ---------- */
const sky=byId('sky'),skyCtx=sky.getContext('2d');
let stars=[],skyDpr=1,meteor=null,nextMeteor=5000;
function sizeSky(){
  skyDpr=Math.min(window.devicePixelRatio||1,2);
  sky.width=Math.round(innerWidth*skyDpr);sky.height=Math.round(innerHeight*skyDpr);
  const rng=randomFor(1000,0x57a2),count=Math.min(280,Math.round(innerWidth*innerHeight/2400));
  stars=Array.from({length:count},()=>{
    const depth=rng();
    return {x:rng(),y:rng(),r:(.35+depth*depth*1.15)*skyDpr,a:.18+depth*.7,speed:.4+rng()*1.6,phase:rng()*TAU,warm:rng()<.22};
  });
  drawSky(performance.now());
}
function drawSky(now){
  const w=sky.width,h=sky.height,t=now/1000;
  skyCtx.clearRect(0,0,w,h);
  for(const s of stars){
    const twinkle=motion.matches?1:.62+.38*Math.sin(t*s.speed+s.phase);
    skyCtx.globalAlpha=s.a*twinkle;
    skyCtx.fillStyle=s.warm?'#ffe9c4':'#dfe4ff';
    const y=((s.y+t*.0016*s.r/skyDpr)%1)*h;
    skyCtx.beginPath();skyCtx.arc(s.x*w,y,s.r,0,TAU);skyCtx.fill();
  }
  if(meteor){
    const p=(now-meteor.start)/meteor.span;
    if(p>=1)meteor=null;
    else{
      const x=meteor.x+meteor.dx*p,y=meteor.y+meteor.dy*p,tail=.16;
      const g=skyCtx.createLinearGradient(x,y,x-meteor.dx*tail,y-meteor.dy*tail);
      g.addColorStop(0,`rgba(255,246,222,${Math.sin(p*Math.PI)*.9})`);g.addColorStop(1,'rgba(255,246,222,0)');
      skyCtx.globalAlpha=1;skyCtx.strokeStyle=g;skyCtx.lineWidth=1.2*skyDpr;skyCtx.lineCap='round';
      skyCtx.beginPath();skyCtx.moveTo(x,y);skyCtx.lineTo(x-meteor.dx*tail,y-meteor.dy*tail);skyCtx.stroke();
    }
  }
  skyCtx.globalAlpha=1;
}
let skyFrame=0;
function skyLoop(now){
  if(++skyFrame%2===0){
    if(!meteor&&now>nextMeteor){
      meteor={start:now,span:900,x:(.15+Math.random()*.7)*sky.width,y:Math.random()*.3*sky.height,dx:(.25+Math.random()*.2)*sky.width*(Math.random()<.5?-1:1),dy:.22*sky.height};
      nextMeteor=now+6000+Math.random()*9000;
    }
    drawSky(now);
  }
}

/* ---------- particles ---------- */
const fx=byId('fx'),fxCtx=fx.getContext('2d'),flash=byId('flash');
const TIER_COLORS=[['#a9b6cc','#c9d3e3','#8e9bb3'],['#2f7bff','#6fb0ff','#1d5fe0'],['#8b4dff','#b98cff','#ff6fd0','#6a35e0'],['#ff9f0a','#ffc93c','#ff7a1a','#ffd978'],['#ff3d7f','#ff9f0a','#ffd60a','#22d39a','#2f9bff','#a855f7']];
let fxDpr=1,particles=[],rings=[],fxRunning=false,fxLast=0,fxRaf=0;
const sprites=new Map();
function sprite(color){
  let c=sprites.get(color);
  if(!c){
    c=document.createElement('canvas');c.width=c.height=64;
    const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffffff');g.addColorStop(.2,color);g.addColorStop(.42,rgba(color,.55));g.addColorStop(1,rgba(color,0));
    x.fillStyle=g;x.fillRect(0,0,64,64);sprites.set(color,c);
  }
  return c;
}
function sizeFx(){fxDpr=renderDpr();const w=Math.max(1,Math.round(innerWidth*fxDpr)),h=Math.max(1,Math.round(innerHeight*fxDpr));if(fx.width!==w||fx.height!==h){fx.width=w;fx.height=h;}}
function clearFxSurface(){fxCtx.setTransform(1,0,0,1,0,0);fxCtx.globalAlpha=1;fxCtx.globalCompositeOperation='source-over';fxCtx.clearRect(0,0,fx.width,fx.height);}
function clearTransientFx(){particles.length=0;rings.length=0;bubbles.length=0;bands.length=0;flyers.length=0;clearFxSurface();flash.classList.remove('go');if(!fxHooks.length){if(fxRaf)cancelAnimationFrame(fxRaf);fxRaf=0;fxRunning=false;fx.hidden=true;}}
function clearMouthFx(){motes.length=0;pack3d.mouthDirty=false;const c=byId('ribbons'),ctx=c.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,c.width,c.height);c.width=c.height=1;}
let chestEffectOwner=null;
function emit(x,y,count,{colors,angle=-Math.PI/2,spread=Math.PI,speed=[80,400],life=[.5,1.2],size=[1.5,4],gravity=420,drag=2,delay=0,jitter=0,confetti=false}){
  if(motion.matches||document.hidden)return;
  if(mobileRender)count=Math.ceil(count*.60);
  for(let i=0;i<count;i++){
    const a=angle+(Math.random()-.5)*spread,v=speed[0]+Math.random()*(speed[1]-speed[0]);
    particles.push({x:x+(Math.random()-.5)*jitter,y:y+(Math.random()-.5)*jitter*.3,vx:Math.cos(a)*v,vy:Math.sin(a)*v,age:-delay-Math.random()*.08,
      life:life[0]+Math.random()*(life[1]-life[0]),size:size[0]+Math.random()*(size[1]-size[0]),gravity,drag,color:colors[Math.floor(Math.random()*colors.length)],spin:Math.random()*TAU,star:Math.random()<.22,confetti,owner:chestEffectOwner,turn:(Math.random()-.5)*14,flip:6+Math.random()*10});
  }
  const cap=mobileRender?240:600;if(particles.length>cap)particles.splice(0,particles.length-cap);
  startFx();
}
let bubbles=[],bands=[],flyers=[],fxHooks=[];
function startFx(){if(!fxRunning){fxRunning=true;fxLast=performance.now();sizeFx();fx.hidden=false;fxRaf=requestAnimationFrame(fxLoop);}}
function ring(x,y,color,radius,span,delay=0){
  if(motion.matches)return;
  rings.push({x,y,color,radius,span,age:-delay,owner:chestEffectOwner});if(rings.length>(mobileRender?12:32))rings.shift();startFx();
}
function ripples(x,y,colors,count,radius,span=1.6,gap=.28){for(let i=0;i<count;i++)ring(x,y,colors[i%colors.length],radius*(1-i*.07),span,i*gap);}
function bubble(x,y,count,{colors,spreadX=60,spreadY=16,size=[3,10],rise=[30,90],life=[1.8,3.2],window=.8}={}){
  if(motion.matches)return;
  for(let i=0;i<count;i++)bubbles.push({x:x+(Math.random()-.5)*2*spreadX,y:y+(Math.random()-.5)*2*spreadY,r:size[0]+Math.random()*(size[1]-size[0]),vy:-(rise[0]+Math.random()*(rise[1]-rise[0])),amp:3+Math.random()*9,freq:.8+Math.random()*1.4,phase:Math.random()*TAU,age:-Math.random()*window,life:life[0]+Math.random()*(life[1]-life[0]),color:colors[Math.floor(Math.random()*colors.length)]});
  const cap=mobileRender?55:130;if(bubbles.length>cap)bubbles.splice(0,bubbles.length-cap);
  startFx();
}
function band(colors,{duration=1.4,thick=.5,amp=16,alpha=.8,delay=0}={}){
  if(motion.matches)return;
  bands.push({colors,duration,thick,amp,alpha,age:-delay,phase:Math.random()*TAU});if(bands.length>(mobileRender?2:4))bands.shift();startFx();
}
function mote(x,y,r,color,alpha,star){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(r)||!Number.isFinite(alpha)||r<=0||alpha<=0)return;
  fxCtx.globalAlpha=Math.min(1,alpha);fxCtx.fillStyle=color;fxCtx.beginPath();
  if(star){const k=r*2.2;fxCtx.moveTo(x,y-k);fxCtx.quadraticCurveTo(x,y,x+k,y);fxCtx.quadraticCurveTo(x,y,x,y+k);fxCtx.quadraticCurveTo(x,y,x-k,y);fxCtx.quadraticCurveTo(x,y,x,y-k);}
  else fxCtx.arc(x,y,r,0,TAU);
  fxCtx.fill();
}
const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function fxLoop(now){
  fxRaf=0;
  if(mobileRender&&now-fxLast<30&&!document.hidden){fxRaf=requestAnimationFrame(fxLoop);return;}
  const ageDt=Math.max(0,(now-fxLast)/1000),dt=Math.min(.05,ageDt);fxLast=now;
  const w=innerWidth,h=innerHeight,t=now/1000;
  clearFxSurface();fxCtx.setTransform(fxDpr,0,0,fxDpr,0,0);
  bands=bands.filter(b=>(b.age+=ageDt)<b.duration);
  for(const b of bands){
    if(b.age<0)continue;
    const u=easeInOut(b.age/b.duration),th=b.thick*h,lead=h+b.amp*2-u*(h+th+b.amp*4);
    const lead_y=x=>lead+b.amp*Math.sin(x*.012+t*2.2+b.phase)+b.amp*.45*Math.sin(x*.031-t*3.1+b.phase*2);
    const trail_y=x=>lead+th+b.amp*Math.sin(x*.014-t*2+b.phase+1.3)+b.amp*.4*Math.sin(x*.027+t*2.6);
    const g=fxCtx.createLinearGradient(0,lead,0,lead+th);
    g.addColorStop(0,rgba(b.colors[0],0));
    b.colors.forEach((c,i)=>g.addColorStop(.2+.6*i/Math.max(1,b.colors.length-1),c));
    g.addColorStop(1,rgba(b.colors[b.colors.length-1],0));
    fxCtx.globalAlpha=b.alpha;fxCtx.fillStyle=g;fxCtx.beginPath();
    for(let x=0;x<=w+8;x+=8)fxCtx.lineTo(x,lead_y(x));
    for(let x=Math.ceil((w+8)/8)*8;x>=0;x-=8)fxCtx.lineTo(x,trail_y(x));
    fxCtx.closePath();fxCtx.fill();
  }
  rings=rings.filter(r=>(r.age+=ageDt)<r.span);
  for(const r of rings){
    if(r.age<0)continue;
    const p=r.age/r.span,e=1-Math.pow(1-p,4),a=Math.pow(1-p,1.5);
    fxCtx.strokeStyle=r.color;
    fxCtx.globalAlpha=a*.5;fxCtx.lineWidth=1.2;fxCtx.beginPath();fxCtx.arc(r.x,r.y,r.radius*e,0,TAU);fxCtx.stroke();
  }
  bubbles=bubbles.filter(b=>(b.age+=ageDt)<b.life);
  for(const b of bubbles){
    if(b.age<0)continue;
    const q=b.age/b.life,y=b.y+b.vy*b.age,x=b.x+Math.sin(b.age*b.freq*Math.PI+b.phase)*b.amp;
    const pop=q>.86?(q-.86)/.14:0,r=b.r*Math.min(1,b.age*3)*(1+pop*.45),a=(q<.12?q/.12:1)*(1-pop);
    if(r<=.2)continue;
    mote(x,y,Math.min(r,4.2),b.color,a*.9,b.r>7.5);
  }
  particles=particles.filter(p=>(p.age+=ageDt)<p.life);
  for(const p of particles){
    if(p.age<0)continue;
    const damp=Math.exp(-p.drag*dt);
    p.vx*=damp;p.vy=p.vy*damp+p.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    const t2=p.age/p.life,fade=t2<.15?t2/.15:Math.pow(1-t2,1.3),flicker=.8+.2*Math.sin(p.age*9+p.spin);
    mote(p.x,p.y,p.size*(1.15-.45*t2),p.color,fade*flicker,p.star);
  }
  flyers=flyers.filter(f=>(f.age+=ageDt)<f.life);
  for(const f of flyers){ // the same motes, flown along a spiral to a target
    if(f.age<0)continue;
    const k=f.age/f.life,e=k*k*(3-2*k),r=f.rad*Math.sin(Math.PI*k)*(1-k*.4),a=f.phase+f.turn*TAU*e;
    mote(f.sx*(1-e)+f.tx*e+Math.cos(a)*r,f.sy*(1-e)+f.ty*e+Math.sin(a)*r*.7,f.size*(1.2-.45*k),f.color,Math.min(1,k*6)*(k>.9?(1-k)*10:1)*(.8+.2*Math.sin(f.age*9+f.phase)),f.star);
  }
  fxHooks=fxHooks.filter(hook=>{try{return hook(dt)!==false;}catch(e){console.warn('Effect interrupted',e);recoverChargeFx();return false;}});
  fxCtx.globalAlpha=1;
  if(particles.length||rings.length||bubbles.length||bands.length||flyers.length||fxHooks.length)fxRaf=requestAnimationFrame(fxLoop);
  else{fxRunning=false;clearFxSurface();fx.hidden=true;}
}
const DOT_COLORS=MOUTH_COLORS;
function floatDots(x,y,tier,count,spread){emit(x,y,count,{colors:DOT_COLORS[tier],spread:TAU,speed:[20,140],life:[1.4,3],size:[1.4,3.8],gravity:-34,drag:1.4,jitter:spread});}
function burstFx(rect,tier){
  const x=rect.x+rect.width*.5,y=rect.y+rect.height*.14;
  flash.className='flash '+RARITIES[tier].key;void flash.offsetWidth;flash.classList.add('go');
  ripples(x,y,TIER_COLORS[tier],2+Math.min(tier,2),Math.max(innerWidth,innerHeight)*(.3+tier*.08),1.4,.22);
  emit(x,y,30+tier*22,{colors:DOT_COLORS[tier],spread:2.2,speed:[90,420+tier*60],life:[.8,1.6+tier*.2],size:[1.2,3.4],gravity:-40,drag:2.2,jitter:rect.width*.6});
}
const dim=byId('dim'),urSplash=byId('urSplash'),frame=byId('frame'),rays=byId('rays'),beat=byId('beat');
function dimTo(value){dim.style.opacity=String(value);}
function endCeremony(){
  revealTimers.forEach(clearTimeout);revealTimers=[];ctaRow?.classList.remove('waiting');
  clearTransientFx();dimTo(0);urSplash.classList.remove('go');rays.classList.remove('go');beat.classList.remove('go');card?.classList.remove('foil','dissolve');
}
function cardCenter(){const r=card.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r];}
const ctaRow=document.querySelector('.cta-row');
const REVEAL_DONE=[650,1250,2600,4700,7000];
const SSR_EFFECT_END=8400,UR_EFFECT_END=10200;
function ceremony(person,cue=null){
  const play=(effect,tier)=>sfx(effect,tier,cue);
  const tier=person.tier,colors=TIER_COLORS[tier],at=(ms,run)=>revealTimers.push(setTimeout(run,ms));
  at(REVEAL_DONE[tier],()=>{ctaRow.classList.remove('waiting');if(resultSource!=='batch'&&!revealQueue.length)checkTrophies();});
  const present=()=>{
    cardStage.classList.remove('stack-pending');
    cardStage.classList.add('lit');
    card.classList.remove('hold');
    card.classList.add('reveal-'+tier);
  };
  const big=Math.max(innerWidth,innerHeight);
  if(tier===0){present();play('reveal',0);return;}
  if(tier===1){
    present();play('flip');
    at(620,()=>{play('reveal',1);const [x,y,r]=cardCenter();ripples(x,y,colors,2,big*.55,1.7,.32);floatDots(x,y,1,24,r.width*.8);});
    return;
  }
  const rise=(bandColors,soft)=>{ // the old SSR build-up, now used for SR
    dimTo(.5);play('swell',tier);
    band(bandColors[0],{duration:1.7,thick:.45,amp:18,alpha:.55});
    band(bandColors[1],{duration:1.9,thick:.28,amp:12,alpha:.42,delay:.2});
    bubble(innerWidth/2,innerHeight+10,30,{colors,spreadX:innerWidth*.5,size:[3,12],rise:[120,260],life:[2,3.2],window:1.2});
    at(700,()=>{present();play('flip');});
    at(2000,()=>{play('reveal',soft?2:3);const [x,y,r]=cardCenter();ripples(x,y,colors,4,big*.85,2.1,.3);bubble(x,r.bottom-10,22,{colors,spreadX:r.width*.7,size:[2,6],rise:[40,130],window:1.6});floatDots(x,y,tier,70,r.width*1.2);});
    for(const d of [2100,2300,2520,2800,3080])at(d,()=>play('bloop',tier));
    at(5400,()=>dimTo(0));
  };
  if(tier===2){rise([['#efe4ff','#b98cff','#8b4dff','#efe4ff'],['#fbf6ff','#d9c2ff','#fbf6ff']],true);return;}
  const splash=(text,cls)=>{domI18n.text(urSplash.querySelector('b'),text);urSplash.className='ur-splash '+cls;void urSplash.offsetWidth;at(380,()=>urSplash.classList.add('go'));};
  if(tier===3){ // the old UR ceremony, in gold
    dimTo(.7);play('urIntro');
    const gold=['#fff1cc','#ffd36b','#f5a623','#ff7a1a','#ffd36b','#fff1cc'];
    band(gold,{duration:2.7,thick:1.35,amp:26,alpha:.86});
    band(gold.slice().reverse(),{duration:2.9,thick:.6,amp:18,alpha:.45,delay:.25});
    bubble(innerWidth/2,innerHeight+10,60,{colors,spreadX:innerWidth*.55,size:[4,16],rise:[140,320],life:[2.2,3.4],window:2});
    splash('SSR','ssr');
    at(2600,()=>{present();play('flip');});
    at(4100,()=>{play('reveal',4);const [x,y,r]=cardCenter();ripples(x,y,colors,6,big,2.5,.26);bubble(x,r.bottom,22,{colors,spreadX:r.width*.8,size:[2,6],rise:[40,150],window:2});floatDots(x,y,3,80,r.width*1.4);});
    for(const d of [4200,4380,4560,4820,5100])at(d,()=>play('bloop',3));
    at(5440,()=>{play('bloop',3);if(cue)waitForBatchCue(cue);});
    at(5600,()=>{const end=performance.now()+2400;const drift=()=>{if(performance.now()>end||screen!=='result')return;floatDots(Math.random()*innerWidth,innerHeight*(.3+Math.random()*.6),3,2,40);revealTimers.push(setTimeout(drift,140));};drift();});
    at(SSR_EFFECT_END,()=>{dimTo(0);if(cue)batchVisualFinished(cue);});
    return;
  }
  // UR: a beat builds (light pulses on every kick), drops into the UR mark, then the card arrives sheathed in holographic foil that breaks into light
  dimTo(.9);play('urBuild');
  const holo=['#e8437f','#f08a2c','#e8c22a','#2fc08c','#3b82f6','#8b5cf6','#e8437f'];
  rays.classList.remove('go');void rays.offsetWidth;rays.classList.add('go');
  const cx=innerWidth/2,cy=innerHeight*.45,pulse=(k,scale)=>{ripples(cx,cy,[holo[k%6]],1,big*scale,.9,0);beat.classList.remove('go');void beat.offsetWidth;beat.classList.add('go');};
  [0,750,1350,1800].forEach((d,i)=>at(d+450,()=>pulse(i,.35+i*.1)));
  for(let i=0;i<8;i++)at(1000+Math.pow(i/8,.7)*1000,()=>floatDots(cx+(Math.random()-.5)*innerWidth*.6,cy+(Math.random()-.5)*innerHeight*.4,4,3,30));
  at(2000,()=>{
    play('urDrop');splash('UR','ur');
    flash.className='flash UR';void flash.offsetWidth;flash.classList.add('go');
    band(holo,{duration:3,thick:1.5,amp:28,alpha:.9});band(holo.slice().reverse(),{duration:3.2,thick:.7,amp:20,alpha:.5,delay:.3});
    bubble(innerWidth/2,innerHeight+10,50,{colors,spreadX:innerWidth*.55,size:[4,16],rise:[140,320],life:[2.2,3.4],window:2});
  });
  for(let i=0;i<4;i++)at(2900+i*950+420,()=>pulse(i+4,.3));
  at(4000,()=>{card.classList.add('foil');present();});
  at(5100,()=>{
    play('urShimmer');card.classList.add('dissolve');
    const r=card.getBoundingClientRect(),start=performance.now(),dur=1300;
    const shed=()=>{const k=(performance.now()-start)/dur;if(k>1||screen!=='result')return;
      const y=r.top+r.height*k;for(let i=0;i<7;i++)emit(r.left+r.width*Math.random(),y,1,{colors:holo,angle:-Math.PI/2,spread:1.4,speed:[40,160],life:[.7,1.4],size:[1.2,3],gravity:-60,drag:1.6});
      revealTimers.push(setTimeout(shed,30));};
    shed();
  });
  at(6400,()=>{
    play('urLand');if(cue)waitForBatchCue(cue);card.classList.remove('foil','dissolve');
    const [x,y,r]=cardCenter();ripples(x,y,colors,6,big*1.1,2.4,.24);floatDots(x,y,4,80,r.width*1.4);
    for(let k=0;k<3;k++)at(k*240,()=>emit(innerWidth/2,-12,30,{colors:holo,spread:TAU,speed:[30,150],life:[2.6,3.8],size:[2,4.2],gravity:150,drag:1.1,jitter:innerWidth*.55}));
  });
  at(7200,()=>{const end=performance.now()+2600;const drift=()=>{if(performance.now()>end||screen!=='result')return;floatDots(Math.random()*innerWidth,innerHeight*(.3+Math.random()*.6),4,2,40);revealTimers.push(setTimeout(drift,140));};drift();});
  at(UR_EFFECT_END,()=>{dimTo(0);rays.classList.remove('go');if(cue)batchVisualFinished(cue);});
}
function setupTwinkles(){
  card.querySelectorAll('.twinkles i').forEach(star=>{
    const place=()=>{
      star.style.left=(6+Math.random()*88).toFixed(1)+'%';star.style.top=(4+Math.random()*92).toFixed(1)+'%';
      star.style.setProperty('--s',(9+Math.random()*13).toFixed(1)+'px');star.style.setProperty('--d',(1.5+Math.random()*1.9).toFixed(2)+'s');
    };
    place();star.style.setProperty('--delay',(-Math.random()*3).toFixed(2)+'s');
    star.addEventListener('animationiteration',place);
  });
}
/* ---------- interface ---------- */
function formatAge(months){
  if(months<12)return `<strong>${months}</strong>个月`;
  const years=Math.floor(months/12),rest=months%12;
  return `<strong>${years}</strong>岁${rest?rest+'个月':''}`;
}
function formatRemaining(months){
  if(months<12)return `<strong>${months}</strong>个月`;
  return `<strong>${Math.floor(months/12)}</strong>年${months%12?months%12+'个月':''}`;
}
const htmlEscapes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'};
const safe=value=>String(value).replace(/[&<>"]/g,ch=>htmlEscapes[ch]);
function birthplaceMarkup(p){
  return `<bdi>出生于${safe(p.nation||p.place)}</bdi>`;
}
function birthLabel(p){
  const hist=p.historical;
  if(!hist)return calendar(p.birth);
  return calendar(p.birth)+(hist.birthDetail?hist.birthDetail+'月'+(hist.birthDay?hist.birthDay+'日':''):'');
}
const badge=tier=>tier?`<span class="rarity ${RARITIES[tier].key}">${RARITIES[tier].key}</span>`:'';
function cardGrade({tier,score},key=''){
  const grade=RARITIES[tier].key;
  return `<button type="button" class="rarity card-grade ${grade}" data-score-rank="${key}" aria-label="${grade} ${score}，查看卡片排名">${grade}<strong>${score}</strong></button>`;
}
const serial=p=>`<span class="serial">NO. ${String(p.id).padStart(11,'0')}</span>`;
const views={home:byId('homeView'),result:byId('resultView'),binder:byId('binderView'),market:byId('marketView'),trophy:byId('trophyView')};
const stage=byId('stage'),pouch=byId('pouch'),card=byId('personCard'),cardStage=byId('cardStage'),dialog=byId('dialog'),packWrap=byId('packWrap');
let screen='home',viewed=null,resultSource='home',binderReturn=null,opening=false,binderFilter=false,binderSets=false,binderTier=null,binderPage=0,returnFocus=null;
function navigationLocked(){
  return opening||batchOpening||chestBusy||swapping||!!grip||dialog.open||!levelDialog.hidden;
}
const BINDER_PAGE=20;
const batchButton=byId('baseBatchButton'),BATCH_UNLOCK_LEVEL=20,OTHER_BATCH_MIN=10,BASE_BATCH_MIN=2,BATCH_MAX=10;
// Packs of the same family share a batch: "europe:1" and "europe:5" are both Europe packs.
const packFamily=key=>String(key).split(':')[0];
function batchStock(key=save.currentPack){
  const family=packFamily(key);
  return Object.keys(save.packs).reduce((n,other)=>n+(packFamily(other)===family?(save.packs[other]??0):0),0);
}
function batchMinimum(key=save.currentPack){
  return packFamily(key)===packFamily(BASIC_PACK)?BASE_BATCH_MIN:OTHER_BATCH_MIN;
}
// A plan drives both the button state and the draw, so the two can never disagree.
function batchPlan(key=save.currentPack){
  const stock=batchStock(key),minimum=batchMinimum(key);
  if(stock<1)return {visible:false,enabled:false,stock,minimum};
  if(packFamily(key)===packFamily(BASIC_PACK)&&save.level.lv<BATCH_UNLOCK_LEVEL)
    return {visible:true,enabled:false,reason:'level',stock,minimum};
  if(stock<minimum)return {visible:true,enabled:false,reason:'packs',stock,minimum,missing:minimum-stock};
  return {visible:true,enabled:true,stock,minimum,count:Math.min(BATCH_MAX,stock)};
}
const BASE_FAMILY=packFamily(BASIC_PACK),NAME_FAMILIES=new Set(['past','namesake']);
// Cross-category pool: name packs ask for a name, and basic packs stay behind the level gate.
function crossEligible(key){
  const family=packFamily(key);
  if(NAME_FAMILIES.has(family))return false;
  if(family===BASE_FAMILY&&save.level.lv<BATCH_UNLOCK_LEVEL)return false;
  return true;
}
function crossStock(key=save.currentPack){
  if(!crossEligible(key))return 0;
  return Object.keys(save.packs).reduce((n,other)=>n+(crossEligible(other)?(save.packs[other]??0):0),0);
}
// Only take over the button when the selected family cannot fill a batch on its own.
function crossBatchPlan(key=save.currentPack){
  const stock=crossStock(key),minimum=BATCH_MAX;
  if(batchPlan(key).enabled||stock<minimum)return {visible:false,enabled:false,stock,minimum,missing:minimum-stock};
  return {visible:true,enabled:true,stock,minimum,count:Math.min(BATCH_MAX,stock)};
}
function crossQueueFor(key,count){
  const family=packFamily(key);
  const owned=Object.keys(save.packs).filter(other=>crossEligible(other)&&(save.packs[other]??0)>0);
  // The selected stack stays first, then the rest of its family, then the other families.
  const ordered=[
    ...(owned.includes(key)?[key]:[]),
    ...owned.filter(other=>other!==key&&packFamily(other)===family),
    ...owned.filter(other=>packFamily(other)!==family),
  ];
  const queue=[];
  for(const item of ordered){
    for(let n=0;n<(save.packs[item]??0)&&queue.length<count;n++)queue.push(item);
  }
  return queue;
}
// One mode drives both the button label and the draw, so the two can never disagree.
function batchMode(key=save.currentPack){
  const plan=batchPlan(key);
  if(plan.enabled)return {mode:'family',plan};
  const cross=crossBatchPlan(key);
  if(cross.enabled)return {mode:'cross',plan:cross,cross};
  return {mode:null,plan,cross};
}
function updateBatchButton(){
  const {mode,plan}=batchMode();
  const visible=mode!==null||plan.visible;
  batchButton.hidden=!visible;
  batchButton.disabled=mode===null;
  if(!visible)return;
  // Non-basic families always fill exactly ten packs, so their action is a ten-pull.
  const tenPull=mode==='cross'||(mode==='family'&&packFamily(save.currentPack)!==BASE_FAMILY);
  // Pass the Chinese source through domI18n so a language change re-translates the hint too.
  domI18n.text(batchButton,tenPull?'十连抽':
    mode==='family'?'连抽':
    plan.reason==='level'?`${BATCH_UNLOCK_LEVEL} 级解锁十连抽`:`还差 ${plan.missing} 包`);
}
const batchStopButton=byId('batchStopButton'),batchStopLabel=byId('batchStopLabel');
const batchProgress=byId('batchProgress'),batchProgressFill=byId('batchProgressFill'),batchProgressCount=byId('batchProgressCount');
let batchOpening=false,batchPack=null,batchReturnPack=null,batchName='',batchQueue=[],batchShown=0,batchTotal=0,batchDone=0,batchTimer=0,batchCue=null,batchStopAfter=null;
function batchQueueFor(key,count){
  const family=packFamily(key);
  // Keep the selected stack first, then fill the batch from the other sizes of the same family.
  const keys=[key,...Object.keys(save.packs).filter(other=>other!==key&&packFamily(other)===family&&(save.packs[other]??0)>0)];
  const queue=[];
  for(const item of keys){
    for(let n=0;n<(save.packs[item]??0)&&queue.length<count;n++)queue.push(item);
  }
  return queue;
}
function takeBatchKey(){
  while(batchQueue.length){
    const key=batchQueue.shift();
    if((save.packs[key]??0)>0)return key;
  }
  return null;
}
function paintBatchStop(){
  batchStopButton.hidden=!batchOpening;
  batchStopButton.disabled=batchStopAfter!==null;
  domI18n.text(batchStopLabel,I18N[LANG].ui.trophy.stop[batchStopButton.disabled?1:0]);
}
// The label comes from a per-language array, so refresh it instead of relying on source text.
document.addEventListener('langchange',()=>{paintBatchStop();paintBatchProgress();});
function paintBatchProgress(){
  const visible=batchOpening&&batchTotal>1;
  batchProgress.hidden=!visible;
  if(!visible)return;
  const done=Math.min(batchDone,batchTotal);
  batchProgressFill.style.width=`${batchTotal?done/batchTotal*100:0}%`;
  batchProgressCount.textContent=`${done} / ${batchTotal}`;
  batchProgress.setAttribute('aria-valuenow',String(done));
  batchProgress.setAttribute('aria-valuemax',String(batchTotal));
  domI18n.attribute(batchProgress,'aria-label','十连抽');
}

const tierFilter=byId('tierFilter'),binderSortSelect=byId('binderSort');
const binderSearch=byId('binderSearch'),binderRegion=byId('binderRegion'),binderEra=byId('binderEra');
const binderIndex=createCollectionIndex(loadCollectedPerson,p=>[p.name,tr(nameOf(p)),p.historical?.originalName]);

function paintBinderFilters(){
  for(const [element,label] of [[binderSearch,'搜索姓名'],[binderRegion,'出生地区'],[binderEra,'出生时代']])element.setAttribute('aria-label',tr(label));
  binderSearch.placeholder=tr('搜索姓名');
  const region=binderRegion.value,era=binderEra.value;
  binderRegion.replaceChildren(new Option(tr('全部地区'),''),...REGIONS.map(name=>new Option(tr(name),name)));
  const dates=COLLECTION_ERA_STARTS.map(calendar);
  const eras=['< '+tr(dates[0]),...dates.slice(0,-1).map((date,i)=>tr(date)+' – '+tr(calendar(COLLECTION_ERA_STARTS[i+1]-1))),tr(dates[dates.length-1])+' +'];
  binderEra.replaceChildren(new Option(tr('全部时代'),''),...eras.map((label,i)=>new Option(label,String(i))));
  binderRegion.value=region;binderEra.value=era;
}
document.addEventListener('langchange',paintBinderFilters);

function paintBinderSort(){
  const selection=binderSortSelect.value||'0';
  const [label,hint,...options]=I18N[LANG].ui.binderSort;
  domI18n.attribute(binderSortSelect,'aria-label',label);
  domI18n.attribute(binderSortSelect,"title",hint);
  // The option nodes are already localized; they are not part of the shared translation dictionary.
  binderSortSelect.replaceChildren(...options.map((name,i)=>new Option(name,String(i))));
  binderSortSelect.value=selection;
}
document.addEventListener('langchange',paintBinderSort);
domI18n.html(tierFilter,RARITIES.map((rarity,tier)=>`<button type="button" class="rarity ${rarity.key}" data-tier="${tier}" aria-pressed="false">${rarity.key}</button>`).join(''));
function collectionStats(key){
  return binderIndex.stats(key);
}
function keyTier(key){return collectionStats(key).tier;}
const savedPending=()=>save.pending?applyWish(loadPerson(save.pending.cards[0]),save.pending.wishId):null;
let pending=savedPending(),revealQueue=[],revealTotal=1;
let progress=0,tearFrame=0;
const dragThreshold=6;
let grip=null,clickBlocked=false;

const mainViewport=document.querySelector('#frame>main'),sharedDock=byId('sharedDock');
const tabIds={home:'homeButton',binder:'binderButton',trophy:'trophyButton',market:'marketButton'};
const tabScroll={home:0,binder:0,trophy:0,market:0};
function updateSharedDock(target){
  const isTab=Object.prototype.hasOwnProperty.call(tabIds,target);
  document.documentElement.classList.toggle('tab-layout',isTab);
  sharedDock.hidden=!isTab;
  for(const [key,id] of Object.entries(tabIds)){
    const button=byId(id),active=key===target;
    button.classList.toggle('selected',active);
    if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
}
function show(target){
  const previous=screen;
  if(target!==previous&&Object.prototype.hasOwnProperty.call(tabIds,previous))tabScroll[previous]=mainViewport.scrollTop;
  if(target!==screen){clearTransientFx();if(screen==='home'){clearTrophyText();swap3d.finish?.();clearMouthFx();if(typeof cancelChestFlights==='function')cancelChestFlights();}if(screen==='result')endCeremony();}
  if(screen==='home'&&target!=='home'){
    views.home.classList.add('home-entered');
    for(const slot of tray.children)slot.classList.remove('tray-new','landed');
    clearTimeout(labelWarmTimer);
  }
  if(target==='home'&&screen!=='home'){pack3d.spin=1;pack3d.flyStart=0;}
  screen=target;document.body.dataset.screen=target;
  for(const key of Object.keys(views))views[key].hidden=key!==target;
  updateSharedDock(target);
  if(target!==previous){window.scrollTo(0,0);mainViewport.scrollTop=tabScroll[target]??0;}
  if(target==='home')wakePack();
  kickMini();
}
function updateSound(){
  const button=byId('soundButton');
  const label=save.sound?'关闭音效':'开启音效';
  domI18n.html(button,icon(save.sound?'sound':'mute'));
  domI18n.attribute(button,'aria-label',label);domI18n.attribute(button,"title",label);
}
let freshTimer=0;
function counters(){
  const count=`已开启 <strong>${number(save.draws)}</strong> 包`;
  const message=storageIssue==='read'?'存档读取失败，原始数据已保留':storageIssue?'当前浏览器未能保存进度':saveStorage.recovered?'已从备份恢复存档':'';
  const suffix=message?' · '+message:'';
  domI18n.html(byId('homeCount'),count+suffix);
  byId('archiveButton').hidden=save.draws<1&&!saveStorage.blocked;
  {const fresh=!save.draws&&!save.keys.length,body=document.body.classList; // a new player's home fills in two seconds after the first pack opens
    if(fresh)body.add('fresh');else if(body.contains('fresh')&&!freshTimer)freshTimer=setTimeout(()=>body.remove('fresh'),2000);}
}
function updateFavoriteButton(button,active){
  const label=active?'取消收藏':'收藏档案';
  button.setAttribute('aria-pressed',String(active));
  domI18n.attribute(button,'aria-label',label);
  domI18n.attribute(button,"title",label);
}
function favoriteState(){
  const button=byId('favoriteButton');
  updateFavoriteButton(button,!!viewed&&save.favorites.includes(personKey(viewed)));
}
function toggleFavorite(key,button){
  const index=save.favorites.indexOf(key);
  const active=index===-1;
  if(active){
    save.favorites.push(key);sfx('fav');
    if(button){
      button.classList.remove('pop');void button.offsetWidth;button.classList.add('pop');
      const r=button.getBoundingClientRect();
      emit(r.x+r.width/2,r.y+r.height/2,12,{colors:['#ff8fb4','#ffd0e0','#ffffff'],spread:TAU,speed:[40,170],life:[.35,.75],size:[.8,1.8],gravity:120,drag:2.4});
    }
  }else{save.favorites.splice(index,1);sfx('unfav');}
  storeSave();counters();refreshQuests();
  return active;
}
const exceededPercent=rank=>((TOTAL-rank)*100/TOTAL).toFixed(2);
const radarSlope=Math.sqrt(3)/2;
const RADAR_DIRECTIONS=[[0,-1],[radarSlope,-.5],[radarSlope,.5],[0,1],[-radarSlope,.5],[-radarSlope,-.5]];
const RADAR_LABELS=[[50,5.5],[87,31],[87,69],[50,94.5],[13,69],[13,31]];
const RADAR_ATTRIBUTE_ORDER=[0,1,2,3,5,4];
function radarMarkup(attributes){
  const axesAttributes=RADAR_ATTRIBUTE_ORDER.map(index=>attributes[index]);
  const peak=Math.max(...axesAttributes.map(item=>item.score));
  const full=peak>100?45:58;
  const reach=score=>score<=100?full*Math.max(0,score)/100:full+(58-full)*Math.min(1,(score-100)/80);
  const point=(axis,score)=>{
    const [x,y]=RADAR_DIRECTIONS[axis],radius=reach(score);
    return [(120+x*radius).toFixed(2),(80+y*radius).toFixed(2)];
  };
  const ring=value=>RADAR_DIRECTIONS.map((_,i)=>point(i,value).join(',')).join(' ');
  const grids=[25,50,75,100].map(value=>`<polygon class="radar-grid${value===100?' radar-limit':''}" points="${ring(value)}"/>`).join('');
  const axes=RADAR_DIRECTIONS.map((_,i)=>{
    const [x,y]=point(i,Math.max(100,axesAttributes[i].score));
    return `<line class="radar-axis" x1="120" y1="80" x2="${x}" y2="${y}"/>`;
  }).join('');
  const vertices=axesAttributes.map(({score},i)=>point(i,score));
  const dots=vertices.map(([x,y],i)=>`<circle class="radar-dot ${RARITIES[axesAttributes[i].tier].key}" cx="${x}" cy="${y}" r="${axesAttributes[i].tier?3.4:2.4}"/>`).join('');
  const buttons=axesAttributes.map(({name,score,rank,tier},i)=>{
    const [x,y]=RADAR_LABELS[i];
    const rarity=RARITIES[tier].key,level=tier?`，${rarity}级`:'';
    return `<button type="button" class="radar-label ${rarity}" data-attribute="${RADAR_ATTRIBUTE_ORDER[i]}" style="--label-x:${x}%;--label-y:${y}%" aria-label="${name}，${score} 分${level}，超越了 ${exceededPercent(rank)}% 的人类，查看排名"><span>${name}</span><span class="radar-readout"><b>${score}</b>${badge(tier)}</span></button>`;
  }).join('');
  return `<div class="attributes"><div class="radar" role="group" aria-label="六项属性雷达图"><svg viewBox="0 0 240 160" aria-hidden="true">${grids}${axes}<polygon class="radar-shape" points="${vertices.map(vertex=>vertex.join(',')).join(' ')}"/>${dots}</svg>${buttons}</div></div>`;
}
const nativeCardUnits=CSS.supports('(width:1cqi) and (container-type:inline-size)');
function fitCardText(){
  if(!nativeCardUnits&&card.clientWidth){
    card.style.setProperty('--archive-cqi',`${card.clientWidth/100}px`);
  }
  const content=card.querySelector('.record-content');
  if(!content?.clientHeight)return;
  const last=content.lastElementChild;
  const limit=content.clientHeight-(parseFloat(getComputedStyle(content).paddingBottom)||0);
  const fits=()=>last.offsetTop+last.offsetHeight<=limit+2;
  const setScale=step=>card.style.setProperty('--card-font-scale',Math.max(.66,step/25));
  card.style.removeProperty('--card-font-scale');
  // Measure the content's natural height without the radar row taking up unused space.
  card.classList.add('measuring-text');
  if(fits()){
    card.classList.remove('measuring-text');
    return;
  }
  let low=16,high=25;
  while(high-low>1){
    const step=Math.floor((low+high)/2);
    setScale(step);
    if(fits())low=step;
    else high=step;
  }
  setScale(low);
  card.classList.remove('measuring-text');
}
let revealTimers=[];
const tagMarkup=tag=>{const rarity=RARITIES[tag.tier].key;return `<button class="ability-tag ${rarity}" data-ability="${tag.i}"><b>${rarity}</b><span>${ABILITIES[tag.i].name}</span></button>`;};
// long-word languages fit two talents to a row
const tagsPerRow=()=>['zh','zh-Hant','ja','ko'].includes(LANG)?3:2;
function allTags(){
  if(!viewed)return;
  openDialog('天赋',`<div class="tag-row all-tags${tagsPerRow()===2?' two':''}">${viewed.tags.map(tagMarkup).join('')}</div>`);
}
const UR_MOTES=Array.from({length:16},(_,i)=>{const r=randomFor(77+i,0x51);return `<i class="${r()<.35?'star':''}" style="--x:${(4+r()*92).toFixed(1)}%;--d:${(5+r()*5).toFixed(2)}s;--t:${(-r()*10).toFixed(2)}s;--s:${(.6+r()*.9).toFixed(2)};--h:${Math.floor(r()*360)}deg;--w:${((r()-.5)*24).toFixed(1)}px"></i>`;}).join('');
// famous people keep their own name outside Chinese
function nameOf(p){
  if((LANG==='zh'||LANG==='zh-Hant')&&p.profile==='japan'&&!p.historical&&p.name!==save.nameOverrides?.[personKey(p)]){
    const [given,family]=p.name.split('·');
    if(family)return family+given;
  }
  if(LANG==='ja'&&p.historical&&/^(CN|JP|KR|KP|TW|HK|MO)$/.test(p.historical.country))return p.historical.nameHant??toHant(p.name);
  if((LANG==='zh-Hant'||LANG==='ja')&&p.historical?.nameHant)return p.historical.nameHant;
  return !LANG.startsWith('zh')&&p.historical?historicalById.get(p.id)?.[16]??p.name:p.name;
}
function renderPerson(p,source,animate=false,cue=null){
  viewed=p;resultSource=source;
  {const owner=save.pastLives?.[personKey(p)],line=byId('pastLine');line.hidden=!owner;domI18n.text(line,owner?owner+'的前世是：':'');}
  endCeremony();
  const batch=source==='batch',quick=batch&&p.tier<3;
  const reveal=animate&&!quick&&!motion.matches;
  const shown=tagsPerRow();
  const tags=p.tags.slice(0,shown).map(tagMarkup).join('')+(p.tags.length>shown?`<button class="ability-more" data-more-tags>查看更多<b>${p.tags.length}</b></button>`:'');
  const historical=p.historical;
  const archiveSources=historical?[historical.cbdbProfile?'CBDB':null,historical.wikiProfile?'维基':null].filter(Boolean):[];
  const lifeKnown=p.life!==null;
  const lifeTier=lifespanTier(p.life);
  const lifeRarity=RARITIES[lifeTier].key;
  const ageApprox='';
  const origin=birthplaceMarkup(p)+(p.era?` · <span>${safe(p.era)}</span>`:'');
  const role=p.role?' · '+safe(p.role):'';
  const grade=RARITIES[p.tier].key;
  cardStage.className='card-stage '+grade+(reveal?'':' lit')+(quick?' batch-rarity':'');
  card.className=`card rarity-frame ${grade}${reveal?' hold':''}${quick?' batch-flip':''}`;
  renderCardStack(source==='home'&&revealTotal>1?revealTotal:0,reveal);
  domI18n.html(card,`<div class="card-body">${[1,2,3].map(z=>`<i class="edge" style="--z:-${z}px"></i>`).join('')}${reveal&&p.tier?'<div class="card-back" aria-hidden="true"></div>':''}<div class="card-inner">${reveal&&p.tier===4?'<div class="foil-skin" aria-hidden="true"><i></i></div>':''}${p.tier===3?`<div class="twinkles" aria-hidden="true">${'<i></i>'.repeat(11)}</div>`:''}${p.tier===4?`<div class="ur-motes" aria-hidden="true">${UR_MOTES}</div>`:''}<div class="portrait"><canvas width="672" height="352" aria-hidden="true"></canvas><div class="portrait-meta">${serial(p)}</div></div>
    <div class="record"><div class="record-content"><div class="name-row"><span class="rarity name-grade ${grade}">${grade}</span><h2 id="personName" tabindex="-1">${safe(nameOf(p))}</h2><span class="card-score" aria-label="${p.score} 分">${p.score}</span></div><p class="origin"><span>${birthLabel(p)}出生</span> · ${origin}<br>${calendar(p.year)} · ${p.female?'女':'男'}${role}</p>
    <dl class="life"><div><dt>抽到时</dt><dd>${formatAge(p.age)}</dd></div><div><dt>还能活</dt><dd>${lifeKnown?ageApprox+formatRemaining(p.remaining):'—'}</dd></div><div class="life-span ${lifeTier?'rare-life '+lifeRarity:''}"><dt><button type="button" class="life-rank-trigger" data-life-rank aria-label="一生寿命，查看寿命排名">一生寿命${badge(lifeTier)}</button></dt><dd>${lifeKnown?ageApprox+formatAge(p.life):'未详'}</dd></div></dl>
    ${lifeKnown?`<div class="life-line ${lifeTier?lifeRarity:''}" role="progressbar" aria-label="已度过的寿命" aria-valuenow="${Math.round(100*p.age/p.life)}"><i style="width:${(100*p.age/p.life).toFixed(2)}%"></i></div>`: ''}
    ${p.wish?`<p class="wish"><b>此时的愿望</b>「${safe(p.wish)}」</p>`:''}
    ${radarMarkup(p.attributes)}
    <div class="tags-heading"><strong>天赋</strong></div>${tags?`<div class="tag-row${shown===2?' two':''}">${tags}</div>`:`<p class="no-rare">无</p>`}${archiveSources.length?`<div class="archive-row"><button type="button" class="archive-link" data-archive>人物档案</button></div>`:''}</div></div></div></div>`);
  if(reveal&&p.tier)prepareCardBackArt();
  const portraitBox=card.querySelector('.portrait'),baseCanvas=portraitBox.querySelector('canvas');
  portrait(baseCanvas,p);
  domI18n.text(byId('resultBackLabel'),source==='binder'?'返回图鉴':source==='gift'?'返回':'返回开包');
  updateAgain(source);
  ctaRow.hidden=source==='binder'||source==='gift'||batchOpening;
  paintBatchStop();
  card.inert=batchOpening;
  byId('favoriteButton').disabled=batchOpening;
  byId('shareRow').hidden=source!=='binder'||isNamesakeCard(personKey(p));
  favoriteState();counters();show('result');
  fitCardText();
  if(!batchOpening)byId('personName').focus({preventScroll:true});
  setupTwinkles();
  ctaRow.classList.toggle('waiting',reveal);
  if(reveal)ceremony(p,cue);
  else if(batch&&cue){
    if(quick)batchRarityParticles(p.tier);
    sfx('reveal',p.tier,cue);
    waitForBatchCue(cue);
    batchVisualFinished(cue,true);
  }else if(quick)batchRarityParticles(p.tier);
  else if(source==='home'&&!revealQueue.length)checkTrophies();
}
function batchRarityParticles(tier){
  if(!tier||motion.matches)return;
  const [,y,rect]=cardCenter();
  // Small, short-lived sparks flank the card while the text stays readable.
  for(const [x,direction] of [[rect.left,Math.PI],[rect.right,0]]){
    emit(x,y,tier===2?14:6,{colors:DOT_COLORS[tier],angle:direction,spread:1.8,
      speed:[25,105],life:[.21,.34],size:[1.4,3.2],gravity:-28,drag:2.2,jitter:rect.width*.5});
  }
}
if(typeof ResizeObserver==='function')new ResizeObserver(fitCardText).observe(card);
else addEventListener('resize',fitCardText);
document.fonts?.addEventListener('loadingdone',fitCardText);
// Lenticular frame follows the card's turn (--mx runs from 130% at rest to below 0% fully turned).
let lentBox=null;
function startLenticular(box){
  const first=!lentBox;lentBox=box;
  if(!first)return;
  const step=()=>{
    if(!lentBox?.isConnected||screen!=='result'){lentBox=null;return;}
    const body=lentBox.closest('.card-body');
    const mx=parseFloat(getComputedStyle(body).getPropertyValue('--mx'));
    const t=Number.isFinite(mx)?clamp((105-mx)/85,0,1):0;
    const next=t.toFixed(3);
    if(lentBox.style.getPropertyValue('--lt')!==next)lentBox.style.setProperty('--lt',next);
    if(t>=1){lentBox=null;return;}
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function tiltCard(event){
  const bounds=card.getBoundingClientRect();
  const x=clamp((event.clientX-bounds.x)/bounds.width,0,1),y=clamp((event.clientY-bounds.y)/bounds.height,0,1);
  clearTimeout(restTimer);card.classList.remove('rest');card.classList.add('tilting');
  card.style.setProperty('--ry',((x-.5)*13).toFixed(2)+'deg');
  card.style.setProperty('--rx',((.5-y)*8).toFixed(2)+'deg');
  card.style.setProperty('--mx',(120-x*150).toFixed(1)+'%');
}
let restTimer=0;
function resetTilt(){
  if(!card.classList.contains('tilting'))return;
  card.classList.remove('tilting');card.classList.add('rest');
  for(const name of ['--rx','--ry','--mx'])card.style.removeProperty(name);
  clearTimeout(restTimer);restTimer=setTimeout(()=>card.classList.remove('rest'),460);
}
card.addEventListener('pointermove',event=>{if(!mobileRender&&!motion.matches&&screen==='result'&&!event.buttons&&!cardStage.classList.contains('advancing'))tiltCard(event);});
for(const type of ['pointerleave','pointerup','pointercancel'])card.addEventListener(type,resetTilt);

const PACK_GLOW=[[.72,.78,.9],[.25,.5,1],[.6,.35,1],[1,.62,.15],[1,.55,.8]];
function setTear(value){
  progress=clamp(value,0,1);
  const p=progress;
  packWrap.classList.toggle('torn',p>0);
  packWrap.style.setProperty('--tear',(p*100).toFixed(3)+'%');
  const tier=glowTier();
  const glow=Math.min(tier>=2?1:.72,p*3.2);
  packWrap.dataset.tier=String(tier);
  packWrap.style.setProperty('--shine',glow.toFixed(3));
  pack3d.glow=PACK_GLOW[tier];
  wakePack();
}
function tearPoint(){
  const rect=pouch.getBoundingClientRect();
  return [rect.x+rect.width*progress,rect.y+rect.height*.125];
}
// Country and era packs: anyone born there (or then), at the pack's odds.
// Exact duplicates are skipped, but the same person at a different age can still appear.
function filterAccepts(f,identity){
  if(f.from!==undefined&&(f.from!==null&&identity.birth<f.from||f.to!==null&&identity.birth>=f.to))return false;
  if(f.countries&&!identity.historical){if(!f.countries.includes(nationOf(identity)))return false;} // ordinary people belong to the country on their card
  else{
    if(f.profiles&&!f.profiles.includes(identity.profile))return false;
    if(f.places&&!f.places.includes(identity.place))return false;
  }
  if(f.female!==undefined&&identity.female!==f.female)return false;
  if(f.age&&identity.maxAge<f.age[0])return false;
  return true;
}
// the ages worth trying for one person: inside the pack's age range when it has one
function filterAges(f,identity,many){
  if(f.age){const lo=f.age[0],hi=Math.min(f.age[1],identity.maxAge);return Array.from({length:many?4:1},()=>lo+Math.floor(Math.random()*(hi-lo+1)));}
  return many?[.3,.5,.7,.9].map(k=>Math.floor(identity.maxAge*k)):[Math.floor(Math.random()*(identity.maxAge+1))];
}
// CBDB is an extra named pool for the base, region and themed packs, plus the
// China pack. It never enters the famous pack, the rare packs or the UR pool.
const CBDB_PACKS=new Set(['base','africa','asia','europe','americas','oceania','cn','cnRare','ancient','antiquity','medieval','earlymodern','modern','kid','youth','elder','women','men','genius','beauty','lucky','strong','happy','warrior']);
function cbdbChance(key){
  const base=String(key).split(':')[0];
  if(!CBDB_PACKS.has(base))return 0;
  if(base==='cn'||base==='cnRare')return .3;
  if(base==='asia')return .16;
  if(base==='base')return .1;
  return .12;
}
// Wikipedia people are an extra non-Chinese pool for the base, region and
// themed packs. They never enter the famous pack, the rare packs or the UR pool.
const WIKI_PACKS=new Set(['base','africa','asia','europe','americas','oceania','ancient','antiquity','medieval','earlymodern','modern','kid','youth','elder','women','men','genius','beauty','lucky','strong','happy','warrior']);
function wikiChance(key){
  const base=String(key).split(':')[0];
  if(!WIKI_PACKS.has(base))return 0;
  if(base==='asia')return .1;
  if(base==='base')return .06;
  return .08;
}
function drawFiltered(key,kind,weights,lv,keepUR,excludeIds=null){
  const f=kind.filter,owned=ownedHistoricalStages(save.keys),fits=p=>!f.test||f.test(p);
  const geo={...f,profiles:null,places:null};
  for(let tier=rollCardTier(weights);tier>=1;tier--){
    if(tier===4){
      const person=drawHistoricalUR(owned,{
        accepts:p=>(!f.countries||f.countries.includes(p.historical.country))&&filterAccepts(geo,p)&&fits(p),
        allowOutside:keepUR,ageRange:f.age,excludeIds
      });
      if(person)return person;
    }else{
      const person=drawFilteredReal(tier,f,owned,fits,Math.random,excludeIds);
      if(person)return person;
    }
    if(!kind.weights.slice(0,tier).some(Boolean))break; // no lower tier is allowed in this pack
  }
  // A strict country or theme with no recorded card still gets a real person.
  return drawFromPack('base:1',save.drama,lv,excludeIds).person;
}
// a new player who still has no R after the second pack quietly gets +20% R per pack, until the first R or better;
// the same for SR, +2% per pack, until the first SR or better
function pityWeights(w){
  // No N tier any more, so the safety valve moves R mass into SR.
  const out=w.slice(),p=save.pitySR;
  if(p&&!p.off&&p.boost){
    const total=out.reduce((sum,weight)=>sum+weight,0),move=Math.min(out[1],total*p.boost);
    out[1]-=move;out[2]+=move;
  }
  return out;
}
// A UR roll can only resolve to a registered historical figure.
function drawHistoricalUR(owned,{groups=null,accepts=()=>true,allowOutside=false,ageRange=null,rng=Math.random,excludeIds=null}={}){
  const pool=HISTORICAL_TIERS[4],offset=Math.floor(rng()*pool.length);
  let fallback=null;
  for(let n=0;n<pool.length;n++){
    const {identity,start,span}=pool[(offset+n)%pool.length][1];
    const inGroup=!groups||groups.includes(birthGroup(identity));
    if(retiredHistoricalIds.has(identity.id)||excludeIds?.has(identity.id)||!inGroup&&!allowOutside)continue;
    const min=ageRange?Math.max(start,ageRange[0]):start;
    const max=ageRange?Math.min(start+span-1,ageRange[1]):start+span-1;
    if(allowOutside&&!fallback&&!excludeIds?.has(identity.id)){
      const candidate=snapshot(identity,start+Math.floor(rng()*span));
      if(candidate.tier===4&&!owned.has(personKey(candidate)))fallback=candidate;
    }
    if(min>max||!inGroup)continue;
    const candidate=snapshot(identity,min+Math.floor(rng()*(max-min+1)));
    if(candidate.tier===4&&!owned.has(personKey(candidate))&&accepts(candidate))return candidate;
  }
  return fallback;
}
// Store misses as an integer. -1 permanently closes the first-UR bonus.
function urPityWeights(weights,lv){
  if(lv<LEVEL_REFERENCE||save.urPity<=0)return weights;
  const total=weights.reduce((sum,w)=>sum+w,0),ur=weights[4],other=total-ur;
  if(other<=0)return weights;
  const move=Math.min(other,total*save.urPity/500),scale=(other-move)/other;
  return weights.map((weight,tier)=>tier===4?ur+move:weight*scale);
}
function packPityProgress(){
  return {lv:save.level.lv,charge:save.level.charge};
}
function advancePackPity(progress,tier){
  if(tier===4)save.urPity=-1;
  else if(progress.lv>=LEVEL_REFERENCE&&save.urPity>=0)save.urPity=Math.min(500,save.urPity+1);
  const charge=progress.charge+LEVEL_CHARGE[tier];
  progress.lv+=Math.floor(charge/LEVEL_CELLS);
  progress.charge=charge%LEVEL_CELLS;
}
function pityAfterPack(people){
  const best=Math.max(...people.map(who=>who.tier));
  for(const [field,tier,step,cap] of [['pity',1,.2,.8],['pitySR',2,.02,.5]]){
    const p=save[field];if(!p||p.off)continue;
    if(best>=tier){save[field]={off:true,boost:0};continue;}
    if(save.draws>=2)p.boost=Math.min(cap,(p.boost??0)+step);
  }
}
function drawFromPack(key,state=save.drama,lv=save.level.lv,excludeIds=null){
  const kind=packKind(key);
  if(kind.famous)return {person:drawFamousPack(kind),queue:state.queue.slice()};
  const baseWeights=pityWeights(kind.weights),weights=urPityWeights(baseWeights,lv);
  const keepUR=weights!==baseWeights;
  if(kind.filter)return {person:availableWish(drawFiltered(key,kind,weights,lv,keepUR,excludeIds),new Set(save.wishHistory)),queue:state.queue.slice()};
  const recentNames=new Set(save.keys.slice(-99).map(item=>identityOf(Number(item.split(':')[0])).name));
  if(!save.draws&&!save.keys.length&&String(key).split(':')[0]==='base'){ // the opening card is always an R
    for(let i=0;i<12;i++){const first=drawDramaticPack(state,save.wishHistory,[0,1,0,0,0],recentNames,new Set(),kind.groups,false,0,0,excludeIds);if(first?.person.tier===1)return first;}
  }
  return drawDramaticPack(state,save.wishHistory,weights,recentNames,ownedHistoricalStages(save.keys),kind.groups,keepUR,cbdbChance(key),wikiChance(key),excludeIds);
}
// Bookkeeping for one collected card; finishPack replays exactly what createPending simulated.
function collectCard(who,queue){
  binderIndex.invalidate(personKey(who));
  const key=personKey(who);
  if(!save.keys.includes(key))save.keys.push(key);
  save.wishHistory=rememberWish(save.wishHistory,who.wishId);
  if(who.wishId&&who.wishId!==loadPerson(key).wishId)save.cardWishes[key]=who.wishId;
  else delete save.cardWishes[key];
  save.drama=advanceDrama(save.drama,who,queue);
}
// Every card of a multi-card pack is decided before tearing, so the tear can glow with the pack's best card.
function drawPackRest(first,queue,packKey){
  const total=packCards(packKey);if(total<=1)return [];
  const keep={keys:save.keys,wishHistory:save.wishHistory.slice(),cardWishes:{...save.cardWishes},drama:JSON.parse(JSON.stringify(save.drama)),urPity:save.urPity};
  const rest=[],progress=packPityProgress(),used=new Set([first.id]);
  save.keys=keep.keys.slice();
  try{
    collectCard(first,queue);
    advancePackPity(progress,first.tier);
    for(let n=1;n<total;n++){
      const next=drawFromPack(packKey,save.drama,progress.lv,used);
      const who=availableWish(next.person,new Set(save.wishHistory));
      used.add(who.id);
      collectCard(who,next.queue);
      advancePackPity(progress,who.tier);
      rest.push({key:personKey(who),wishId:who.wishId,queue:next.queue,tier:who.tier});
    }
  }finally{Object.assign(save,keep);}
  return rest;
}
const pendingTier=()=>Math.max(pending?.tier??0,...(save.pending?.rest??[]).map(card=>card.tier??0));
// Every light shown while a pack opens follows its best card.
const glowTier=pendingTier;
// Name packs. Past-life: the same name always leads to the same person, for every player. Namesake: a random person who carries the name.
const NAME_PACKS={past:['前世回忆包','测一测你的前世是谁'],namesake:['同名之缘包','随机找到一个历史上和你同名同姓的人']};
const namePackKind=()=>(k=>NAME_PACKS[k]?k:null)(save.currentPack.split(':')[0]);
const isPastPack=()=>namePackKind()==='past';
let pastName=save.pending?.name??'';
function pastLife(name){
  let a=0x811c9dc5,b=0x9e3779b1;
  for(const ch of name.normalize('NFKC')){const c=ch.codePointAt(0);a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b+c^b>>>15,0x85ebca6b)>>>0;}
  a=Math.imul(a^a>>>16,0xc2b2ae35)>>>0;b=Math.imul(b^b>>>13,0x27d4eb2f)>>>0;
  const r=randomFor(a,b);
  const tier=rollCardTier(NAME_PACK_WEIGHTS,r);
  // Same name, same recorded person: the seed decides who, never a fake life.
  return drawRealCandidate(tier,{rng:r})
    ?? drawRealCandidate(Math.max(1,tier-1),{rng:r})
    ?? drawRealCandidate(1,{rng:r});
}
// Which name cultures a typed name belongs to: its script first, then the game's own name lists, then the device language.
const CHINA_PROFILES=['chinaEarly','chinaImperial','chinaModern'];
const nameParts=key=>{const [m,w,f]=NAME_POOLS[key];return {given:new Set([...m,...w]),family:new Set(f)};};
function nameProfiles(name){
  const has=re=>re.test(name);
  if(has(/[\u3040-\u30ff]/))return ['japan'];
  if(has(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/))return ['korea'];
  if(has(/[\u0b80-\u0bff]/))return ['tamil'];
  if(has(/[\u0980-\u09ff]/))return ['india','southasiaMuslim'];
  if(has(/[\u0900-\u097f\u0a00-\u0b7f\u0c00-\u0dff]/))return ['india','tamil'];
  if(has(/[\u0e00-\u0e7f]/))return ['thai'];
  if(has(/[\u0e80-\u0eff\u1000-\u109f\u1780-\u17ff]/))return ['southeast'];
  if(has(/[\u0590-\u05ff]/))return ['west','westAncient'];
  if(has(/[\u0679\u0688\u0691\u06ba\u06be\u06c1\u06d2]/))return ['southasiaMuslim'];
  if(has(/[\u0600-\u06ff\u0750-\u077f]/))return has(/[\u067e\u0686\u0698\u06af\u06cc\u06a9]/)?['persian','iran']:['west'];
  if(has(/[\u0370-\u03ff]/))return ['mediterranean','europe'];
  if(has(/[\u0400-\u04ff]/))return ['russian'];
  if(has(/[\u1200-\u137f]/))return ['eastafrica'];
  if(has(/[\u4e00-\u9fff\u3400-\u4dbf]/)){
    const parts=name.split(/[·•・.\s]+/).filter(Boolean);
    if(parts.length>1){ // a transliterated foreign name: whichever name list knows the most of its parts
      let best=[],top=0;
      for(const key of Object.keys(NAME_POOLS)){if(key==='early')continue;const {given,family}=nameParts(key);const hits=parts.filter(p=>given.has(p)||family.has(p)).length;if(hits>top){top=hits;best=[key];}else if(hits&&hits===top)best.push(key);}
      return best.length?best:['british','north','europe'];
    }
    // family name first, then a given name that only that people uses
    for(const key of ['korea','vietnam','japan']){const {given,family}=nameParts(key);for(let i=1;i<name.length;i++)if(family.has(name.slice(0,i))&&given.has(name.slice(i)))return [key];}
    const lang=(navigator.language||'').toLowerCase();
    if(lang.startsWith('ja')&&!CHINA_PROFILES.some(k=>[...nameParts(k).family].some(f=>name.startsWith(f))))return ['japan'];
    if(lang.startsWith('ko'))return ['korea'];
    return CHINA_PROFILES;
  }
  if(has(/[a-z]/i))return NAME_LANGS[latinNameLanguage(name)];
  return CHINA_PROFILES;
}
// The namesake pack may only return someone the dataset actually contains.
// If no recorded person carries the typed name, the caller asks for another.
function hasNamesake(name){
  return namesakeIds(name).length>0;
}
function namesake(name){
  const ids=namesakeIds(name);
  if(!ids.length)return null;
  const owned=ownedHistoricalStages(save.keys);
  const start=Math.floor(Math.random()*ids.length);
  for(let n=0;n<Math.min(ids.length,40);n++){
    const identity=identityOf(ids[(start+n)%ids.length]);
    for(let k=0;k<12;k++){
      const p=snapshot(identity,Math.floor(Math.random()*(identity.maxAge+1)));
      if(!owned.has(personKey(p)))return p;
    }
  }
  const identity=identityOf(ids[start]);
  return snapshot(identity,Math.floor(Math.random()*(identity.maxAge+1)));
}
// Past-life accepts every name (it maps to a recorded person). The namesake
// pack can only offer someone the dataset actually contains, so an unknown
// name gets a clear message instead of a fabricated namesake.
function restrictedPackName(name){
  if(namePackKind()!=='namesake')return '';
  return hasNamesake(name)?'':'历史记录中没有找到这个名字，请换一个。';
}
// Asks for the name before the pack can be torn. Returns true while the pack is still waiting for it.
function needsPastName(forBatch=false){
  const kind=namePackKind();
  if(!kind||pending&&save.pending?.pack===save.currentPack&&save.pending.name)return false;
  if(save.parked?.[save.currentPack]?.name||pastName&&!pending)return false;
  openDialog(NAME_PACKS[kind][0],`<p class="gift-lead">${NAME_PACKS[kind][1]}</p><input class="gift-input" id="pastInput" maxlength="20" autocomplete="off" placeholder="你的名字" aria-describedby="pastNameMessage"><p class="gift-message" id="pastNameMessage" role="status" hidden></p><div class="share-actions"><button type="button" class="claim" data-past${forBatch?' data-batch-name':''}>确定</button></div>`);
  return true;
}
dialog.addEventListener('click',event=>{
  const button=event.target.closest('[data-past]');if(!button)return;
  const input=byId('pastInput'),name=input.value.trim();if(!name)return;
  const problem=restrictedPackName(name);
  if(problem){
    const message=byId('pastNameMessage');
    message.hidden=false;
    domI18n.text(message,problem);
    input.setAttribute('aria-invalid','true');
    input.focus();
    return;
  }
  pastName=name;
  if(save.pending?.pack===save.currentPack){pending=null;save.pending=null;}
  dialog.close();
  if(button.hasAttribute('data-batch-name'))startBatch();
});
dialog.addEventListener('input',event=>{
  if(event.target.id!=='pastInput')return;
  event.target.removeAttribute('aria-invalid');
  const message=byId('pastNameMessage');
  message.hidden=true;
  domI18n.text(message,'');
});
function parkPending(){ // set the pre-drawn pack aside, untouched, until the player comes back to it
  if(!pending||!save.pending)return;
  (save.parked??={})[save.pending.pack??'base:1']=save.pending;pending=null;save.pending=null;
}
function createPending(){
  if(pending&&(save.pending?.pack??'base:1')!==save.currentPack)parkPending();
  if(pending)return;
  const parked=save.parked?.[save.currentPack];
  if(parked){
    delete save.parked[save.currentPack];
    save.pending=parked;pending=savedPending();if(parked.name)pastName=parked.name;storeSave();counters();return;
  }
  if(isPastPack()){
    pending=pastLife(pastName);
    save.pending={cards:[personKey(pending)],queue:save.drama.queue.slice(),wishId:pending.wishId,pack:save.currentPack,name:pastName,rest:[]};
    storeSave();counters();return;
  }
  if(namePackKind()==='namesake'){
    const person=namesake(pastName);
    if(!person){pastName='';needsPastName();return;} // no recorded namesake: ask again
    pending=person;
    save.pending={cards:[personKey(pending)],queue:save.drama.queue.slice(),wishId:pending.wishId,pack:save.currentPack,name:pastName,rest:[]};
    storeSave();counters();return;
  }
  let next=drawFromPack(save.currentPack);
  pending=next.person;
  save.pending={cards:[personKey(pending)],queue:next.queue,wishId:pending.wishId,pack:save.currentPack};
  if(namePackKind()==='namesake')save.pending.name=pastName;
  save.pending.rest=drawPackRest(pending,next.queue,save.currentPack);
  storeSave();
  counters();
}
function cancelTearFrame(){
  if(tearFrame)cancelAnimationFrame(tearFrame);
  tearFrame=0;
}
function springBack(){
  cancelTearFrame();
  if(progress===0||motion.matches){setTear(0);return;}
  const start=performance.now();
  const distance=progress;
  const frequency=16;
  function tick(now){
    const time=Math.max(0,(now-start)/1000);
    const left=distance*(1+frequency*time)*Math.exp(-frequency*time);
    if(left<.0015||time>.56){
      tearFrame=0;
      setTear(0);
      return;
    }
    setTear(left);
    tearFrame=requestAnimationFrame(tick);
  }
  tearFrame=requestAnimationFrame(tick);
}
function dismissGuide(){
  if(save.guideSeen)return;
  save.guideSeen=true;
  packWrap.classList.add('has-interacted');
  storeSave();
}
function beginGrip(event){
  if(opening||swapping||dialog.open||screen!=='home'||grip||event.button!==0||!event.isPrimary)return;
  if(!hasPack())return; // nothing left to open
  if(chestBusy&&shownCount(save.currentPack)<1)cancelChestFlights();
  if(needsPastName()){clickBlocked=true;return;}
  cancelTearFrame();
  clickBlocked=false;
  dismissGuide();
  const control=event.currentTarget;
  const width=control.getBoundingClientRect().width;
  grip={id:event.pointerId,x:event.clientX,y:event.clientY,start:progress,control,active:false,
    travel:clamp(width*.72,92,170)};
  control.setPointerCapture(event.pointerId);
  control.classList.add('dragging');
  packWrap.classList.add('gripped');
  wakePack();
  audio();
}
function clearGrip(){
  const {control,id}=grip;
  grip=null;
  tearStop();
  control.classList.remove('dragging');
  packWrap.classList.remove('gripped');
  if(control.hasPointerCapture(id))control.releasePointerCapture(id);
}
function gripProgress(clientX){
  const distance=grip.start*grip.travel+clientX-grip.x;
  return distance>=grip.travel-3?1:clamp(distance/grip.travel,0,1);
}
function moveGrip(event){
  if(grip?.id!==event.pointerId||opening)return;
  const dx=event.clientX-grip.x,dy=event.clientY-grip.y;
  if(Math.hypot(dx,dy)>=dragThreshold)clickBlocked=true;
  if(!grip.active){
    if(Math.abs(dx)<dragThreshold||Math.abs(dx)<Math.abs(dy)*.58)return;
    if(dx<0&&grip.start===0)return;
    grip.active=true;
    createPending();
    tearStart();
  }
  const value=gripProgress(event.clientX);
  const delta=value-progress;
  tearDrive(Math.abs(delta),value);
  if(delta>.004){
    const [x,y]=tearPoint();
    emit(x,y,delta>.03?3:1,{colors:TIER_COLORS[glowTier()],angle:-Math.PI/2.4,spread:1.9,speed:[40,220],life:[.3,.7],size:[.7,1.9],gravity:380,drag:2.2});
  }
  if(value>=1){
    cancelTearFrame();
    setTear(1);
    clearGrip();
    finishPack();
    return;
  }
  cancelTearFrame();
  tearFrame=requestAnimationFrame(()=>{
    tearFrame=0;
    setTear(value);
  });
}
function endGrip(event){
  if(grip?.id!==event.pointerId)return;
  const released=event.type==='pointerup';
  const tap=released&&!grip.active&&Math.hypot(event.clientX-grip.x,event.clientY-grip.y)<10;
  if(!tap)clickBlocked=true;
  if(released&&grip.active)setTear(gripProgress(event.clientX));
  clearGrip();
  if(progress>=1){cancelTearFrame();finishPack();}
  else if(tap){clickBlocked=false;autoTear(event);}
  else springBack();
}
function autoTear(event){
  if(opening||swapping||grip||dialog.open||screen!=='home'||(event.detail>0&&clickBlocked))return;
  if(!hasPack())return;
  if(needsPastName())return;
  dismissGuide();
  cancelTearFrame();
  createPending();
  animateTear();
}
function animateTear(){
  sfx('tear');
  impactNative('medium');
  opening=true;
  pouch.setAttribute('aria-busy','true');
  const from=progress;
  const started=performance.now();
  const duration=(motion.matches?240:760)*(1-from);
  let sparkAt=0;
  function animate(now){
    try{
    const linear=duration>0?clamp((now-started)/duration,0,1):1;
    const step=linear<.5?2*linear*linear:1-Math.pow(-2*linear+2,2)/2;
    setTear(from+(1-from)*step);
    if(now-sparkAt>28){
      sparkAt=now;
      const [x,y]=tearPoint();
      emit(x,y,2,{colors:TIER_COLORS[glowTier()],angle:-Math.PI/2.4,spread:1.9,speed:[50,240],life:[.3,.7],size:[.7,1.9],gravity:380,drag:2.2});
    }
    if(linear<1){
      tearFrame=requestAnimationFrame(animate);
      return;
    }
    tearFrame=0;
    opening=false;
    finishPack();
    }catch(e){console.warn('Pack animation interrupted',e);recoverPackInput();}
  }
  tearFrame=requestAnimationFrame(animate);
}
pouch.addEventListener('click',autoTear);
pouch.addEventListener('pointerdown',beginGrip);
pouch.addEventListener('pointermove',moveGrip);
pouch.addEventListener('pointerup',endGrip);
pouch.addEventListener('pointercancel',endGrip);
pouch.addEventListener('lostpointercapture',endGrip);
function prepareNext(){
  if(opening||batchOpening)return;
  const fromBatch=screen==='result'&&resultSource==='batch';
  if(fromBatch)clearBatchPlayback();
  endCeremony();
  revealQueue=[];
  renderCardStack(0);
  show('home');
  if(fromBatch){
    // Batch experience is earned per card and displayed together on returning home.
    const before=levelShown.lv;
    shownFromSave();renderLevel();
    if(levelShown.lv>before){levelFrom??=before;levelUpFx();}
    nextBanner();
  }
  syncCurrentPack();checkTrophies();if(trophyReady){dockToQueue();updateMarketDot();}setTimeout(playCharge,350);
  cancelTearFrame();
  setTear(0);
  if(!mobileRender)pouch.focus({preventScroll:true});
}
function recoverPackInput(){
  stopBatch();
  cancelTearFrame();opening=false;clickBlocked=false;
  if(grip){try{clearGrip();}catch{grip=null;}}
  stage.classList.remove('opening');pack3d.flyStart=0;pouch.removeAttribute('aria-busy');
  try{setTear(0);}catch(e){console.warn('Pack visual recovery interrupted',e);}
}
function collectPendingPack(batch=false){
  let person=pending;
  revealQueue=[];
  const packKey=save.pending?.pack??save.currentPack,total=packCards(packKey);
  const pityProgress=packPityProgress(),rest=save.pending?.rest;
  const collect=(who,queue)=>{
    collectCard(who,queue);
    advancePackPity(pityProgress,who.tier);
  };
  if(save.pending?.name&&packKey.split(':')[0]==='past'){(save.pastLives??={})[personKey(person)]=save.pending.name;pastName='';}
  if(save.pending?.name&&packKey.split(':')[0]==='namesake'){
    const name=person.historical?person.name:save.pending.name;
    (save.nameOverrides??={})[personKey(person)]=name;
    person={...person,name};pastName='';
  }
  save.draws++;trophyDay();
  collect(person,save.pending?.queue??save.drama.queue);
  if(rest)for(const card of rest){const who=applyWish(loadPerson(card.key),card.wishId);collect(who,card.queue);revealQueue.push(who);}
  else{
    const used=new Set([person.id]);
    for(let n=1;n<total;n++){const next=drawFromPack(packKey,save.drama,pityProgress.lv,used);const who=availableWish(next.person,new Set(save.wishHistory));used.add(who.id);collect(who,next.queue);revealQueue.push(who);}
  }
  revealTotal=total;
  if(save.packs[packKey]){save.packs[packKey]--;if(!save.packs[packKey]){delete save.packs[packKey];save.currentPack=ownedPacks()[0]??'base:1';}}
  save.pending=null;
  const people=[person,...revealQueue],tiers=people.map(p=>p.tier);
  trophyOnPack(packKey,people);pityAfterPack(people);
  if(batch){tiers.forEach(gainExp);}else addCharge(tiers);
  storeSave();counters();refreshQuests();
  return person;
}
function finishPack(){
  if(opening||progress<1||!pending||!hasPack())return;
  opening=true;
  pouch.setAttribute('aria-busy','true');
  const person=collectPendingPack(batchOpening);
  const rect=pouch.getBoundingClientRect();
  stage.classList.add('opening');
  pack3d.flyStart=performance.now();wakePack();
  const best=Math.max(person.tier,...revealQueue.map(who=>who.tier));
  window.setTimeout(()=>{
    stage.classList.remove('opening');
    pack3d.flyStart=0;
    pending=null;
    opening=false;
    pouch.removeAttribute('aria-busy');
    try{setTear(0);}catch(e){console.warn('Pack reset interrupted',e);}
    try{
      if(batchOpening)showBatchCard(person);else renderPerson(person,'home',true);
    }catch(e){console.warn('Card presentation interrupted',e);recoverPackInput();}
  },motion.matches?45:470);
  try{burstFx(rect,best);sfx('burst',best);}catch(e){console.warn('Pack burst interrupted',e);}
}
function clearBatchPlayback(){
  const cue=batchCue;
  batchCue=null;
  clearTimeout(batchTimer);batchTimer=0;
  if(!cue)return;
  cue.unlisten?.();
  for(const source of cue.sources){try{source.stop();}catch{}}
}
function stopBatch(){
  clearBatchPlayback();
  batchOpening=false;
  // A cross-category batch may have consumed the selected pack; return to it when it still has stock.
  if(batchReturnPack&&(save.packs[batchReturnPack]??0)>0){save.currentPack=batchReturnPack;storeSave();}
  batchReturnPack=null;
  batchPack=null;
  batchName='';
  batchQueue=[];
  batchStopAfter=null;
  batchTotal=0;batchDone=0;
  paintBatchStop();
  paintBatchProgress();
  updateBatchButton();
  card.inert=false;
  byId('favoriteButton').disabled=false;
  if(screen==='result'&&resultSource==='batch'){
    ctaRow.hidden=false;
    ctaRow.classList.remove('waiting');
  }
}
function batchVisualFinished(cue,quick=false){
  if(batchCue!==cue||!batchOpening)return;
  cue.visualFinished=true;
  cue.quick=quick;
  if(!cue.waiting&&!document.hidden){
    // Give a muted card time to read when there is no audio clock to follow.
    batchTimer=setTimeout(advanceBatch,quick?520:0);
  }
}
function waitForBatchCue(cue){
  if(batchCue!==cue||!batchOpening||!cue.finished||cue.context.state!=='running')return;
  const {context}=cue;
  cue.waiting=true;
  const stopWatching=()=>{
    context.removeEventListener('statechange',onState);
    cue.unlisten=null;
  };
  const onState=()=>{
    if(document.hidden||context.state==='running')return;
    stopWatching();
    cue.waiting=false;
    if(cue.visualFinished)batchVisualFinished(cue,cue.quick);
  };
  cue.unlisten=stopWatching;
  context.addEventListener('statechange',onState);
  cue.finished.then(()=>{
    if(batchCue!==cue||!cue.waiting)return;
    stopWatching();cue.waiting=false;
    advanceBatch();
  });
}
function presentBatchCard(person){
  clearBatchPlayback();
  batchCue={sources:[],end:0,finished:null,visualFinished:false,waiting:false};
  renderPerson(person,'batch',true,batchCue);
}
function showBatchCard(person){
  batchShown++;
  checkTrophies();
  batchOpening=batchStopAfter!==null||revealQueue.length>0||batchQueue.some(key=>(save.packs[key]??0)>0);
  if(!batchOpening){batchPack=null;batchName='';paintBatchProgress();updateBatchButton();}
  presentBatchCard(person);
}
function advanceBatch(){
  batchTimer=0;
  if(!batchOpening||screen!=='result'||document.hidden)return;
  if(batchStopAfter!==null&&batchShown>=batchStopAfter){
    stopBatch();
    prepareNext();
    return;
  }
  try{
    if(revealQueue.length){showBatchCard(revealQueue.shift());return;}
    const key=takeBatchKey();
    if(!key){stopBatch();prepareNext();return;}
    batchDone=Math.min(batchTotal,batchDone+1);
    paintBatchProgress();
    if(batchName)pastName=batchName;
    save.currentPack=key;
    createPending();
    if(!pending||save.pending?.pack!==key){stopBatch();return;}
    const person=collectPendingPack(true);
    pending=null;
    showBatchCard(person);
  }catch(e){
    console.warn('Batch draw interrupted',e);
    pending=savedPending();
    recoverPackInput();
  }
}
batchStopButton.addEventListener('click',()=>{
  if(!batchOpening||screen!=='result'||batchStopAfter!==null)return;
  // During a rare-card intro the card has not appeared yet.
  batchStopAfter=batchShown+(card.classList.contains('hold')?0:1);
  paintBatchStop();
});
function startBatch(){
  if(batchOpening||opening||swapping||grip||dialog.open||!levelDialog.hidden||screen!=='home')return;
  const {mode,plan}=batchMode();
  if(!mode)return;
  if(needsPastName(true))return;
  // Level-chest rewards are already saved; stopping the flight lets a batch use them immediately.
  if(chestBusy)cancelChestFlights();
  batchPack=save.currentPack;
  batchReturnPack=batchPack;
  batchName=namePackKind()?(save.pending?.pack===batchPack?save.pending.name:save.parked?.[batchPack]?.name)??pastName:'';
  batchShown=0;
  batchQueue=mode==='cross'?crossQueueFor(batchPack,plan.count):batchQueueFor(batchPack,plan.count);
  batchTotal=batchQueue.length;
  batchDone=0;
  batchOpening=true;
  batchButton.disabled=true;
  try{
    const first=takeBatchKey();
    if(!first){stopBatch();return;}
    batchDone=1;
    paintBatchProgress();
    save.currentPack=first;
    dismissGuide();cancelTearFrame();createPending();animateTear();
  }
  catch(e){console.warn('Batch opening interrupted',e);recoverPackInput();}
}
batchButton.addEventListener('click',startBatch);
document.addEventListener('visibilitychange',()=>{
  if(!batchOpening||screen!=='result'||resultSource!=='batch'||!viewed)return;
  if(document.hidden){clearBatchPlayback();endCeremony();return;}
  presentBatchCard(viewed);
});
function updateBinderCount(){
  domI18n.text(byId('binderCount'),`已收录 ${number(save.keys.length)} 张卡 · ${number(save.favorites.length)} 张已收藏`);
}
function paintBinderTabs(){
  byId('allTab').setAttribute('aria-pressed',String(!binderFilter&&!binderSets));
  byId('favoritesTab').setAttribute('aria-pressed',String(binderFilter&&!binderSets));
  byId('setsTab').setAttribute('aria-pressed',String(binderSets));
}
function renderBinder(){
  const list=byId('binderList');
  if(binderSets){renderSets();return;}
  for(const id of ['binderControls','binderSearchBox','tierFilter'])byId(id).hidden=false;
  byId('binderControls').querySelector('.binder-sort').hidden=false;
  byId('binderSets').hidden=true;list.hidden=false;
  const favored=new Set(save.favorites);
  const ordered=binderIndex.query(save.keys,save.favorites,{query:binderSearch.value,region:binderRegion.value,
    era:binderEra.value,tier:binderTier,sort:Number(binderSortSelect.value)-1,favoritesOnly:binderFilter,language:LANG});
  const filtered=!!(binderSearch.value.trim()||binderRegion.value||binderEra.value!==''||binderTier!==null);
  const matches=byId('binderMatches');matches.hidden=!filtered;
  matches.textContent=tr('匹配卡片')+'：'+number(ordered.length);
  tierFilter.classList.toggle('active',binderTier!==null);
  tierFilter.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.tier)===binderTier)));
  paintBinderTabs();
  updateBinderCount();
  const pages=Math.max(1,Math.ceil(ordered.length/BINDER_PAGE));binderPage=Math.min(binderPage,pages-1);
  const pager=byId('binderPager');pager.hidden=pages<=1;
  domI18n.html(pager,`<button type="button" data-page="-1" aria-label="上一页" ${binderPage?'':'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span><b>${binderPage+1}</b> / ${pages}</span><button type="button" data-page="1" aria-label="下一页" ${binderPage<pages-1?'':'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`);
  if(ordered.length===0){
    domI18n.html(list,`<p class="empty">${filtered?'没有符合条件的卡片':binderFilter?'暂无收藏':'暂无卡片'}</p>`);
    return;
  }
  const start=binderPage*BINDER_PAGE,people=ordered.slice(start,start+BINDER_PAGE).map(loadCollectedPerson);
  domI18n.html(list,people.map((p,i)=>{
    const key=personKey(p),active=favored.has(key);
    const label=active?'取消收藏':'收藏档案';
    // Source badges mirror the archive dialog: CBDB and Wikipedia stay separate.
    const sourceTags=p.historical?[
      p.historical.cbdbProfile?'<span class="binder-source cbdb" title="CBDB 人物档案">CBDB</span>':'',
      p.historical.wikiProfile?'<span class="binder-source wiki" title="维基百科">维基</span>':'',
    ].filter(Boolean).join(''):'';
    return `<article class="binder-card rarity-frame ${RARITIES[p.tier].key}" style="--i:${Math.min(i,12)}">
      <button type="button" class="binder-open" data-person="${key}">
        <span class="thumb"><canvas width="336" height="176" aria-hidden="true"></canvas>${sourceTags?`<span class="binder-source-tags">${sourceTags}</span>`:''}</span>
        <span class="binder-meta"><strong>${safe(nameOf(p))}</strong><small>${birthplaceMarkup(p)} · <span>${Math.floor(p.age/12)||p.age}${p.age>=12?'岁':'个月'}</span></small></span>
      </button>
      <div class="portrait-meta binder-portrait-meta">${serial(p)}${cardGrade(p,key)}</div>
      <button type="button" class="binder-favorite favorite" data-favorite="${key}" aria-pressed="${active}" aria-label="${label}" title="${label}">${icon('heart')}</button>
    </article>`;
  }).join(''));
  list.querySelectorAll('canvas').forEach((canvas,i)=>portrait(canvas,people[i]));
}
function showBinder(){
  renderBinder();show('binder');
}
let dialogBack=null;
function openDialog(title,html,back=null){
  dialogBack=back;
  const heading=byId('dialogTitle');
  domI18n.text(heading,title);
  domI18n.html(byId('dialogBody'),html);
  if(!dialog.open){
    returnFocus=document.activeElement;
    dialog.showModal();
    heading.focus({preventScroll:true});
    sfx('sheet');
  }
  dialog.scrollTop=0;
}
function rankPanel(tier,value,place){
  const rarity=RARITIES[tier];
  const head=tier?`<div class="rank-head">${badge(tier)}<span>全人类排名${rarity.rank}</span></div>`:'';
  return `<div class="rank-panel ${rarity.key}">${head}<strong>${value}</strong><small>${place}</small></div>`;
}
function placementDetails(title,tier,value,placement){
  openDialog(title,rankPanel(tier,value,`第 ${number(1+Math.round(placement.above))} 名 / ${number(placement.total)} 人`));
}
function cardScoreDetails(person){
  if(!person)return;
  placementDetails('卡片排名',person.tier,`${person.score} 分`,scorePlacement(person.score));
}
function lifeDetails(person){
  if(!person)return;
  if(person.life===null){
    openDialog('寿命排名','<p>暂无排名</p>');
    return;
  }
  const approximate='';
  placementDetails('寿命排名',lifespanTier(person.life),approximate+formatAge(person.life).replace(/<\/?strong>/g,''),lifespanPlacement(person.life));
}
function archiveField(label,value,html=false){
  if(value===null||value===undefined||value==='')return '';
  return `<div class="archive-field"><dt>${safe(label)}</dt><dd>${html?value:safe(value)}</dd></div>`;
}
// CBDB and Wikipedia are shown as two independent blocks: each keeps its own
// fields, attribution and links, and either block can be absent.
function archiveDialog(person){
  const historical=person?.historical;
  if(!historical)return;
  const blocks=[];
  const cbdb=historical.cbdbProfile;
  if(cbdb){
    const exam=cbdb.exam;
    const examHtml=exam?[`<span>${safe(exam.kind)}</span>`,exam.year?`<span>${exam.year}年</span>`:null,exam.rank?`<span>${safe(exam.rank)}</span>`:null].filter(Boolean).join(' · '):null;
    const fields=[
      archiveField('朝代',cbdb.dynasty),
      archiveField('享年',cbdb.age?`${cbdb.age}岁`:null),
      archiveField('字',cbdb.zi),
      archiveField('号',cbdb.hao),
      archiveField('谥号',cbdb.shi),
      archiveField('科举',examHtml,true),
    ].join('');
    const links=[];
    if(cbdb.coords){
      const [lat,lon]=cbdb.coords;
      links.push(`<a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=8/${lat}/${lon}" target="_blank" rel="noopener">在地图上查看<span class="archive-coord">${lat.toFixed(2)}°, ${lon.toFixed(2)}°</span></a>`);
    }
    for(const link of cbdb.links??[]){
      if(link.kind==='ctext')links.push(`<a href="${safe(link.url)}" target="_blank" rel="noopener">中国哲学书电子化计划</a>`);
      else if(link.kind==='ihp')links.push(`<a href="${safe(link.url)}" target="_blank" rel="noopener">中研院史语所</a>`);
    }
    blocks.push(`<section class="archive-block cbdb" aria-labelledby="archiveCbdb"><div class="archive-head"><h3 id="archiveCbdb">CBDB 人物档案</h3><span class="archive-tag">CBDB</span></div>${fields?`<dl class="archive-fields">${fields}</dl>`:''}${links.length?`<p class="archive-links">${links.join('')}</p>`:''}${cbdb.note?`<details class="archive-note"><summary>CBDB 备注 <span>${number(cbdb.note.length)}</span></summary><p>${safe(cbdb.note)}</p></details>`:''}<p class="archive-src">资料来源：中国历代人物传记资料库（CBDB）· CC BY-NC-SA 4.0</p></section>`);
  }
  const wiki=historical.wikiProfile;
  if(wiki){
    const fields=[
      archiveField('本名',wiki.birthName),
      archiveField('母语名',wiki.nativeName),
    ].join('');
    const links=[];
    for(const link of wiki.links??[])if(link.kind==='wikipedia')links.push(`<a href="${safe(link.url)}" target="_blank" rel="noopener">在维基百科查看</a>`);
    blocks.push(`<section class="archive-block wiki" aria-labelledby="archiveWiki"><div class="archive-head"><h3 id="archiveWiki">维基百科</h3><span class="archive-tag">Wikipedia</span></div>${fields?`<dl class="archive-fields">${fields}</dl>`:''}${wiki.description?`<p class="archive-desc" lang="en">${safe(wiki.description)}</p>`:''}${links.length?`<p class="archive-links">${links.join('')}</p>`:''}<p class="archive-src">资料来源：Wikipedia（英文）· CC BY-SA 3.0</p></section>`);
  }
  if(!blocks.length)return;
  openDialog('人物档案',`<div class="archive-blocks">${blocks.join('')}</div>`);
}
function rules(){
  openDialog('开包说明','<p>每包一张。点击卡包，或向右拖动封口即可撕开。撕到一半松手会回弹。</p><p>相同编号代表同一人，年龄可不同。</p>');
}
function attributeDetails(index){
  const item=viewed?.attributes[index];
  if(!item)return;
  const rarity=RARITIES[item.tier];
  const percentile=exceededPercent(item.rank);
  openDialog(item.name,rankPanel(item.tier,`${item.score} 分`,`第 ${number(item.rank)} 名 / ${number(TOTAL)} 人`)+`<p>超越了 ${percentile}% 的人类。</p>`);
}
function abilityDetails(i,back=null){
  const tag=viewed?.tags.find(item=>item.i===i);
  if(!tag)return;
  const ability=ABILITIES[i],rarity=RARITIES[tag.tier];
  openDialog(ability.name,rankPanel(tag.tier,`第 ${number(tag.rank)} 名`,`${number(TOTAL)} 人`)+`${tag.early?`<p><b>生得太早</b>　${ability.name}要到 ${ability.since} 年前后才出现。</p>`:''}<p>${ability.description}</p>${ability.examples?`<p><b>可体现于</b>　${ability.examples}</p>`:''}`,back);
}
const cardStack=byId('cardStack');
let cardBackArtStarted=false;
function prepareCardBackArt(){
  if(cardBackArtStarted)return;
  cardBackArtStarted=true;
  const texture=document.createElement('canvas');
  texture.width=1440;
  texture.height=2880;
  drawCardBack(texture);
  texture.toBlob(blob=>{
    if(!blob){cardBackArtStarted=false;return;}
    cardStage.style.setProperty('--card-back-art',`url(${URL.createObjectURL(blob)})`);
  });
}
function renderCardStack(total,faceDown=false){
  const hasStack=total>1,behind=hasStack?revealQueue.length:0;
  cardStage.classList.toggle('with-stack',hasStack);
  cardStage.classList.toggle('stack-pending',hasStack&&faceDown);
  if(!hasStack){
    cardStage.style.removeProperty('--stack-space');
    cardStack.replaceChildren();
    return;
  }
  prepareCardBackArt();
  const stepX=Math.min(8,28/(total-1)),stepY=Math.min(12,40/(total-1));
  cardStage.style.setProperty('--stack-step-x',`${stepX}px`);
  cardStage.style.setProperty('--stack-step-y',`${stepY}px`);
  // Keep the controls at the same height until the whole pack is finished.
  cardStage.style.setProperty('--stack-space',`${(total-1)*stepY}px`);
  const sheets=Array.from({length:behind},(_,i)=>{
    const sheet=document.createElement('div');
    sheet.className='stack-sheet';
    sheet.style.setProperty('--stack-depth',behind-i);
    return sheet;
  });
  cardStack.replaceChildren(...sheets);
}

function canAdvanceResult(){
  return screen==='result'&&resultSource!=='binder'&&!batchOpening&&!dialog.open&&
    !ctaRow.classList.contains('waiting')&&!cardStage.classList.contains('advancing');
}
function resetCardSwipe(settle=false){
  card.classList.toggle('swipe-reset',settle);
  card.classList.remove('swiping');
  for(const property of ['--swipe-x','--swipe-y','--swipe-angle'])card.style.removeProperty(property);
}
async function advanceResult(direction=-1){
  if(!canAdvanceResult())return;
  if(!revealQueue.length&&resultSource!=='home'){sfx('tick');prepareNext();return;}
  cardStage.classList.add('advancing');
  sfx(revealQueue.length?'flip':'tick');
  try{
    if(!motion.matches&&typeof card.animate==='function'){
      const start=getComputedStyle(card).transform;
      const exit=direction*(innerWidth+card.offsetWidth)/2;
      const slide=card.animate([
        {transform:start,opacity:1},
        {transform:`translate3d(${exit}px,16px,0) rotate(${direction*13}deg)`,opacity:0},
      ],{duration:220,easing:'cubic-bezier(.18,.65,.37,1)',fill:'forwards'});
      try{await slide.finished;}catch{}finally{slide.cancel();}
    }
  }finally{
    resetCardSwipe();
    cardStage.classList.remove('advancing');
    if(screen==='result'){
      if(revealQueue.length)renderPerson(revealQueue.shift(),'home',true);
      else prepareNext();
    }
  }
}
byId('againButton').addEventListener('click',()=>advanceResult());
{
  const view=views.result;
  let gesture=null,blockClickUntil=0;
  view.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!canAdvanceResult())return;
    blockClickUntil=0;
    resetCardSwipe();
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,horizontal:false};
  },{passive:true});
  window.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.horizontal){
      if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;
      if(Math.abs(dx)<=Math.abs(dy)*1.25){gesture=null;return;}
      gesture.horizontal=true;
    }
    if(motion.matches)return;
    card.classList.add('swiping');
    card.style.setProperty('--swipe-x',`${dx}px`);
    card.style.setProperty('--swipe-y',`${dy*.25}px`);
    card.style.setProperty('--swipe-angle',`${clamp(dx*.075,-12,12)}deg`);
  },{passive:true});
  const endSwipe=e=>{
    if(gesture?.id!==e.pointerId)return;
    const {x,y,horizontal}=gesture,dx=e.clientX-x,dy=e.clientY-y;
    gesture=null;
    const horizontalRelease=e.type==='pointerup'&&Math.abs(dx)>Math.abs(dy)*1.5;
    if(horizontal||horizontalRelease&&Math.abs(dx)>50)blockClickUntil=performance.now()+400;
    if(horizontalRelease&&Math.abs(dx)>50&&canAdvanceResult())advanceResult(Math.sign(dx));
    else resetCardSwipe(horizontal);
  };
  window.addEventListener('pointerup',endSwipe,{passive:true});
  window.addEventListener('pointercancel',endSwipe,{passive:true});
  view.addEventListener('click',e=>{
    if(e.detail&&performance.now()<blockClickUntil){e.preventDefault();e.stopImmediatePropagation();}
  },true);
}
byId('resultBack').addEventListener('click',()=>{sfx('nav');resultSource==='binder'?showBinder():prepareNext();});
byId('homeButton').addEventListener('click',()=>{if(navigationLocked()||screen==='home')return;sfx('nav');prepareNext();});
byId('binderButton').addEventListener('click',()=>{
  if(navigationLocked()||screen==='binder')return;
  sfx('nav');showBinder();
});
byId('allTab').addEventListener('click',()=>{sfx('tick');binderFilter=false;binderSets=false;binderPage=0;renderBinder();});
byId('favoritesTab').addEventListener('click',()=>{sfx('tick');binderFilter=true;binderSets=false;binderPage=0;renderBinder();});
byId('setsTab').addEventListener('click',()=>{sfx('tick');binderFilter=false;binderSets=true;binderPage=0;renderBinder();});
for(const [element,event] of [[binderSearch,'input'],[binderRegion,'change'],[binderEra,'change']]){
  element.addEventListener(event,()=>{binderPage=0;renderBinder();});
}
tierFilter.addEventListener('click',event=>{
  const button=event.target.closest('[data-tier]');
  if(!button)return;
  const tier=Number(button.dataset.tier);
  sfx('tick');binderTier=binderTier===tier?null:tier;binderPage=0;renderBinder();
});
binderSortSelect.addEventListener('change',()=>{
  sfx('tick');binderPage=0;
  binderSortSelect.toggleAttribute('data-sorted',binderSortSelect.value!=='0');
  renderBinder();mainViewport.scrollTop=0;tabScroll.binder=0;
});
byId('binderPager').addEventListener('click',event=>{const b=event.target.closest('[data-page]');if(!b||b.disabled)return;sfx('tick');binderPage+=Number(b.dataset.page);renderBinder();mainViewport.scrollTop=0;tabScroll.binder=0;});
byId('binderList').addEventListener('click',event=>{
  const favorite=event.target.closest('[data-favorite]');
  if(favorite){
    const active=toggleFavorite(favorite.dataset.favorite,favorite);
    if(binderFilter&&!active){
      renderBinder();
      byId('favoritesTab').focus({preventScroll:true});
    }else{
      updateFavoriteButton(favorite,active);
      updateBinderCount();
    }
    return;
  }
  const entry=event.target.closest('[data-person]');
  if(entry){sfx('flip');renderPerson(loadCollectedPerson(entry.dataset.person),'binder');}
});
byId('favoriteButton').addEventListener('click',event=>{
  if(!viewed||batchOpening)return;
  toggleFavorite(personKey(viewed),event.currentTarget);
  favoriteState();
});
byId('soundButton').addEventListener('click',()=>{
  save.sound=!save.sound;storeSave();updateSound();counters();
  if(save.sound)sfx('tick');
  else gameAudio.mute();
});
function cardTarget(event){
  if(event.target.closest('button'))return event.target;
  const x=event.clientX,y=event.clientY;
  let best=null,area=Infinity;
  for(const button of card.querySelectorAll('button')){
    const r=button.getBoundingClientRect();
    if(x>=r.left-3&&x<=r.right+3&&y>=r.top-3&&y<=r.bottom+3&&r.width*r.height<area){best=button;area=r.width*r.height;}
  }
  return best??event.target;
}
card.addEventListener('click',event=>{
  if(batchOpening)return;
  const target=cardTarget(event);
  if(target.closest('[data-more-tags]')){allTags();return;}
  if(target.closest('[data-archive]')){archiveDialog(viewed);return;}
  if(target.closest('[data-life-rank]')){lifeDetails(viewed);return;}
  const tag=target.closest('[data-ability]');
  if(tag)abilityDetails(Number(tag.dataset.ability));
  const attribute=target.closest('[data-attribute]');
  if(attribute)attributeDetails(Number(attribute.dataset.attribute));
});
dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const bounds=dialog.getBoundingClientRect();
  if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom){if(dialogBack){const back=dialogBack;dialogBack=null;back();}else dialog.close();}
});
dialog.addEventListener('click',event=>{const tag=event.target.closest('#dialogBody [data-ability]');if(tag){const fromList=!!event.target.closest('.all-tags');abilityDetails(Number(tag.dataset.ability),fromList?allTags:null);}});
// A detail opened from the full talent list steps back to the list instead of closing.
dialog.addEventListener('cancel',event=>{if(dialogBack){event.preventDefault();const back=dialogBack;dialogBack=null;back();}});
dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});

if(!initPack3d())showPackFallback();
document.fonts?.load('750 16px Archive','人类群星闪耀时').then(()=>{paintPackTextures();wakePack();}).catch(()=>{});
document.documentElement.style.setProperty('--paper-tex',`url(${paperTexture(1)})`);
document.documentElement.style.setProperty('--desk-tex',`url(${paperTexture(.55)})`);
sizeFx();fx.hidden=true;
addEventListener('resize',()=>{sizeFx();wakePack();});
stage.addEventListener('pointerdown',wakePack,{capture:true});stage.addEventListener('pointerenter',wakePack);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakePack();});
packWrap.classList.toggle('has-interacted',save.guideSeen);
setTear(progress);updateSound();counters();

/* ---------- next / next card button ---------- */
function updateAgain(source){
  const label=byId('againLabel'),dots=byId('againDots');
  byId('resultBack').style.visibility=source==='home'||source==='batch'?'hidden':''; // cards from a pack move on with the button below or a swipe
  const multiCard=(source==='home'||source==='batch')&&revealTotal>1;
  byId('againButton').classList.toggle('pack-progress',multiCard);
  const progress=byId('resultProgress');
  progress.hidden=!multiCard;
  if(multiCard){
    const shown=revealTotal-revealQueue.length;
    domI18n.text(progress,`${shown} / ${revealTotal}`);
    domI18n.text(label,revealQueue.length?'下一张':source==='batch'?'返回开包':'下一包');
    domI18n.html(dots,Array.from({length:revealTotal},(_,i)=>`<i class="${i<shown?'on':''}"></i>`).join(''));
    return;
  }
  domI18n.text(label,source==='batch'?'返回开包':'下一包');domI18n.html(dots,'');
}

/* ---------- entries ---------- */
const ENTRY_ICONS={
  home:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7M5.5 9v11h13V9M9.5 20v-6h5v6"/></svg>`,
  binder:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6.5" width="11" height="14" rx="1.8" transform="rotate(-8 9 13.5)"/><rect x="9.5" y="4" width="11" height="14" rx="1.8" transform="rotate(8 15 11)" fill="#1c1630"/><path d="M15.2 8.2l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" stroke-width="1.1"/></svg>`,
  market:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5l1.6-5h12.8l1.6 5"/><path d="M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/></svg>`,
  trophy:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4h9v5a4.500 4.500 0 0 1-9 0z"/><path d="M7.500 5.500H4.500c0 3 1.200 4.600 3.400 5M16.500 5.500h3c0 3-1.200 4.600-3.400 5"/><path d="M12 13.500V17"/><path d="M8.500 20h7M9.500 17h5v3h-5z"/></svg>`,
  gift:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><rect x="4" y="10" width="16" height="11" rx="2" fill="#dd737d" stroke="#a34658" stroke-width=".8"/><rect x="2.5" y="7.5" width="19" height="4.5" rx="1.3" fill="#ee9b91" stroke="#a34658" stroke-width=".8"/><path d="M10 7.5h4V21h-4z" fill="#f6d57f"/><path d="M12 7.5C8 7.5 5.3 5.9 6.8 3.9 8.3 1.9 11 5 12 7.5Zm0 0c4 0 6.7-1.6 5.2-3.6C15.7 1.9 13 5 12 7.5Z" stroke="#c79538" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.3 9h13.4" stroke="#fff" stroke-opacity=".35" stroke-linecap="round"/></svg>`,
};
for(const el of document.querySelectorAll('[data-entry]'))domI18n.html(el,ENTRY_ICONS[el.dataset.entry]);

/* ---------- market: the shelf resets on a short cooldown ---------- */
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const SHELF_INTERVAL=30*1000;
const shelfSlot=now=>Math.floor(now/SHELF_INTERVAL);
const slotKey=now=>'30s#'+shelfSlot(now);
const SHELF_WEIGHTS=[[30,'normal'],[12,'blue'],[6,'purple'],[2,'gold']];
const shelfKinds=shelf=>Object.keys(PACK_KINDS).filter(k=>PACK_KINDS[k].shelf===shelf);
const SHELF_TIER={normal:0,blue:1,purple:2,gold:3};
const shelfOf=key=>packKind(key).shelf??'normal';
function rollShelf(){
  const offers=[],used=new Set();
  for(let i=0;i<6;i++){
    const cat=weighted(SHELF_WEIGHTS,Math.random);
    const pool=shelfKinds(cat),unused=pool.filter(k=>!used.has(k));
    // Reuse a kind once this tier has run out of distinct packs.
    const kind=pick(unused.length?unused:pool,Math.random);
    used.add(kind);
    offers.push(kind+':'+(cat==='normal'?(Math.random()<.5?3:5):cat==='blue'?3:kind==='mega'?10:1));
  }
  return offers;
}
function restock(market){
  market.offers=rollShelf();market.claimed=[];
}
function marketState(now=Date.now()){
  const slot=slotKey(now);
  const m=save.market??={slot:'',offers:[],claimed:[],goldClaimLevel:0,baseAt:0};
  if(m.slot!==slot||m.offers.length!==6){m.slot=slot;restock(m);storeSave();}
  return m;
}
// Legacy saves claimed one gold pack per ten levels, so recover the last milestone earned.
function readGoldClaimLevel(m){
  if(Number.isSafeInteger(m.goldClaimLevel)&&m.goldClaimLevel>=0)return m.goldClaimLevel;
  return Number.isSafeInteger(m.goldClaims)&&m.goldClaims>=0?m.goldClaims*10:0;
}
function goldNeed(m){
  // Continue above the last claimed milestone, including claims from the old schedule.
  return (Math.floor((m.goldClaimLevel??0)/10)+1)*10;
}
const goldTaken=m=>save.level.lv<goldNeed(m);
// five basic packs, taken again ten seconds after each claim
const BASE_GIFT=BASIC_PACK,BASE_GIFT_N=5,BASE_CD=10*1000;
const baseLeft=m=>Math.max(0,(m.baseAt??0)+BASE_CD-Date.now());
function updateMarketDot(){
  const m=marketState(),free=(goldTaken(m)?0:1)+(baseLeft(m)?0:1)+m.offers.length-m.claimed.length,button=byId('marketButton');
  let badge=button.querySelector('.entry-badge');
  if(!badge){badge=document.createElement('i');badge.className='entry-badge';button.querySelector('.entry-icon').appendChild(badge);}
  domI18n.text(badge,free);badge.hidden=!free;button.classList.toggle('nudge',free>0);
}
// Keep the home badge in step with the short base-pack cooldown.
setInterval(()=>{if(screen==='home')updateMarketDot();},5000);
let marketTimer=0;
function tickMarket(){
  const now=Date.now(),m=marketState(now);
  if(byId('marketGrid').dataset.slot!==m.slot){renderMarket(m);return;}
  const shelfEnd=(shelfSlot(now)+1)*SHELF_INTERVAL;
  const pad=s=>[Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).join(':');
  domI18n.html(byId('marketTimer'),`货架重置 <b>${pad(Math.ceil((shelfEnd-now)/1000))}</b>`);
  const left=baseLeft(m),box=byId('baseOffer');
  if(box&&box.classList.contains('taken')!==(left>0))renderBaseOffer();
  else if(left)domI18n.html(byId('baseTimer'),`重置 <b>${pad(Math.ceil(left/1000))}</b>`);
}
const MARKET_FREE='goldFamous:1';
const FREE_CLAIM_LABEL='免费领取<i class="entry-badge" aria-hidden="true">1</i>';
function renderBaseOffer(){
  const left=baseLeft(marketState());let box=byId('baseOffer');
  if(!box){box=document.createElement('div');box.id='baseOffer';byId('marketFree').after(box);}
  const oldCanvas=box.querySelector('canvas');
  if(oldCanvas)unmountMiniPack(oldCanvas);
  box.className='offer free base'+(left?' taken':'');
  domI18n.html(box,`<div class="offer-pack"><canvas data-mini="${BASE_GIFT}" aria-hidden="true"></canvas></div><div class="free-side"><div class="offer-name">${packKind(BASE_GIFT).name}<span> ×${BASE_GIFT_N}</span></div><p class="market-timer free-timer" id="baseTimer">${left?'':'&nbsp;'}</p><button type="button" class="claim" data-base ${left?'disabled':''}>${left?'已领取':FREE_CLAIM_LABEL}</button></div>`);
  mountMiniPack(box.querySelector('canvas'),BASE_GIFT,1.1,.05);
}
function renderMarket(state=marketState()){
  const gold=goldTaken(state),free=byId('marketFree'),grid=byId('marketGrid');
  free.querySelectorAll('canvas').forEach(unmountMiniPack);
  grid.querySelectorAll('canvas').forEach(unmountMiniPack);
  domI18n.html(free,`<div class="offer free famous-offer${gold?' locked':''}"><div class="offer-pack"><canvas data-mini="${MARKET_FREE}" aria-hidden="true"></canvas></div><div class="free-side"><div class="offer-name">${packKind(MARKET_FREE).name}</div><p class="market-timer free-timer" id="freeTimer">${goldNeed(state)}级可免费领取</p><button type="button" class="claim" data-free ${gold?'disabled':''}>${FREE_CLAIM_LABEL}</button></div></div>`);
  mountMiniPack(free.querySelector('canvas'),MARKET_FREE,.4,-.05);
  renderBaseOffer();
  grid.dataset.slot=state.slot;
  domI18n.html(grid,state.offers.map((key,i)=>{
    const taken=state.claimed.includes(i),kind=packKind(key);
    return `<div class="offer shelf-${shelfOf(key)}${kind.famous?' famous-offer':''}${taken?' taken':''}" style="--i:${i}"><div class="offer-pack"><canvas data-mini="${key}" aria-hidden="true"></canvas></div><div class="offer-name">${kind.name}</div><button type="button" class="claim" data-claim="${i}" ${taken?'disabled':''}>${taken?'已领取':'领取'}</button></div>`;
  }).join(''));
  grid.querySelectorAll('[data-mini]').forEach((c,i)=>mountMiniPack(c,c.dataset.mini,i*1.3,i%2?.06:-.06));
  tickMarket();
  updateMarketDot();
}
function animateMarketClaim(button,tier){
  const offer=button.closest('.offer');
  offer.classList.add('claiming');
  const r=offer.querySelector('.offer-pack').getBoundingClientRect();
  floatDots(r.x+r.width/2,r.y+r.height/2,tier,26,r.width*.4);
  return offer;
}
function claimGoldPack(button,state){
  if(goldTaken(state))return;
  state.goldClaimLevel=goldNeed(state);
  save.packs[MARKET_FREE]=(save.packs[MARKET_FREE]??0)+1;
  storeSave();sfx('claim');trophyBump('market');
  const offer=animateMarketClaim(button,SHELF_TIER.gold);
  button.disabled=true;
  domI18n.text(byId('freeTimer'),goldNeed(state)+'级可免费领取');
  setTimeout(()=>{
    offer.classList.remove('claiming');
    const locked=goldTaken(state);
    offer.classList.toggle('locked',locked);
    button.disabled=locked;
  },520);
  updateMarketDot();
}
function showMarket(){
  if(navigationLocked()||screen==='market')return;
  sfx('nav');renderMarket();show('market');
  clearInterval(marketTimer);marketTimer=setInterval(()=>{if(screen==='market')tickMarket();else clearInterval(marketTimer);},1000);
}
byId('marketButton').addEventListener('click',showMarket);
byId('marketView').addEventListener('click',event=>{
  const button=event.target.closest('[data-claim],[data-free],[data-base]');
  if(!button||button.disabled)return;
  const state=marketState();
  if('free' in button.dataset){claimGoldPack(button,state);return;}
  if('base' in button.dataset){
    if(baseLeft(state))return;
    state.baseAt=Date.now();save.packs[BASE_GIFT]=(save.packs[BASE_GIFT]??0)+BASE_GIFT_N;
    storeSave();sfx('claim');trophyBump('market');
    const offer=animateMarketClaim(button,0);
    button.disabled=true;domI18n.text(button,'已领取');
    setTimeout(()=>{offer.classList.add('taken');tickMarket();},520);
    updateMarketDot();return;
  }
  // The button may still represent the old shelf if a timer was delayed in the background.
  if(button.closest('#marketGrid').dataset.slot!==state.slot){renderMarket(state);return;}
  const i=Number(button.dataset.claim),key=state.offers[i];
  if(!key||state.claimed.includes(i))return;
  state.claimed.push(i);
  const k=key.split(':')[0];
  // Remember claimed name packs for saves carried back to the ad-supported build.
  if((k==='past'||k==='namesake')&&!save.freeUsed.includes(k))save.freeUsed.push(k);
  save.packs[key]=(save.packs[key]??0)+1;
  storeSave();sfx('claim');trophyBump('market');
  const offer=animateMarketClaim(button,SHELF_TIER[shelfOf(key)]??0);
  button.disabled=true;domI18n.text(button,'已领取');setTimeout(()=>offer.classList.add('taken'),520);
  updateMarketDot();
});

/* ---------- pack tray: the other packs wait in a shallow groove under the pack ---------- */
const tray=byId('tray'),trayWrap=byId('trayWrap');

let trayDrag=null,suppressTrayClick=false;
tray.addEventListener('pointerdown',event=>{
  suppressTrayClick=false;
  if(event.pointerType!=='mouse'||event.button!==0||tray.scrollWidth<=tray.clientWidth)return;
  trayDrag={id:event.pointerId,x:event.clientX,left:tray.scrollLeft};
});
window.addEventListener('pointermove',event=>{
  if(trayDrag?.id!==event.pointerId)return;
  if(!(event.buttons&1)){finishTrayDrag();return;}
  const delta=event.clientX-trayDrag.x;
  if(!suppressTrayClick){
    if(Math.abs(delta)<6)return;
    suppressTrayClick=true;
    tray.setPointerCapture(event.pointerId);
    tray.classList.add('is-dragging');
  }
  event.preventDefault();
  tray.scrollLeft=trayDrag.left-delta;
});
function finishTrayDrag(event){
  if(!trayDrag||(event&&event.pointerId!==trayDrag.id))return;
  trayDrag=null;
  tray.classList.remove('is-dragging');
}
window.addEventListener('pointerup',finishTrayDrag);
window.addEventListener('pointercancel',finishTrayDrag);
tray.addEventListener('lostpointercapture',finishTrayDrag);
window.addEventListener('blur',()=>finishTrayDrag());
var chestIncoming={}; // packs out of a chest that are still in the air
const shownCount=key=>Math.max(0,(save.packs[key]??0)-(chestIncoming[key]??0));
const packCountLabel=key=>'×'+shownCount(key);
function ownedPacks(){const keys=Object.keys(save.packs).filter(key=>save.packs[key]>0);return keys.includes('base:1')?['base:1',...keys.filter(k=>k!=='base:1')]:keys;}
const hasPack=()=>save.packs[save.currentPack]>0;
function renderTray(){
  const others=ownedPacks().filter(key=>key!==save.currentPack),wanted=new Set(others);
  const existing=new Map([...tray.children].map(slot=>[slot.dataset.pack,slot]));
  let added=false;
  trayWrap.hidden=false;trayWrap.classList.toggle('tray-none',!others.length);
  // A removed pack is the only canvas we discard. Existing canvases keep their GPU-rendered pixels.
  for(const [key,slot] of existing){if(wanted.has(key))continue;
    const canvas=slot.querySelector('canvas');unmountMiniPack(canvas);slot.remove();existing.delete(key);
  }
  for(let i=0;i<others.length;i++){
    const key=others[i];let slot=existing.get(key);
    if(!slot){
      slot=document.createElement('button');slot.type='button';slot.className='tray-pack tray-new';slot.setAttribute('role','listitem');slot.dataset.pack=key;
      domI18n.attribute(slot,'aria-label',packKind(key).name+' '+packCards(key)+'张');
      domI18n.html(slot,`<span class="tray-art"><canvas data-mini="${key}" aria-hidden="true"></canvas></span><b class="tray-count"></b>`);
      // Existing slots never restart their entrance. New ones keep the original animation.
      slot.addEventListener('animationend',e=>{if(e.target===slot&&e.animationName==='tray-pack-in')slot.classList.remove('tray-new');});
      slot.addEventListener('animationend',e=>{if(e.target===slot&&e.animationName==='tray-landed')slot.classList.remove('landed');});
      tray.insertBefore(slot,tray.children[i]||null);
      mountMiniPack(slot.querySelector('canvas'),key,i*1.7,i%2?.07:-.07);added=true;
    }else if(tray.children[i]!==slot){tray.insertBefore(slot,tray.children[i]||null);}
    if(slot.style.getPropertyValue('--i')!==String(i))slot.style.setProperty('--i',i);
    const count=slot.querySelector('.tray-count'),label=packCountLabel(key),visibility=shownCount(key)?'':'hidden';
    if(count.textContent!==label)domI18n.text(count,label);
    if(slot.style.visibility!==visibility)slot.style.visibility=visibility;
  }
  // No warming/texture upload/thumbnail reconstruction just because the player returns home.
  if(added)warmPackLabels(ownedPacks());
  renderPile();kickMini();
}
// how many of the floating pack are left, shown beside it
function renderPile(){
  const key=save.currentPack,total=shownCount(key),chip=byId('pileCount');
  chip.hidden=false;if(chip.textContent!=='×'+total)domI18n.text(chip,'×'+total);stage.classList.toggle('no-packs',total<1);
  updateBatchButton();
}
function syncCurrentPack(){
  if(!save.packs[save.currentPack]){const next=ownedPacks()[0]??'base:1';if(next!==save.currentPack){save.currentPack=next;storeSave();}} // the next pack in the tray takes the empty spot
  if(pack3d.packKey!==save.currentPack){pack3d.packKey=save.currentPack;paintPackTextures();wakePack();}
  renderTray();
}
let swapping=false;
tray.addEventListener('click',event=>{
  if(suppressTrayClick&&event.detail>0){suppressTrayClick=false;return;}
  const item=event.target.closest('[data-pack]');
  if(!item||swapping||opening||grip||progress>0)return;
  const key=item.dataset.pack,old=save.currentPack,trayCanvas=item.querySelector('canvas');
  swapping=true;sfx('flip');
  try{
  const fromMini=[...miniPack.items].find(m=>m.canvas===trayCanvas)||{phase:0,roll:0},trayRect=trayCanvas.getBoundingClientRect();
  // state changes now; the pictures follow when the flight lands
  save.currentPack=key;storeSave();
  if(pending){parkPending();storeSave();}
  const reveal=()=>{stage.classList.remove('swapping');trayCanvas.style.visibility='';swapping=false;};
  // the clicked slot becomes the outgoing pack, in place, so nothing else in the tray moves
  item.dataset.pack=old;trayCanvas.dataset.mini=old;
  domI18n.text(item.querySelector('.tray-count'),packCountLabel(old));
  domI18n.attribute(item,'aria-label',packKind(old).name+' '+packCards(old)+'张');
  if(fromMini.canvas){fromMini.key=old;fromMini.drawnAt=null;kickMini();}
  pack3d.packKey=key;paintPackTextures();wakePack();renderPile();
  const toMini=fromMini;
  const ok=!motion.matches&&pack3d.ok&&runPackSwap({outKey:old,inKey:key,bigCanvas:pack3d.canvas,trayCanvas,trayRect,fromMini:{...fromMini},toMini,
    onStart:()=>{stage.classList.add('swapping');trayCanvas.style.visibility='hidden';},onEnd:reveal});
  if(!ok)reveal();
  }catch(e){console.warn('Pack selection interrupted',e);swap3d.finish?.();swapping=false;stage.classList.remove('swapping');trayCanvas.style.visibility='';try{syncCurrentPack();}catch{}}
});
syncCurrentPack();updateMarketDot();

/* ---------- sharing: a card becomes a sealed code, and a picture that carries the same code ---------- */
const giftSeal=(()=>{
  const M=0xffffffff,mul=Math.imul,rot=(x,r)=>(x<<r|x>>>32-r)>>>0;
  // key material is rebuilt at runtime from scattered pieces
  const seed=[0x3c6ef372^PX_W*0x01000193,0xa54ff53a+PX_H,(TOTAL%4294967291)>>>0,0x510e527f^ATTRIBUTES.length<<19,0x9b05688c-RARITIES.length*40503,0x1f83d9ab];
  const mix=(x,k)=>{x=(x^k)>>>0;x=mul(x^x>>>16,0x85ebca6b)>>>0;x=mul(x^x>>>13,0xc2b2ae35)>>>0;return (x^x>>>16)>>>0;};
  const keys=[];{let a=seed[0],b=seed[1];for(let i=0;i<40;i++){a=mix(a+seed[i%6]>>>0,b^i*0x9e3779b9);b=rot(mix(b^seed[(i+3)%6],a),7);keys.push((a^b)>>>0);}}
  const round=(x,i)=>mix(mix(x,keys[i])+rot(x,i%13+3)>>>0,keys[i+16]);
  const crypt=(hi,lo,back)=>{for(let n=0;n<16;n++){const i=back?15-n:n;if(back){const t=hi;hi=(lo^round(hi,i))>>>0;lo=t;}else{const t=lo;lo=(hi^round(lo,i))>>>0;hi=t;}}return [hi,lo];};
  const tag=(hi,lo)=>{let a=keys[32],b=keys[33],c=keys[34];for(let i=0;i<5;i++){a=mix(a+hi>>>0,keys[35+i]);b=mix(b^lo,a);c=mix(c+rot(a,11)>>>0,b);hi=rot(hi,9)^c;lo=(lo+b)>>>0;}return [a^c,b];};
  const mask=(t0,t1)=>[mix(t0,keys[20]^t1),mix(t1,keys[21]+t0>>>0)];
  const ALPHA='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  // 125 bits: 64 of sealed card, 61 of proof
  function encode(id,age,wish){
    const v=BigInt(id-1)|BigInt(age)<<37n|BigInt(wish)<<48n|5n<<61n;
    let [hi,lo]=crypt(Number(v>>32n),Number(v&0xffffffffn),false);
    let [t0,t1]=tag(hi,lo);t0=(t0&0x1fffffff)>>>0;
    const [m0,m1]=mask(t0,t1);hi=(hi^m0)>>>0;lo=(lo^m1)>>>0;
    let all=BigInt(hi)<<93n|BigInt(lo)<<61n|BigInt(t0)<<32n|BigInt(t1),out='';
    for(let i=0;i<25;i++){out=ALPHA[Number(all&31n)]+out;all>>=5n;}
    return out.replace(/(.{5})(?=.)/g,'$1-');
  }
  function decode(text){
    const clean=String(text).toUpperCase().replace(/O/g,'0').replace(/[^0-9A-Z]/g,'').replace(/0/g,'Q').replace(/1/g,'J').replace(/I/g,'J');
    if(clean.length!==25)return null;
    let all=0n;for(const ch of clean){const k=ALPHA.indexOf(ch);if(k<0)return null;all=all<<5n|BigInt(k);}
    const t1=Number(all&0xffffffffn),t0=Number(all>>32n&0x1fffffffn);let lo=Number(all>>61n&0xffffffffn),hi=Number(all>>93n&0xffffffffn);
    const [m0,m1]=mask(t0,t1);hi=(hi^m0)>>>0;lo=(lo^m1)>>>0;
    const [c0,c1]=tag(hi,lo);if((c0&0x1fffffff)>>>0!==t0||c1>>>0!==t1)return null;
    const [ph,pl]=crypt(hi,lo,true),v=BigInt(ph)<<32n|BigInt(pl);
    if(v>>61n!==5n)return null;
    const id=Number(v&(1n<<37n)-1n)+1,age=Number(v>>37n&2047n),wish=Number(v>>48n&8191n);
    if(!supportedPersonId(id)||wish>=WISH_BY_ID.length)return null;
    return {id,age,wish};
  }
  const bits=code=>{let all=0n;for(const ch of code.replace(/-/g,''))all=all<<5n|BigInt(ALPHA.indexOf(ch));const out=[];for(let i=124;i>=0;i--)out.push(Number(all>>BigInt(i)&1n));return out;};
  const fromBits=list=>{let all=0n;for(const b of list)all=all<<1n|BigInt(b);let out='';for(let i=0;i<25;i++){out=ALPHA[Number(all&31n)]+out;all>>=5n;}return out;};
  return {encode,decode,bits,fromBits};
})();
const isGifted=key=>(save.gifted??[]).includes(key);
// ---- the picture: card art, name, the code, and a 12x12 mark that holds the code's bits ----
const GIFT_W=600,GIFT_H=800,MARK={x:186,y:470,cell:19,n:12};
function giftPicture(person,code,displayName=tr(nameOf(person))){
  const c=document.createElement('canvas');c.width=GIFT_W;c.height=GIFT_H;const g=c.getContext('2d');
  const tier=person.tier,F='system-ui,-apple-system,"PingFang SC","Noto Sans CJK SC",sans-serif';
  const TINT=[['#eef1f6','#c7cfdc','#5d6678'],['#8cc4ff','#2f6fe0','#163f99'],['#d2b0ff','#7a3fe0','#3f1a8f'],['#ffe08a','#f39a1c','#9a4e05'],null][tier];
  let bg;
  if(TINT){bg=g.createLinearGradient(0,0,GIFT_W*.4,GIFT_H);bg.addColorStop(0,TINT[0]);bg.addColorStop(1,TINT[1]);}
  else{bg=g.createLinearGradient(0,0,GIFT_W,GIFT_H);['#ff4f8b','#ffa02e','#ffe03a','#3ddc97','#38a8ff','#a35cff','#ff4f8b'].forEach((c,i,a)=>bg.addColorStop(i/(a.length-1),c));}
  g.fillStyle=bg;g.fillRect(0,0,GIFT_W,GIFT_H);
  if(tier>0){ // diagonal sheen bands so the rarity reads at a glance
    g.save();g.globalAlpha=tier===4?.28:.18;g.fillStyle='#ffffff';
    for(let i=-3;i<8;i++){g.beginPath();const x=i*120;g.moveTo(x,0);g.lineTo(x+46,0);g.lineTo(x+46-260,GIFT_H);g.lineTo(x-260,GIFT_H);g.closePath();g.fill();}
    g.restore();
  }
  const dark=TINT?TINT[2]:'#2a1450',light=tier>0;
  g.fillStyle=dark;g.fillRect(0,0,GIFT_W,14);g.fillRect(0,GIFT_H-14,GIFT_W,14);
  const art=document.createElement('canvas');pxPaint(art,pxBuild(person),0);
  g.fillStyle='#ffffff';g.fillRect(40,36,520,280);
  g.imageSmoothingEnabled=false;g.drawImage(art,48,44,504,264);
  g.strokeStyle=dark;g.lineWidth=4;g.strokeRect(46,42,508,268);
  g.textAlign='center';g.textBaseline='middle';
  g.shadowColor=light?'#00000055':'transparent';g.shadowBlur=light?6:0;g.shadowOffsetY=light?2:0;
  g.fillStyle=light?'#ffffff':'#231c3a';g.font=`800 40px ${F}`;g.fillText(displayName,GIFT_W/2,358,500);
  g.font=`900 30px ${F}`;g.fillText(`${RARITIES[tier].key} · ${person.score}`,GIFT_W/2,408);
  g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0;
  // the mark: a dark frame, then bits (dark = 1)
  const {x,y,cell,n}=MARK,size=cell*n;
  g.fillStyle='#ffffff';g.fillRect(x-cell*2,y-cell*2,size+cell*4,size+cell*4);
  g.fillStyle='#000000';g.fillRect(x-cell,y-cell,size+cell*2,size+cell*2);
  g.fillStyle='#ffffff';g.fillRect(x,y,size,size);
  const data=giftSeal.bits(code);g.fillStyle='#000000';
  for(let i=0;i<n*n;i++){const bit=i<125?data[i]:(i%2);if(bit)g.fillRect(x+i%n*cell,y+Math.floor(i/n)*cell,cell,cell);}
  g.fillStyle=light?'#ffffff':'#231c3a';g.font='700 21px ui-monospace,Menlo,Consolas,monospace';g.fillText(code,GIFT_W/2,748);
  return c;
}
// Finds the mark anywhere in a picture (the saved image, a screenshot, a cropped or recompressed copy) and reads its bits.
function readGiftPicture(image){
  const w0=image.naturalWidth||image.width,h0=image.naturalHeight||image.height;if(!w0||!h0)return null;
  for(const limit of [1400,2400,800]){
    const k=Math.min(1,limit/Math.max(w0,h0)),w=Math.round(w0*k),h=Math.round(h0*k);
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(image,0,0,w,h);
    const px=g.getImageData(0,0,w,h).data,lum=new Uint8Array(w*h),seen=new Uint8Array(w*h);
    for(let i=0;i<w*h;i++)lum[i]=px[i*4]*.3+px[i*4+1]*.59+px[i*4+2]*.11;
    const stack=new Int32Array(w*h);
    for(let start=0;start<w*h;start++){
      if(seen[start]||lum[start]>=70)continue;
      let top=0,x0=w,x1=0,y0=h,y1=0,count=0;stack[top++]=start;seen[start]=1;
      while(top){const p=stack[--top],x=p%w,y=(p-x)/w;count++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
        if(x>0&&!seen[p-1]&&lum[p-1]<70){seen[p-1]=1;stack[top++]=p-1;}if(x<w-1&&!seen[p+1]&&lum[p+1]<70){seen[p+1]=1;stack[top++]=p+1;}
        if(y>0&&!seen[p-w]&&lum[p-w]<70){seen[p-w]=1;stack[top++]=p-w;}if(y<h-1&&!seen[p+w]&&lum[p+w]<70){seen[p+w]=1;stack[top++]=p+w;}}
      const bw=x1-x0+1,bh=y1-y0+1;
      if(bw<56||Math.abs(bw-bh)>bw*.06||count<bw*bh*.2)continue;
      // a dark frame one cell thick around 12x12 cells
      const cw=bw/14,ch=bh/14,at=(cx,cy)=>{let s=0,n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=Math.round(cx+dx*cw*.18),Y=Math.round(cy+dy*ch*.18);if(X>=0&&Y>=0&&X<w&&Y<h){s+=lum[Y*w+X];n++;}}return n?s/n:255;};
      let ring=0;for(let i=0;i<14;i++){ring+=at(x0+(i+.5)*cw,y0+ch/2)<110;ring+=at(x0+(i+.5)*cw,y1+1-ch/2)<110;ring+=at(x0+cw/2,y0+(i+.5)*ch)<110;ring+=at(x1+1-cw/2,y0+(i+.5)*ch)<110;}
      if(ring<52)continue;
      const list=[];for(let i=0;i<125;i++)list.push(at(x0+(1.5+i%12)*cw,y0+(1.5+Math.floor(i/12))*ch)<128?1:0);
      const code=giftSeal.fromBits(list);
      if(giftSeal.decode(code))return code;
    }
  }
  return null;
}
// ---- share ----
const shareButton=byId('shareButton');
domI18n.html(shareButton,`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3.5" width="11" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 7.5v11a2 2 0 0 0 2 2h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>分享</span>`);
let sharePicture=null;
shareButton.addEventListener('click',()=>{
  if(!viewed)return;
  const key=personKey(viewed);
  if(isNamesakeCard(key))return;
  if(isGifted(key)){openDialog('分享','<p>只能分享自己打开卡包获得的卡片</p>');return;}
  const code=giftSeal.encode(viewed.id,viewed.age,save.cardWishes[key]??0);
  sharePicture=giftPicture(viewed,code,byId('personName').textContent);
  openDialog('分享',`<p class="share-sub">让其他人也拥有这张卡！</p><img class="share-picture" alt="" src="${sharePicture.toDataURL('image/png')}"><p class="share-code">${code}</p><div class="share-actions"><button type="button" class="claim" data-share="save">保存图片</button><button type="button" class="claim" data-share="copy" data-code="${code}">复制代码</button></div><p class="share-note">分享不会使你失去这张卡，其他人可以通过首页的礼物入口领取</p>`);
  trophyBump('shares');
});
async function copyText(text){
  if(await copyTextNative(text))return true;
  try{await navigator.clipboard.writeText(text);return true;}catch{}
  const area=document.createElement('textarea');area.value=text;area.style.cssText='position:fixed;opacity:0';dialog.appendChild(area);area.select();
  let ok=false;try{ok=document.execCommand('copy');}catch{}area.remove();return ok;
}
// Inside Claude the page is sandboxed and may only save through the host; elsewhere the share sheet or a plain download works.
let hostDownloads=null;
try{window.claude?.use?.('downloads').then(d=>{hostDownloads=d;},()=>{});}catch{}
function savePicture(canvas,button){
  const failed=()=>{domI18n.text(button,'长按图片保存');};
  canvas.toBlob(async blob=>{
    if(hostDownloads){
      for(const data of [blob,canvas.toDataURL('image/png')]){try{await hostDownloads.save({filename:'card.png',data});return;}catch(e){if(/declin|cancel|abort/i.test(String(e?.code??e?.name??e?.message)))return;}}
    }
    if(await shareImageNative(canvas))return;
    const file=new File([blob],'card.png',{type:'image/png'});
    try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}}catch(e){if(e?.name==='AbortError')return;}
    if(hostDownloads||window.self!==window.top){failed();return;} // a sandboxed frame silently drops plain downloads
    try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='card.png';dialog.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}catch{failed();}
  },'image/png');
}
// ---- gift ----
const GIFT_DAILY_LIMIT=3;
for(const [locale,[quota,limit]] of Object.entries({
  en:['Gifts claimed today: $1 / $2','Daily gift limit reached'],
  ja:['今日受け取ったギフト：$1 / $2','今日のギフト受け取り上限に達しました'],
  ko:['오늘 받은 선물: $1 / $2','오늘 받을 수 있는 선물을 모두 받았습니다'],
  es:['Regalos recibidos hoy: $1 / $2','Has alcanzado el límite diario de regalos'],
  pt:['Presentes resgatados hoje: $1 / $2','Você atingiu o limite diário de presentes'],
  fr:['Cadeaux reçus aujourd’hui : $1 / $2','Limite quotidienne de cadeaux atteinte'],
  de:['Heute erhaltene Geschenke: $1 / $2','Tägliches Geschenkelimit erreicht'],
  it:['Regali riscattati oggi: $1 / $2','Limite giornaliero di regali raggiunto'],
  ru:['Подарков получено сегодня: $1 / $2','Достигнут дневной лимит подарков'],
  ar:['الهدايا المستلمة اليوم: $1 / $2','بلغت الحد اليومي للهدايا'],
  hi:['आज लिए गए उपहार: $1 / $2','आज के उपहारों की सीमा पूरी हो गई'],
  id:['Hadiah yang diklaim hari ini: $1 / $2','Batas hadiah harian tercapai'],
  tr:['Bugün alınan hediyeler: $1 / $2','Günlük hediye sınırına ulaşıldı'],
  vi:['Quà đã nhận hôm nay: $1 / $2','Đã đạt giới hạn nhận quà hôm nay'],
  th:['ของขวัญที่รับวันนี้: $1 / $2','ถึงขีดจำกัดการรับของขวัญวันนี้แล้ว'],
})){
  I18N[locale].pats.giftQuota=quota;
  I18N[locale].words['今日礼物已领完']=limit;
}
const giftToday=()=>{const day=dayKey();if(save.giftDay?.day!==day)save.giftDay={day,count:0};return save.giftDay;};
const giftQuota=today=>`今日已领取 ${Math.min(today.count,GIFT_DAILY_LIMIT)} / ${GIFT_DAILY_LIMIT} 份礼物`;
let giftPending=null;
function openGift(){
  giftPending=null;
  openDialog('礼物',`<p class="gift-lead">领取其他人分享给你的卡！</p><textarea class="gift-input" id="giftInput" rows="2" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="粘贴代码"></textarea><div class="share-actions"><button type="button" class="claim" data-gift="photo">从相册导入</button><button type="button" class="claim" data-gift="claim">领取</button></div><p class="gift-quota" id="giftQuota">${giftQuota(giftToday())}</p><p class="gift-message" id="giftMessage" role="status"></p><input type="file" id="giftFile" accept="image/*" hidden>`);
}
function redeemGift(text){
  const say=t=>{domI18n.text(byId('giftMessage'),t);};
  const today=giftToday();
  domI18n.text(byId('giftQuota'),giftQuota(today));
  if(today.count>=GIFT_DAILY_LIMIT){say('今日礼物已领完');return;}
  const card=giftSeal.decode(text);
  let identity=null;try{identity=card&&identityOf(card.id);}catch{}
  if(!identity||card.age>identity.maxAge){say('无法识别');return;}
  const key=card.id+':'+card.age;
  if(save.keys.includes(key)){say('已拥有这张卡');return;}
  const person=applyWish(loadPerson(key),card.wish);
  giftPending={key,wish:card.wish,code:giftSeal.encode(card.id,card.age,card.wish)};
  sfx('flip');
  openDialog('礼物',`<img class="share-picture" alt="" src="${giftPicture(person,giftPending.code).toDataURL('image/png')}"><div class="share-actions"><button type="button" class="claim" data-gift="confirm">确认领取</button></div><p class="gift-quota">${giftQuota(today)}</p><p class="gift-message" id="giftMessage" role="status"></p>`);
}
function confirmGift(button){
  const pending=giftPending;if(!pending||button.disabled)return;
  const today=giftToday();
  button.disabled=true;
  if(today.count>=GIFT_DAILY_LIMIT){domI18n.text(byId('giftMessage'),'今日礼物已领完');return;}
  giftPending=null;
  const {key,wish}=pending;
  if(save.keys.includes(key)){domI18n.text(byId('giftMessage'),'已拥有这张卡');return;}
  const base=loadPerson(key),person=applyWish(base,wish);
  save.keys.push(key);
  if(wish&&wish!==base.wishId)save.cardWishes[key]=wish;
  (save.gifted??=[]).push(key);
  today.count++;save.trophy.n.gifts=(save.trophy.n.gifts??0)+1;addCharge([person.tier]);
  storeSave();counters();refreshQuests();
  dialog.close();
  // the card arrives with the same rarity ceremony as a pack, minus the tearing; its exp flies in once the player is home
  revealQueue=[];renderPerson(loadCollectedPerson(key),'gift',true);
}
byId('giftButton').addEventListener('click',()=>{sfx('nav');openGift();});
dialog.addEventListener('click',event=>{
  const share=event.target.closest('[data-share]'),gift=event.target.closest('[data-gift]');
  if(share?.dataset.share==='copy')copyText(share.dataset.code).then(ok=>{domI18n.text(share,ok?'已复制':'复制失败');});
  if(share?.dataset.share==='save'&&sharePicture)savePicture(sharePicture,share);
  if(gift?.dataset.gift==='claim')redeemGift(byId('giftInput').value);
  if(gift?.dataset.gift==='photo'){
    const today=giftToday();
    domI18n.text(byId('giftQuota'),giftQuota(today));
    if(today.count>=GIFT_DAILY_LIMIT){domI18n.text(byId('giftMessage'),'今日礼物已领完');return;}
    byId('giftFile').click();
  }
  if(gift?.dataset.gift==='confirm')confirmGift(gift);
});
dialog.addEventListener('change',event=>{
  if(event.target.id!=='giftFile')return;
  const input=event.target,file=input.files?.[0];if(!file)return;
  const image=new Image(),url=URL.createObjectURL(file);
  input.value='';
  const active=()=>dialog.open&&byId('giftFile')===input;
  image.onload=()=>{
    URL.revokeObjectURL(url);
    if(!active())return;
    const code=readGiftPicture(image);
    if(code)redeemGift(code);else domI18n.text(byId('giftMessage'),'无法识别');
  };
  image.onerror=()=>{URL.revokeObjectURL(url);if(active())domI18n.text(byId('giftMessage'),'无法识别');};
  image.src=url;
});

/* ---------- level: cards and trophies charge a ten-cell bar; every level improves the odds of the ordinary packs ---------- */
const levelRow=byId('levelRow'),levelBar=byId('levelBar'),levelNum=byId('levelNum');
domI18n.html(levelBar,'<i></i>'.repeat(LEVEL_CELLS));
save.level.tints??=[];
const levelShown={lv:save.level.lv,charge:save.level.charge,tints:save.level.tints.slice()};
const EXP_NAMES=['普通卡','稀有卡','超稀有卡','SSR卡','UR卡'];
const EXP_BASE=[['#9aa6ba'],['#2f7bff'],['#8b4dff'],['#ff9412'],['#ff3d7f','#ff9f0a','#f5c400','#18c98f','#2f9bff','#a855f7']];
// every rarity flies in many shades of its own colour
const EXP_SHADES=EXP_BASE.map(list=>list.flatMap(c=>[mixHex(c,'#ffffff',.5),mixHex(c,'#ffffff',.25),c,c,mixHex(c,'#000000',.18),mixHex(c,'#000000',.34)]));
const EXP_FILL=['linear-gradient(180deg,#e6ebf3,#aab4c6)','linear-gradient(180deg,#8cc0ff,#2f6fe0)','linear-gradient(180deg,#c9a3ff,#7a3fe0)','linear-gradient(180deg,#ffd27a,#f08a12)','linear-gradient(90deg,#ff3d7f,#ff9f0a,#f5c400,#18c98f,#2f9bff,#a855f7)'];
let chargeQueue=[],chargeBusy=false,chargeEpoch=0,activeChargeItems=[];
let fastTrophyItems=[],fastTrophyRunning=false,trophyUpgradePending=false,trophyFlushTimer=0;
const cellTimers=new Map();
function clearTint(cell){clearTimeout(cellTimers.get(cell));cellTimers.delete(cell);cell.style.background='';cell.classList.remove('tint','ur');}
const paintCell=(cell,tier)=>{cell.classList.toggle('ur',tier===4);cell.style.background=tier===4?'':EXP_FILL[tier];}; // rainbow cells take the UR look from the stylesheet
// the market opens at level 2 and gifts at level 3
function renderDock(){
  let changed=!renderDock.ready;
  const shown=[['marketButton',2],['giftButton',3]].map(([id,need])=>{const el=byId(id),open=levelShown.lv>=need;if(el.hidden===open){changed=true;if(open&&renderDock.ready)el.classList.add('unlock');el.hidden=!open;}return open;});
  if(changed){document.querySelector('.home-entries').style.gridTemplateColumns=`repeat(${3+Number(shown[0])},1fr)`;renderDock.ready=true;
    if(typeof fitDock==='function')requestAnimationFrame(fitDock);}

}
function renderLevel(){
  renderDock();renderChest();updateBatchButton();
  if(renderLevel.lastLv!==levelShown.lv){renderLevel.lastLv=levelShown.lv;domI18n.text(levelNum,levelShown.lv+' 级');}
  [...levelBar.children].forEach((cell,i)=>{const on=i<levelShown.charge;cell.classList.toggle('on',on);if(!cellTimers.has(cell)){cell.classList.remove('tint');if(on)paintCell(cell,levelShown.tints[i]??0);else{cell.style.background='';cell.classList.remove('ur');}}});
  refreshQuests();
}
// the save moves at once; the bar on screen catches up when the player is home
function gainExp(tier){
  const L=save.level;L.tints??=[];
  const up=()=>{L.charge=0;L.lv++;L.tints=[];save.chests=(save.chests??0)+1;}; // every level drops a chest
  for(let n=LEVEL_CHARGE[tier]??0;n>0;n--){if(L.charge>=LEVEL_CELLS)up();L.charge++;L.tints.push(tier);}
  if(L.charge>=LEVEL_CELLS)up();
  applyLevel();
}
const chargeItem=(tier,from,name)=>({tier,from,label:(name??EXP_NAMES[tier])+' exp+'+LEVEL_CHARGE[tier]});
function addCharge(tiers){for(const tier of tiers){gainExp(tier);chargeQueue.push(chargeItem(tier,'pack'));}}
function levelUpFx(){
  levelRow.classList.remove('up');void levelRow.offsetWidth;levelRow.classList.add('up');sfx('levelUp');
  const bar=levelBar.getBoundingClientRect(),num=levelNum.getBoundingClientRect(),cx=bar.x+bar.width/2,cy=bar.y+bar.height/2,gold=['#ffe9a6','#f6c84e','#ffffff','#8fe07a','#35b04f'];
  for(let i=0;i<LEVEL_CELLS;i++)emit(bar.x+bar.width*(i+.5)/LEVEL_CELLS,cy,7,{colors:gold,angle:-Math.PI/2,spread:Math.PI*1.2,speed:[90,360],life:[.6,1.3],size:[1.6,4],gravity:380,drag:1.6,delay:i*.018});
  ring(cx,cy,'#f6c84e',bar.width*.75,.8);ring(cx,cy,'#8fe07a',bar.width*1.1,1,.08);ring(num.x+num.width/2,num.y+num.height/2,'#ffe9a6',60,.7,.05);
  const splash=byId('levelSplash');domI18n.text(splash,levelShown.lv+' 级');splash.classList.remove('go');void splash.offsetWidth;splash.classList.add('go');
}
function levelUnit(tier){ // one cell lights in the colour of what filled it, and turns green a second later
  if(levelShown.charge>=LEVEL_CELLS){levelShown.charge=0;levelShown.tints=[];levelShown.lv++;[...levelBar.children].forEach(clearTint);renderLevel();levelUpFx();}
  const cell=levelBar.children[levelShown.charge];levelShown.charge++;levelShown.tints.push(tier);
  clearTint(cell);cell.classList.add('on','tint');paintCell(cell,tier);
  cell.classList.remove('pop');void cell.offsetWidth;cell.classList.add('pop');
  cellTimers.set(cell,setTimeout(()=>{cellTimers.delete(cell);cell.classList.remove('tint');},1000)); // the glow fades, the colour stays
}
const CHARGE_T={burst:.42,gather:.34,hold:.26,depart:.42,fly:.5,gap:.5};
// card exp rises from the collection entry, trophy exp from the trophy entry
const expStack=[]; // one column of slots for both entries, so bubbles never overlap
function chargeSource(from){
  const r=byId(from==='pack'?'binderButton':'trophyButton').getBoundingClientRect();
  return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,top:r.y};
}
function expBubble(item,src){ // a new bubble takes the lowest slot and lifts the ones before it
  const stack=expStack,el=document.createElement('div'),cut=item.label.lastIndexOf(' ');
  el.className='exp-tag t'+item.tier;domI18n.html(el,`<i></i><span>${item.label.slice(0,cut)}</span><b>${item.label.slice(cut+1)}</b>`);
  document.body.appendChild(el);
  const half=el.offsetWidth/2+8;el.style.left=Math.max(half,Math.min(innerWidth-half,src.x))+'px';el.style.top=(src.top-8)+'px';
  stack.unshift(el);stack.forEach((bubble,i)=>bubble.style.setProperty('--slot',i));
  void el.offsetWidth;el.classList.add('in');
  item.el=el;item.stack=stack;
}
function expBubbleGone(item,quick){
  const el=item.el;if(!el)return;item.el=null;
  const i=item.stack.indexOf(el);if(i>=0)item.stack.splice(i,1);
  if(quick){el.remove();return;}
  el.classList.add('out');setTimeout(()=>el.remove(),460);
}
// Trophy text stays above its entry for the same reading time as card EXP.
const trophyTextItems=new Set();
function showTrophyText(item,src){
  const label={tier:item.tier,label:item.label};
  expBubble(label,src);label.el.classList.add('trophy-exp-tag');
  trophyTextItems.add(label);
  label.timer=setTimeout(()=>{
    trophyTextItems.delete(label);expBubbleGone(label);
  },(CHARGE_T.burst+CHARGE_T.gather+CHARGE_T.hold+CHARGE_T.depart)*1000);
}
function clearTrophyText(){
  for(const label of trophyTextItems){clearTimeout(label.timer);expBubbleGone(label,true);}
  trophyTextItems.clear();
  document.querySelectorAll('.trophy-exp-tag').forEach(el=>el.remove());
}
// the bar on screen is the save minus the exp still waiting to fly in, so nothing is played twice
function shownFromSave(){
  const L=save.level;let lv=L.lv,charge=L.charge,tints=(L.tints??=[]).slice();
  const pending=[...chargeQueue,...activeChargeItems,...dockCharges,...fastTrophyItems].filter(item=>!item.credited);
  for(const item of pending.reverse())for(let n=Math.max(0,(LEVEL_CHARGE[item.tier]??0)-(item.filled??0));n>0;n--){if(charge===0){if(lv<=1)break;lv--;charge=LEVEL_CELLS;tints=Array(LEVEL_CELLS).fill(0);}charge--;tints.pop();}
  levelShown.lv=lv;levelShown.charge=charge;levelShown.tints=tints;
}
// Trophy rewards are saved by gainExp once. Their fast visuals never block card exp.
function announceTrophyUpgrade(){
  if(!trophyUpgradePending||screen!=='home'||opening||grip)return;
  trophyUpgradePending=false;
  const before=levelShown.lv;
  // A trophy crossed a saved level boundary. Earlier earned card exp may still be in flight:
  // settle those units now as part of the same level, but let their original visuals finish.
  for(const item of [...chargeQueue,...activeChargeItems,...dockCharges,...fastTrophyItems]){
    item.credited=true;item.filled=LEVEL_CHARGE[item.tier]??0;
  }
  clearTimeout(levelSoon);levelSoon=null;
  for(const cell of levelBar.children)clearTint(cell);
  shownFromSave();renderLevel();
  if(levelShown.lv>before){
    levelFrom=levelFrom===null?before:Math.min(levelFrom,before);
    levelUpFx();levelUpDialog();levelFrom=levelShown.lv;
  }else if(levelFrom!==null){levelUpDialog();}
}
function flushTrophyExp(){
  if(screen!=='home'||opening||batchOpening||typeof dockCharges==='undefined')return;
  if(!dockCharges.length&&!trophyUpgradePending)return;
  if(grip){if(!trophyFlushTimer)trophyFlushTimer=setTimeout(()=>{trophyFlushTimer=0;flushTrophyExp();},80);return;}
  clearTimeout(trophyFlushTimer);trophyFlushTimer=0;
  announceTrophyUpgrade();
  if(!dockCharges.length)return;
  const exp=dockCharges.splice(0);
  if(motion.matches){const before=levelShown.lv;shownFromSave();renderLevel();if(levelShown.lv>before){levelFrom??=before;levelUpFx();levelUpDialog();}return;}
  const now=performance.now(),src=chargeSource('dock');
  for(const item of exp){
    const units=LEVEL_CHARGE[item.tier]??0,count=Math.min(mobileRender?28:54,18+units*2),shades=EXP_SHADES[item.tier];
    item.start=now;item.filled=item.credited?units:0;item.arrived=0;
    item.parts=Array.from({length:count},(_,i)=>({sx:src.x+(Math.random()-.5)*src.w*.35,sy:src.y+(Math.random()-.5)*8,leave:CHARGE_T.depart*.5*i/count,bend:(Math.random()-.5)*110,size:(1.8+Math.random()*2.4)*(item.tier>=3?1.2:1),color:shades[Math.floor(Math.random()*shades.length)],star:i%3===0,hist:[],done:false}));
    showTrophyText(item,src);
    fastTrophyItems.push(item);
  }
  if(fastTrophyRunning)return;
  fastTrophyRunning=true;
  fxHooks.push(()=>{
    if(screen!=='home'){
      for(const item of fastTrophyItems)expBubbleGone(item,true);fastTrophyItems=[];fastTrophyRunning=false;shownFromSave();renderLevel();return false;
    }
    const time=performance.now();
    for(const item of fastTrophyItems){
      const t=(time-item.start)/1000,units=LEVEL_CHARGE[item.tier]??0;
      const cell=levelBar.children[Math.min(LEVEL_CELLS-1,levelShown.charge>=LEVEL_CELLS?0:levelShown.charge)].getBoundingClientRect(),tx=cell.x+cell.width/2,ty=cell.y+cell.height/2;
      for(const p of item.parts){
        if(p.done||t<p.leave)continue;
        const k=Math.min(1,(t-p.leave)/(CHARGE_T.fly*.5)),e=easeInOut(k),u=1-e;
        const cx=(p.sx+tx)/2+p.bend,cy=Math.min(p.sy,ty)-60-Math.abs(p.bend)*.3;
        const x=u*u*p.sx+2*u*e*cx+e*e*tx,y=u*u*p.sy+2*u*e*cy+e*e*ty,size=p.size*(1-.5*e);
        if(k>=1){p.done=true;item.arrived++;continue;}
        p.hist.push(x,y);if(p.hist.length>8)p.hist.splice(0,2);
        for(let h=0;h<p.hist.length-2;h+=2){const f=(h/2+1)/(p.hist.length/2);mote(p.hist[h],p.hist[h+1],size*f*.7,p.color,f*.35,false);}
        mote(x,y,size,p.color,Math.min(1,k*8),p.star);
      }
      const due=Math.floor(item.arrived/item.parts.length*units+1e-6);
      while(item.filled<due){item.filled++;levelUnit(item.tier);sfx('cell',(levelShown.charge+LEVEL_CELLS-1)%LEVEL_CELLS);}
      item.done=item.arrived>=item.parts.length;
    }
    fastTrophyItems=fastTrophyItems.filter(item=>!item.done);
    if(fastTrophyItems.length)return true;
    fastTrophyRunning=false;
    const before=levelShown.lv;shownFromSave();renderLevel();
    if(levelShown.lv>before){levelFrom??=before;levelUpFx();levelUpDialog();}
    return false;
  });
  startFx();
}
function playCharge(){
  if(batchOpening||screen==='result'&&resultSource==='batch')return;
  flushTrophyExp();
  if(chargeBusy||opening)return; // a pack being torn: the exp waits until the player is back home
  if(!chargeQueue.length){if(levelFrom!==null&&levelDialog.hidden)levelUpDialog();return;} // a level-up skipped while opening fast is settled once the player is home
  levelFrom??=levelShown.lv;
  const settle=()=>{shownFromSave();renderLevel();checkTrophies();};
  if(motion.matches||screen!=='home'){chargeQueue=[];settle();levelUpDialog();return;}
  chargeBusy=true;const epoch=++chargeEpoch;
  if(save.level.lv>levelShown.lv)blockForLevel(true); // a level-up is coming: hold the player still until its window is closed
  const T=CHARGE_T,streamAt=T.burst+T.gather+T.hold,items=[];activeChargeItems=items;let clock=0;
  const take=()=>{const gap=chargeQueue.length>=3?T.gap*.35:T.gap; // a pile of exp at once (several trophies) streams in quicker
    while(chargeQueue.length){const item=chargeQueue.shift();items.push({...item,start:Math.max(clock,items.length?last(items).start+gap:0),parts:null,done:false,filled:item.credited?LEVEL_CHARGE[item.tier]:0,arrived:0});}};
  const finish=()=>{if(epoch!==chargeEpoch)return;for(const item of items)expBubbleGone(item,true);activeChargeItems=[];chargeBusy=false;settle();if(chargeQueue.length)playCharge();else levelUpDialog();};
  let lastFrameAt=performance.now();
  try{take();}catch(error){
    console.warn('Experience animation interrupted',error);
    recoverChargeFx();
    return;
  }
  fxHooks.push(()=>{
    if(epoch!==chargeEpoch)return false;
    const now=performance.now(),dt=Math.min(.1,(now-lastFrameAt)/1000);lastFrameAt=now; // real time, so a slow phone does not play it in slow motion
    clock+=dt;take();
    if(screen!=='home'){for(const item of items)expBubbleGone(item,true);activeChargeItems=[];chargeQueue=[];chargeBusy=false;settle();blockForLevel(false);return false;}
    const tipCell=levelBar.children[Math.min(LEVEL_CELLS-1,levelShown.charge>=LEVEL_CELLS?0:levelShown.charge)].getBoundingClientRect();
    const tx=tipCell.x+tipCell.width/2,ty=tipCell.y+tipCell.height/2; // particles home in on the live tip of the bar
    for(const item of items){
      const t=clock-item.start;if(t<0||item.done)continue;
      if(!item.parts){ // born: a burst out of the entry, and its bubble above it
        const src=chargeSource(item.from),units=LEVEL_CHARGE[item.tier],count=Math.min(54,18+units*2),shades=EXP_SHADES[item.tier];
        item.parts=Array.from({length:count},(_,i)=>{const ang=-Math.PI/2+(Math.random()-.5)*2.4;return {sx:src.x+(Math.random()-.5)*src.w*.4,sy:src.y,vx:Math.cos(ang),vy:Math.sin(ang),reach:40+Math.random()*60,
          spin:(Math.random()<.5?-1:1)*(1.2+Math.random()*1.4),phase:Math.random()*TAU,orbit:.75+Math.random()*.55,
          size:(1.8+Math.random()*2.4)*(item.tier>=3?1.2:1),color:shades[Math.floor(Math.random()*shades.length)],star:i%3===0,
          leave:streamAt+T.depart*(i/count)+Math.random()*.05,bend:(Math.random()-.5)*120,hist:[],done:false};});
        item.count=count;
        expBubble(item,src);
      }
      const tag=item.el?.getBoundingClientRect();if(tag){item.gx=tag.x+tag.width/2;item.gy=tag.y+tag.height/2;item.gw=tag.width*.56;}
      if(t>=streamAt&&item.el&&!item.el.classList.contains('drain'))item.el.classList.add('drain');
      const gw=item.gw??50;
      for(const p of item.parts){
        if(p.done)continue;
        // 1 burst up and out, 2 settle into a ring around the bubble, 3 stream into the bar one after another
        const k1=Math.min(1,t/T.burst),e1=1-Math.pow(1-k1,3);
        const ax=p.sx+p.vx*p.reach*e1,ay=p.sy+p.vy*p.reach*e1;
        const ao=p.phase+t*p.spin*2.2,bx=item.gx+Math.cos(ao)*gw*p.orbit,by=item.gy+Math.sin(ao)*14*p.orbit;
        let x=ax,y=ay,size=p.size,alpha=Math.min(1,t*8);
        if(t>T.burst){const k2=Math.min(1,(t-T.burst)/T.gather),e2=k2*k2*(3-2*k2);x=ax+(bx-ax)*e2;y=ay+(by-ay)*e2;}
        if(t>p.leave){
          if(p.fx===undefined){p.fx=x;p.fy=y;}
          const k3=Math.min(1,(t-p.leave)/T.fly),e3=k3<.5?4*k3*k3*k3:1-Math.pow(-2*k3+2,3)/2;
          const cx=(p.fx+tx)/2+p.bend,cy=Math.min(p.fy,ty)-60-Math.abs(p.bend)*.3; // a curved path, a little different for each mote
          const u=1-e3;x=u*u*p.fx+2*u*e3*cx+e3*e3*tx;y=u*u*p.fy+2*u*e3*cy+e3*e3*ty;size=p.size*(1-.5*e3);
          if(k3>=1){p.done=true;item.arrived++;continue;}
        }
        p.hist.push(x,y);if(p.hist.length>10)p.hist.splice(0,2);
        for(let h=0;h<p.hist.length-2;h+=2){const f=(h/2+1)/(p.hist.length/2);mote(p.hist[h],p.hist[h+1],size*f*.7,p.color,alpha*f*.35,false);}
        mote(x,y,size,p.color,alpha*(.85+.15*Math.sin(clock*10+p.phase)),p.star);
      }
      // the bar fills as the stream lands, one cell per share of the motes
      const units=LEVEL_CHARGE[item.tier],due=Math.floor(item.arrived/item.count*units+1e-6);
      while(item.filled<Math.min(units,due)){item.filled++;levelUnit(item.tier);sfx('cell',(levelShown.charge+LEVEL_CELLS-1)%LEVEL_CELLS);
        const c=levelBar.children[(levelShown.charge+LEVEL_CELLS-1)%LEVEL_CELLS].getBoundingClientRect();
        emit(c.x+c.width/2,c.y+c.height/2,6,{colors:EXP_SHADES[item.tier],spread:TAU,speed:[40,140],life:[.25,.5],size:[1,2.4],gravity:40,drag:3});}
      if(item.el&&item.parts.every(p=>p.done||p.fx!==undefined))expBubbleGone(item); // the bubble fades once its last mote has left
      if(item.arrived>=item.count){while(item.filled<units){item.filled++;levelUnit(item.tier);}item.done=true;expBubbleGone(item);}
    }
    // the bar is full: the level-up and its window come at once, without waiting for the rest of the exp
    if(levelShown.charge>=LEVEL_CELLS&&save.level.lv>levelShown.lv&&!levelSoon)levelSoon=setTimeout(()=>{
      levelSoon=null;if(screen!=='home'||levelShown.charge<LEVEL_CELLS)return;
      levelShown.charge=0;levelShown.tints=[];levelShown.lv++;[...levelBar.children].forEach(clearTint);renderLevel();levelUpFx();
      levelFrom??=levelShown.lv-1;levelUpDialog();levelFrom=levelShown.lv;
    },250);
    if(items.length&&items.every(item=>item.done)&&!chargeQueue.length){setTimeout(finish,1050);return false;}
  });
  startFx();
}
// while a level-up plays out, nothing else on the page can be touched
function blockForLevel(on){byId('levelBlock').hidden=true;} // only the visible upgrade window may intercept input
function recoverChargeFx(){
  clearTrophyText();
  if(!chargeBusy&&!fastTrophyRunning)return;
  fastTrophyItems=[];fastTrophyRunning=false;
  ++chargeEpoch;chargeBusy=false;chargeQueue=[];activeChargeItems=[];
  clearTimeout(levelSoon);levelSoon=null;
  for(const el of expStack)el.remove();expStack.length=0;
  document.querySelectorAll('.exp-tag').forEach(el=>el.remove());
  blockForLevel(false);
  try{shownFromSave();renderLevel();checkTrophies();levelUpDialog();}catch(e){console.warn('Level visual recovery interrupted',e);}
}
function oddsPct(weights,i){
  const p=100*weights[i]/weights.reduce((a,b)=>a+b,0);
  const rounded=p.toFixed(4);
  return p>0&&rounded==='0.0000'?'&lt;0.0001%':rounded+'%';
}
// the level-up window: where the player was, where they are, and what each rarity's odds became
let levelFrom=null,levelSoon=null,levelDialogFrom=null,levelDialogTo=null;
const levelDialog=byId('levelDialog');
function levelUpDialog(){
  if(screen!=='home'||opening||grip){blockForLevel(false);return;} // shown the next time the player is home
  const open=!levelDialog.hidden&&levelDialogFrom!==null,from=open?levelDialogFrom:levelFrom,to=levelShown.lv;levelFrom=null;
  if(from===null||to<=from){if(!open)blockForLevel(false);return;}
  if(open&&to===levelDialogTo)return; // already showing this
  levelDialogFrom=from;levelDialogTo=to;
  const before=levelWeights(from),after=levelWeights(to);
  domI18n.html(byId('levelDialogBody'),`<div class="lu-rays" aria-hidden="true"></div>
    <p class="lu-title">升级</p>
    <div class="lu-levels"><span class="lu-old">${from}</span><svg viewBox="0 0 40 16" aria-hidden="true"><path d="M2 8h30M26 2l8 6-8 6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="lu-new">${to}</span><i>级</i></div>
    <div class="lu-rows">${RARITIES.map((r,i)=>{const a=oddsPct(before,i),b=oddsPct(after,i),up=after[i]/after.reduce((x,y)=>x+y,0)>before[i]/before.reduce((x,y)=>x+y,0);
      return {r,i,a,b,up};}).filter(({i})=>before[i]>0||after[i]>0).map(({r,a,b,up},k)=>
      `<div class="lu-row${a===b?' same':up?' up':' down'}" style="--i:${k}"><span class="rarity ${r.key}">${r.key}</span><span class="lu-a">${a}</span><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M1 5h11M9 1.500l4 3.500-4 3.500" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/></svg><b class="lu-b">${b}</b></div>`).join('')}</div>
    <button type="button" class="lu-ok" id="levelDialogOk">太棒了！</button>`);
  if(!open){levelDialog.hidden=false;void levelDialog.offsetWidth;levelDialog.classList.add('in');sfx('levelParty');}
  byId('levelDialogOk').focus({preventScroll:true});
}
function closeLevelDialog(){
  sfx('nav');levelDialogFrom=levelDialogTo=null;levelDialog.classList.remove('in');levelDialog.hidden=true;blockForLevel(false);
}
levelDialog.addEventListener('click',event=>{
  if(!event.target.closest('#levelDialogOk')&&event.target.closest('#levelDialogBody'))return;
  closeLevelDialog();
});
function showOdds(){
  const weights=levelWeights(save.level.lv),pity=save.urPity;
  const pityBlock=save.level.lv>=LEVEL_REFERENCE?`<div class="odds-pity"><div class="pity-head"><span>${tr('UR 保底')}</span><b>${pity<0?tr('已触发'):`${pity}/500`}</b></div>${pity>=0?`<div class="pity-bar" aria-hidden="true"><i style="width:${Math.min(100,pity/5)}%"></i></div><p>${tr('满 500 时下一包必出 UR')}</p>`:''}</div>`:'';
  sfx('nav');
  openDialog('抽卡几率',`<p class="odds-sub">升级后提升</p><div class="odds">${RARITIES.map((r,i)=>({r,i})).filter(({i})=>weights[i]>0).map(({r,i})=>`<div class="odds-row"><span class="rarity ${r.key}">${r.key}</span><b>${oddsPct(weights,i)}</b></div>`).join('')}</div>${pityBlock}<p class="odds-note">注意：清理浏览器记录可能会导致游戏进度丢失！</p>`);
}
byId('levelInfo').addEventListener('click',showOdds);
renderLevel();

/* ---------- level chest: one per level, each holds one random pack ---------- */
var levelChest=byId('levelChest'),chestBadge=byId('chestBadge'),chestSeen=null,chestBusy=false,chestUnlaunched=0;
// the chest counts the levels the bar has shown, not the ones still flying in
const chestShown=()=>Math.max(0,(save.chests??0)-Math.max(0,save.level.lv-levelShown.lv));
function renderChest(){
  if(!levelChest)return;
  const n=chestShown()+(chestUnlaunched||0);
  if(n===chestSeen)return;
  levelChest.classList.toggle('has',n>0);chestBadge.hidden=!n;domI18n.text(chestBadge,n);
  if(chestSeen!==null&&n>chestSeen){levelChest.classList.remove('got');void levelChest.offsetWidth;levelChest.classList.add('got');setTimeout(()=>levelChest.classList.remove('got'),620);}
  chestSeen=n;
}
const CHEST_ODDS=[['base',60],['normal',20],['blue',10],['purple',5],['gold',5]];
function chestPack(){
  let x=Math.random()*100,cat='base';
  for(const [c,w] of CHEST_ODDS){if((x-=w)<0){cat=c;break;}}
  if(cat==='base')return 'base:1';
  const pool=shelfKinds(cat),kind=pool[Math.floor(Math.random()*pool.length)];
  return kind+':'+(cat==='normal'?(Math.random()<.5?3:5):cat==='blue'?3:kind==='mega'?10:1); // the same sizes the market shelves use
}
// the pack rises out of the chest, spins, and flies down to where it will wait; several can be in the air at once
const chestFx={layer:null,flights:[],raf:0,queue:[],timer:0,nextAt:0};
const CHEST_T=1700,CHEST_GAP=500;
const chestTier=key=>key==='base:1'?0:SHELF_TIER[shelfOf(key)]??0;
function chestLayer(){
  if(chestFx.layer===null){try{chestFx.layer=swapLayer(true)||false;}catch(e){chestFx.layer=false;}}
  return chestFx.layer||null;
}
// Each flight owns exactly two textures, released as soon as that flight lands.
function chestTex(L,f){
  if(!f.tex){const gl=L.gl;f.tex=[];try{packLabelPair(f.key).forEach((c,i)=>{const t=gl.createTexture();if(!t)throw new Error('Chest texture unavailable');f.tex.push(t);gl.activeTexture(gl.TEXTURE0+i);uploadPackTexture(gl,t,c);});}catch(e){chestReleaseTex(f);throw e;}}
  return f.tex;
}
function chestReleaseTex(f){const L=chestFx.layer;if(f.tex&&L){const gl=L.gl;for(let i=0;i<f.tex.length;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,null);gl.deleteTexture(f.tex[i]);}}f.tex=null;}
function chestResetTex(){for(const f of chestFx.flights)chestReleaseTex(f);}
function chestWithFx(f,fn){const previous=chestEffectOwner;chestEffectOwner=f;try{return fn();}finally{chestEffectOwner=previous;}}
function chestReleaseFlight(f){chestReleaseTex(f);f.halo?.remove();f.img?.remove();f.halo=f.img=null;particles=particles.filter(p=>p.owner!==f);rings=rings.filter(r=>r.owner!==f);}
function chestHideLayer(){const L=chestFx.layer;if(L){L.canvas.hidden=true;L.canvas.width=L.canvas.height=1;}}
function chestDraw(L,rect,aspect,pose,f){
  const {gl,u,canvas}=L,dpr=canvas.width/innerWidth,pair=chestTex(L,f),key=f.key;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,pair[0]);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,pair[1]);
  const {yaw,pitch,roll}=pose,cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.viewport(Math.round(rect.x*dpr),Math.round(canvas.height-(rect.y+rect.h)*dpr),Math.max(1,Math.round(rect.w*dpr)),Math.max(1,Math.round(rect.h*dpr)));
  gl.uniformMatrix3fv(u.uM,false,[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz,-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz,sy*cx,-sx,cy*cx]);
  gl.uniform1f(u.uAspect,aspect);gl.uniform1f(u.uTear,0);gl.uniform1f(u.uKappa,.55);gl.uniform1f(u.uScale,pose.scale);gl.uniform1f(u.uTime,pose.time);
  gl.uniform3f(u.uGlow,0,0,0);gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);gl.uniform1f(u.uSpin,packSpin(key));
  gl.drawArrays(gl.TRIANGLES,0,6*44*72*2);
}
// where a pack lands: the floating pack when it is the one on show, otherwise its tray slot
function chestTarget(key){
  if(key!==save.currentPack){
    const canvas=tray.querySelector(`[data-pack="${CSS.escape(key)}"] canvas`);
    if(canvas){const r=canvas.getBoundingClientRect(),mini=[...miniPack.items].find(m=>m.canvas===canvas)||{phase:0,roll:0};return {rect:{x:r.x,y:r.y,w:r.width,h:r.height},pose:t=>miniPose(t,mini,0),slot:canvas.closest('[data-pack]')};}
  }
  const r=pack3d.canvas.getBoundingClientRect();return {rect:{x:r.x,y:r.y,w:r.width,h:r.height},pose:t=>bigPose(t),big:true};
}
const lerpBox=(a,b,e)=>({x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e,w:a.w+(b.w-a.w)*e,h:a.h+(b.h-a.h)*e});
const chestEase=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,chestOut=x=>1-Math.pow(1-x,3);
function chestBurst(x,y,tier,big){ // blue and better packs make more of a show
  const colors=DOT_COLORS[tier];
  if(!tier){emit(x,y,big?18:14,{colors,spread:TAU,speed:[30,150],life:[.4,.9],size:[1,2.6],gravity:120,drag:2});return;}
  const k=big?1:.7;
  emit(x,y,Math.round((30+tier*28)*k),{colors,spread:TAU,speed:[60,220+tier*90],life:[.6,1.1+tier*.25],size:[1.2,3+tier*.5],gravity:60,drag:1.8});
  ripples(x,y,TIER_COLORS[tier],1+tier,(70+tier*40)*k,1+tier*.15,.12);
  if(tier>=3)emit(x,y,Math.round(40*k),{colors:['#fff6d0','#ffe9a6','#ffffff'],spread:TAU,speed:[160,420],life:[.4,.8],size:[.8,2],gravity:0,drag:2.6});
}
function chestLoop(now){
  try{chestLoopFrame(now);}catch(e){console.warn('Chest animation interrupted',e);cancelChestFlights();}
}
function chestLoopFrame(now){
  chestFx.raf=0;const L=chestFx.layer||null,t=now/1000;
  if(document.hidden||screen!=='home'||(L&&L.gl.isContextLost())){cancelChestFlights();return;}
  if(L){const {gl,canvas}=L;gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}
  for(const f of chestFx.flights.slice()){
    const p=chestFly.forceP??Math.min(1,Math.max(0,(now-f.start)/CHEST_T)),to=chestTarget(f.key),goal=to.pose(t);
    if(p>=1){chestFx.flights.splice(chestFx.flights.indexOf(f),1);chestReleaseFlight(f);chestLand(f.key,to,f.tier);continue;}
    let r,aspect=.75;
    if(p<.32)r=lerpBox(f.from,f.mid,chestOut(p/.32));
    else if(p<.5){r={...f.mid,y:f.mid.y-Math.sin((p-.32)/.18*Math.PI)*6};if(!f.peak){f.peak=true;if(f.tier){chestWithFx(f,()=>chestBurst(r.x+r.w/2,r.y+r.h/2,f.tier,true));sfx('reveal',Math.min(4,f.tier+1));if(f.tier>=3){flash.className='flash '+RARITIES[3].key;void flash.offsetWidth;flash.classList.add('go');}}}}
    else{const e=chestEase((p-.5)/.5);r=lerpBox(f.mid,to.rect,e);r.x+=Math.sin(Math.PI*e)*Math.min(70,innerWidth*.15)*f.side;aspect=.75+(to.rect.w/to.rect.h-.75)*e;}
    const k=Math.max(0,(p-.5)/.5);
    if(f.halo){const s=r.w*(1.9+f.tier*.25)*(p<.5?Math.min(1,p/.3):1-.55*k);f.halo.style.transform=`translate(${r.x+r.w/2-s/2}px,${r.y+r.h/2-s/2}px)`;f.halo.style.width=f.halo.style.height=s+'px';}
    if(f.img){const scale=.82+.18*Math.abs(Math.cos(TAU*chestOut(p)));f.img.style.width=r.w+'px';f.img.style.height=r.h+'px';f.img.style.transform=`translate(${r.x}px,${r.y}px) scaleX(${scale}) rotate(${Math.sin(p*Math.PI)*10*f.side}deg)`;}else if(L){try{chestDraw(L,r,aspect,{yaw:goal.yaw*p+TAU*3*chestOut(p),pitch:goal.pitch*k,roll:goal.roll*k,scale:1.32+(goal.scale-1.32)*k,time:goal.time},f);}catch(e){chestReleaseTex(f);const img=document.createElement('img');img.className='chest-flight';img.alt='';img.src=packThumb(f.key);document.body.appendChild(img);f.img=img;}}
    if(f.tier&&Math.random()<.35+f.tier*.2)chestWithFx(f,()=>emit(r.x+r.w/2,r.y+r.h*.5,1+f.tier,{colors:DOT_COLORS[f.tier],spread:TAU,speed:[10,60],life:[.4,.9],size:[1,2.4+f.tier*.4],gravity:-20,drag:2,jitter:r.w*.3}));
  }
  if(L){if(chestFx.flights.length)L.canvas.hidden=false;else chestHideLayer();}
  if(chestFx.flights.length)chestFx.raf=requestAnimationFrame(chestLoop);
  else chestIdle();
}
function chestLand(key,to,tier){
  chestIncoming[key]=Math.max(0,(chestIncoming[key]??0)-1);
  if(to.slot){const c=to.slot.querySelector('.tray-count');domI18n.text(c,packCountLabel(key));to.slot.style.visibility='';to.slot.classList.remove('landed');void to.slot.offsetWidth;to.slot.classList.add('landed');}
  else{if(pack3d.packKey!==save.currentPack)syncCurrentPack();else renderPile();}
  chestBurst(to.rect.x+to.rect.w/2,to.rect.y+to.rect.h/2,tier,!!to.big);
  sfx('flip');
}
function setChestLock(on){chestBusy=on;document.body.classList.toggle('chest-collecting',on);if(on)levelChest.setAttribute('aria-busy','true');else levelChest.removeAttribute('aria-busy');}
function chestIdle(){if(chestFx.flights.length||chestFx.queue.length||chestFx.timer)return;chestFx.nextAt=0;chestUnlaunched=0;if(chestBusy){setChestLock(false);renderChest();}}
// One batch scheduler: every queued pack starts 500ms after the previous launch.
function chestSchedule(){
  if(chestFx.timer||!chestFx.queue.length)return;
  const next=chestFx.queue[0],at=Math.max(next.earliest,chestFx.nextAt),wait=at-performance.now();
  if(wait>0){chestFx.timer=setTimeout(()=>{chestFx.timer=0;chestSchedule();},Math.ceil(wait));return;}
  chestFx.queue.shift();chestUnlaunched=Math.max(0,chestUnlaunched-1);
  try{renderChest();chestLaunch(next.key);}
  catch(e){console.warn('Chest launch interrupted',e);cancelChestFlights();return;}
  chestFx.nextAt=performance.now()+CHEST_GAP;chestSchedule();chestIdle();
}
function cancelChestFlights(){
  if(!chestBusy&&!chestFx.flights.length&&!chestFx.queue.length)return;
  if(chestFx.raf)cancelAnimationFrame(chestFx.raf);chestFx.raf=0;
  clearTimeout(chestFx.timer);chestFx.timer=0;chestFx.nextAt=0;
  for(const f of chestFx.flights)chestReleaseFlight(f);chestFx.flights.length=0;chestFx.queue.length=0;
  chestHideLayer();
  clearTimeout(chestLaunch.lid);levelChest.classList.remove('pop');chestIncoming={};chestUnlaunched=0;setChestLock(false);
  // All accepted rewards were already committed to the existing save before animation.
  renderTray();renderPile();renderChest();
}
function chestLaunch(key){
  if(screen!=='home'){chestIncoming[key]=Math.max(0,(chestIncoming[key]??0)-1);renderTray();renderPile();chestIdle();return;}
  const tier=chestTier(key),cr=levelChest.getBoundingClientRect(),cx=cr.x+cr.width/2,from={x:cx-11,y:cr.y+2,w:22,h:29};
  levelChest.classList.remove('pop');void levelChest.offsetWidth;levelChest.classList.add('pop');clearTimeout(chestLaunch.lid);chestLaunch.lid=setTimeout(()=>levelChest.classList.remove('pop'),500);
  sfx('claim');
  const flight={key,tier,halo:null,img:null,tex:null,start:performance.now(),from};
  chestWithFx(flight,()=>{emit(cx,cr.y+cr.height*.4,20+tier*14,{colors:DOT_COLORS[tier],angle:-Math.PI/2,spread:1.6,speed:[60,240+tier*60],life:[.5,1.1],size:[1.2,3.2],gravity:260,drag:1.8});
  if(tier)ripples(cx,cr.y+cr.height/2,TIER_COLORS[tier],tier,30+tier*12,.6,.1);});
  if(key!==save.currentPack&&!tray.querySelector(`[data-pack="${CSS.escape(key)}"]`))renderTray(); // a new kind gets its (still empty) slot now
  const L=motion.matches?null:chestLayer();
  if(motion.matches){chestReleaseFlight(flight);chestLand(key,chestTarget(key),tier);chestIdle();return;}
  if(L){const dpr=Math.min(2,devicePixelRatio||1),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);if(L.canvas.width!==w||L.canvas.height!==h){L.canvas.width=w;L.canvas.height=h;}L.canvas.style.filter=swapShadow(1);L.canvas.hidden=false;}
  let img=null;if(!L){img=document.createElement('img');img.className='chest-flight';img.alt='';img.src=packThumb(key);document.body.appendChild(img);}
  const n=chestFx.flights.length,mw=Math.min(170,innerWidth*.44),off=(n%3-1)*mw*.35; // packs in the air at once spread out a little
  let halo=null;if(tier){halo=document.createElement('i');halo.className='chest-halo t'+tier;document.body.appendChild(halo);}
  Object.assign(flight,{halo,img,start:performance.now(),mid:{x:innerWidth/2-mw/2+off,y:from.y+from.h+18+(n%2)*12,w:mw,h:mw/.75},side:n%2?-1:1});
  chestFx.flights.push(flight);
  if(!chestFx.raf)chestFx.raf=requestAnimationFrame(chestLoop);
}
function chestFly(){} // chestFly.forceP freezes every flight at one moment, for screenshots
function openChest(){
  if(chestBusy||chestShown()<1||screen!=='home'||opening||grip||swapping||dialog.open||!levelDialog.hidden)return;
  const count=chestShown(),requestedAt=performance.now();
  setChestLock(true);chestUnlaunched=count;
  // Commit the full batch once, before animating, so a reload/background interruption cannot lose rewards.
  for(let i=0;i<count;i++){
    const key=chestPack();save.chests--;save.packs[key]=(save.packs[key]??0)+1;
    chestIncoming[key]=(chestIncoming[key]??0)+1;chestFx.queue.push({key,earliest:requestedAt});
  }
  storeSave();
  try{renderChest();if(pack3d.packKey!==save.currentPack||!save.packs[save.currentPack])syncCurrentPack();else renderPile();chestSchedule();}
  catch(e){console.warn('Chest batch interrupted',e);cancelChestFlights();}
}
levelChest.addEventListener('click',openChest);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTrophyText();swap3d.finish?.();if(grip){try{clearGrip();cancelTearFrame();clickBlocked=false;setTear(0);}catch(e){recoverPackInput();}}cancelChestFlights();clearTransientFx();clearMouthFx();clearTimeout(labelWarmTimer);}else{sizeFx();if(fxRunning&&!fxRaf){fxRunning=false;startFx();}if(screen==='home')wakePack();kickMini();}});
renderChest();

/* ---------- trophies: ladders of goals. Reaching a rung shows a banner; nothing to claim. ---------- */
const TROPHY_GRADES=[['#f6f8fb','#8d98ac'],['#6aa8ff','#1d4fc0'],['#b98cff','#5a2ac0'],['#ffb347','#c96a08'],['#ffffff','#7a3fe0']]; // white, blue, purple, orange, rainbow
const TROPHY_ERAS=COLLECTION_ERA_STARTS;
var trophyReady=false;
const trophyFirstRun=!save.trophy||!save.trophy.n;
{const old=save.trophy??{};save.trophy={seen:old.seen??{},n:old.n??old.legacy??{},kinds:old.kinds??[],day:old.day??''};}
const tn=key=>save.trophy.n[key]??0;
// a rung is [goal, grade]; grade 0 white, 1 blue, 2 purple, 3 orange, 4 rainbow. Hard goals start on a higher grade.
const TW=0,TB=1,TP=2,TO=3,TX=4;
const attrTrack=(id,i,name,steps)=>({id,name,goal:n=>`拥有 ${n} 张${ATTRIBUTES[i].name}达到 R 的卡`,steps,value:s=>s.attr[i]});
const trophyText=(track,n)=>{
  const copy=I18N[LANG].ui.trophy[track.id];
  return copy?[copy[0],copy[1].replace('{n}',number(n))]:[track.name,track.goal(n)];
};
const TROPHY_TRACKS=[
  {id:'open',name:'开包',goal:n=>`开启 ${n} 包`,steps:[[50,TW],[300,TB],[1000,TP],[2500,TO],[3600,TX]],value:s=>save.draws},
  {id:'cards',name:'收藏',goal:n=>`拥有 ${n} 张卡`,steps:[[50,TW],[300,TB],[1000,TP],[2500,TO],[3600,TX]],value:s=>save.keys.length},
  {id:'level',name:'等级',goal:n=>`升到 ${n} 级`,steps:[[10,TW],[30,TB],[80,TP],[110,TO],[160,TX]],value:s=>levelShown.lv},
  {id:'r',name:'R',goal:n=>`拥有 ${n} 张 R`,steps:[[10,TW],[100,TB],[300,TP],[800,TO],[1200,TX]],value:s=>s.tiers[1]},
  {id:'sr',name:'SR',goal:n=>`拥有 ${n} 张 SR`,steps:[[1,TW],[20,TB],[80,TP],[250,TO],[350,TX]],value:s=>s.tiers[2]},
  {id:'ssr',name:'SSR',goal:n=>`拥有 ${n} 张 SSR`,steps:[[1,TB],[5,TP],[15,TO],[25,TX]],value:s=>s.tiers[3]},
  {id:'ur',name:'UR',goal:n=>`拥有 ${n} 张 UR`,steps:[[1,TP],[3,TO],[6,TX]],value:s=>s.tiers[4]},
  {id:'rainbow',name:'全家福',goal:n=>`集齐 ${n} 种稀有度`,steps:[[5,TP]],value:s=>s.tiers.filter(Boolean).length},
  {id:'places',name:'环游',goal:n=>`收集 ${n} 个地区的人`,steps:[[20,TW],[40,TB],[55,TP],[63,TO],[66,TX]],value:s=>s.places},
  {id:'home',name:'同乡会',goal:n=>`同一个地区收集 ${n} 人`,steps:[[30,TW],[100,TB],[250,TP],[450,TO],[500,TX]],value:s=>s.placeMax},
  {id:'eras',name:'穿越',goal:n=>`五个时代各收集 ${n} 人`,steps:[[10,TW],[50,TB],[150,TP],[350,TO],[480,TX]],value:s=>s.eraMin},
  {id:'old',name:'上古',goal:n=>`收集 ${n} 个公元前 5000 年以前出生的人`,steps:[[10,TW],[50,TB],[150,TP],[400,TO],[480,TX]],value:s=>s.old},
  {id:'now',name:'同时代',goal:n=>`收集 ${n} 个 1950 年以后出生的人`,steps:[[10,TW],[40,TB],[120,TP],[300,TO],[350,TX]],value:s=>s.now},
  {id:'roles',name:'百业',goal:n=>`收集 ${n} 种职业`,steps:[[40,TW],[80,TB],[110,TP],[135,TO],[145,TX]],value:s=>s.roles},
  {id:'elders',name:'长寿',goal:n=>`收集 ${n} 位活过 80 岁的人`,steps:[[5,TW],[20,TB],[60,TP],[150,TO],[180,TX]],value:s=>s.elders},
  {id:'century',name:'百岁',goal:n=>`收集 ${n} 位活过 100 岁的人`,steps:[[1,TP],[3,TO],[5,TX]],value:s=>s.century},
  {id:'babies',name:'襁褓',goal:n=>`收集 ${n} 个不满 1 岁的人`,steps:[[30,TW],[150,TB],[500,TP],[1200,TO],[1500,TX]],value:s=>s.babies},
  {id:'talents',name:'博学',goal:n=>`收集 ${n} 种不同的天赋`,steps:[[60,TW],[120,TB],[170,TP],[200,TO],[212,TX]],value:s=>s.talents},
  {id:'gifted',name:'多才',goal:n=>`拥有 ${n} 张带 3 个以上天赋的卡`,steps:[[10,TW],[60,TB],[250,TP],[700,TO],[900,TX]],value:s=>s.gifted},
  {id:'genius',name:'天纵',goal:n=>`拥有 ${n} 个 SSR 以上的天赋`,steps:[[1,TB],[5,TP],[12,TO],[15,TX]],value:s=>s.genius},
  {id:'peak',name:'极致',goal:n=>`拥有 ${n} 张单项属性达到 SSR 的卡`,steps:[[1,TB],[10,TP],[40,TO],[60,TX]],value:s=>s.peak},
  {id:'hex',name:'六边形',goal:n=>`拥有 ${n} 张六项属性都不低于 60 的卡`,steps:[[1,TB],[10,TP],[40,TO],[70,TX]],value:s=>s.hex},
  attrTrack('body',0,'强健',[[20,TW],[100,TB],[300,TP],[800,TO],[1200,TX]]),attrTrack('mind',1,'聪慧',[[20,TW],[100,TB],[300,TP],[800,TO],[1200,TX]]),
  attrTrack('joy',2,'喜乐',[[20,TW],[100,TB],[250,TP],[700,TO],[960,TX]]),attrTrack('fame',3,'闻名',[[1,TB],[3,TP],[8,TO],[12,TX]]),
  attrTrack('looks',4,'俊美',[[10,TW],[60,TB],[200,TP],[500,TO],[720,TX]]),attrTrack('luck',5,'幸运',[[5,TW],[20,TB],[60,TP],[150,TO],[210,TX]]),
  {id:'kinds',name:'尝鲜',goal:n=>`开过 ${n} 种卡包`,steps:[[3,TW],[10,TB],[25,TP],[40,TO],[55,TX]],value:s=>save.trophy.kinds.length},
  {id:'ten',name:'豪气',goal:n=>`开启 ${n} 个 10 张的卡包`,steps:[[1,TB],[5,TP],[20,TO],[30,TX]],value:s=>tn('ten')},
  {id:'gold',name:'淘金',goal:n=>`开启 ${n} 个黄金包`,steps:[[1,TW],[5,TB],[15,TP],[30,TO],[36,TX]],value:s=>tn('gold')},
  {id:'blue',name:'识货',goal:n=>`开启 ${n} 个稀有类卡包`,steps:[[3,TW],[15,TB],[50,TP],[120,TO],[150,TX]],value:s=>tn('blue')},
  {id:'twin',name:'双喜',goal:n=>`${n} 次在一包里开出 2 张以上 SR`,steps:[[1,TB],[5,TP],[15,TO],[24,TX]],value:s=>tn('twin')},
  {id:'hot',name:'欧气',goal:n=>`连续 ${n} 包都开出 SR 以上`,steps:[[3,TW],[5,TB],[7,TP],[9,TO],[10,TX]],value:s=>tn('hotMax')},
  {id:'night',name:'夜猫子',goal:n=>`在凌晨 0–5 点开启 ${n} 包`,steps:[[1,TB],[20,TP],[60,TO],[90,TX]],value:s=>tn('night')},
  {id:'dawn',name:'早起',goal:n=>`在清晨 5–8 点开启 ${n} 包`,steps:[[1,TB],[20,TP],[60,TO],[90,TX]],value:s=>tn('dawn')},
  {id:'streak',name:'常来',goal:n=>`连续 ${n} 天开包`,steps:[[2,TW],[4,TB],[7,TP],[14,TO],[20,TX]],value:s=>tn('streak')},
  {id:'market',name:'常客',goal:n=>`在市场领取 ${n} 包`,steps:[[10,TW],[40,TB],[100,TP],[250,TO],[300,TX]],value:s=>tn('market')},
  {id:'refresh',retired:true,name:'挑剔',goal:n=>`刷新货架 ${n} 次`,steps:[[5,TW],[20,TB],[60,TP],[150,TO],[180,TX]],value:s=>tn('refresh')},
  {id:'past',name:'前世',goal:n=>`回忆起 ${n} 个前世`,steps:[[1,TB],[5,TP],[15,TO],[24,TX]],value:s=>Object.keys(save.pastLives??{}).length},
  {id:'namesake',name:'同名',goal:n=>`找到 ${n} 个同名的人`,steps:[[1,TB],[5,TP],[15,TO],[24,TX]],value:s=>Object.keys(save.nameOverrides??{}).length},
  {id:'fav',name:'心头好',goal:n=>`收藏 ${n} 张卡`,steps:[[5,TW],[20,TB],[50,TP],[100,TO],[120,TX]],value:s=>save.favorites.length},
  {id:'shares',name:'分享',goal:n=>`分享 ${n} 次卡片`,steps:[[1,TW],[5,TB],[20,TP],[50,TO],[60,TX]],value:s=>tn('shares')},
  {id:'gifts',name:'礼物',goal:n=>`领取 ${n} 份礼物`,steps:[[1,TB],[5,TP],[15,TO],[24,TX]],value:s=>tn('gifts')},
  {id:'ads',retired:true,name:'支持',goal:n=>`${n} 次`,steps:[[3,TW],[10,TB],[30,TP],[80,TO],[120,TX]],value:s=>tn('ads')},
  {id:'centuries',steps:[[10,TW],[40,TB],[120,TP],[300,TO],[500,TX]],value:s=>s.centuries},
  {id:'silver',steps:[[1,TB],[3,TP],[8,TO],[16,TX]],value:s=>s.silver},
  {id:'total',name:'奖杯',goal:n=>`获得 ${n} 个奖杯`,steps:[[20,TW],[50,TB],[90,TP],[140,TO],[190,TX]],value:s=>s.total},
];
const stepGoal=(track,k)=>track.steps[k][0],stepGrade=(track,k)=>k<0?-1:track.steps[k][1];
let trophyProgress=null;
const centuryIndex=year=>Math.floor((year-1)/100);
function trophyStats(){
  if(trophyProgress?.keys!==save.keys||trophyProgress.count>save.keys.length)trophyProgress={
    keys:save.keys,count:0,places:new Map(),roles:new Set(),talents:new Set(),eras:[0,0,0,0,0],
    s:{tiers:[0,0,0,0,0],attr:[0,0,0,0,0,0],famous:0,old:0,now:0,elders:0,century:0,babies:0,gifted:0,genius:0,peak:0,hex:0,centuries:0,silver:0,total:0},
  };
  const {s,places,roles,talents,eras}=trophyProgress;
  for(let i=trophyProgress.count;i<save.keys.length;i++){
    const key=save.keys[i];
    let m;
    {
      try{
        const p=loadPerson(key);
        const attr=p.attributes.map(a=>a.tier),tags=p.tags.map(t=>[t.i,t.tier]);
        m={tier:p.tier,place:p.place,birth:p.birth,era:TROPHY_ERAS.filter(y=>p.birth>=y).length,
          life:p.life,age:p.age,role:p.role,hist:!!p.historical,attr,low:Math.min(...p.attributes.map(a=>a.score)),tags,
          crossedCentury:centuryIndex(p.birth)!==centuryIndex(p.year),
          silver:p.age>=70*12&&tags.some(([,tier])=>tier>=3)};
      }
      catch{m={tier:0,place:'',birth:0,era:2,life:0,age:999,role:'',hist:false,attr:[0,0,0,0,0,0],low:0,tags:[]};}
    }
    s.tiers[m.tier]++;places.set(m.place,(places.get(m.place)??0)+1);eras[m.era]++;roles.add(m.role);
    if(m.hist)s.famous++;if(m.birth<-5000)s.old++;if(m.birth>=1950)s.now++;
    if(m.life>=960)s.elders++;if(m.life>=1200)s.century++;if(m.age<12)s.babies++;
    m.attr.forEach((t,i)=>{if(t>=1)s.attr[i]++;});if(m.attr.some(t=>t>=3))s.peak++;if(m.low>=60)s.hex++;
    if(m.tags.length>=3)s.gifted++;for(const [i,t] of m.tags){talents.add(i);if(t>=3)s.genius++;}
    if(m.crossedCentury)s.centuries++;
    if(m.silver)s.silver++;
  }
  trophyProgress.count=save.keys.length;
  s.places=places.size;s.placeMax=Math.max(0,...places.values());s.eraMin=Math.min(...eras);s.roles=roles.size;s.talents=talents.size;
  return s;
}
function trophyStates(){
  const stats=trophyStats(),state=track=>{
    const value=track.value(stats)||0;
    let reached=track.steps.filter(([n])=>value>=n).length;
    // Earned milestones in the overall trophy ladder survive the removal of a track.
    if(track.id==='total')reached=Math.max(reached,Math.min(track.steps.length,save.trophy.seen.total??0));
    if(track.retired){
      if(!reached)return null;
      track={...track,steps:track.steps.slice(0,reached)};
    }
    const done=reached>=track.steps.length,level=Math.min(reached,track.steps.length-1),target=stepGoal(track,level);
    return {track,value,reached,done,level,target,ratio:done?1:Math.min(1,value/target)};
  };
  const rest=TROPHY_TRACKS.filter(t=>t.id!=='total').map(state).filter(Boolean);
  stats.total=rest.reduce((n,s)=>n+s.reached,0);
  return [...rest,state(TROPHY_TRACKS.find(t=>t.id==='total'))];
}
let cupSeq=0;
const cupIcon=level=>{
  const g=Math.min(Math.max(level,0),TROPHY_GRADES.length-1),rainbow=g===4,id='cupg'+(++cupSeq),[a,b]=TROPHY_GRADES[g],fill=rainbow?`url(#${id})`:a,line=rainbow?'#8a63d2':b;
  // rainbow cups use the UR look: the holo colours slide across, with a sweep of light
  const defs=rainbow?`<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0" spreadMethod="repeat">${['#ff3d7f','#ff9f0a','#f5c400','#18c98f','#2f9bff','#a855f7','#ff3d7f'].map((c,i)=>`<stop offset="${(i/6).toFixed(3)}" stop-color="${c}"/>`).join('')}<animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="-1 0" dur="2.6s" repeatCount="indefinite"/></linearGradient><linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".46" stop-color="#fff" stop-opacity=".72"/><stop offset=".52" stop-color="#fff" stop-opacity=".25"/><stop offset=".66" stop-color="#fff" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" values="-1 0;1.2 0;1.2 0" keyTimes="0;.6;1" dur="2.6s" repeatCount="indefinite"/></linearGradient></defs>`:'';
  const bowl='M9 5h14v7a7 7 0 0 1-14 0z',base='M11.200 23h9.600a1.200 1.200 0 0 1 1.200 1.200v1.200a1.200 1.200 0 0 1-1.200 1.200h-9.600a1.200 1.200 0 0 1-1.200-1.200v-1.200a1.200 1.200 0 0 1 1.200-1.200z';
  const shine=rainbow?`<path d="${bowl}" fill="url(#${id}s)"/><path d="${base}" fill="url(#${id}s)"/>`:'';
  return `<svg class="cup${rainbow?' rainbow':''}" viewBox="0 0 32 32" aria-hidden="true">${defs}<path d="M9 7H5.500c0 4 1.600 6.400 4.600 6.900M23 7h3.500c0 4-1.600 6.400-4.600 6.900" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round"/><path d="${bowl}" fill="${fill}" stroke="${line}" stroke-width="1"/><path d="M14.200 18.500h3.600l.7 4.500h-5z" fill="${line}"/><path d="${base}" fill="${fill}" stroke="${line}" stroke-width="1"/>${shine}<path d="M12 7.500v4.500a4 4 0 0 0 1.600 3.200" fill="none" stroke="#ffffffc0" stroke-width="1.400" stroke-linecap="round"/></svg>`;
};
// ---- banner ----
const trophyBanner=byId('trophyBanner');let bannerQueue=[],bannerBusy=false;var dockCharges=[];
// trophies charge the level bar too: from the banner when the player is home, otherwise from the trophy entry on the way back
function dockToQueue(){flushTrophyExp();}
function nextBanner(){
  if(bannerBusy||!bannerQueue.length||batchOpening||screen==='result'&&resultSource==='batch')return;
  const {track,level}=bannerQueue.shift();bannerBusy=true; // notification timing is independent of experience
  const [name,goal]=trophyText(track,stepGoal(track,level));
  domI18n.html(trophyBanner,`${cupIcon(stepGrade(track,level))}<span class="tb-text"><b>${name}</b><i>${goal}</i></span>`);
  trophyBanner.hidden=false;void trophyBanner.offsetWidth;trophyBanner.classList.add('in');sfx('fav');
  setTimeout(()=>{trophyBanner.classList.remove('in');setTimeout(()=>{trophyBanner.hidden=true;bannerBusy=false;nextBanner();},420);},2600);
}
trophyBanner.addEventListener('click',()=>{if(!opening&&(screen!=='result'||!revealQueue.length))showTrophies();});
function checkTrophies(quiet=false){
  if(!trophyReady)return null;
  const states=trophyStates();let changed=false;
  for(const s of states){
    const seen=save.trophy.seen[s.track.id]??0;
    if(s.reached>seen){
      save.trophy.seen[s.track.id]=s.reached;changed=true;
      if(!quiet){for(let step=seen;step<s.reached;step++){const tier=stepGrade(s.track,step),before=save.level.lv;gainExp(tier);if(save.level.lv>before)trophyUpgradePending=true;dockCharges.push(chargeItem(tier,'dock','奖杯'));}bannerQueue.push({track:s.track,level:s.reached-1});}
    }
  }
  if(changed){storeSave();nextBanner();flushTrophyExp();}
  if(screen==='trophy')renderTrophies(states);
  return states;
}
function trophyBump(field){if(!trophyReady)return;save.trophy.n[field]=tn(field)+1;storeSave();checkTrophies();refreshQuests();}
function trophyDay(){ // called when a pack is opened
  const today=dayKey(),t=save.trophy;if(!t?.n||t.day===today)return;
  const y=new Date();y.setDate(y.getDate()-1);
  t.n.streak=t.day===dayKey(y)?tn('streak')+1:1;t.day=today;
}
function trophyOnPack(packKey,people){ // counted at the tear; banners wait for the last card
  const t=save.trophy;if(!t?.n)return;
  const name=String(packKey).split(':')[0],kind=packKind(packKey),n=t.n,add=k=>{n[k]=(n[k]??0)+1;};
  if(!t.kinds.includes(name))t.kinds.push(name);
  if(packCards(packKey)===10)add('ten');if(kind.shelf==='gold')add('gold');if(kind.shelf==='blue'||kind.shelf==='purple')add('blue');
  if(people.filter(p=>p.tier>=2).length>=2)add('twin');
  if(people.some(p=>p.tier>=2)){add('hot');n.hotMax=Math.max(n.hotMax??0,n.hot);}
  else n.hot=0;
  if(name!=='past'&&name!=='namesake'){
    n.dry=people.every(p=>p.tier<=1)?(n.dry??0)+1:0;
    n.dryMax=Math.max(n.dryMax??0,n.dry);
  }
  const h=new Date().getHours();if(h<5)add('night');else if(h<8)add('dawn');
}
// ---- the trophy screen ----
function renderTrophies(states=trophyStates()){
  const rows=states.slice().sort((a,b)=>a.done-b.done||b.ratio-a.ratio||b.reached-a.reached);
  const got=states.reduce((n,s)=>n+s.reached,0),all=states.reduce((n,s)=>n+s.track.steps.length,0);
  domI18n.html(byId('trophyCount'),`<b>${got}</b> / ${all}`);
  domI18n.html(byId('trophyList'),rows.map((s,i)=>{
    const {track}=s,pips=track.steps.map((_,k)=>`<i class="${k<s.reached?'on':''}"></i>`).join('');
    const [name,goal]=trophyText(track,s.target),custom=I18N[LANG].ui.trophy[track.id]?' custom-goal':'';
    return `<div class="trophy-row${custom}${s.done?' done':''}${s.reached?'':' none'}" style="--i:${Math.min(i,14)}">${cupIcon(stepGrade(track,s.reached-1))}<div class="t-main"><div class="t-head"><b>${name}</b><span class="t-pips">${pips}</span></div><div class="t-goal">${goal}</div>${s.done?'':`<div class="t-bar"><i style="width:${Math.round(s.ratio*100)}%"></i></div>`}</div>${s.done?'':`<span class="t-num">${number(Math.min(s.value,s.target))}/${number(s.target)}</span>`}</div>`;
  }).join(''));
}
function showTrophies(){
  if(navigationLocked()||screen==='trophy')return;
  sfx('nav');show('trophy');renderTrophies(checkTrophies());
}
byId('trophyButton').addEventListener('click',showTrophies);
document.body.dataset.screen??=screen;

// Retain the existing dry-streak achievement.
if(!TROPHY_TRACKS.some(t=>t.id==='dry'))TROPHY_TRACKS.push(  {id:'dry',name:'非酋',goal:n=>`连续 ${n} 包只开出 R`,steps:[[8,TB],[12,TP],[15,TO],[16,TX]],value:s=>tn('dryMax')});
trophyReady=true;
checkTrophies(trophyFirstRun);
if(!save.draws&&!save.keys.length&&pending&&pending.tier>0&&!packKind(save.currentPack).famous){pending=null;save.pending=null;createPending();}

/* ---------- goals & collection: commissions, binder sets, titles, UR pity ---------- */
var questReady=false;
const questStrip=byId('questStrip'),pityStrip=byId('pityStrip');
const setTracker=createSetTracker(loadPerson);
function questMetrics(){
  const n=save.trophy?.n??{};
  return {packs:save.draws,ten:n.ten??0,gold:n.gold??0,blue:n.blue??0,market:n.market??0,
    share:n.shares??0,gift:n.gifts??0,fav:save.favorites.length,cards:save.keys.length};
}
function ensureQuests(){
  const q=save.quests,d=dayStamp(),w=weekStamp();let changed=false,store=false;
  if(q.day!==d||!q.dailyBase){q.day=d;q.dailyBase=questMetrics();q.dailyClaimed=[];q.dailyBonus=false;changed=store=true;}
  if(q.week!==w||!q.weeklyBase){q.week=w;q.weeklyBase=questMetrics();q.weeklyClaimed=[];q.weeklyBonus=false;changed=store=true;}
  if(store)storeSave();
  return changed;
}
const dailyQuests=()=>pickQuests(DAILY_QUESTS,save.quests.day||dayStamp());
const weeklyQuests=()=>pickQuests(WEEKLY_QUESTS,save.quests.week||weekStamp());
function questProgress(def,base){
  const current=questMetrics()[def.metric]??0,start=base?.[def.metric]??0;
  return Math.max(0,Math.min(def.target,current-start));
}
function addUrPity(amount){
  if(!(amount>0)||save.urPity<0)return;
  save.urPity=Math.min(500,(save.urPity||0)+amount);
}
function addTitle(id){
  if(!SET_TITLE_IDS.has(id)||save.titles.owned.includes(id))return false;
  save.titles.owned.push(id);return true;
}
function titleName(id){
  if(id==='weekly')return tr('使命必达');
  if(id==='streak')return tr('七日不辍');
  if(id==='life')return tr('人生如旅');
  if(id.startsWith('region:'))return tr(id.slice(7)+'行者');
  if(id.startsWith('era:'))return tr(id.slice(4)+'守望者');
  return id;
}
function checkTitleUnlocks(){
  if((save.trophy?.n?.streak??0)>=7&&addTitle('streak'))storeSave();
}
function rewardLabel(reward){
  if(!reward)return '';
  const parts=[];
  if(reward.pack)parts.push(`${tr(packKind(reward.pack).name)} ×${reward.pack.split(':')[1]??1}`);
  if(reward.pity)parts.push(`${tr('UR 保底')} +${reward.pity}`);
  if(reward.title)parts.push(titleName(reward.title));
  return parts.join(' · ');
}
function grantReward(reward){
  if(!reward)return;
  if(reward.pity)addUrPity(reward.pity);
  if(reward.pack&&validPackKey(reward.pack)){
    save.packs[reward.pack]=(save.packs[reward.pack]??0)+1;
    if(!save.packs[save.currentPack])save.currentPack=reward.pack;
    try{renderTray();syncCurrentPack();}catch{}
  }
  if(reward.title)addTitle(reward.title);
}
function renderQuestStrip(){
  if(!questReady)return;
  const daily=dailyQuests(),claimed=save.quests.dailyClaimed;
  const done=daily.filter(def=>claimed.includes(def.id)).length;
  const next=daily.find(def=>!claimed.includes(def.id));
  const title=save.titles.equipped?`<span class="qs-title">${safe(titleName(save.titles.equipped))}</span>`:'';
  const goal=next?next.goal(number(next.target)):tr('全部完成');
  domI18n.html(questStrip,`${title}<span class="qs-label">${safe(tr('今日委托'))}</span><span class="qs-goal">${safe(goal)}</span><span class="qs-count">${done}/${daily.length}</span>`);
  const showPity=save.level.lv>=LEVEL_REFERENCE&&save.urPity>=0;
  pityStrip.hidden=!showPity;
  if(showPity)domI18n.html(pityStrip,`<span class="ps-label">${safe(tr('UR 保底'))}</span><span class="ps-track" aria-hidden="true"><i style="width:${Math.min(100,save.urPity/5)}%"></i></span><span class="ps-num">${save.urPity}/500</span>`);
}
function questSection(title,pool,base,claimed,flag,kind){
  const doneCount=pool.filter(def=>claimed.includes(def.id)).length;
  const rows=pool.map(def=>{
    const progress=questProgress(def,base),finished=progress>=def.target,got=claimed.includes(def.id);
    const control=got?`<button type="button" class="q-claim" disabled>${safe(tr('已领取'))}</button>`:
      finished?`<button type="button" class="q-claim" data-quest-claim="${def.id}">${safe(tr('领取'))}</button>`:
        `<span class="q-num">${number(progress)}/${number(def.target)}</span>`;
    return `<div class="quest-row${finished?' done':''}"><div class="q-main"><span class="q-goal">${safe(def.goal(number(def.target)))}</span><span class="q-bar" aria-hidden="true"><i style="width:${Math.round(100*progress/def.target)}%"></i></span></div>${control}</div>`;
  }).join('');
  const all=doneCount>=pool.length;
  const bonusReward=kind==='weekly'?WEEKLY_BONUS:DAILY_BONUS;
  const bonusButton=flag?`<button type="button" disabled>${safe(tr('已领取'))}</button>`:
    all?`<button type="button" data-quest-bonus="${kind}">${safe(tr('领取'))}</button>`:
      `<button type="button" disabled>${doneCount}/${pool.length}</button>`;
  return `<div class="goals-section"><h3>${safe(title)}<small>${doneCount}/${pool.length}</small></h3>${rows}<div class="quest-bonus"><span>${safe(rewardLabel(bonusReward))}</span>${bonusButton}</div></div>`;
}
function titleSection(){
  const owned=save.titles.owned;
  if(!owned.length)return `<div class="goals-section"><h3>${safe(tr('称号'))}</h3><p class="goals-empty">${safe(tr('未获得'))}</p></div>`;
  const rows=owned.map(id=>{
    const equipped=save.titles.equipped===id;
    return `<button type="button" class="title-row" data-title="${safe(id)}" aria-pressed="${equipped}"><span>${safe(titleName(id))}</span><span class="tr-state">${safe(tr(equipped?'使用中':'装备'))}</span></button>`;
  }).join('');
  return `<div class="goals-section"><h3>${safe(tr('称号'))}<small>${owned.length}/${SET_TITLE_IDS.size}</small></h3><div class="title-list">${rows}</div></div>`;
}
function goalsBody(){
  ensureQuests();
  const q=save.quests;
  return questSection(tr('今日委托'),dailyQuests(),q.dailyBase,q.dailyClaimed,q.dailyBonus,'daily')+
    questSection(tr('本周委托'),weeklyQuests(),q.weeklyBase,q.weeklyClaimed,q.weeklyBonus,'weekly')+
    titleSection();
}
function paintGoals(){domI18n.html(byId('dialogBody'),goalsBody());}
function showGoals(){sfx('nav');openDialog('目标与收藏',goalsBody());}
function claimQuest(id){
  const def=QUEST_BY_ID[id];if(!def)return;
  const weekly=id.startsWith('w_'),q=save.quests,claimed=weekly?q.weeklyClaimed:q.dailyClaimed,base=weekly?q.weeklyBase:q.dailyBase;
  if(claimed.includes(id)||questProgress(def,base)<def.target)return;
  claimed.push(id);grantReward(def.reward);
  storeSave();sfx('claim');refreshQuests();paintGoals();
}
function claimQuestBonus(kind){
  const weekly=kind==='weekly',q=save.quests,pool=weekly?weeklyQuests():dailyQuests(),claimed=weekly?q.weeklyClaimed:q.dailyClaimed;
  if((weekly?q.weeklyBonus:q.dailyBonus)||!pool.every(def=>claimed.includes(def.id)))return;
  if(weekly)q.weeklyBonus=true;else q.dailyBonus=true;
  grantReward(weekly?WEEKLY_BONUS:DAILY_BONUS);
  storeSave();sfx('claim');refreshQuests();paintGoals();
}
function toggleTitle(id){
  if(!save.titles.owned.includes(id))return;
  save.titles.equipped=save.titles.equipped===id?null:id;
  storeSave();sfx('tick');refreshQuests();paintGoals();
}
function setValue(def,stats){
  if(def.group==='region')return stats.regions[def.key]??0;
  if(def.group==='era')return stats.eras[def.key]??0;
  return stats.life.stages;
}
function setCard(def,stats){
  const value=setValue(def,stats),claimed=save.sets.claimed[def.id]??0,target=def.milestones[def.milestones.length-1];
  const complete=value>=target;
  const pips=def.milestones.map((_,i)=>`<i class="${i<claimed?'on':''}"></i>`).join('');
  const rows=def.milestones.map((step,i)=>{
    const done=i<claimed,ready=i===claimed&&value>=step;
    const state=done?`<span class="ms-done">✓</span>`:ready?`<button type="button" class="ms-claim" data-set-claim="${def.id}" data-index="${i}">${safe(tr('领取'))}</button>`:'';
    return `<div class="set-ms${i>claimed?' future':''}"><span class="ms-goal">${number(Math.min(value,step))}/${number(step)}</span><span class="ms-reward">${safe(rewardLabel(def.rewards[i]))}</span>${state}</div>`;
  }).join('');
  return `<article class="set-card${complete?' complete':''}"><div class="set-head"><b>${safe(tr(def.name))}</b><span>${number(value)}</span></div><div class="set-pips" aria-hidden="true">${pips}</div>${rows}</article>`;
}
function renderSets(){
  const list=byId('binderSets');
  byId('binderList').hidden=true;list.hidden=false;
  paintBinderTabs();
  byId('binderControls').querySelector('.binder-sort').hidden=true;
  byId('binderSearchBox').hidden=true;byId('tierFilter').hidden=true;byId('binderPager').hidden=true;
  updateBinderCount();
  const stats=setTracker.progress(save.keys);
  const groups=[['region','地区'],['era','时代'],['life','人生轨迹']];
  domI18n.html(list,groups.map(([group,label])=>{
    const sets=SET_DEFS.filter(def=>def.group===group);
    const done=sets.filter(def=>(save.sets.claimed[def.id]??0)>=def.milestones.length).length;
    return `<section class="set-group"><h3 class="set-group-title">${safe(tr(label))}<small>${done}/${sets.length}</small></h3><div class="set-grid">${sets.map(def=>setCard(def,stats)).join('')}</div></section>`;
  }).join(''));
}
function claimSet(id,index){
  const def=SET_BY_ID[id];if(!def)return;
  const claimed=save.sets.claimed[id]??0;
  if(index!==claimed||claimed>=def.milestones.length)return;
  const value=setValue(def,setTracker.progress(save.keys));
  if(value<def.milestones[claimed])return;
  grantReward(def.rewards[index]);
  save.sets.claimed[id]=claimed+1;
  storeSave();sfx('claim');renderSets();refreshQuests();
}
function refreshQuests(){
  if(!questReady)return;
  ensureQuests();checkTitleUnlocks();renderQuestStrip();
  if(screen==='binder'&&binderSets)renderSets();
}
byId('questStrip').addEventListener('click',()=>{if(navigationLocked())return;showGoals();});
byId('pityStrip').addEventListener('click',()=>{if(navigationLocked())return;showOdds();});
byId('binderSets').addEventListener('click',event=>{
  const button=event.target.closest('[data-set-claim]');
  if(!button||button.disabled)return;
  claimSet(button.dataset.setClaim,Number(button.dataset.index));
});
byId('dialogBody').addEventListener('click',event=>{
  const quest=event.target.closest('[data-quest-claim]');
  if(quest){claimQuest(quest.dataset.questClaim);return;}
  const bonus=event.target.closest('[data-quest-bonus]');
  if(bonus){claimQuestBonus(bonus.dataset.questBonus);return;}
  const title=event.target.closest('[data-title]');
  if(title){toggleTitle(title.dataset.title);return;}
});
questReady=true;
refreshQuests();

document.addEventListener('keydown',event=>{if(event.key==='Tab')document.body.classList.add('kbd');});document.addEventListener('pointerdown',()=>document.body.classList.remove('kbd'));

/* Batch lock is intentionally active only for the chest collection sequence. */
{
  const stop=e=>{if(chestBusy&&e.isTrusted){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}};
  for(const type of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','click','dblclick','contextmenu','wheel','keydown','keyup'])
    document.addEventListener(type,stop,{capture:true,passive:false});
}
/* Mobile home buttons: dispatch one click at touch-end, instead of depending on Safari's delayed/suppressed compatibility click. */
{
  const selector='#homeView button:not(#pouch),#soundButton,#sharedDock button';
  let tap=null,lastTap=null;
  const eligible=b=>b instanceof HTMLButtonElement&&!b.disabled&&!b.closest('[hidden]')&&getComputedStyle(b).visibility==='visible';
  document.addEventListener('touchstart',e=>{
    tap=null;if(chestBusy||!Object.prototype.hasOwnProperty.call(tabIds,screen)||dialog.open||!levelDialog.hidden||e.touches.length!==1)return;
    const b=e.target.closest?.(selector);if(!eligible(b))return;
    const t=e.changedTouches[0];if(t)tap={b,id:t.identifier,x:t.clientX,y:t.clientY};
  },{capture:true,passive:true});
  document.addEventListener('touchmove',e=>{
    if(!tap)return;const t=[...e.touches].find(t=>t.identifier===tap.id);
    if(e.touches.length!==1||!t||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>14)tap=null;
  },{capture:true,passive:true});
  document.addEventListener('touchcancel',()=>{tap=null;},{capture:true,passive:true});
  document.addEventListener('touchend',e=>{
    const a=tap;tap=null;if(!a||chestBusy||!Object.prototype.hasOwnProperty.call(tabIds,screen)||dialog.open||!levelDialog.hidden||e.touches.length||!eligible(a.b))return;
    const t=[...e.changedTouches].find(t=>t.identifier===a.id);if(!t||Math.hypot(t.clientX-a.x,t.clientY-a.y)>14)return;
    const r=a.b.getBoundingClientRect();if(t.clientX<r.left-8||t.clientX>r.right+8||t.clientY<r.top-8||t.clientY>r.bottom+8)return;
    if(e.cancelable)e.preventDefault();
    lastTap={b:a.b,at:performance.now()};a.b.click();
  },{capture:true,passive:false});
  document.addEventListener('click',e=>{
    if(e.isTrusted&&lastTap&&performance.now()-lastTap.at<750&&e.target.closest?.(selector)===lastTap.b){lastTap=null;if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}
  },{capture:true});
}
/* Game-only gesture guard: native single-finger taps/scroll remain untouched. */
{
  const stopDefault=e=>{if(e.cancelable)e.preventDefault();};
  for(const event of ['gesturestart','gesturechange','gestureend'])document.addEventListener(event,stopDefault,{capture:true,passive:false});
  for(const event of ['touchstart','touchmove'])document.addEventListener(event,e=>{if(e.touches.length>1)stopDefault(e);},{capture:true,passive:false});
}

/* ---------- the language button and switching ---------- */
const paintLangButton=()=>{domI18n.html(byId('langButton'),LANG_ICON+`<span>${LANGS.find(([c])=>c===LANG)?.[1]??''}</span>`);};
document.addEventListener('langchange',paintLangButton);
const archiveFile=document.createElement('input');
archiveFile.type='file';
archiveFile.accept='.txt,.json,text/plain,application/json';
archiveFile.hidden=true;
document.body.append(archiveFile);

function showArchiveMenu(message=saveStorage.blocked?'无法读取此存档文件。':''){
  openDialog('存档管理',`
    <div class="save-actions">
      <button class="archive-action" type="button" data-archive-action="export">导出存档</button>
      <button class="archive-action" type="button" data-archive-action="import">导入存档</button>
      <button class="archive-action" type="button" data-archive-action="paste">粘贴存档码</button>
    </div>
    <p class="save-message" id="archiveMessage" role="status"></p>
  `);
  archiveMessage(message);
}
function archiveMessage(message){domI18n.text(byId('archiveMessage'),message);}
async function showArchiveExport(){
  openDialog('导出存档',`
    <div class="save-actions">
      <a class="archive-action" id="archiveDownload" download hidden>保存存档文件</a>
      <button class="archive-action" type="button" id="archiveCopy" disabled>复制存档码</button>
    </div>
    <textarea class="gift-input archive-text" id="archiveText" rows="3" readonly spellcheck="false" aria-label="存档码"></textarea>
    <p class="save-message" id="archiveMessage" role="status"></p>
  `,showArchiveMenu);
  const field=byId('archiveText'),link=byId('archiveDownload');
  archiveMessage('正在生成存档码…');
  let text;
  try{text=await encodeArchive(save);}
  catch{
    if(field.isConnected&&dialog.open)archiveMessage('无法导出存档。');
    return;
  }
  if(!field.isConnected||!dialog.open)return;
  field.value=text;
  byId('archiveCopy').disabled=false;
  archiveMessage('');
  const name='100bcards-save-'+new Date().toISOString().slice(0,10)+'.txt';
  if(isNativeApp()){
    link.removeAttribute('download');
    link.hidden=false;
    link.addEventListener('click',async event=>{
      event.preventDefault();
      const ok=await shareTextFileNative(text,name);
      if(!ok&&link.isConnected&&dialog.open)archiveMessage('无法导出存档。');
    });
  }else try{
    const blob=new Blob([text],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob);
    link.href=url;
    link.download=name;
    link.hidden=false;
    const watch=new MutationObserver(()=>{
      if(link.isConnected&&dialog.open)return;
      watch.disconnect();
      setTimeout(()=>URL.revokeObjectURL(url),60_000);
    });
    watch.observe(dialog,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});
    if(typeof File==='function'&&navigator.share&&navigator.canShare){
      const file=new File([blob],name,{type:blob.type});
      link.addEventListener('click',async event=>{
        if(!navigator.canShare({files:[file]}))return;
        event.preventDefault();
        try{await navigator.share({files:[file]});}
        catch(error){if(error?.name!=='AbortError'&&link.isConnected&&dialog.open)archiveMessage('无法导出存档。');}
      });
    }
  }catch{}
  byId('archiveCopy').addEventListener('click',async()=>{
    try{
      if(!navigator.clipboard?.writeText)throw Error();
      await navigator.clipboard.writeText(text);
      if(field.isConnected&&dialog.open)archiveMessage('已复制存档码。');
      return;
    }catch{}
    if(!field.isConnected||!dialog.open)return;
    field.focus();
    field.select();
    field.setSelectionRange(0,text.length);
    let copied=false;
    try{copied=document.execCommand('copy');}catch{}
    archiveMessage(copied?'已复制存档码。':'已选中存档码，请长按复制。');
  });
}
function showArchivePaste(){
  openDialog('粘贴存档码',`
    <textarea class="gift-input archive-text" id="archiveText" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="存档码" placeholder="粘贴存档码"></textarea>
    <div class="save-actions"><button class="claim" type="button" id="archiveRead">导入存档</button></div>
    <p class="save-message" id="archiveMessage" role="status"></p>
  `,showArchiveMenu);
  byId('archiveRead').addEventListener('click',async event=>{
    const field=byId('archiveText'),button=event.currentTarget;
    button.disabled=true;
    try{
      const imported=await readArchive(field.value);
      if(field.isConnected&&dialog.open)confirmArchiveImport(imported);
    }catch{if(field.isConnected&&dialog.open)archiveMessage('无法读取此存档文件。');}
    finally{button.disabled=false;}
  });
}
function readArchiveFile(file){
  if(typeof file.text==='function')return file.text();
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsText(file);
  });
}
async function readArchive(text){
  const backup=await decodeArchive(text);
  if(backup?.format!==ARCHIVE_FORMAT||backup.version!==ARCHIVE_VERSION)throw Error('Unknown save format');
  const {save:raw}=backup;
  const {keys,packs,draws,level}=raw;
  if(!Array.isArray(keys)||!keys.every(validKey)||!packs||typeof packs!=='object'||Array.isArray(packs)||
      !Object.entries(packs).every(([key,count])=>validPackKey(key)&&Number.isSafeInteger(count)&&count>0)||
      !Number.isSafeInteger(draws)||draws<0||!Number.isSafeInteger(level?.lv)||level.lv<1||
      !Number.isInteger(level.charge)||level.charge<0||level.charge>=10)throw Error('Invalid save data');
  return normalizeSave(raw);
}
function confirmArchiveImport(imported){
  openDialog('导入存档',`
    <p>导入会覆盖此设备上的当前存档。</p>
    <div class="save-actions">
      <button class="claim" type="button" id="archiveConfirm">确认导入</button>
      <button class="archive-action" type="button" data-archive-action="cancel">取消</button>
    </div>
    <p class="save-message" id="archiveMessage" role="status"></p>
  `,showArchiveMenu);
  byId('archiveConfirm').addEventListener('click',event=>{
    const button=event.currentTarget;
    button.disabled=true;
    try{saveStorage.write(imported,true);}
    catch{
      archiveMessage('无法保存导入的存档。');
      button.disabled=false;
      return;
    }
    save=imported;
    location.reload();
  });
}
archiveFile.addEventListener('change',async()=>{
  const file=archiveFile.files[0],button=dialog.querySelector('[data-archive-action="import"]');
  archiveFile.value='';
  if(!file||!button)return;
  button.disabled=true;
  archiveMessage('');
  let imported;
  try{imported=await readArchive(await readArchiveFile(file));}
  catch{
    if(dialog.open&&button.isConnected){archiveMessage('无法读取此存档文件。');button.disabled=false;}
    return;
  }
  if(dialog.open&&button.isConnected)confirmArchiveImport(imported);
});
byId('archiveButton').addEventListener('click',()=>{
  if((save.draws<1&&!saveStorage.blocked)||navigationLocked())return;
  sfx('nav');
  showArchiveMenu();
});
dialog.addEventListener('click',event=>{
  const button=event.target.closest('[data-archive-action]');
  switch(button?.dataset.archiveAction){
    case 'cancel':showArchiveMenu();break;
    case 'import':archiveFile.click();break;
    case 'paste':showArchivePaste();break;
    case 'export':showArchiveExport();break;
  }
});

byId('langButton').addEventListener('click',()=>{
  sfx('nav');
  openDialog('语言',`<div class="lang-list">${LANGS.map(([code,name])=>`<button type="button" class="lang-item${code===LANG?' on':''}" data-lang="${code}" lang="${code}">${name}</button>`).join('')}</div>`);
});
byId('dialogBody').addEventListener('click',async event=>{
  const b=event.target.closest('[data-lang]');if(!b||b.disabled)return;
  const menu=b.closest('.lang-list');
  b.disabled=true;b.setAttribute('aria-busy','true');
  menu.parentElement.querySelector('.lang-error')?.remove();
  try{
    if(await setLang(b.dataset.lang)){
      sfx('tick');if(menu.isConnected)dialog.close();
    }
  }catch(error){
    console.warn('Language pack could not be loaded.',error);
    if(menu.isConnected){
      const message=document.createElement('p');
      message.className='lang-error';message.setAttribute('role','alert');
      domI18n.text(message,tr('语言包加载失败，请重试。'));menu.after(message);
    }
  }finally{b.disabled=false;b.removeAttribute('aria-busy');}
});
document.addEventListener('langchange',()=>{ // pictures with words in them are painted again
  packThumbs.clear();miniCache.clear();packLabels.clear();
  if(miniPack.gl)for(const pair of miniPack.tex.values())for(const t of pair)miniPack.gl.deleteTexture(t);
  miniPack.tex.clear();if(typeof chestResetTex==='function')chestResetTex();
  if(swap3d.layers)for(const layer of swap3d.layers)layer.key=null;
  try{paintPackTextures();wakePack();}catch{}
  for(const item of miniPack.items)item.drawnAt=0;kickMini();
  renderTray();renderLevel();refreshQuests();
  if(screen==='market')renderMarket();
  if(screen==='trophy')renderTrophies();
  if(screen==='binder')renderBinder();
  if(screen==='result'&&viewed){
    if(resultSource==='batch'&&batchOpening)presentBatchCard(viewed);
    else renderPerson(viewed,resultSource);
  }
});
// the title keeps clear of the language button in long-word languages
function fitTitle(){
  const h=byId('gameTitle');h.style.fontSize='';
  const room=document.documentElement.clientWidth-32,r=document.createRange();r.selectNodeContents(h);
  let size=parseFloat(getComputedStyle(h).fontSize);
  for(let n=0;n<30&&r.getBoundingClientRect().width>room&&size>18;n++){size-=1;h.style.fontSize=size+'px';}
}
document.addEventListener('langchange',()=>requestAnimationFrame(fitTitle));
addEventListener('resize',fitTitle);
// dock labels shrink to stay inside their buttons, so long words never touch the screen edges
function fitDock(){
  const entries=[...document.querySelectorAll('.home-entries .entry:not([hidden])')];
  entries.forEach(e=>e.style.fontSize='');
  if(!entries.length)return;
  let size=parseFloat(getComputedStyle(entries[0]).fontSize);
  const over=()=>entries.some(e=>e.scrollWidth>e.clientWidth+1);
  for(let n=0;n<14&&over()&&size>9;n++){size-=.5;entries.forEach(e=>e.style.fontSize=size+'px');}
}
document.addEventListener('langchange',()=>requestAnimationFrame(fitDock));
addEventListener('resize',fitDock);

updateSharedDock(screen);
try{await setLang(detectLang(),false);}
catch(error){
  console.warn('Initial language could not be loaded; using Chinese.',error);
  await setLang('zh',false);
}
paintLangButton();
fitTitle();
fitDock();
window.requestIdleCallback?.(prepareCardBackArt);

/* Android hardware back: close the topmost window first, then walk the game home. */
addEventListener('native-back',()=>{
  if(!levelDialog.hidden){closeLevelDialog();return;}
  if(dialog.open){
    const event=new Event('cancel',{cancelable:true});
    dialog.dispatchEvent(event);
    if(!event.defaultPrevented)dialog.close();
    return;
  }
  if(navigationLocked())return;
  if(screen==='home'){window.__100bNative?.exitApp?.();return;}
  sfx('nav');
  if(screen==='result'&&resultSource==='binder')showBinder();
  else prepareNext();
});

})();
