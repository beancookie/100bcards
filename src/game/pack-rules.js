export function createPackRules(RARITIES, weighted) {
// Every card now comes from the recorded historical rows, which start at R,
// so the old N weight is folded into R. No pack rolls tier 0 any more.
const BASE_CARD_WEIGHTS=[0,1500,100,10,1];
// Name packs used to be two thirds N; with no N that mass joins R.
const NAME_PACK_WEIGHTS=[0,1722,100,10,1];
const PACK_KINDS={
  base:{name:'基础包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null},
  africa:{name:'非洲包',groups:[0,6,10],weights:BASE_CARD_WEIGHTS,lon:20},
  asia:{name:'亚洲包',groups:[1,2,3,4,8],weights:BASE_CARD_WEIGHTS,lon:95},
  europe:{name:'欧洲包',groups:[5],weights:BASE_CARD_WEIGHTS,lon:15},
  americas:{name:'美洲包',groups:[7],weights:BASE_CARD_WEIGHTS,lon:-75},
  oceania:{name:'大洋洲包',groups:[9],weights:BASE_CARD_WEIGHTS,lon:145},
  rare:{name:'稀有包',groups:null,weights:[0,500,100,10,1],lon:null},
  gold:{name:'黄金包',groups:null,weights:[0,0,0,1,0],lon:null},
  past:{name:'前世回忆包',groups:null,weights:NAME_PACK_WEIGHTS,lon:null},
  namesake:{name:'同名之缘包',groups:null,weights:NAME_PACK_WEIGHTS,lon:null},
};
// Country and era packs: a filter on who can be inside, and a rare twin for each country.
PACK_KINDS.cn={name:'中国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:105,sky:'asia',filter:{profiles:["chinaEarly", "chinaImperial", "chinaModern"],places:null,countries:["CN", "TW", "HK", "MO"]},shelf:'normal'};
PACK_KINDS.cnRare={name:'稀有中国包',groups:null,weights:[0,500,100,10,1],lon:105,sky:'rare',filter:{profiles:["chinaEarly", "chinaImperial", "chinaModern"],places:null,countries:["CN", "TW", "HK", "MO"]},shelf:'blue'};
PACK_KINDS.jp={name:'日本包',groups:null,weights:BASE_CARD_WEIGHTS,lon:138,sky:'asia',filter:{profiles:["japan"],places:null,countries:["JP"]},shelf:'normal'};
PACK_KINDS.jpRare={name:'稀有日本包',groups:null,weights:[0,500,100,10,1],lon:138,sky:'rare',filter:{profiles:["japan"],places:null,countries:["JP"]},shelf:'blue'};
PACK_KINDS.kr={name:'韩国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:127,sky:'asia',filter:{profiles:["korea"],places:null,countries:["KR"]},shelf:'normal'};
PACK_KINDS.krRare={name:'稀有韩国包',groups:null,weights:[0,500,100,10,1],lon:127,sky:'rare',filter:{profiles:["korea"],places:null,countries:["KR"]},shelf:'blue'};
PACK_KINDS.in={name:'印度包',groups:null,weights:BASE_CARD_WEIGHTS,lon:78,sky:'asia',filter:{profiles:["india", "tamil"],places:null,countries:["IN"]},shelf:'normal'};
PACK_KINDS.inRare={name:'稀有印度包',groups:null,weights:[0,500,100,10,1],lon:78,sky:'rare',filter:{profiles:["india", "tamil"],places:null,countries:["IN"]},shelf:'blue'};
PACK_KINDS.pk={name:'巴基斯坦包',groups:null,weights:BASE_CARD_WEIGHTS,lon:70,sky:'asia',filter:{profiles:["southasiaMuslim"],places:null,countries:["PK"]},shelf:'normal'};
PACK_KINDS.pkRare={name:'稀有巴基斯坦包',groups:null,weights:[0,500,100,10,1],lon:70,sky:'rare',filter:{profiles:["southasiaMuslim"],places:null,countries:["PK"]},shelf:'blue'};
PACK_KINDS.vn={name:'越南包',groups:null,weights:BASE_CARD_WEIGHTS,lon:106,sky:'oceania',filter:{profiles:["vietnam"],places:null,countries:["VN"]},shelf:'normal'};
PACK_KINDS.vnRare={name:'稀有越南包',groups:null,weights:[0,500,100,10,1],lon:106,sky:'rare',filter:{profiles:["vietnam"],places:null,countries:["VN"]},shelf:'blue'};
PACK_KINDS.th={name:'泰国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:101,sky:'oceania',filter:{profiles:["thai"],places:null,countries:["TH"]},shelf:'normal'};
PACK_KINDS.thRare={name:'稀有泰国包',groups:null,weights:[0,500,100,10,1],lon:101,sky:'rare',filter:{profiles:["thai"],places:null,countries:["TH"]},shelf:'blue'};
PACK_KINDS.ph={name:'菲律宾包',groups:null,weights:BASE_CARD_WEIGHTS,lon:122,sky:'oceania',filter:{profiles:["filipino"],places:null,countries:["PH"]},shelf:'normal'};
PACK_KINDS.phRare={name:'稀有菲律宾包',groups:null,weights:[0,500,100,10,1],lon:122,sky:'rare',filter:{profiles:["filipino"],places:null,countries:["PH"]},shelf:'blue'};
PACK_KINDS.id={name:'印尼包',groups:null,weights:BASE_CARD_WEIGHTS,lon:113,sky:'oceania',filter:{profiles:["indoModern", "southeast"],places:["马来群岛"],countries:["ID"]},shelf:'normal'};
PACK_KINDS.idRare={name:'稀有印尼包',groups:null,weights:[0,500,100,10,1],lon:113,sky:'rare',filter:{profiles:["indoModern", "southeast"],places:["马来群岛"],countries:["ID"]},shelf:'blue'};
PACK_KINDS.tr={name:'土耳其包',groups:null,weights:BASE_CARD_WEIGHTS,lon:35,sky:'africa',filter:{profiles:["turkish"],places:null,countries:["TR"]},shelf:'normal'};
PACK_KINDS.trRare={name:'稀有土耳其包',groups:null,weights:[0,500,100,10,1],lon:35,sky:'rare',filter:{profiles:["turkish"],places:null,countries:["TR"]},shelf:'blue'};
PACK_KINDS.ir={name:'伊朗包',groups:null,weights:BASE_CARD_WEIGHTS,lon:53,sky:'africa',filter:{profiles:["iran", "persian"],places:null,countries:["IR"]},shelf:'normal'};
PACK_KINDS.irRare={name:'稀有伊朗包',groups:null,weights:[0,500,100,10,1],lon:53,sky:'rare',filter:{profiles:["iran", "persian"],places:null,countries:["IR"]},shelf:'blue'};
PACK_KINDS.ar={name:'阿拉伯包',groups:null,weights:BASE_CARD_WEIGHTS,lon:45,sky:'africa',filter:{profiles:["west"],places:["阿拉伯半岛", "两河流域", "黎凡特", "马格里布"],countries:["SA", "IQ", "SY", "LB", "PS", "JO", "DZ", "TN", "MA", "LY"]},shelf:'normal'};
PACK_KINDS.arRare={name:'稀有阿拉伯包',groups:null,weights:[0,500,100,10,1],lon:45,sky:'rare',filter:{profiles:["west"],places:["阿拉伯半岛", "两河流域", "黎凡特", "马格里布"],countries:["SA", "IQ", "SY", "LB", "PS", "JO", "DZ", "TN", "MA", "LY"]},shelf:'blue'};
PACK_KINDS.eg={name:'埃及包',groups:null,weights:BASE_CARD_WEIGHTS,lon:31,sky:'africa',filter:{profiles:["egypt", "nileLate", "west"],places:["尼罗河流域"],countries:["EG"]},shelf:'normal'};
PACK_KINDS.egRare={name:'稀有埃及包',groups:null,weights:[0,500,100,10,1],lon:31,sky:'rare',filter:{profiles:["egypt", "nileLate", "west"],places:["尼罗河流域"],countries:["EG"]},shelf:'blue'};
PACK_KINDS.ng={name:'尼日利亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:8,sky:'africa',filter:{profiles:["africa"],places:["尼日尔河流域", "几内亚湾沿岸"],countries:["NG"]},shelf:'normal'};
PACK_KINDS.ngRare={name:'稀有尼日利亚包',groups:null,weights:[0,500,100,10,1],lon:8,sky:'rare',filter:{profiles:["africa"],places:["尼日尔河流域", "几内亚湾沿岸"],countries:["NG"]},shelf:'blue'};
PACK_KINDS.et={name:'埃塞俄比亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:39,sky:'africa',filter:{profiles:["eastafrica"],places:["东非高原"],countries:["ET"]},shelf:'normal'};
PACK_KINDS.etRare={name:'稀有埃塞俄比亚包',groups:null,weights:[0,500,100,10,1],lon:39,sky:'rare',filter:{profiles:["eastafrica"],places:["东非高原"],countries:["ET"]},shelf:'blue'};
PACK_KINDS.ke={name:'肯尼亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:37,sky:'africa',filter:{profiles:["eastafrica", "swahili"],places:["东非大湖区", "东非沿岸"],countries:["KE"]},shelf:'normal'};
PACK_KINDS.keRare={name:'稀有肯尼亚包',groups:null,weights:[0,500,100,10,1],lon:37,sky:'rare',filter:{profiles:["eastafrica", "swahili"],places:["东非大湖区", "东非沿岸"],countries:["KE"]},shelf:'blue'};
PACK_KINDS.gb={name:'英国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-2,sky:'europe',filter:{profiles:["british"],places:null,countries:["GB"]},shelf:'normal'};
PACK_KINDS.gbRare={name:'稀有英国包',groups:null,weights:[0,500,100,10,1],lon:-2,sky:'rare',filter:{profiles:["british"],places:null,countries:["GB"]},shelf:'blue'};
PACK_KINDS.fr={name:'法国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:2,sky:'europe',filter:{profiles:["french"],places:null,countries:["FR"]},shelf:'normal'};
PACK_KINDS.frRare={name:'稀有法国包',groups:null,weights:[0,500,100,10,1],lon:2,sky:'rare',filter:{profiles:["french"],places:null,countries:["FR"]},shelf:'blue'};
PACK_KINDS.de={name:'德国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:10,sky:'europe',filter:{profiles:["europe"],places:["莱茵河流域", "中欧平原", "多瑙河流域"],countries:["DE"]},shelf:'normal'};
PACK_KINDS.deRare={name:'稀有德国包',groups:null,weights:[0,500,100,10,1],lon:10,sky:'rare',filter:{profiles:["europe"],places:["莱茵河流域", "中欧平原", "多瑙河流域"],countries:["DE"]},shelf:'blue'};
PACK_KINDS.it={name:'意大利包',groups:null,weights:BASE_CARD_WEIGHTS,lon:12,sky:'europe',filter:{profiles:["italian", "mediterranean"],places:["意大利半岛"],countries:["IT"]},shelf:'normal'};
PACK_KINDS.itRare={name:'稀有意大利包',groups:null,weights:[0,500,100,10,1],lon:12,sky:'rare',filter:{profiles:["italian", "mediterranean"],places:["意大利半岛"],countries:["IT"]},shelf:'blue'};
PACK_KINDS.es={name:'西班牙包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-4,sky:'europe',filter:{profiles:["iberian"],places:null,countries:["ES"]},shelf:'normal'};
PACK_KINDS.esRare={name:'稀有西班牙包',groups:null,weights:[0,500,100,10,1],lon:-4,sky:'rare',filter:{profiles:["iberian"],places:null,countries:["ES"]},shelf:'blue'};
PACK_KINDS.gr={name:'希腊包',groups:null,weights:BASE_CARD_WEIGHTS,lon:22,sky:'europe',filter:{profiles:["mediterranean"],places:["地中海北岸", "巴尔干半岛"],countries:["GR"]},shelf:'normal'};
PACK_KINDS.grRare={name:'稀有希腊包',groups:null,weights:[0,500,100,10,1],lon:22,sky:'rare',filter:{profiles:["mediterranean"],places:["地中海北岸", "巴尔干半岛"],countries:["GR"]},shelf:'blue'};
PACK_KINDS.ru={name:'俄罗斯包',groups:null,weights:BASE_CARD_WEIGHTS,lon:60,sky:'europe',filter:{profiles:["russian"],places:null,countries:["RU"]},shelf:'normal'};
PACK_KINDS.ruRare={name:'稀有俄罗斯包',groups:null,weights:[0,500,100,10,1],lon:60,sky:'rare',filter:{profiles:["russian"],places:null,countries:["RU"]},shelf:'blue'};
PACK_KINDS.us={name:'美国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-98,sky:'americas',filter:{profiles:["north"],places:["北美东岸", "北美内陆", "北美西岸"],countries:["US"]},shelf:'normal'};
PACK_KINDS.usRare={name:'稀有美国包',groups:null,weights:[0,500,100,10,1],lon:-98,sky:'rare',filter:{profiles:["north"],places:["北美东岸", "北美内陆", "北美西岸"],countries:["US"]},shelf:'blue'};
PACK_KINDS.mx={name:'墨西哥包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-102,sky:'americas',filter:{profiles:["spanish", "americaEarly"],places:["墨西哥高原", "中美洲", "加勒比海沿岸"],countries:["MX"]},shelf:'normal'};
PACK_KINDS.mxRare={name:'稀有墨西哥包',groups:null,weights:[0,500,100,10,1],lon:-102,sky:'rare',filter:{profiles:["spanish", "americaEarly"],places:["墨西哥高原", "中美洲", "加勒比海沿岸"],countries:["MX"]},shelf:'blue'};
PACK_KINDS.br={name:'巴西包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-50,sky:'americas',filter:{profiles:["brazil"],places:null,countries:["BR"]},shelf:'normal'};
PACK_KINDS.brRare={name:'稀有巴西包',groups:null,weights:[0,500,100,10,1],lon:-50,sky:'rare',filter:{profiles:["brazil"],places:null,countries:["BR"]},shelf:'blue'};
PACK_KINDS.pe={name:'秘鲁包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-75,sky:'americas',filter:{profiles:["andes", "spanish"],places:["安第斯山地"],countries:["PE"]},shelf:'normal'};
PACK_KINDS.peRare={name:'稀有秘鲁包',groups:null,weights:[0,500,100,10,1],lon:-75,sky:'rare',filter:{profiles:["andes", "spanish"],places:["安第斯山地"],countries:["PE"]},shelf:'blue'};
PACK_KINDS.au={name:'澳大利亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:135,sky:'oceania',filter:{profiles:["north", "ocean"],places:["澳洲东岸", "波利尼西亚群岛", "南太平洋沿岸"],countries:["AU"]},shelf:'normal'};
PACK_KINDS.auRare={name:'稀有澳大利亚包',groups:null,weights:[0,500,100,10,1],lon:135,sky:'rare',filter:{profiles:["north", "ocean"],places:["澳洲东岸", "波利尼西亚群岛", "南太平洋沿岸"],countries:["AU"]},shelf:'blue'};
PACK_KINDS.ancient={name:'远古包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'africa',filter:{from:null,to:-1000},shelf:'normal'};
PACK_KINDS.antiquity={name:'古代包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'asia',filter:{from:-1000,to:500},shelf:'normal'};
PACK_KINDS.medieval={name:'中世纪包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'europe',filter:{from:500,to:1500},shelf:'normal'};
PACK_KINDS.earlymodern={name:'近代包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'americas',filter:{from:1500,to:1900},shelf:'normal'};
PACK_KINDS.modern={name:'现代包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'oceania',filter:{from:1900,to:null},shelf:'normal'};
PACK_KINDS.superRare={name:'超稀有包',groups:null,weights:[0,0,100,10,1],lon:null,sky:'rare',shelf:'purple'};
PACK_KINDS.mega={name:'超大稀有包',groups:null,weights:[0,500,100,10,1],lon:null,sky:'rare',shelf:'purple'};
// Themed packs: a filter on the person as they are on the card (age, sex, an attribute, a trade).
{const themed=(key,name,filter)=>{PACK_KINDS[key]={name,groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'base',filter,shelf:'normal'};},attr=i=>p=>p.attributes[i].score>=85;
  themed('kid','儿童包',{age:[36,143]});themed('youth','青年包',{age:[216,419]});themed('elder','老人包',{age:[780,1500]});
  themed('women','女性包',{female:true});themed('men','男性包',{female:false});
  themed('genius','天才包',{test:attr(1)});themed('beauty','美人包',{test:attr(4)});themed('lucky','幸运包',{test:attr(5)});themed('strong','强壮包',{test:attr(0)});themed('happy','幸福包',{test:attr(2)});
  themed('warrior','战士包',{age:[192,1500],test:p=>/兵|武士|战士|骑士|卫士|弓手|军/.test(p.role)});}
// country packs: India and the US include their earlier codes, the Arab pack its whole region
{const extra={in:['INS','IND'],ar:['YE','OM'],us:['USN']}; // a country pack only holds its own country (older names of it included)
  for(const [k,codes] of Object.entries(extra))for(const key of [k,k+'Rare'])PACK_KINDS[key].filter.countries.push(...codes);}
for(const k of ['africa','asia','europe','americas','oceania'])PACK_KINDS[k].shelf='normal';
PACK_KINDS.rare.shelf='blue';PACK_KINDS.gold.shelf='gold';PACK_KINDS.past.shelf='purple';PACK_KINDS.namesake.shelf='purple';
const FAMOUS_PACK_ODDS={regularTiers:[1,2,3],urChance:.01};
for(const [key,name,region] of [
  ['goldFamous','黄金名人包',null],
  ['europeFamous','欧洲名人包','europe'],
  ['asiaFamous','亚洲名人包','asia'],
  ['americasFamous','美洲名人包','americas'],
  ['famous','名人包',null],
]){
  const gold=key==='goldFamous';
  PACK_KINDS[key]={name,region,groups:region?PACK_KINDS[region].groups:null,
    shelf:gold?'gold':'purple',famous:gold?{regularTiers:[3],urChance:.05}:FAMOUS_PACK_ODDS};
}
const packKind=key=>PACK_KINDS[String(key).split(':')[0]]??PACK_KINDS.base;
const packCards=key=>Number(String(key).split(':')[1])||1;
function packTiers(key){
  const kind=packKind(key);
  return kind.famous?[...kind.famous.regularTiers,4].map(tier=>RARITIES[tier].key):
    kind.weights.flatMap((weight,tier)=>weight?[RARITIES[tier].key]:[]);
}
function rollCardTier(weights=BASE_CARD_WEIGHTS,rng=Math.random){
  return weighted(weights.map((weight,tier)=>[weight,tier]),rng);
}

return {BASE_CARD_WEIGHTS,NAME_PACK_WEIGHTS,PACK_KINDS,FAMOUS_PACK_ODDS,packKind,packCards,packTiers,rollCardTier};
}

export function createFamousDraw(HISTORICAL_TIERS, retiredHistoricalIds, birthGroup, snapshot) {
function famousPackPool(tiers,groups){
  const people=new Map();
  for(const tier of tiers)for(const [,{identity,start,span}] of HISTORICAL_TIERS[tier]){
    if(retiredHistoricalIds.has(identity.id)||groups&&!groups.includes(birthGroup(identity)))continue;
    if(!people.has(identity.id))people.set(identity.id,{identity,ages:[],months:0});
    const entry=people.get(identity.id);
    entry.ages.push({start,span});entry.months+=span;
  }
  return [...people.values()];
}
const FAMOUS_PACK_POOLS=new Map();
function drawFamousPack(kind,rng=Math.random){
  if(!FAMOUS_PACK_POOLS.has(kind)){
    FAMOUS_PACK_POOLS.set(kind,{
      ur:famousPackPool([4],kind.groups),
      regular:famousPackPool(kind.famous.regularTiers,kind.groups),
    });
  }
  const {ur,regular}=FAMOUS_PACK_POOLS.get(kind);
  const pool=rng()<kind.famous.urChance?ur:regular;
  // Choose a person first, then an age from that person's eligible age ranges.
  const {identity,ages,months}=pool[Math.floor(rng()*pool.length)];
  let offset=Math.floor(rng()*months);
  const stage=ages.find(({span})=>{
    if(offset<span)return true;
    offset-=span;return false;
  });
  return snapshot(identity,stage.start+offset);
}

return drawFamousPack;
}
