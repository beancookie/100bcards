export const LEVEL_CELLS=10,LEVEL_CHARGE=[1,2,4,8,16],LEVEL_REFERENCE=100;

export function createLevelWeights(baseWeights) {
const LEVEL_FULL=baseWeights.slice();
// The old N mass is folded into R: a new player starts R-heavy, not N-heavy.
const LEVEL_START=[0,50000,400,20,1];
function originalLevelWeights(lv){
  const k=.045,t=(1-Math.exp(-k*(lv-1)))/(1-Math.exp(-k*(LEVEL_REFERENCE-1)));
  return LEVEL_START.map((a,i)=>a**(1-t)*LEVEL_FULL[i]**t);
}
function weightShares(weights){
  const total=weights.reduce((sum,w)=>sum+w,0);
  return weights.map(w=>w/total);
}
const LEVEL_REFERENCE_SHARES=weightShares(LEVEL_FULL);
const LEVEL_NEXT_SHARES=weightShares(originalLevelWeights(LEVEL_REFERENCE+1));
// Keep the original first step past 100, then taper toward each target.
const HIGH_LEVEL_CURVES=[.10,.01,.001].map((target,i)=>{
  const tier=i+2,start=LEVEL_REFERENCE_SHARES[tier],gap=target-start;
  const rate=Math.log1p(-(LEVEL_NEXT_SHARES[tier]-start)/gap);
  return {start,gap,rate};
});
function levelWeights(lv){
  const weights=originalLevelWeights(lv),extra=lv-LEVEL_REFERENCE;
  if(extra<=0)return weights;
  const high=HIGH_LEVEL_CURVES.map(({start,gap,rate})=>start-gap*Math.expm1(rate*extra));
  // No N any more: R takes everything the high tiers do not.
  return [0,Math.max(0,1-high.reduce((sum,p)=>sum+p,0)),...high];
}

return levelWeights;
}
