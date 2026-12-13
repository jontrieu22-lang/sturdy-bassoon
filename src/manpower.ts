import type {Village} from './realm'
import {hasTechnology} from './research'
import {CAPITAL,type State} from './game'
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
export function replacements(s:State,id:string){
 const v=s.realm.villages[id]
 const size=id===CAPITAL?Math.floor(s.civilians/270):v?.level?Math.floor(civiliansAt(s,id)/120):0
 return 1+Math.min(3,size)+Number(v?.specialization===4)+Number(hasTechnology(s,'field-medicine'))
}

export function localRecruitRate(v:Village){
 return (v.yard?2:1)+Number(v.specialization===4)+Math.min(2,Math.floor((v.city?.population??0)/120))
}
