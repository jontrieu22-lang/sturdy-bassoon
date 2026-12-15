import {hasTechnology} from './research'
import {hasCivic,CAPITAL,type State} from './game'
import {centers,pioneerPrice} from './mobilization'
import {changePopulation,civiliansAt} from './manpower'
import {reserve} from './realm'
import type {Role} from './battle'

import {prices,kinds,materialCosts,squadSize,enlistFood} from './roster'
export {prices,kinds,materialCosts}
export type Order=Record<Role,number>
type OrderInput=Pick<Order,'line'|'rider'|'battery'>&Partial<Order>
const requiredTech:Partial<Record<Role,string>>={rider:'cavalry',battery:'artillery',walker:'walkers',guard:'automata'}
export function canRecruit(s:State,kind:Role){
 const tech=requiredTech[kind]
 return !tech||hasTechnology(s,tech)
}
export const squadPrice=(s:State,k:Role)=>hasCivic(s,6)?prices[k]*4/5:prices[k]
export function quote(s:State,input:OrderInput,site=CAPITAL){
 const order={sapper:0,walker:0,guard:0,...input}
 const count=kinds.reduce((sum,k)=>sum+squadSize*order[k],0)
 const cost=kinds.reduce((sum,k)=>sum+squadPrice(s,k)*order[k],0)
 const supplies=enlistFood*count/squadSize
 const materials=kinds.reduce((sum,k)=>sum+materialCosts[k]*order[k],0)
 const recruits=Math.max(0,count-(site===CAPITAL?reserve(s):0))
 const error=!centers(s).includes(site)?'Training center unavailable':kinds.some(k=>!Number.isSafeInteger(order[k])||order[k]<0)||!count?'Choose a unit':
   order.rider&&!canRecruit(s,'rider')?'Research Mechanical Cavalry to recruit Iron Couriers':
   order.battery&&!canRecruit(s,'battery')?'Research Field Artillery to recruit Arc artillery':
   order.walker&&!canRecruit(s,'walker')?'Research Armored Walkers':
   order.guard&&!canRecruit(s,'guard')?'Recover Combat Automata':
   cost>s.realm.gold?'Need '+(cost-s.realm.gold)+' more gold':
   materials>s.stock.materials?"Need "+(materials-s.stock.materials)+" more materials":
   supplies>s.stock.supplies?'Need '+(supplies-s.stock.supplies)+' more food':
   recruits>civiliansAt(s,site)?'Need '+(recruits-civiliansAt(s,site))+' more local civilians':''
 return {count,cost,materials,recruits,supplies,error}
}
export function assemble(s:State,input:OrderInput,site=CAPITAL,reinforce?:number){
 const order={sapper:0,walker:0,guard:0,...input}
 const {count,cost,materials,recruits,supplies,error}=quote(s,order,site)
 if(error||s.battle||s.campaign.result)return s
 const n=structuredClone(s)
 n.realm.gold-=cost
 n.stock.materials-=materials
 n.stock.supplies-=supplies
 changePopulation(n,site,-recruits)
 n.troops-=count-recruits
 const units=kinds.flatMap(k=>Array<Role>(order[k]).fill(k))
 n.mobilization.queue.push({id:n.realm.serial++,site,units,trained:0,partial:0,recruits,
   paid:{gold:cost,materials,supplies},reinforce})
 return n
}

// Each click is a separately paid, refundable order in the city's current company.
export function singleUnit(kind:Role):Order{
 return {line:0,sapper:0,walker:0,guard:0,rider:0,battery:0,[kind]:1}
}
export function enqueueUnit(s:State,kind:Role,site=CAPITAL){
 if(!kinds.includes(kind)||s.incoming?.length)return s
 const next=assemble(s,singleUnit(kind),site)
 if(next===s)return s
 const batch=next.mobilization.queue.at(-1)!
 batch.muster=s.mobilization.queue.find(b=>b.site===site&&b.muster)?.muster??batch.id
 return next
}

export function pioneerReason(s:State,site=CAPITAL){
 if(!centers(s).includes(site))return 'Training center unavailable'
 if(civiliansAt(s,site)<1)return 'Need one local civilian'
 if(s.realm.gold<pioneerPrice.gold)return 'Need more gold'
 if(s.stock.materials<pioneerPrice.materials)return 'Need more materials'
 if(s.stock.supplies<pioneerPrice.supplies)return 'Need more food'
}
export function enqueuePioneer(s:State,site=CAPITAL){
 if(s.battle||s.incoming?.length||s.campaign.result||pioneerReason(s,site))return s
 const n=structuredClone(s)
 n.realm.gold-=pioneerPrice.gold
 n.stock.materials-=pioneerPrice.materials
 n.stock.supplies-=pioneerPrice.supplies
 changePopulation(n,site,-1)
 n.mobilization.queue.push({id:n.realm.serial++,site,civilian:true,units:['pioneer'],trained:0,partial:0,recruits:1,paid:{...pioneerPrice}})
 return n
}
