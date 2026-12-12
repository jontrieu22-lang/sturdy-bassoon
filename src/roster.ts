import type {Role} from './battle'
export const prices={line:15,rider:25,battery:35}
export const kinds=Object.keys(prices) as Role[]
export const materialCosts:Record<Role,number>={line:0,rider:30,battery:50}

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
 a.roster=survivors
 a.count=survivors.length
}
