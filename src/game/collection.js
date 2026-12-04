export const COLLECTION_ERA_STARTS=[-1000,500,1500,1900];
const searchable=text=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();

export function createCollectionIndex(personFor, namesFor) {
  const records=new Map();
  let cached=null;
  function stats(key){
    if(!records.has(key)){
      const person=personFor(key);
      records.set(key,{tier:person.tier,region:person.region,
        era:COLLECTION_ERA_STARTS.filter(year=>person.birth>=year).length,
        values:[...person.attributes.map(stat=>stat.score),person.life??-1]});
    }
    return records.get(key);
  }
  return {
    stats,
    invalidate(key){records.delete(key);cached=null;},
    query(keys,favorites,{query='',region='',era='',tier=null,sort=-1,favoritesOnly=false,language='zh'}){
      query=searchable(query);
      const signature=JSON.stringify([query,region,era,tier,sort,favoritesOnly,language,favoritesOnly?favorites:null]);
      if(cached?.keys===keys&&cached.count===keys.length&&cached.signature===signature)return cached.result;
      const favored=favoritesOnly?new Set(favorites):null;
      const terms=query.split(/\s+/).filter(Boolean);
      const result=keys.filter(key=>{
        if(favored&&!favored.has(key))return false;
        const record=stats(key);
        if(tier!==null&&record.tier!==tier||region&&record.region!==region||era!==''&&record.era!==Number(era))return false;
        if(terms.length){
          if(record.language!==language){record.names=searchable(namesFor(personFor(key)).filter(Boolean).join(' '));record.language=language;}
          if(!terms.every(term=>record.names.includes(term)))return false;
        }
        return true;
      }).reverse();
      if(sort>=0)result.sort((a,b)=>stats(b).values[sort]-stats(a).values[sort]);
      cached={keys,count:keys.length,signature,result};
      return result;
    },
  };
}
