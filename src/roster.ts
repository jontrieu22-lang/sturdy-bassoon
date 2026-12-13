import type {Role} from './battle'
export const prices={line:15,rider:25,battery:35,sapper:30}
export const kinds=Object.keys(prices) as Role[]
export const materialCosts:Record<Role,number>={line:0,rider:30,battery:50,sapper:40}

import type {Army} from './realm'
// One tactical unit still draws the same manpower from campaign reserves.
export const squadSize=5
export const maxHP:Record<Role,number>={line:10,rider:12,battery:8,sapper:15}
export const healAmount=(kind:Role)=>Math.round(maxHP[kind]*0.2)
export function unitGroups(roster:Role[]){
 const groups:{kind:Role,start:number,size:number}[]=[]
 roster.forEach((kind,start)=>{
   const last=groups.at(-1)
   if(last&&last.kind===kind&&last.size<squadSize)last.size++
   else groups.push({kind,start,size:1})
 })
 return groups
}
// Damage follows the underlying roster through transfers and regrouping.
export function unitHP(kind:Role,wounds:number[]){
 const damage=wounds.reduce((sum,n)=>sum+n,0)/Math.max(1,wounds.length)
 return Math.max(1,maxHP[kind]-Math.round(damage))
}
export const unitLabel=(count:number)=>count+(count===1?' unit':' units')
export function companyUnits(a:Army){
 return unitGroups(companyRoster(a)).map(g=>({...g,hp:unitHP(g.kind,a.wounds?.slice(g.start,g.start+g.size)??[])}))
}
export const rotation:Role[]=['line','line','rider','battery']
export function companyRoster(a:Army){
 return a.roster??Array.from({length:a.count},(_,i)=>rotation[Math.floor(i/squadSize)%rotation.length])
}
export function recordLosses(a:Army,survivors:Role[]){
 const original=companyRoster(a)
 for(const kind of kinds){
   const lost=original.filter(k=>k===kind).length-survivors.filter(k=>k===kind).length
   if(lost>0)(a.casualties??=[]).push(...Array<Role>(lost).fill(kind))
 }
 if(a.wounds){
   const damage=new Map(kinds.map(k=>[k,a.wounds!.filter((_,i)=>original[i]===k)]))
   a.wounds=survivors.map(k=>damage.get(k)?.shift()??0)
 }
 if(a.experience){
   const scores=new Map(kinds.map(k=>[k,a.experience!.filter((_,i)=>original[i]===k)]))
   a.experience=survivors.map(k=>scores.get(k)?.shift()??0)
 }
 a.roster=survivors
 a.count=survivors.length
}
