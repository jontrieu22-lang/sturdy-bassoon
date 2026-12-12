import type {State} from './game'

export const policies=[
 {name:'Lenient',rate:1,growth:125,production:110},
 {name:'Standard',rate:2,growth:100,production:100},
 {name:'Heavy',rate:3,growth:65,production:90},
 {name:'Wartime',rate:4,growth:25,production:75}
]
export const initialTax=()=>({index:1,unlock:1,carry:0})
export function changePolicy(s:State,index:number){
 if(s.battle||s.campaign.result||s.turn<s.tax.unlock||!Number.isInteger(index)||!policies[index]||index===s.tax.index)return s
 return {...s,tax:{...s.tax,index,unlock:s.turn+5}}
}
export function assessment(s:State){
 const towns=Object.values(s.realm.villages).reduce((sum,v)=>sum+(v.status==='Claimed'&&v.level?(v.city?.population??60):0),0)
 const population=s.civilians+towns
 const cents=population*policies[s.tax.index].rate+s.tax.carry
 return {towns,population,gold:Math.floor(cents/100),carry:cents%100}
}
export function adjusted(base:number,kind:'growth'|'production',index:number){
 if(base<=0)return base
 return Math.round(base*policies[index][kind]/100)
}
