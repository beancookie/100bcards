// Keep storage separate from game rules so loading never silently replaces a broken save.
import { encodeSave, decodeSave } from './save-codec.js';

export function createSaveStorage(key, normalize, fresh) {
  const backupKey=key+'-backup', damagedKey=key+'-damaged';
  let lastGood=null, blocked=false, recovered=false, heal=false;
  const decode=text=>{
    const raw=decodeSave(text);
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.keys))throw Error('Invalid save');
    return normalize(raw);
  };
  return {
    load(){
      let primary;
      try{primary=localStorage.getItem(key);}
      catch{blocked=true;return fresh();}
      if(primary!==null){
        try{const restored=decode(primary);lastGood=primary;return restored;}catch{}
      }
      let backup=null;
      try{backup=localStorage.getItem(backupKey);}catch{}
      if(backup!==null){
        let restored=null;
        try{restored=decode(backup);}catch{}
        if(restored!==null){
          // Preserve the damaged original before allowing recovered progress to be saved.
          if(primary!==null){try{localStorage.setItem(damagedKey,primary);}catch{}}
          lastGood=backup;
          recovered=true;
          heal=true;
          return restored;
        }
      }
      if(primary===null)return fresh();
      blocked=true;
      return fresh();
    },
    write(save, replace=false){
      if(blocked&&!replace)throw Error('Original save could not be recovered');
      const text=encodeSave(save);
      // Routine saves repeat the same state (sound toggle, counters); skip them.
      // After a recovery, rewrite even an unchanged save so the primary heals.
      if(!replace&&!heal&&text===lastGood)return;
      try{
        localStorage.setItem(key,text);
      }catch(error){
        // A large collection can exhaust the quota. Reclaim the quarantined copy
        // first, then the older backup, so the current progress still lands.
        let written=false;
        for(const staleKey of [damagedKey,backupKey]){
          try{localStorage.removeItem(staleKey);localStorage.setItem(key,text);written=true;break;}catch{}
        }
        if(!written)throw error;
      }
      if(lastGood!==null){try{localStorage.setItem(backupKey,lastGood);}catch{}}
      lastGood=text;
      blocked=false;
      heal=false;
      // The primary is verified now; the quarantined copy only wastes quota.
      try{localStorage.removeItem(damagedKey);}catch{}
    },
    get blocked(){return blocked;},
    get recovered(){return recovered;},
  };
}
