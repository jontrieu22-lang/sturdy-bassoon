import type {Role} from './battle'
export const prices={line:15,rider:25,battery:35,sapper:30}
export const kinds=Object.keys(prices) as Role[]
export const materialCosts:Record<Role,number>={line:0,rider:30,battery:50,sapper:40}

import type {Army} from './realm'
export const squadSize=5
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
 if(a.experience){
   const scores=new Map(kinds.map(k=>[k,a.experience!.filter((_,i)=>original[i]===k)]))
   a.experience=survivors.map(k=>scores.get(k)?.shift()??0)
 }
 a.roster=survivors
 a.count=survivors.length
}
