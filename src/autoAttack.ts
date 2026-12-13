import {battleForce,forceStrength,initiative,interceptionLosses,survivingForce} from './campaign'
import {reserveChoices,result,unitsLeft,unitMax,squadSize} from './battle'
import {healthCap,damagePlan,lossLabel} from './roster'
import {strength} from './realm'
import type {State} from './game'

// Both map entry points prepare the same deployment as manual combat. This
// includes the approach march, so checkpoint bonuses use the attacker's tile.
export function attackForecast(s:State){
 const b=s.battle
 if(!b?.deploying||b.practice||b.defending||s.incoming?.length||s.campaign.result||result(b))return
 const a=s.realm.armies.find(u=>u.id===b.company)
 const f=battleForce(s)
 if(!a||(b.force&&!f))return
 const attack=strength(s,a)*initiative
 const base=f?forceStrength(f):b.defense
 const defense=base*(b.fortified?1.15:1)
 const win=attack>=defense
 // Keep existing capture costs and the Marshal's field interception rate.
 const cost=f?interceptionLosses(f):b.city?10:3
 const units=[
   ...b.squads.filter(u=>!u.enemy).map(u=>({hp:u.hp,max:unitMax(u),size:u.crew??squadSize})),
   ...reserveChoices(b).map(u=>({hp:u.hp,max:healthCap(u.kind,u.xp),size:u.size}))
 ]
 const plan=damagePlan(units,win?cost:Math.ceil(defense*.55),win)
 const enemy=win||!f?[]:survivingForce(f,Math.ceil(attack*.45))
 const enemyLost=win?unitsLeft(b,true):f?unitsLeft(b,true)-enemy.length:0
 return {attack,defense,...plan,enemyLost,enemy,units,outcome:win?'Victory':plan.lost===units.length?'Defeat':'Repelled'}
}

export function autoAttack(s:State):State{
 const prediction=attackForecast(s)
 if(!prediction)return s
 const b=structuredClone(s.battle!)
 const {units,lost,damage,enemy,outcome}=prediction
 // Deployment takes the front of the roster. Apply the same forecast to the
 // deployed units and reserves without ever splitting one unit's records.
 const keep=units.length-lost
 const field=b.squads.filter(u=>!u.enemy).slice(0,keep)
 const waiting=units.slice(field.length,keep)
 b.reserve=waiting.reduce((sum,u)=>sum+u.size,0)
 for(const queue of [b.waiting,b.waitingXP,b.waitingWounds,b.waitingHonors])queue?.splice(b.reserve)
 if(damage){
   const last=waiting.at(-1)
   if(last){
     b.waitingWounds??=Array(b.reserve).fill(0)
     b.waitingWounds.fill(last.max-last.hp+damage,b.reserve-last.size)
   }else field.at(-1)!.hp-=damage
 }
 let defenders=b.squads.filter(u=>u.enemy)
 if(outcome==='Victory'||b.force){
   defenders=defenders.slice(0,enemy.length)
   defenders.forEach((u,i)=>u.hp=enemy[i].hp)
   b.enemyUnits=enemy.slice(defenders.length)
   b.reinforcements=b.enemyUnits.reduce((sum,u)=>sum+u.crew,0)
 }
 b.squads=[...field,...defenders]
 b.deploying=false
 b.autoResolved=true
 b.log=[outcome+' · '+lossLabel(prediction)]
 return {...s,battle:b}
}
