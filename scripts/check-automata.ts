import {initialState} from '../src/game'
import {automataExercise,chooseDemoRoster,simulateBattle,result,hpLost,role,unitsLeft,practiceMap} from '../src/battle'
import {maxHP} from '../src/roster'
import {openLayouts} from '../src/battleMap'
const output=[]
for(const enemies of ['cyborgs','human-health']){
 let wins=0,losses=0,draws=0,lost=0,damage=0
 for(let i=1;i<=28;i++){
  const seed=Math.imul(0x9e3779b1,i)>>>0
  const state=chooseDemoRoster(automataExercise(initialState(42),seed),Array(6).fill('line'))
  state.battle=practiceMap(state.battle!,openLayouts[(i-1)%openLayouts.length],seed)
  if(enemies==='human-health')for(const u of state.battle.squads)if(u.enemy){delete u.automaton;u.hp=maxHP[role(u)]}
  const b=simulateBattle(state.battle)
  if(result(b)==='Victory')wins++;else if(result(b)==='Defeat')losses++;else draws++
  lost+=6-unitsLeft(b);damage+=hpLost(b)
 }
 output.push({enemies,battles:28,wins,losses,draws,averageUnitsLost:lost/28,averageHPTaken:damage/28})
}
console.log(JSON.stringify(output,null,2))
