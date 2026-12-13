import {CAPITAL,civicPlans,startBuilding,type State} from './game'
import {newTown,manageTown,townBuildings} from './townCity'
import {capitalPlots,townPlots,levelAt,plotLayout,upgradeCosts,emptyDevelopment} from './development'

export function settlement(s:State,id:string){
 const home=id===CAPITAL,v=s.realm.villages[id]
 const c=home?s.city:v?.city??newTown()
 const population=home?s.civilians:v?.city?.population??60
 const plans=home?civicPlans:townBuildings,plots=home?capitalPlots:townPlots
 return {home,plans,plots,c,workers:Math.floor(population/(home?90:60)),layout:plotLayout(c,plots)}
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
   if(!cost||city.active===i)return s
   if(lot.work===undefined){
     if(n.realm.gold<cost.gold||n.stock.materials<cost.materials)return s
     n.realm.gold-=cost.gold;n.stock.materials-=cost.materials
     lot.work=0
   }
   city.active=i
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
