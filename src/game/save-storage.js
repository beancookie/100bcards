// Keep storage separate from game rules so loading never silently replaces a broken save.
export function createSaveStorage(key, normalize, fresh) {
  const backupKey=key+'-backup', damagedKey=key+'-damaged';
  let lastGood=null, blocked=false, recovered=false;
  const decode=text=>{
    const raw=JSON.parse(text);
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.keys))throw Error('Invalid save');
    return normalize(raw);
  };
  return {
    load(){
      let primary;
      try{
        primary=localStorage.getItem(key);
        if(primary!==null){
          try{const restored=decode(primary);lastGood=primary;return restored;}catch{}
        }
        const backup=localStorage.getItem(backupKey);
        if(backup!==null){
          const restored=decode(backup);
          // Preserve the damaged original before allowing recovered progress to be saved.
          if(primary!==null)localStorage.setItem(damagedKey,primary);
          lastGood=backup;
          recovered=true;
          return restored;
        }
        if(primary===null)return fresh();
      }catch{}
      blocked=true;
      return fresh();
    },
    write(save, replace=false){
      if(blocked&&!replace)throw Error('Original save could not be recovered');
      const text=JSON.stringify(save);
      if(lastGood!==null)localStorage.setItem(backupKey,lastGood);
      localStorage.setItem(key,text);
      lastGood=text;
      blocked=false;
    },
    get blocked(){return blocked;},
    get recovered(){return recovered;},
  };
}
