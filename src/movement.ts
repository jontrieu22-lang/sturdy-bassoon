import {groundRoutes,moveScout,tileById,type State} from './game'
import {march,speed} from './realm'
import {occupants} from './markers'

export type Controls={targets:Map<string,string>;onToken:(id:string,pioneer:boolean)=>void}
export function tokenUnit(s:State,id:string,pioneer:boolean){
 const group=occupants(s,id)
 if(pioneer)return group.pioneer?0:undefined
 return group.companies.length===1?group.companies[0].id:undefined
}

export function destinations(s:State,unit:number){
 const options=new Map<string,string>()
 if(unit===0){
   for(const [id,path] of groundRoutes(s))if(path.length)options.set(id,path.length===1?'1 move':path.length+' moves')
 }else{
   const a=s.realm.armies.find(v=>v.id===unit)
   if(!a||a.spent>=speed(s,a))return options
   const {q,r}=tileById(a.tile,s)!
   for(const [dx,dy] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
     const id=`${q+dx},${r+dy}`
     const tile=tileById(id,s)
     if(s.explored.includes(id)&&(s.realm.villages[id]?.status==='Neutral'||(tile?.name&&tile.rival&&!s.realm.cities.includes(id)))){
       options.set(id,'Encounter');continue
     }
     const next=march(s,a,id)
     if(typeof next==='string')continue
     options.set(id,next.troops<s.troops?'Capture · −10 troops':tileById(id,s)?.terrain==='ridge'?'2 moves':'1 move')
   }
 }
 return options
}

export function moveUnit(s:State,unit:number,id:string){
 if(unit===0)return moveScout(s,id)
 const a=s.realm.armies.find(v=>v.id===unit)
 if(!a)return s
 const next=march(s,a,id)
 return typeof next==='string'?s:next
}
