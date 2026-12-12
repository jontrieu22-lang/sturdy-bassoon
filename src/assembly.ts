import {CAPITAL,type State} from './game'
import {reserve} from './realm'
import type {Role} from './battle'

export const prices={line:15,rider:25,battery:35}
export const kinds=Object.keys(prices) as Role[]
export type Order=Record<Role,number>
export function quote(s:State,order:Order){
 const count=kinds.reduce((sum,k)=>sum+5*order[k],0)
 const cost=kinds.reduce((sum,k)=>sum+prices[k]*order[k],0)
 const recruits=Math.max(0,count-reserve(s))
 const error=kinds.some(k=>!Number.isSafeInteger(order[k])||order[k]<0)||!count?'Choose a squad':
   cost>s.realm.gold?'Need '+(cost-s.realm.gold)+' more gold':
   recruits>s.civilians?'Need '+(recruits-s.civilians)+' more civilians':''
 return {count,cost,recruits,error}
}
export function assemble(s:State,order:Order){
 const {count,cost,recruits,error}=quote(s,order)
 if(error||s.battle)return s
 const n=structuredClone(s)
 n.realm.gold-=cost
 n.civilians-=recruits
 n.troops+=recruits
 const roster=kinds.flatMap(k=>Array<Role>(5*order[k]).fill(k))
 n.realm.armies.push({id:n.realm.serial++,tile:CAPITAL,count,roster,spent:0,heavy:false,leader:false})
 return n
}
