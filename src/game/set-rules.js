// Binder sets: regions, eras and a life-trajectory set. A tracker keeps the
// aggregate counts so a binder of thousands of cards is only scanned as it grows.
import { COLLECTION_ERA_STARTS } from './collection.js';

export const ERA_NAMES=['远古','古代','中世纪','近代','现代'];
export const TRAJECTORY_STAGES=[
  {id:'baby',name:'幼年',from:0,to:36},
  {id:'child',name:'少年',from:36,to:180},
  {id:'youth',name:'青年',from:180,to:420},
  {id:'adult',name:'中年',from:420,to:720},
  {id:'elder',name:'老年',from:720,to:Infinity},
];

export function lifeStage(ageMonths){
  for(let i=0;i<TRAJECTORY_STAGES.length;i++)if(ageMonths<TRAJECTORY_STAGES[i].to)return i;
  return TRAJECTORY_STAGES.length-1;
}

export function createSetDefinitions(regions){
  const sets=[];
  for(const region of regions)sets.push({
    id:'region:'+region,group:'region',name:region,key:region,
    milestones:[10,30,60],
    rewards:[{pity:20},{pack:'rare:3'},{title:'region:'+region}],
  });
  ERA_NAMES.forEach((name,index)=>sets.push({
    id:'era:'+index,group:'era',name,key:index,
    milestones:[15,50,120],
    rewards:[{pity:30},{pack:'rare:5'},{title:'era:'+name}],
  }));
  sets.push({
    id:'life',group:'life',name:'人生轨迹',key:'life',
    milestones:[2,3,5],
    rewards:[{pity:20},{pack:'gold:5'},{title:'life'}],
  });
  return sets;
}

const popcount=mask=>{let n=0;while(mask){mask&=mask-1;n++;}return n;};

// Accepts the live collection array. It is incremental while the same array grows,
// and rebuilds when a different save array arrives.
export function createSetTracker(personFor){
  let keysRef=null,counted=0;
  const regionPeople=new Map();
  const eraPeople=COLLECTION_ERA_STARTS.map(()=>new Set());
  const personStages=new Map();

  function reset(){
    regionPeople.clear();
    for(const set of eraPeople)set.clear();
    personStages.clear();
    counted=0;
  }
  function add(key){
    let person;
    try{person=personFor(key);}catch{return;}
    if(!person)return;
    const id=Number(key.split(':')[0]);
    if(!Number.isSafeInteger(id))return;
    if(person.region){
      if(!regionPeople.has(person.region))regionPeople.set(person.region,new Set());
      regionPeople.get(person.region).add(id);
    }
    const era=COLLECTION_ERA_STARTS.filter(year=>person.birth>=year).length;
    if(eraPeople[era])eraPeople[era].add(id);
    const stage=lifeStage(person.age);
    personStages.set(id,(personStages.get(id)??0)|(1<<stage));
  }

  return {
    progress(keys){
      if(keys!==keysRef||keys.length<counted){reset();keysRef=keys;}
      for(let i=counted;i<keys.length;i++)add(keys[i]);
      counted=keys.length;
      const regions={};
      for(const [region,people] of regionPeople)regions[region]=people.size;
      let stages=0,bestId=null;
      for(const [id,mask] of personStages){const n=popcount(mask);if(n>stages){stages=n;bestId=id;}}
      return {regions,eras:eraPeople.map(people=>people.size),life:{stages,id:bestId}};
    },
  };
}
