export function createGameAudio(enabled) {
/* ---------- sound ---------- */
let AC=null,master,verbIn,noiseBuf,tearNodes=null;
const iosAudio=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let audioRebuildAfterReturn=false;
function resetAudioContext(){
  const previous=AC;
  if(tearNodes){try{tearNodes.src.stop();}catch{}tearNodes=null;}
  AC=null;master=null;verbIn=null;noiseBuf=null;
  voiceEnds.length=0;
  if(previous&&previous.state!=='closed'){try{previous.close().catch(()=>{});}catch{}}
}
function resumeAudioContext(){
  if(!enabled()||!AC||document.hidden||AC.state==='closed'||AC.state==='running')return;
  try{AC.resume().catch(()=>{});}catch{}
}
function audio(){
  if(!enabled()||document.hidden)return null;
  if(AC?.state==='closed')resetAudioContext();
  try{
    if(!AC){
      const A=window.AudioContext||window.webkitAudioContext;
      if(!A)return null;
      AC=new A();
      const comp=AC.createDynamicsCompressor();
      comp.threshold.value=-16;comp.knee.value=12;comp.ratio.value=3.5;comp.attack.value=.004;comp.release.value=.2;
      master=AC.createGain();master.gain.value=.85;master.connect(comp);comp.connect(AC.destination);
      const len=Math.floor(AC.sampleRate*2.6),ir=AC.createBuffer(2,len,AC.sampleRate);
      for(let c=0;c<2;c++){
        const d=ir.getChannelData(c);
        for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)*(i<400?i/400:1);
      }
      verbIn=AC.createConvolver();verbIn.buffer=ir;
      const wet=AC.createGain();wet.gain.value=.42;verbIn.connect(wet);wet.connect(master);
      const n=AC.sampleRate*2;noiseBuf=AC.createBuffer(1,n,AC.sampleRate);
      const nd=noiseBuf.getChannelData(0);for(let i=0;i<n;i++)nd[i]=Math.random()*2-1;
    }
    resumeAudioContext();
    return AC;
  }catch{return null;}
}
function route(node,wet){
  node.connect(master);
  if(wet>0){const send=AC.createGain();send.gain.value=wet;node.connect(send);send.connect(verbIn);}
}
function shape(gain,t,attack,decay,volume){
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+attack);
  gain.gain.exponentialRampToValueAtTime(.0001,t+attack+decay);
}
// Phones choke when hundreds of voices sound at once (UR ceremonies used to start ~670), so bells keep to a budget:
// partials above hearing or too quiet to notice are skipped, and when many voices are already ringing only the fundamental plays.
const voiceEnds=[];
function voicesAt(t){while(voiceEnds.length&&voiceEnds[0]<t)voiceEnds.shift();return voiceEnds.length;}
function addVoice(end){let i=voiceEnds.length;while(i&&voiceEnds[i-1]>end)i--;voiceEnds.splice(i,0,end);}
function bell(freq,t,decay,volume,wet=.55){
  const busy=voicesAt(t);
  if(busy>=110&&volume<.06)return;
  for(const [ratio,level] of busy>=60?[[1,1]]:[[1,1],[2.76,.26],[5.4,.1]]){
    if(freq*ratio>15000||volume*level<.003)continue;
    addVoice(t+decay+.1);
    const osc=AC.createOscillator(),gain=AC.createGain();
    osc.type='sine';osc.frequency.value=freq*ratio;
    shape(gain,t,.004,decay/Math.sqrt(ratio),volume*level);
    osc.connect(gain);route(gain,wet);osc.start(t);osc.stop(t+decay+.1);trackSoundEnd(osc,t+decay+.1);
  }
}
function pad(freqs,t,duration,volume){
  const filter=AC.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1500;
  const gain=AC.createGain();
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+duration*.3);gain.gain.linearRampToValueAtTime(0,t+duration);
  filter.connect(gain);route(gain,.7);
  for(const f of freqs)for(const cents of [-7,7]){
    const osc=AC.createOscillator();osc.type='triangle';osc.frequency.value=f;osc.detune.value=cents;
    osc.connect(filter);osc.start(t);osc.stop(t+duration+.05);trackSoundEnd(osc,t+duration+.05);
  }
}
function hiss(t,duration,volume,{type='bandpass',f0=2000,f1=f0,q=1,attack=.008,wet=.12}={}){
  const src=AC.createBufferSource(),filter=AC.createBiquadFilter(),gain=AC.createGain();
  src.buffer=noiseBuf;filter.type=type;filter.Q.value=q;
  filter.frequency.setValueAtTime(f0,t);filter.frequency.exponentialRampToValueAtTime(f1,t+duration);
  shape(gain,t,attack,Math.max(.01,duration-attack),volume);
  src.connect(filter);filter.connect(gain);route(gain,wet);
  const offset=Math.random()*1.2;
  src.start(t,offset,duration+.1);trackSoundEnd(src,t+Math.min(duration+.1,noiseBuf.duration-offset));
}
function thump(t,f0,f1,duration,volume){
  const osc=AC.createOscillator(),gain=AC.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(f0,t);osc.frequency.exponentialRampToValueAtTime(f1,t+duration);
  shape(gain,t,.006,duration,volume);osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+duration+.1);trackSoundEnd(osc,t+duration+.1);
}
function tone(type,f0,f1,t,duration,volume,wet=.2,attack=.01){
  const osc=AC.createOscillator(),gain=AC.createGain(),filter=AC.createBiquadFilter();
  osc.type=type;osc.frequency.setValueAtTime(f0,t);osc.frequency.exponentialRampToValueAtTime(f1,t+duration);
  filter.type='lowpass';filter.frequency.setValueAtTime(Math.max(f0,f1)*3,t);
  shape(gain,t,attack,Math.max(.02,duration-attack),volume);osc.connect(filter);filter.connect(gain);route(gain,wet);osc.start(t);osc.stop(t+duration+.1);trackSoundEnd(osc,t+duration+.1);
}
const NOTE={D2:73.42,A2:110,D3:146.83,A3:220,D4:293.66,E4:329.63,Fs4:369.99,A4:440,Cs5:554.37,D5:587.33,E5:659.25,Fs5:739.99,A5:880,Cs6:1108.73,D6:1174.66,E6:1318.51,Fs6:1479.98,A6:1760,D7:2349.32};
let trackedSound=null;
function trackSoundEnd(source,end){
  const cue=trackedSound;
  if(!cue)return;
  cue.sources.push(source);
  if(end<=cue.end)return;
  cue.end=end;cue.context=AC;
  cue.finished=new Promise(resolve=>source.addEventListener('ended',resolve,{once:true}));
}
function sfx(kind,tier=0,cue=null){
  const previous=trackedSound;trackedSound=cue;
  try{playSoundEffect(kind,tier);}
  catch(e){console.warn('Sound effect interrupted',e);}
  finally{trackedSound=previous;}
}
function playSoundEffect(kind,tier=0){
  if(!audio())return;
  try{
    const t=AC.currentTime+.015,arp=(notes,step,volume,decay)=>notes.forEach((n,i)=>bell(NOTE[n],t+i*step,decay,volume*(1-i*.04)));
    if(kind==='tick'){bell(1568,t,.07,.05,.2);hiss(t,.03,.03,{type:'highpass',f0:5000});}
    else if(kind==='fav'){bell(NOTE.D6,t,.3,.07);bell(NOTE.A6,t+.09,.45,.07);}
    else if(kind==='claim'){ // a pack lands in your hands: a soft thud, a paper swish, three bright rising bells
      thump(t,170,70,.22,.42);hiss(t,.2,.09,{f0:900,f1:5200,q:.8});
      bell(NOTE.A5,t+.05,.28,.11);bell(NOTE.D6,t+.14,.34,.11);bell(NOTE.Fs6,t+.23,.7,.12);bell(NOTE.A6,t+.25,.9,.06);
    }
    else if(kind==='cell'){const step=[0,2,4,7,9,12,14,16,19,21][tier%10];bell(880*Math.pow(2,step/12),t,.22,.032);bell(1760*Math.pow(2,step/12),t,.12,.01);}
    else if(kind==='levelParty'){ // the level-up window: a little triumphant tune over two chords, with sparkles
      thump(t,140,50,.4,.4);thump(t+.98,150,46,.6,.5);
      pad([NOTE.D4,NOTE.A4,NOTE.Fs5],t,1,.045);pad([NOTE.A3,NOTE.E4,NOTE.Cs5],t+.5,.5,.04);pad([NOTE.D4,NOTE.A4,NOTE.D5,NOTE.Fs5],t+.98,1.8,.055);
      [['A5',0,.22],['A5',.13,.22],['D6',.26,.5],['Fs6',.52,.24],['E6',.65,.24],['Fs6',.78,.3],['A6',.98,1.5],['D7',1.1,1.6]].forEach(([n,at,len],i)=>bell(NOTE[n],t+at,len,i>=6?.1:.085));
      hiss(t+.7,.4,.05,{type:'highpass',f0:2500,f1:9000,attack:.25});
      for(let i=0;i<12;i++)bell(NOTE[['A6','D7','Fs6','E6'][i%4]]*(i%3?1:2),t+1.05+i*.06+Math.random()*.03,.5,.02);
    }
    else if(kind==='levelUp'){ // a bright rising fanfare: a thump, a swell, and bells climbing an octave and a half
      thump(t,150,48,.5,.5);hiss(t,.5,.05,{type:'highpass',f0:1800,f1:9000,attack:.3});
      pad([NOTE.D4,NOTE.A4,NOTE.D5,NOTE.Fs5],t,1.5,.05);
      ['D5','Fs5','A5','D6','Fs6','A6','D7'].forEach((n,i)=>bell(NOTE[n],t+i*.07,i===6?1.3:.45,.085-i*.004));
      bell(NOTE.D6,t+.62,1.4,.07);bell(NOTE.A6,t+.62,1.4,.06);
    }
    else if(kind==='unfav')bell(NOTE.A5,t,.16,.04,.3);
    else if(kind==='sheet'){hiss(t,.14,.05,{type:'lowpass',f0:900,f1:300});bell(NOTE.A5,t,.22,.03);}
    else if(kind==='nav')hiss(t,.13,.04,{f0:700,f1:1700,q:.7});
    else if(kind==='tear'){
      hiss(t,.72,.2,{f0:1100,f1:3600,q:1.1,attack:.05});
      for(let i=0;i<24;i++)hiss(t+Math.pow(i/24,.85)*.7,.035,.1+Math.random()*.12,{f0:2500+Math.random()*4000,q:3});
      thump(t,160,90,.12,.08);
    }else if(kind==='burst'){
      thump(t,120,36,.55,.5);
      hiss(t,.5,.2,{type:'highpass',f0:400,f1:7000,attack:.03,wet:.4});
      hiss(t,.26,.18,{type:'lowpass',f0:3000,f1:200});
      for(let i=0;i<4+tier*3;i++)bell(2200+Math.random()*3200,t+.04+Math.random()*.4,.4,.018);
    }else if(kind==='flip'){
      hiss(t,.22,.08,{f0:500,f1:2200,q:.8,attack:.07});hiss(t+.34,.22,.06,{f0:2400,f1:600,q:.8,attack:.04});
    }else if(kind==='pop'){
      hiss(t,.09,.14,{type:'lowpass',f0:5200,f1:700});thump(t,220,90,.09,.14);
    }else if(kind==='rise'){
      hiss(t,.6,.1,{f0:500,f1:5200,q:1.2,attack:.4,wet:.3});
      ['D5','Fs5','A5','D6'].forEach((n,i)=>bell(NOTE[n],t+i*.11,.5,.045));
    }else if(kind==='charge'){
      tone('sawtooth',82,660,t,.72,.11,.3,.5);tone('sine',164,1320,t,.72,.07,.4,.55);
      hiss(t,.72,.14,{type:'highpass',f0:900,f1:8000,attack:.6,wet:.4});
      for(let i=0;i<9;i++)bell(700+i*190,t+.08+i*.07,.2,.02+.004*i);
    }else if(kind==='impact'){
      thump(t,150,30,tier>=4?1.4:1,tier>=4?.75:.6);
      hiss(t,.4,.28,{type:'lowpass',f0:7000,f1:160,wet:.5});hiss(t,.7,.1,{type:'highpass',f0:3000,f1:9000,attack:.02,wet:.7});
      for(const n of ['D3','A3','D4'])bell(NOTE[n],t,1.6,.07,.7);
    }else if(kind==='bloop'){
      const f=[392,466,523,587,698][Math.floor(Math.random()*5)]*(1+tier*.05);
      tone('sine',f,f*1.9,t,.16,.055,.4,.01);
    }else if(kind==='swell'){
      hiss(t,1.4,.07+tier*.01,{type:'bandpass',f0:280,f1:1900,q:.6,attack:1,wet:.7});
      pad([NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4],t,1.8,.028);
    }else if(kind==='urIntro'){
      hiss(t,.42,.22,{type:'highpass',f0:1500,f1:9000,attack:.38,wet:.5});
      tone('sine',110,440,t,.4,.06,.4,.3);
      thump(t+.36,120,40,1.4,.32);
      hiss(t+.36,1.2,.1,{type:'bandpass',f0:400,f1:2200,q:.6,attack:.5,wet:.7});
      pad([NOTE.D2,NOTE.A2,NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4,NOTE.A4],t+.36,2.4,.05);
      for(const n of ['D5','Fs5','A5','D6','Fs6'])bell(NOTE[n],t+.36,2.4,.05,.9);
      const run=['D5','E5','Fs5','A5','Cs6','D6','E6','Fs6','A6','D7'];
      run.forEach((n,i)=>bell(NOTE[n],t+.62+i*.052,.5,.04));
      run.slice().reverse().forEach((n,i)=>bell(NOTE[n],t+1.24+i*.052,.5,.035));
      hiss(t+1.5,.6,.16,{type:'highpass',f0:1200,f1:9500,attack:.52,wet:.5});
    }else if(kind==='roll'){ // timpani roll that swells into a hit
      for(let i=0;i<22;i++){const k=i/21;thump(t+Math.pow(k,.8)*1.5,95+k*30,48,.16,.07+k*.2);}
      hiss(t,1.6,.08,{type:'bandpass',f0:300,f1:1600,q:.7,attack:1.4,wet:.4});
      tone('sine',55,110,t,1.6,.05,.3,1.2);
    }else if(kind==='urBuild'){ // waves rolling in, each one higher and closer than the last
      const waves=[0,.75,1.35,1.8],runs=[['D4','Fs4','A4','D5'],['Fs4','A4','D5','Fs5','A5'],['A4','D5','Fs5','A5','D6','Fs6'],['D5','Fs5','A5','D6','Fs6','A6','D7']];
      waves.forEach((w,k)=>{
        hiss(t+w,.9,.1+k*.05,{type:'bandpass',f0:300,f1:2600+k*1200,q:.6,attack:.5,wet:.7});
        thump(t+w+.45,90+k*10,40,.9,.35+k*.18);
        pad([NOTE.D2*(k>1?1:2),NOTE.A2,NOTE.D3,NOTE.Fs4].slice(0,2+k),t+w,1.4,.03+k*.012);
        runs[k].forEach((n,i)=>bell(NOTE[n],t+w+.05+i*(.07-k*.01),.9,.05+k*.008,.8));
      });
      hiss(t,2,.12,{type:'highpass',f0:800,f1:9000,attack:1.8,wet:.6});
      tone('sine',73.4,146.8,t,2,.07,.4,1.7);
    }else if(kind==='urDrop'){ // the crest: the whole chord at once, a waterfall of bells, then waves of runs under the reveal
      thump(t,90,30,1.8,1.5);thump(t+.02,60,28,1.6,.9);
      hiss(t,2.4,.26,{type:'lowpass',f0:9000,f1:300,wet:.7});hiss(t,1.8,.1,{type:'highpass',f0:5000,f1:9500,attack:.02,wet:.8});
      pad([NOTE.D2,NOTE.A2,NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4,NOTE.A4,NOTE.Cs5,NOTE.E5],t,6,.07);
      for(const n of ['D5','Fs5','A5','D6','Fs6','A6'])bell(NOTE[n],t,3.2,.06,.9);
      const fall=['D7','A6','Fs6','E6','D6','Cs6','A5','Fs5','E5','D5'];
      fall.forEach((n,i)=>bell(NOTE[n],t+.15+i*.06,1.2,.045,.9));
      const up=['D5','E5','Fs5','A5','Cs6','D6','E6','Fs6','A6','D7'];
      for(let wave=0;wave<4;wave++){const at=t+.9+wave*.95;
        hiss(at,.95,.07+wave*.015,{type:'bandpass',f0:400,f1:3600,q:.6,attack:.45,wet:.7});
        up.forEach((n,i)=>bell(NOTE[n],at+i*.045,.7,.034+wave*.004,.85));
        up.slice().reverse().forEach((n,i)=>bell(NOTE[n],at+.5+i*.04,.6,.026,.85));
        thump(at+.42,100,42,.7,.35);
      }
      pad([NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4,NOTE.A4],t+2,3.6,.04);
    }else if(kind==='urShimmer'){ // the holographic skin breaking up
      for(let i=0;i<40;i++)bell(3000+Math.random()*5000,t+Math.random()*1.3,.25,.012,.9);
      hiss(t,1.3,.08,{type:'highpass',f0:4000,f1:9000,attack:.3,wet:.7});
    }else if(kind==='urLand'){
      thump(t,110,36,1.2,1);hiss(t,1.6,.14,{type:'highpass',f0:6000,f1:9500,attack:.01,wet:.8});
      for(const n of ['D5','Fs5','A5','D6','A6'])bell(NOTE[n],t,2.6,.045,.9);
      pad([NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4,NOTE.A4,NOTE.Cs5],t,3.2,.045);
    }else if(kind==='reveal'){
      if(tier===0){bell(NOTE.A5,t,.32,.05,.25);hiss(t,.05,.03,{type:'highpass',f0:4000});}
      else if(tier===1){arp(['D5','Fs5','A5','D6'],.085,.08,1.1);}
      else if(tier===2){
        thump(t,110,45,.5,.3);pad([NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4],t,2.6,.04);arp(['D5','Fs5','A5','D6','Fs6','A6'],.07,.085,1.5);
        for(const n of ['D6','Fs6'])bell(NOTE[n],t+.5,1.8,.04,.8);
      }else{
        const grand=tier===4;
        pad(grand?[NOTE.D2,NOTE.D3,NOTE.A3,NOTE.D4,NOTE.E4,NOTE.Fs4,NOTE.A4,NOTE.Cs5]:[NOTE.D3,NOTE.A3,NOTE.D4,NOTE.Fs4,NOTE.A4],t,grand?5.2:3.6,.045);
        arp(grand?['D5','E5','Fs5','A5','Cs6','D6','Fs6','A6','D7']:['D5','Fs5','A5','Cs6','E6','A6'],grand?.058:.068,.08,1.7);
        const chordAt=t+(grand?.6:.48);
        for(const n of ['D6','Fs6','A6'])bell(NOTE[n],chordAt,2.4,.055,.85);
        if(grand)for(const n of ['E6','A6','D7'])bell(NOTE[n],chordAt+.55,2.6,.045,.9);
        hiss(t+.1,grand?3:1.8,.035,{type:'highpass',f0:6000,f1:9000,attack:.4,wet:.6});
        const high=['A5','Cs6','D6','E6','Fs6','A6','D7'];
        for(let i=0;i<(grand?26:9);i++)bell(NOTE[high[Math.floor(Math.random()*high.length)]]*(Math.random()<.3?2:1),t+.8+Math.random()*(grand?3.4:1.8),.7,.022,.9);
      }
    }
  }catch{}
}
function tearStart(){
  if(!audio()||tearNodes)return;
  try{
    const src=AC.createBufferSource(),filter=AC.createBiquadFilter(),gain=AC.createGain();
    src.buffer=noiseBuf;src.loop=true;filter.type='bandpass';filter.frequency.value=1800;filter.Q.value=1.2;gain.gain.value=0;
    src.connect(filter);filter.connect(gain);gain.connect(master);src.start();
    tearNodes={src,filter,gain};
  }catch{}
}
function tearDrive(speed,p){
  if(!tearNodes)return;
  try{
    const t=AC.currentTime,{gain,filter}=tearNodes;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(Math.min(.32,speed*7),t,.015);
    gain.gain.setTargetAtTime(0,t+.07,.05);
    filter.frequency.setTargetAtTime(1500+p*2600,t,.03);
    if(speed>.004&&Math.random()<.55)hiss(t,.03,.07+Math.random()*.08,{f0:2800+Math.random()*3600,q:3});
  }catch{}
}
function tearStop(){
  if(!tearNodes)return;
  const {src,gain}=tearNodes;tearNodes=null;
  try{gain.gain.cancelScheduledValues(AC.currentTime);gain.gain.setTargetAtTime(0,AC.currentTime,.04);src.stop(AC.currentTime+.3);}catch{}
}

/* Recover Web Audio after a tab/app switch, phone lock, or audio interruption. */
function onAudioForeground(){
  if(!document.hidden&&enabled())resumeAudioContext();
}
function onAudioGesture(event){
  if(!event.isTrusted||!enabled()||document.hidden)return;
  if(audioRebuildAfterReturn){
    audioRebuildAfterReturn=false;
    if(AC)resetAudioContext();
  }
  audio();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(iosAudio&&AC)audioRebuildAfterReturn=true;
    tearStop();
  }else onAudioForeground();
});
window.addEventListener('pagehide',()=>{if(iosAudio&&AC)audioRebuildAfterReturn=true;});
window.addEventListener('pageshow',onAudioForeground);
window.addEventListener('focus',onAudioForeground);
// Capture before the game's sound handlers. Touch-end is important for iOS user activation.
for(const event of ['pointerdown','touchend','keydown']){
  document.addEventListener(event,onAudioGesture,{capture:true,passive:true});
}


return {audio,sfx,tearStart,tearDrive,tearStop,mute(){if(AC)AC.suspend().catch(()=>{});}};
}
