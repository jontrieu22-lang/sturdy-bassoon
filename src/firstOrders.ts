import {armyRoutes} from './movement'
import {speed} from './realm'
import {expansionTargets} from './frontierVillages'
import {distance,groundRoutes,rivalLand,tileById,type State} from './game'
import {claimPrice,claimReason,siteDefenders} from './resourceSites'
import {researchBlocked} from './research'

// The tutorial observes the same world as the player. Choosing a different
// building, discovery or neutral site counts, even through the full menus.
export type Order =
 | {step:'pioneer'|'claim',mine:string}
 | {step:'build'|'research'|'end'}
 | {step:'command',approach?:Approach}

export type Approach={tile:string,village:string,name:string,company:number}

// Only suggest a charted village when the army can reach a staging tile
// and still has the action point to engage. The player decides whether to fight.
function villageApproach(s:State):Approach|undefined{
 const army=s.realm.armies[0]
 if(!army)return
 const routes=armyRoutes(s,army.id)
 const budget=speed(s,army)-army.spent
 for(const village of expansionTargets(s).found){
   const target=tileById(village.id,s)!
   if(distance(tileById(army.tile,s)!,target)<=1)continue
   for(const [tile,{cost}] of routes){
     if(cost>=budget||s.campaign.sites[tile]||s.realm.villages[tile]||s.resourceSites[tile]||s.scout.tile===tile)continue
     if(distance(tileById(tile,s)!,target)===1)return {tile,village:village.id,name:village.name,company:army.id}
   }
 }
}

export function firstOrder(s:State):Order{
 if(s.turn>1)return {step:'command',approach:villageApproach(s)}
 if(!s.claims.some(id=>s.resourceSites[id])&&s.realm.gold>=claimPrice){
   const routes=groundRoutes(s)
   let nearest:string|undefined,cost=Infinity
   for(const id of s.explored){
     if(s.resourceSites[id]!=='materials'||s.realm.frontier[id]||siteDefenders(s,id))continue
     if(!claimReason(s,id))return {step:'claim',mine:id}
     const moves=routes.get(id)?.length
     if(moves&&moves<cost&&!rivalLand(s,tileById(id,s)!)){nearest=id;cost=moves}
   }
   if(nearest)return {step:'pioneer',mine:nearest}
 }
 if(s.city.active<0&&!s.city.progress.some(Boolean))return {step:'build'}
 if(!s.research.completed.length&&s.research.offers.some(id=>!researchBlocked(s,id)))return {step:'research'}
 return {step:'end'}
}

// This preference is separate from the campaign. Practice worlds never write it.
const preference='steel-and-alloy-first-orders'
export function resumeGuide(s:State,practice:boolean,hasSave:boolean){
 if(practice)return true
 try{
   const saved=localStorage.getItem(preference)
   return saved===String(s.seed)||(!hasSave&&saved===null)
 }catch{return !hasSave}
}
export function rememberGuide(s:State,enabled:boolean){
 try{localStorage.setItem(preference,enabled?String(s.seed):'off')}catch{/* Session-only play */}
}
