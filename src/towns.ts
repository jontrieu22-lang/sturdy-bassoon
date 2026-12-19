import {recordMilestones} from './milestones'
import {consumeGoal,plans} from './economy'
import {remember} from './legacy'
import {hasTechnology} from './research'
import {connected,forceAt,roadBonus} from './campaign'
import {estate} from './provinces'
import {townBuildings,localEconomy,newTown} from './townCity'
import {workingSite} from './mobilization'
import {roadPercent,roadIncrease,siteProduction} from './resourceSites'
import {CAPITAL,distance,tileById,discover,rivalLand,type State} from './game'
import type {Village} from './realm'

export const townNames=['Village','Township','Industrial town']
export function yields(s:State,v:Village){
 const {food,materials}=localEconomy(s,v)
 return {food,materials}
}
export function roads(s:State){
 return Object.values(s.realm.villages).flatMap(v=>v.road?[v.road]:[]).concat(Object.values(s.siteRoads))
}
function link(s:State,id:string,avoidForces=false){
 const hubs=new Set([CAPITAL,...s.realm.cities,...Object.keys(s.realm.villages).filter(k=>s.realm.villages[k].road&&connected(s,k))])
 const known=new Set(s.explored),queue=new Map([[id,[id]]])
 for(const [key,path] of queue){
   if(hubs.has(key))return path
   const {q,r}=tileById(key,s)!
   for(const [x,y] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
     const k=(q+x)+','+(r+y)
     if(!known.has(k)||queue.has(k)||avoidForces&&forceAt(s,k))continue
     const t=tileById(k,s)!
     if(t.terrain==='water'||s.campaign.camps[k]?.count||(!hubs.has(k)&&(rivalLand(s,t)||s.realm.villages[k])))continue
     queue.set(k,[...path,k])
   }
 }
}
const roadPrice=(steps:number,s:State,delegated=false)=>Math.ceil(20*steps*(delegated?.9:s.personalFocus==='steward'?.95:1))

export function siteRoadQuote(s:State,id:string){
 if(s.battle||s.incoming?.length||s.campaign.result||s.siteRoads[id]||!s.explored.includes(id))return
 if(!siteProduction(s,id).length||!workingSite(s,id)||roadBonus(s,id)||forceAt(s,id))return
 const path=link(s,id,true)
 if(!path||path.length<2)return
 const hub=path.at(-1)!
 return {path,materials:roadPrice(path.length-1,s),destination:s.realm.villages[hub]?.name??tileById(hub,s)!.name}
}

export function buildSiteRoad(s:State,id:string){
 const q=siteRoadQuote(s,id)
 if(!q||q.materials>s.stock.materials)return s
 const n=structuredClone(s)
 n.stock.materials-=q.materials
 n.siteRoads[id]=q.path
 n.focusLocked=true
 n.log=['Road from '+id+' to '+q.destination+' complete. Site output +'+roadPercent(s)+'%.',...n.log].slice(0,30)
 return n
}

export function validateSiteRoads(s:State){
 if(typeof s.siteRoads!=='object'||Array.isArray(s.siteRoads))throw Error('Invalid site roads')
 const known=new Set(s.explored)
 for(const [id,path] of Object.entries(s.siteRoads)){
   if(!known.has(id)||!siteProduction(s,id).length||!Array.isArray(path)||path[0]!==id||path.length<2||
      new Set(path).size!==path.length)throw Error('Invalid site road')
   const end=path.at(-1)!
   if(end!==CAPITAL&&!s.realm.cities.includes(end)&&!s.realm.villages[end]?.road)throw Error('Invalid road destination')
   for(const [i,key] of path.entries()){
     if(!known.has(key)||tileById(key,s)!.terrain==='water'||i&&distance(tileById(key,s)!,tileById(path[i-1],s)!)!==1)throw Error('Invalid road path')
   }
 }
}

export type TownWork='grow'|'road'
function developTown(v:Village):Village{
 const city=v.city??newTown(),asset=estate(v)
 if(!v.city&&asset){
   const i=asset.building
   city.progress[i]=townBuildings[i][1]
   city.development.lots[i]={plot:asset.plot,level:1}
   city.development.staff.push(i)
 }
 return {...v,city,level:(v.level??0)+1}
}
export function townQuote(s:State,id:string,work:TownWork,delegated=false){
 const v=s.realm.villages[id]
 if(v?.status!=='Claimed')return
 const level=v.level??0
 if(work==='grow'&&level&&!hasTechnology(s,'commerce'))return
 if(work==='road'?!level||v.road:level>=2)return
 const road=work==='road'?link(s,id):undefined
 if(work==='road'&&(!road||road.some(tile=>forceAt(s,tile))))return
 const end=road?.at(-1)
 const title=end?'Road to '+(s.realm.villages[end]?.name??tileById(end,s)?.name??'Ironhaven'):'Develop into '+townNames[level+1]
 const price=level?plans.industrial:plans.township
 const gold=road?0:price.gold
 const materials=road?roadPrice(road.length-1,s,delegated):Math.ceil(price.materials*(delegated?.9:s.personalFocus==='steward'?.95:1))
 const supplies=road?0:Math.ceil(price.supplies*(!delegated&&s.personalFocus==="steward"?.95:1))
 const current=v.road&&!connected(s,id)?{...v,road:undefined}:v
 const before=yields(s,current),after=yields(s,road?{...v,road}:developTown(current))
 const asset=!level&&estate(v)
 const benefit=(road?'Local output +'+roadPercent(s)+'%':'Control radius '+(level+1))+' · +'+(after.food-before.food)+' food, +'+(after.materials-before.materials)+' materials/turn'+(road?'':level?' · Unlock training bonuses':' · '+(asset&&asset.training?2:1)+' training/turn')+(road&&v.specialization===2?' · +'+roadIncrease(s,12)+' knowledge/turn':'')+(road?' · +'+(3+(hasTechnology(s,'commerce')?4:0))+' gold/turn':hasTechnology(s,'administration')?'':' · +2 gold upkeep/turn')+(asset?' · Includes '+townBuildings[asset.building][0]:'')
 return {title,benefit,gold,materials,supplies,road}
}
export function buildTown(s:State,id:string,work:TownWork,delegated=false){
 const q=townQuote(s,id,work,delegated)
 if(!q||s.battle||s.incoming?.length||s.campaign.result||q.gold>s.realm.gold||q.materials>s.stock.materials||q.supplies>s.stock.supplies)return s
 const n=structuredClone(s),v=n.realm.villages[id]
 n.realm.gold-=q.gold
 if(!q.road)consumeGoal(n,v.level?'industrial':'township')
 n.stock.materials-=q.materials
 n.stock.supplies-=q.supplies
 if(q.road)v.road=q.road
 else Object.assign(v,developTown(v))
 recordMilestones(n)
 remember(n,{tile:id,title:v.name+' · '+q.title,detail:q.benefit})
 if(!delegated)n.focusLocked=true
 discover(n)
 return n
}
