import {CAPITAL,buildingMaterials,district,civicPlans,startBuilding,type State} from './game'
import {civiliansAt} from './manpower'
import {localEconomy,newTown,manageTown,townBuildings} from './townCity'
import {buildQueue,queueBuilding,capitalPlots,townPlots,levelAt,plotLayout,upgradeCosts,emptyDevelopment} from './development'

// Construction uses the local population after enlistment. Preview the exact
// loss, including any crews that will stop working and the current tax policy.
export function production(s:State,id:string,population=civiliansAt(s,id)){
 if(id===CAPITAL)return district({...s,civilians:population}).production
 const v=s.realm.villages[id]
 return localEconomy({...v,city:{...(v.city??newTown()),population}},s.tax.index).production
}
export function enlistmentImpact(s:State,id:string,count:number){
 const population=civiliansAt(s,id)
 if(count<=0||count>population)return ''
 const current=production(s,id),after=production(s,id,population-count)
 return after<current?'Construction '+current+' → '+after+' / turn':''
}
export function settlement(s:State,id:string){
 const home=id===CAPITAL,v=s.realm.villages[id]
 const c=home?s.city:v?.city??newTown()
 const population=civiliansAt(s,id)
 const plans=home?civicPlans:townBuildings,plots=home?capitalPlots:townPlots
 return {home,plans,plots,c,population,workers:Math.floor(population/(home?90:60)),layout:plotLayout(c,plots)}
}

export function develop(s:State,id:string,i:number,action:'build'|'upgrade'|'assign'|'release',plot?:number){
 const v=s.realm.villages[id]
 if(s.battle||s.campaign.result||id!==CAPITAL&&(!v?.level||v.status!=='Claimed'))return s
 const {home,plans,c,workers,layout,plots}=settlement(s,id)
 if(!Number.isInteger(i)||!plans[i])return s
 if(action==='build')return home?startBuilding(s,i,plot):manageTown(s,id,'active',i,plot)
 const level=levelAt(c,plans,i)
 if(!level)return s
 const n=structuredClone(s),city=settlement(n,id).c
 const dev=city.development??=emptyDevelopment()
 const lot=dev.lots[i]??={plot:plots[layout.indexOf(i)],level}
 if(action==='upgrade'){
   const cost=upgradeCosts[level-1]
   if(!cost||buildQueue(city).includes(i))return s
   if(lot.work===undefined){
     if(n.realm.gold<cost.gold||n.stock.materials<cost.materials)return s
     n.realm.gold-=cost.gold;n.stock.materials-=cost.materials
     lot.work=0
   }
   queueBuilding(city,i)
 }else{
   dev.staff=dev.staff.slice(0,workers)
   if(action==='release'){
     const pos=dev.staff.lastIndexOf(i)
     if(pos<0)return s
     dev.staff.splice(pos,1)
   }else{
     if(dev.staff.length>=workers||dev.staff.filter(k=>k===i).length>=level)return s
     dev.staff.push(i)
   }
 }
 return n
}

export function changeConstruction(s:State,id:string,i:number,action:'first'|'cancel'){
 const v=s.realm.villages[id]
 if(s.battle||s.incoming?.length||s.campaign.result||id!==CAPITAL&&(!v?.level||v.status!=='Claimed'))return s
 const n=structuredClone(s),{home,c,plans}=settlement(n,id)
 const queue=buildQueue(c),position=queue.indexOf(i)
 if(position<0||action==='first'&&position===0)return s
 queue.splice(position,1)
 const dev=c.development??=emptyDevelopment()
 if(action==='first')queue.unshift(i)
 else{
   const level=levelAt(c,plans,i)
   if(level){
     const cost=upgradeCosts[level-1]
     if(!cost||dev.lots[i]?.work===undefined)return s
     n.realm.gold+=cost.gold
     n.stock.materials+=cost.materials
     delete dev.lots[i].work
   }else{
     if(home&&n.city.funded.includes(i)){
       n.stock.materials+=buildingMaterials[i]
       n.city.funded=n.city.funded.filter(j=>j!==i)
     }
     c.progress[i]=0
     delete dev.lots[i]
   }
 }
 c.active=queue.shift()??-1
 dev.queue=queue
 return n
}
