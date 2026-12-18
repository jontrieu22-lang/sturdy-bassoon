import {hasTechnology} from './research'
import {CAPITAL,unlockedBuildings,buildingMaterials,district,capitalPlans,startBuilding,type State} from './game'
import {civiliansAt} from './manpower'
import {localEconomy,townAt,newTown,manageTown,localPlans} from './townCity'
import {watchtower,watchtowers,repairPerHP,towerMaterials,planAt,buildingType,reservePlot,legacyDeckCost,expansionCost,cityFloors,ringStart,isCenter,buildQueue,queueBuilding,capitalPlots,townPlots,levelAt,plotLayout,upgradeCosts,emptyDevelopment} from './development'

// Construction uses the local population after enlistment. Preview the exact
// loss, including any crews that will stop working and the current tax policy.
export function production(s:State,id:string,population=civiliansAt(s,id)){
 if(id===CAPITAL)return district({...s,civilians:population}).production
 const v=townAt(s,id)
 return localEconomy({...v,city:{...(v.city??newTown()),population}},s.tax.index).production
}
export function enlistmentImpact(s:State,id:string,count:number){
 const population=civiliansAt(s,id)
 if(count<=0||count>population)return ''
 const current=production(s,id),after=production(s,id,population-count)
 return after<current?'Construction '+current+' → '+after+' / turn':''
}
export function settlement(s:State,id:string){
 const home=id===CAPITAL,v=townAt(s,id)
 const c=home?s.city:v?.city??newTown()
 const population=civiliansAt(s,id)
 const plans=home?capitalPlans(s):localPlans,ground=home?capitalPlots:townPlots
 const deck=ground.length,floors=cityFloors(c,ground),raised=floors.length>1
 const plots=floors.flat(),upperPlots=plots.slice(deck),layout=plotLayout(c,plots)
 const capacity=floors[floors.length-1].length
 const filled=layout.slice(-capacity).filter(i=>i>=0&&levelAt(c,plans,i)).length
 const cost=expansionCost(floors.length)
 const required=home?270:120
 return {home,plans,plots,ground,floors,capacity,cost,upperPlots,deck,raised,filled,required,c,population,workers:Math.floor(population/(home?90:60)),layout}
}

export function repairTower(s:State,id:string,key:number,slot:number){
 const v=townAt(s,id)
 if(s.battle||s.incoming?.length||s.campaign.result||id!==CAPITAL&&(!v?.level||v.status!=='Claimed')||![0,1].includes(slot))return s
 const tower=watchtowers(settlement(s,id).c).find(t=>t.key===key)
 if(!tower||tower.next)return s
 const price=(tower.max-tower.hp[slot])*repairPerHP
 if(!price||s.stock.materials<price)return s
 const n=structuredClone(s),lot=settlement(n,id).c.development!.lots[key]
 lot.towerHP=tower.hp.slice()
 lot.towerHP[slot]=tower.max
 n.stock.materials-=price
 n.log=['Watchtower repaired at '+id+' · −'+price+' materials.',...n.log].slice(0,30)
 return n
}

export function develop(s:State,id:string,i:number,action:'build'|'upgrade'|'assign'|'release',plot?:number){
 const v=townAt(s,id)
 if(s.battle||s.incoming?.length||s.campaign.result||id!==CAPITAL&&(!v?.level||v.status!=='Claimed'))return s
 const {home,plans,c,workers,layout,plots,upperPlots,deck,raised,filled,required,population,floors,capacity,cost:deckCost}=settlement(s,id)
 if(!Number.isInteger(i)||!planAt(c,plans,i))return s
 if(i===watchtower){
   if(action!=='build'||plot===undefined||isCenter(plot)||s.stock.materials<towerMaterials)return s
   const n=structuredClone(s),city=settlement(n,id).c
   const project=reservePlot(city,plots,i,deck,plot)
   if(project===undefined)return s
   n.stock.materials-=towerMaterials
   queueBuilding(city,project)
   return n
 }
 if(i===deck){
   if(action!=='build'||filled<capacity||population<required||buildQueue(c).includes(deck)||
      s.realm.gold<deckCost.gold||s.stock.materials<deckCost.materials)return s
   const n=structuredClone(s),city=settlement(n,id).c
   n.realm.gold-=deckCost.gold
   n.stock.materials-=deckCost.materials
   while(city.progress.length<plans.length)city.progress.push(0)
   const dev=city.development??=emptyDevelopment()
   dev.floors=floors.length
   city.progress[deck]=0
   queueBuilding(city,i)
   return n
 }
 if(i>deck&&i<plans.length&&!raised)return s
 if(action==='build'){
   if(i>=plans.length){
     // Only an existing paused site may be resumed by instance ID.
     if(c.development?.lots[i]?.plot!==plot||levelAt(c,plans,i)||buildQueue(c).includes(i))return s
     const n=structuredClone(s)
     queueBuilding(settlement(n,id).c,i)
     return n
   }
   if(i<deck)return home?startBuilding(s,i,plot):manageTown(s,id,'active',i,plot)
   if(plot===undefined||!upperPlots.includes(plot)||layout[plots.indexOf(plot)]!==-1)return s
   if((i<ringStart(deck))!==(isCenter(plot)))return s
   if(home&&i>=ringStart(deck)&&!unlockedBuildings(s).includes(i-ringStart(deck)))return s
   const materials=home&&i>=ringStart(deck)?buildingMaterials[i-ringStart(deck)]:0
   if(s.stock.materials<materials)return s
   const n=structuredClone(s),city=settlement(n,id).c
   n.stock.materials-=materials
   const project=reservePlot(city,upperPlots,i,deck,plot)
   if(project===undefined)return s
   queueBuilding(city,project)
   return n
 }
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
   if(lot.copyOf===watchtower||action==='assign'&&home&&planAt(c,plans,i)[0]==='Workshop'&&hasTechnology(s,'automation'))return s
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
 const v=townAt(s,id)
 if(s.battle||s.incoming?.length||s.campaign.result||id!==CAPITAL&&(!v?.level||v.status!=='Claimed'))return s
 const n=structuredClone(s),{home,c,plans,deck}=settlement(n,id)
 const queue=buildQueue(c),position=queue.indexOf(i)
 if(position<0||action==='first'&&position===0)return s
 queue.splice(position,1)
 const dev=c.development??=emptyDevelopment()
 if(action==='first')queue.unshift(i)
 else if(i===deck){
   const deckCost=dev.floors===undefined?legacyDeckCost:expansionCost(dev.floors)
   c.progress[deck]=0
   if((dev.floors??1)===1){
     delete dev.floors
     if(c.progress.length===plans.length)c.progress.splice(deck)
   }
   n.realm.gold+=deckCost.gold
   n.stock.materials+=deckCost.materials
 }else{
   const level=levelAt(c,plans,i)
   if(level){
     const cost=upgradeCosts[level-1]
     if(!cost||dev.lots[i]?.work===undefined)return s
     n.realm.gold+=cost.gold
     n.stock.materials+=cost.materials
     delete dev.lots[i].work
   }else{
     if(dev.lots[i]?.copyOf===watchtower)n.stock.materials+=towerMaterials
     else if(home&&i>=ringStart(deck)&&!isCenter(dev.lots[i].plot))n.stock.materials+=buildingMaterials[buildingType(c,i,deck)]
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
