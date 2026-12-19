import {roadIncrease} from './resourceSites'
import {estate} from './provinces'
import {catalog,populationWork,buildQueue,queueBuilding,advanceConstruction,townPlots,output,reservePlot,emptyDevelopment} from './development'
import {adjusted} from './tax'
import {hasTechnology} from './research'
import type {Village} from './realm'
import {tileById,type State} from './game'

export const townBuildings=[
 ['Granary',24,'+12 food per turn'],
 ['Workshop',32,'+8 materials, +3 production and +1 training in industrial towns'],
 ['Archive',36,'+8 knowledge per turn'],
 ['Exchange',44,'+10 gold per turn']
] as const
export const localPlans=catalog(townBuildings)
export const focuses=['Balanced','Growth','Construction','Discovery'] as const
export function newTown(){
 return {development:emptyDevelopment(),population:60,growth:0,focus:0,active:-1,progress:townBuildings.map(()=>0)}
}
export type TownCity=ReturnType<typeof newTown>

// Captured capitals remain network hubs with their own conquest rewards. Share
// the town builder without making these cities village targets or trade partners.
export function settleCapitals(s:State){
 s.realm.captured??={}
 for(const id of s.realm.cities)s.realm.captured[id]??={...newTown(),population:120}
}
export function townAt(s:State,id:string):Village{
 const city=s.realm.captured[id]
 if(!city)return s.realm.villages[id]
 return {city,name:tileById(id,s)?.name??id,captured:true,level:2,status:'Claimed',defense:14}
}
export function localTowns(s:State){
 return [...Object.values(s.realm.villages),...Object.keys(s.realm.captured).map(id=>townAt(s,id))]
}

export const focusBonuses=(s:State)=>hasTechnology(s,'civil-service')
 ?{food:8,production:3,knowledge:4}
 :{food:4,production:2,knowledge:2}

export function localEconomy(s:State,v:Village){
 const bonus=focusBonuses(s)
 const c=v.city??newTown(),level=v.level??0
 const done=(i:number)=>c.progress[i]>=townBuildings[i][1]
 const workers=Math.floor(c.population/60)
 const extra=output(c,localPlans,workers)
 const boost=(base:number)=>v.road?base+roadIncrease(s,base):base
 const asset=v.status==='Claimed'?estate(v):undefined
 // The existing 20 gold reward covers the original residents' subsistence.
 const food=boost(extra.food+(v.captured?8:12+8*level)+(v.specialization===0?20:0)+(done(0)?12:0)+(c.focus===1?bonus.food:0))
 const net=food-(level?workers*4:0)
 const growthFood=level?Math.ceil(Math.max(0,net)/2):0
 return {
   food,exports:net-growthFood,growthFood,
   extra,materials:boost(extra.materials+(asset?.materials??0)+(v.captured?0:8*level)+(v.specialization===1?16:0)+(done(1)?8:0)),
   gold:extra.gold+(asset?.gold??0)+(done(3)?10:0),
   knowledge:extra.knowledge+(asset?.knowledge??0)+(v.specialization===2?boost(12):0)+(done(2)?8:0)+(c.focus===3?bonus.knowledge:level&&!v.captured&&c.focus===0?1:0),
   production:adjusted(1+populationWork(c.population)+workers-extra.staff.length+extra.production+level+(done(1)?3:0)+(c.focus===2?bonus.production:c.focus===0?1:0),'production',s.tax.index),
   threshold:120+workers*60
 }
}
export function manageTown(s:State,id:string,action:'focus'|'active',index:number,plot?:number){
 const v=townAt(s,id)
 if(s.battle||s.incoming?.length||s.campaign.result||v?.status!=='Claimed'||!v.level||!Number.isInteger(index))return s
 const city=v.city??newTown()
 if(action==='focus'?!focuses[index]:!townBuildings[index])return s
 const n=structuredClone(s),town=townAt(n,id)
 town.city??=newTown()
 if(action==='active'){
   const i=reservePlot(town.city,townPlots,index,townBuildings.length,plot)
   if(i===undefined||buildQueue(city).includes(i)||town.city.progress[i]>=townBuildings[index][1])return s
   queueBuilding(town.city,i)
 }else town.city.focus=index
 return n
}
export function advanceTown(s:State,v:Village,messages:string[],blocked=false){
 if(v.status!=='Claimed'||!v.level)return
 const c=v.city??=newTown(),d=localEconomy(s,blocked?{...v,road:undefined}:v)
 c.growth+=adjusted(d.growthFood,'growth',s.tax.index)
 if(c.growth>=d.threshold){
   c.growth-=d.threshold
   c.population+=60
   messages.push(v.name+' grew by 60 residents.')
 }
 for(const {name} of advanceConstruction(c,localPlans,d.production))messages.push(v.name+' completed its '+name+'.')
}
