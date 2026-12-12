import {hasTechnology} from './research'
import {visibleForce} from './campaign'
import {groundRoutes,moveScout,tileById,type State} from './game'
import {march,speed} from './realm'
import {occupants} from './markers'

export type Controls={targets:Map<string,string>;onToken:(id:string,pioneer:boolean)=>void}
export function tokenUnit(s:State,id:string,pioneer:boolean){
 const group=occupants(s,id)
 if(pioneer)return group.pioneer?0:undefined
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
       if(!t||visibleForce(s,id)||(t.terrain==='water'&&!hasTechnology(s,'bridges'))||s.realm.villages[id]?.status==='Neutral'||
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

export function destinations(s:State,unit:number){
 const options=new Map<string,string>()
 if(unit===0){
   for(const [id,path] of groundRoutes(s))if(path.length)options.set(id,path.length===1?'1 move':path.length+' moves')
 }else{
   const a=s.realm.armies.find(v=>v.id===unit)
   if(!a||a.spent>=speed(s,a))return options
   for(const [id,{cost}] of armyRoutes(s,unit))options.set(id,cost===1?'1 move':cost+' moves')
   const {q,r}=tileById(a.tile,s)!
   for(const [dx,dy] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
     const id=(q+dx)+','+(r+dy),t=tileById(id,s)
     if(s.explored.includes(id)&&(visibleForce(s,id)||s.realm.villages[id]?.status==='Neutral'||(t?.name&&t.rival&&!s.realm.cities.includes(id))))
       options.set(id,'Encounter')
   }
 }
 return options
}

export function moveUnit(s:State,unit:number,id:string){
 if(unit===0)return moveScout(s,id)
 const route=armyRoutes(s,unit).get(id)
 if(!route)return s
 let state=s
 for(const step of route.path){
   const next=march(state,state.realm.armies.find(v=>v.id===unit)!,step)
   if(typeof next==='string')return s
   state=next
 }
 return state
}
