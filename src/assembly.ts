import {hasTechnology} from './research'
import {built,CAPITAL,type State} from './game'
import {reserve} from './realm'
import type {Role} from './battle'

import {prices,kinds,materialCosts,squadSize,enlistFood} from './roster'
export {prices,kinds,materialCosts}
export type Order=Record<Role,number>
type OrderInput=Omit<Order,'sapper'>&{sapper?:number}
const requiredTech:Partial<Record<Role,string>>={rider:'cavalry',battery:'artillery'}
export function canRecruit(s:State,kind:Role){
 const tech=requiredTech[kind]
 return !tech||hasTechnology(s,tech)
}
export const squadPrice=(s:State,k:Role)=>built(s,6)?prices[k]*4/5:prices[k]
export function quote(s:State,input:OrderInput){
 const order={sapper:0,...input}
 const count=kinds.reduce((sum,k)=>sum+squadSize*order[k],0)
 const cost=kinds.reduce((sum,k)=>sum+squadPrice(s,k)*order[k],0)
 const supplies=enlistFood*count/squadSize
 const materials=kinds.reduce((sum,k)=>sum+materialCosts[k]*order[k],0)
 const recruits=Math.max(0,count-reserve(s))
 const error=kinds.some(k=>!Number.isSafeInteger(order[k])||order[k]<0)||!count?'Choose a unit':
   order.rider&&!canRecruit(s,'rider')?'Research Mechanical Cavalry to recruit Iron Couriers':
   order.battery&&!canRecruit(s,'battery')?'Research Field Artillery to recruit Arc artillery':
   cost>s.realm.gold?'Need '+(cost-s.realm.gold)+' more gold':
   materials>s.stock.materials?"Need "+(materials-s.stock.materials)+" more materials":
   supplies>s.stock.supplies?'Need '+(supplies-s.stock.supplies)+' more food':
   recruits>s.civilians?'Need '+(recruits-s.civilians)+' more civilians':''
 return {count,cost,materials,recruits,supplies,error}
}
export function assemble(s:State,input:OrderInput){
 const order={sapper:0,...input}
 const {count,cost,materials,recruits,supplies,error}=quote(s,order)
 if(error||s.battle)return s
 const n=structuredClone(s)
 n.realm.gold-=cost
 n.stock.materials-=materials
 n.stock.supplies-=supplies
 n.civilians-=recruits
 n.troops+=recruits
 const roster=kinds.flatMap(k=>Array<Role>(squadSize*order[k]).fill(k))
 n.realm.armies.push({id:n.realm.serial++,tile:CAPITAL,count,roster,spent:0,heavy:false,leader:false})
 return n
}
