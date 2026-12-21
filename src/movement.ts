import {hasTechnology} from './research'
import {visibleForce} from './campaign'
import {beginBattle} from './battle'
import {distance,groundRoutes,moveScout,tileById,type State} from './game'
import {march,speed,type Army} from './realm'
import {occupants,type Settlement} from './markers'

export type Controls={quiet?:boolean;objective?:string;march?:boolean;onSettlement:(id:string,panel:Settlement['panel'])=>void;targets:Map<string,string>;onToken:(id:string,pioneer:boolean)=>void}
export function tokenUnit(s:State,id:string,pioneer:boolean){
 const group=occupants(s,id)
 if(pioneer)return group.workers.length===1?group.workers[0].unit:undefined
 return group.companies.length===1?group.companies[0].id:undefined
}

// Process cheapest paths first. Encounters stop movement and require a separate decision.
export function armyRoutes(s:State,unit:number){
 const routes=new Map<string,{cost:number,path:string[]}>()
 const a=s.realm.armies.find(v=>v.id===unit)
 if(!a)return routes
 const budget=speed(s,a)-a.spent
 const explored=new Set(s.explored)
 routes.set(a.tile,{cost:0,path:[]})
 for(let cost=0;cost<budget;cost++){
   for(const [from,route] of routes){
     if(route.cost!==cost)continue
     const {q,r}=tileById(from,s)!
     for(const [dx,dy] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
       const id=(q+dx)+','+(r+dy)
       if(!explored.has(id))continue
       const t=tileById(id,s)
       if(!t||visibleForce(s,id)||(t.terrain==='water'&&!hasTechnology(s,'bridges'))||['Neutral','Occupied'].includes(s.realm.villages[id]?.status)||
          (t.name&&t.rival&&!s.realm.cities.includes(id)))continue
       const next=cost+(t.terrain==='ridge'&&!hasTechnology(s,'terrain')?2:1)
       if(next<=budget&&next<(routes.get(id)?.cost??Infinity))
         routes.set(id,{cost:next,path:[...route.path,id]})
     }
   }
 }
 routes.delete(a.tile)
 return routes
}

// A scout intercept ends on a neighboring hex and reserves one move for combat.
export function scoutApproach(s:State,a:Army,target:string,routes?:ReturnType<typeof armyRoutes>){
 const scout=tileById(target,s),left=speed(s,a)-a.spent
 if(s.battle||s.campaign.result||!scout||left<1||a.count<1||visibleForce(s,target)?.kind!=='Scout')return
 if(distance(tileById(a.tile,s)!,scout)===1)return {tile:a.tile,cost:1}
 if(left<2)return
 let best:{tile:string,cost:number}|undefined
 for(const [tile,route] of routes??armyRoutes(s,a.id)){
   const cost=route.cost+1
   if(cost<=left&&(!best||cost<best.cost)&&distance(tileById(tile,s)!,scout)===1)best={tile,cost}
 }
 return best
}

export function interceptScout(s:State,unit:number,target:string){
 const a=s.realm.armies.find(v=>v.id===unit)
 const plan=a&&scoutApproach(s,a,target)
 if(!a||!plan)return s
 const moved=plan.tile===a.tile?s:moveUnit(s,unit,plan.tile)
 const next=beginBattle(moved,target,unit)
 return next.battle?next:s
}

export function destinations(s:State,unit:number){
 const options=new Map<string,string>()
 if(unit<=0){
   for(const [id,path] of groundRoutes(s,unit))if(path.length)options.set(id,path.length===1?'1 move':path.length+' moves')
 }else{
   const a=s.realm.armies.find(v=>v.id===unit)
   if(!a||a.spent>=speed(s,a))return options
   const routes=armyRoutes(s,unit)
   for(const [id,{cost}] of routes)options.set(id,cost===1?'1 move':cost+' moves')
   for(const f of s.campaign.forces){
     if(f.kind==='Scout'&&scoutApproach(s,a,f.tile,routes))options.set(f.tile,'Encounter')
   }
   const {q,r}=tileById(a.tile,s)!
   for(const [dx,dy] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
     const id=(q+dx)+','+(r+dy),t=tileById(id,s)
     if(s.explored.includes(id)&&(visibleForce(s,id)||['Neutral','Occupied'].includes(s.realm.villages[id]?.status)||(t?.name&&t.rival&&!s.realm.cities.includes(id))))
       options.set(id,'Encounter')
   }
 }
 return options
}

export function moveUnit(s:State,unit:number,id:string,automated=false){
 if(unit<=0)return moveScout(s,id,unit)
 const route=armyRoutes(s,unit).get(id)
 if(!route)return s
 let state=s
 for(const step of route.path){
   const next=march(state,state.realm.armies.find(v=>v.id===unit)!,step,automated)
   if(typeof next==='string')return s
   state=next
 }
 return state
}
