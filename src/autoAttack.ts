import {graduate} from './experience'
import {battleForce} from './campaign'
import {hpLost,result,simulateBattle,unitsLeft,resolveBattle} from './battle'
import type {State} from './game'

// Keep deployment orders separate from an explicit handoff during play.
export function attackForecast(s:State){
 if(s.battle?.deploying&&!s.battle.practice)return forecast(s)
}

export function finishForecast(s:State){
 if(s.battle&&!s.battle.deploying)return forecast(s)
}

function forecast(s:State){
 const b=s.battle
 if(!b||s.campaign.result||result(b))return
 if(b.defending){
   if(!b.force||s.incoming?.[0]?.force!==b.force||s.incoming[0].tile!==b.target)return
 }else if(s.incoming?.length||!s.realm.armies.some(a=>a.id===b.company))return
 if(b.force&&!battleForce(s))return
 const battle=simulateBattle(b)
 return {battle,outcome:result(battle),damage:hpLost(battle)-hpLost(b),
   lost:unitsLeft(b)-unitsLeft(battle),enemyLost:unitsLeft(b,true)-unitsLeft(battle,true)}
}

export const skirmishLimit=3,skirmishDamage=5

// The same simulated result drives the preview and the campaign outcome.
// Never skip a settlement choice, a promotion decision or a practice battle.
export function routineWin(s:State,prediction:ReturnType<typeof attackForecast>){
 const b=s.battle
 return !!(s.autoSkirmishes&&b?.deploying&&!b.practice&&b.force&&
   (b.defending||!b.fortified&&!battleForce(s)?.camp)&&unitsLeft(b,true)<=skirmishLimit&&
   prediction?.outcome==='Victory'&&!prediction.lost&&prediction.damage<=skirmishDamage&&
   graduate(prediction.battle,false,{}))
}

export function resolveAttack(s:State,prediction=attackForecast(s)):State{
 if(!prediction||s.battle?.defending||!routineWin(s,prediction))return prediction?{...s,battle:prediction.battle}:s
 const n=resolveBattle({...s,battle:prediction.battle})
 if(!n.battle&&!n.campaign.reports.some(line=>line==='T'+n.turn+' · '+n.log[0])){
   n.campaign.reports=['T'+n.turn+' · '+n.log[0],...n.campaign.reports].slice(0,24)
 }
 return n
}

export function autoAttack(s:State):State{
 const prediction=attackForecast(s)
 return prediction?{...s,battle:prediction.battle}:s
}
