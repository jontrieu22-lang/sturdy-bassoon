import {hasTechnology} from './research'
import type {State} from './game'
import {newTown} from './townCity'

// Developed towns draw from their own residents. Smaller posts use the capital pool.
export function civiliansAt(s:State,id:string){
 const v=s.realm.villages[id]
 return v?.level?v.city?.population??60:s.civilians
}
export function changePopulation(s:State,id:string,delta:number){
 const v=s.realm.villages[id]
 if(v?.level)(v.city??=newTown()).population+=delta
 else s.civilians+=delta
}
export function healingBonus(s:State,id:string){
 return Number(s.realm.villages[id]?.specialization===4)+Number(hasTechnology(s,'medical-1'))+Number(hasTechnology(s,'chemistry'))
}
