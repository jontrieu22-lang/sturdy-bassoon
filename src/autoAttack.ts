import {forceStrength,initiative,interceptionLosses} from './campaign'
import {remaining,result,squadSize,type Battle} from './battle'
import {strength} from './realm'
import type {State} from './game'

// Both map entry points prepare the same deployment as manual combat. This
// includes the approach march, so checkpoint bonuses use the attacker's tile.
export function attackForecast(s:State){
 const b=s.battle
 if(!b?.deploying||b.practice||b.defending||s.incoming?.length||s.campaign.result||result(b))return
 const a=s.realm.armies.find(u=>u.id===b.company)
 const f=s.campaign.forces.find(u=>u.id===b.force)
 if(!a||(b.force&&!f))return
 const attack=strength(s,a)*initiative
 const base=f?forceStrength(f):b.defense
 const defense=base*(b.fortified?1.15:1)
 const win=attack>=defense
 // Keep existing capture costs and the Marshal's field interception rate.
 const cost=f?interceptionLosses(f):b.city?10:3
 const lost=win?Math.min(a.count-1,cost):Math.min(a.count,Math.ceil(defense*.55))
 const enemyLost=win?b.defense:f?Math.min(b.defense-1,Math.ceil(attack*.45)):0
 return {attack,defense,lost,enemyLost,outcome:win?'Victory':lost===a.count?'Defeat':'Repelled'}
}

// Trim from the same end as strategic losses, keeping partial crews, honors
// and waiting reserves aligned for the normal post-battle settlement.
function applyLosses(b:Battle,enemy:boolean,count:number){
 const removed=Math.min(count,enemy?b.reinforcements:b.reserve)
 if(enemy){
   b.reinforcements-=removed
   let left=b.reinforcements
   b.enemyUnits=b.enemyUnits?.flatMap(u=>{
     const crew=Math.min(left,u.crew)
     left-=crew
     return crew?[{...u,crew}]:[]
   })
 }else{
   b.reserve-=removed
   for(const queue of [b.waiting,b.waitingXP,b.waitingWounds,b.waitingHonors])queue?.splice(b.reserve)
 }
 count-=removed
 for(let i=b.squads.length-1;i>=0&&count;i--){
   const u=b.squads[i]
   if(u.enemy!==enemy)continue
   const crew=u.crew??squadSize,loss=Math.min(count,crew)
   count-=loss
   u.crew=crew-loss
   if(!u.crew)b.squads.splice(i,1)
   else u.xp?.splice(u.crew)
 }
}

export function autoAttack(s:State):State{
 const prediction=attackForecast(s)
 if(!prediction)return s
 const b=structuredClone(s.battle!)
 applyLosses(b,false,prediction.lost)
 applyLosses(b,true,prediction.enemyLost)
 b.deploying=false
 b.autoResolved=true
 b.log=[prediction.outcome+' · '+remaining(b)+' troops left']
 return {...s,battle:b}
}
