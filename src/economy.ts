import type {State} from './game'

export type Price={gold:number,materials:number,supplies:number}
export const plans={
 township:{name:'Township',gold:90,materials:600,supplies:180},
 industrial:{name:'Industrial town',gold:180,materials:1000,supplies:300},
 checkpoint:{name:'Checkpoint',gold:20,materials:120,supplies:40},
 workshop:{name:'Workshop upgrade',gold:40,materials:200,supplies:0},
 lab:{name:'Laboratory',gold:60,materials:120,supplies:0},
 foundry:{name:'Foundry',gold:80,materials:150,supplies:0},
 truce:{name:'Truce',gold:80,materials:0,supplies:0}
} as const
export type Goal=keyof typeof plans
export function target(s:State){
 if(!s.saving)return
 const p=plans[s.saving]
 if(s.saving==='truce'){
   const rivals=s.campaign.rivals.filter(r=>!r.overlord&&!s.realm.cities.includes(r.home)&&!r.pact)
   if(!rivals.length)return
   return {...p,gold:Math.min(...rivals.map(r=>trucePrice(s,r.home)))}
 }
 return s.saving==='workshop'?{...p,materials:p.materials+90*(s.factory-1)}:p
}
export const trucePrice=(s:State,home:string)=>plans.truce.gold+40*(s.legacy?.treaties[home]??0)
export function consumeGoal(s:State,goal:Goal){
 if(s.saving===goal)delete s.saving
}
export const balance=(s:State):Price=>({gold:s.realm.gold,materials:s.stock.materials,supplies:s.stock.supplies})
export const resources=['gold','materials','supplies'] as const
export const resourceName={gold:'gold',materials:'materials',supplies:'food'}
export function priceText(p:Price){
 return resources.filter(k=>p[k]).map(k=>p[k]+' '+resourceName[k]).join(' · ')
}
