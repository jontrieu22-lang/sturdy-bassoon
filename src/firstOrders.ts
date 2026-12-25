import {armyRoutes} from './movement'
import {speed} from './realm'
import {expansionTargets} from './frontierVillages'
import {CAPITAL,distance,groundRoutes,rivalLand,tileById,type State} from './game'
import {claimPrice,claimReason,siteDefenders} from './resourceSites'
import {researchBlocked} from './research'
import {assemble,quote,singleUnit} from './assembly'
import {squadSize} from './roster'
import {capacityAt,trainingCost} from './mobilization'

// The opening order is a regular, refundable reinforcement. An army that
// leaves early gets a separate company at home, just like any other batch.
export function openingRecruit(s:State){
 const army=s.realm.armies[0]
 if(s.turn!==1||!army||army.tile!==CAPITAL||army.count+squadSize>40||
    s.battle||s.campaign.result||s.incoming?.length||s.mobilization.queue.some(b=>b.site===CAPITAL))return
 const price=quote(s,singleUnit('line'))
 const {points,fast}=capacityAt(s,CAPITAL)
 if(price.error||points<trainingCost('line',fast))return
 return {...price,company:army.id}
}
export function trainOpeningRecruit(s:State){
 const offer=openingRecruit(s)
 return offer?assemble(s,singleUnit('line'),CAPITAL,offer.company):s
}

// The tutorial observes the same world as the player. Choosing a different
// building, discovery or neutral site counts, even through the full menus.
export type Order =
 | {step:'pioneer'|'claim',mine:string}
 | {step:'economy'|'build'|'research'|'end'}
 | {step:'command',approach?:Approach}

export type Approach={tile:string,village:string,name:string,company:number}

// Only suggest a charted village when the army can reach a staging tile
// and still has the action point to engage. The player decides whether to fight.
export function villageApproach(s:State):Approach|undefined{
 const army=s.realm.armies[0]
 if(!army)return
 const routes=armyRoutes(s,army.id)
 const budget=speed(s,army)-army.spent
 for(const village of expansionTargets(s).found){
   const target=tileById(village.id,s)!
   if(distance(tileById(army.tile,s)!,target)<=1)continue
   let alternate:Approach|undefined
   for(const [tile,{cost}] of routes){
     if(cost>=budget||s.realm.villages[tile]||s.scout.tile===tile||distance(tileById(tile,s)!,target)!==1)continue
     const approach={tile,village:village.id,name:village.name,company:army.id}
     // Prefer open ground. Marching onto a charted site doesn't claim it.
     if(!s.campaign.sites[tile]&&!s.resourceSites[tile])return approach
     alternate??=approach
   }
   if(alternate)return alternate
 }
}

export function firstOrder(s:State,economySeen=false):Order{
 const canStudy=!s.research.completed.length&&s.research.offers.some(id=>!researchBlocked(s,id))
 if(s.turn>1){
   if(s.turn===2&&!economySeen)return {step:'economy'}
   if(s.turn===2&&canStudy)return {step:'research'}
   return {step:'command',approach:villageApproach(s)}
 }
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
 if(!economySeen)return {step:'economy'}
 if(s.city.active<0&&!s.city.progress.some(Boolean))return {step:'build'}
 if(canStudy)return {step:'research'}
 return {step:'end'}
}

// This preference is separate from the campaign. Practice worlds never write it.
const preference='steel-and-alloy-first-orders'
export function resumeGuide(s:State,practice:boolean,hasSave:boolean){
 if(practice)return true
 try{
   const saved=localStorage.getItem(preference)
   return saved===String(s.seed)||saved===s.seed+':economy'||saved===s.seed+':frontier'||(!hasSave&&saved===null)
 }catch{return !hasSave}
}
export function reviewedEconomy(s:State,practice:boolean){
 try{return !practice&&localStorage.getItem(preference)===s.seed+':economy'}catch{return false}
}
export function onFrontier(s:State,practice:boolean){
 try{return !practice&&localStorage.getItem(preference)===s.seed+':frontier'}catch{return false}
}
export function rememberGuide(s:State,enabled:boolean,economySeen=false,frontier=false){
 const suffix=frontier?':frontier':economySeen?':economy':''
 try{localStorage.setItem(preference,enabled?s.seed+suffix:'off')}catch{/* Session-only play */}
}
