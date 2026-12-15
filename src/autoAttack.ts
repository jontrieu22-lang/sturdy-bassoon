import {battleForce} from './campaign'
import {hpLost,result,simulateBattle,unitsLeft} from './battle'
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

export function autoAttack(s:State):State{
 const prediction=attackForecast(s)
 return prediction?{...s,battle:prediction.battle}:s
}
