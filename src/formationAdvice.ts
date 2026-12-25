import type {State} from './game'
import {attackForecast} from './autoAttack'
import {formation,formations} from './deployment'

export type Plan={
 name:string
 state:State
 forecast:NonNullable<ReturnType<typeof attackForecast>>
}

// Compare deployments on the very same field. The chosen plan carries
// both the initial positions for manual play and the exact simulated result.
export function openingPlans(prepared:State){
 const b=prepared.battle
 if(!b?.deploying||b.defending||b.practice)return []
 const plans:Plan[]=[]
 for(const shape of ['Current',...formations] as const){
   const state=shape==='Current'?prepared:{...prepared,battle:formation(b,shape)}
   const forecast=attackForecast(state)
   if(forecast)plans.push({name:shape,state,forecast})
 }
 return plans
}
export function preferredPlan(plans:Plan[]){
 const score=(p:Plan)=>p.forecast.outcome==='Victory'?2:p.forecast.outcome==='Repelled'?1:0
 return [...plans].sort((a,b)=>score(b)-score(a)||a.forecast.lost-b.forecast.lost||
   a.forecast.damage-b.forecast.damage||b.forecast.enemyLost-a.forecast.enemyLost)[0]
}
