import type {State} from './game'
import type {Army} from './realm'

export const duties={explore:'Explore',intercept:'Auto-attack',recover:'Return & reinforce'} as const
export type Duty=keyof typeof duties|'guard'|'defend'

// Preserve old saves whose single assigned company combined defense and recruiting.
export function armyDuty(s:State,a:Army){
 if(a.duty)return a.duty
 const c=s.council.marshal
 if(c.company!==a.id)return
 if(c.priority==='recover')return 'recover'
 if(c.priority==='defend')return c.autoCombat?'defend':'guard'
}

// Call only on the cloned state after a successful manual order.
export function takeCommand(s:State,a:Army){
 delete a.duty
 if(s.council.marshal.company===a.id){
   delete s.council.marshal.company
   delete s.council.marshal.autoCombat
 }
}
export function setArmyDuty(s:State,id:number,duty:Duty|'manual'){
 if(s.battle||s.incoming?.length||s.campaign.result||!s.realm.armies.some(a=>a.id===id))return s
 if(duty!=='manual'&&!Object.hasOwn(duties,duty))return s
 const n=structuredClone(s),a=n.realm.armies.find(u=>u.id===id)!
 takeCommand(n,a)
 if(duty!=='manual')a.duty=duty
 return n
}
