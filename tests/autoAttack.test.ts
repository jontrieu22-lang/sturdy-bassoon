import {expect,it} from 'vitest'
import {attackForecast,autoAttack} from '../src/autoAttack'
import {beginBattle,remaining,resolveBattle,result} from '../src/battle'
import {startCombat} from '../src/deployment'
import {CAPITAL,deserialize,initialState,serialize,visibleTiles,type State} from '../src/game'
import {interceptScout} from '../src/movement'
import {reserve} from '../src/realm'
import {newTown} from '../src/townCity'
import type {Force} from '../src/campaign'

function village(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 s.realm.armies[0].tile='27,25'
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return {s,id}
}
function force(s:State,fields:Partial<Force>={}){
 const f:Force={id:s.campaign.serial++,tile:'26,25',kind:'Legion',goal:CAPITAL,owner:'5,7',count:10,...fields}
 s.campaign.forces.push(f)
 return f
}
it.each(['Claimed','Subjugated','Raided'] as const)('preserves the %s choice through a saved auto-resolve report',choice=>{
 const {s,id}=village()
 s.realm.villages[id].trade=true
 const prepared=beginBattle(s,id,1)
 expect(attackForecast(prepared)).toMatchObject({outcome:'Victory',lost:3})
 expect(s.realm.villages[id].trade).toBe(true)
 expect(s.realm.armies[0].spent).toBe(0)
 const report=deserialize(serialize(autoAttack(prepared)))
 expect(autoAttack(report)).toBe(report)
 expect(resolveBattle(report)).toBe(report)
 const n=resolveBattle(report,choice)
 expect(n.realm.villages[id]).toMatchObject({status:choice,trade:false})
 expect(n.realm.armies[0]).toMatchObject({count:12,spent:1,tile:choice==='Claimed'?id:'27,25'})
 expect(n.realm.armies[0].experience).toEqual(Array(12).fill(5))
 expect(n.realm.gold-s.realm.gold).toBe(choice==='Raided'?75:0)
 expect(n.troops).toBe(s.troops-3)
 expect(resolveBattle(n,choice)).toBe(n)
})
it('uses the approach and attack movement for a scout and breaks a truce only on commit',()=>{
 const s=initialState(42),f=force(s,{kind:'Scout',count:1,tile:'27,25'})
 s.campaign.rivals[0].pact=4
 const prepared=interceptScout(s,1,f.tile)
 expect(attackForecast(prepared)?.lost).toBe(0)
 expect(s.campaign.rivals[0].pact).toBe(4)
 const n=resolveBattle(autoAttack(prepared))
 expect(n.campaign.forces).toHaveLength(0)
 expect(n.realm.armies[0]).toMatchObject({tile:'26,25',spent:2,count:15})
 expect(n.campaign.rivals[0].pact).toBe(0)
})
it('awards patrol salvage once and preserves promotion choices',()=>{
 const s=initialState(42),partner=Object.keys(s.realm.villages)[0]
 const f=force(s,{kind:'Automata',owner:'',patrol:partner})
 s.realm.armies[0].experience=Array(15).fill(45)
 const report=autoAttack(beginBattle(s,f.tile,1))
 expect(resolveBattle(report)).toBe(report)
 const names=Object.fromEntries(report.battle!.squads.map(u=>[u.id,{nickname:'Guard '+u.id}]))
 const n=resolveBattle(report,undefined,names)
 expect(n.realm.gold-s.realm.gold).toBe(25)
 expect(n.stock.materials-s.stock.materials).toBe(90)
 expect(n.realm.villages[partner].trade).toBe(true)
 expect(n.realm.armies[0].honors?.[0]?.nickname).toMatch(/Guard/)
 expect(autoAttack(n)).toBe(n)
})
it('lets wounded attackers be repelled, keeping partial enemy crews and prior injuries',()=>{
 const s=initialState(42),f=force(s,{count:16})
 s.realm.armies[0].wounds=Array(15).fill(4)
 const p=beginBattle(s,f.tile,1),prediction=attackForecast(p)!
 expect(prediction.outcome).toBe('Repelled')
 const report=autoAttack(p)
 expect(result(report.battle!)).toBe('Repelled')
 const n=resolveBattle(report)
 expect(n.realm.armies[0].count).toBe(15-prediction.lost)
 expect(n.realm.armies[0].wounds).toEqual(Array(15-prediction.lost).fill(4))
 expect(n.campaign.forces[0].units!.reduce((sum,u)=>sum+u.crew,0)).toBe(16-prediction.enemyLost)
 expect(n.campaign.forces[0].count).toBe(16-prediction.enemyLost)
 expect(reserve(n)).toBe(reserve(s))
})
it('settles defeat and leaves a surviving enemy reserve intact',()=>{
 const s=initialState(42),f=force(s,{count:65})
 const report=autoAttack(beginBattle(s,f.tile,1))
 expect(result(report.battle!)).toBe('Defeat')
 const n=resolveBattle(report)
 expect(n.realm.armies).toHaveLength(0)
 expect(n.troops).toBe(reserve(s))
 expect(n.campaign.forces[0].units!.reduce((sum,u)=>sum+u.crew,0)).toBe(remaining(report.battle!,true))
})
it('liberates a fortified township with buildings intact',()=>{
 const {s,id}=village()
 Object.assign(s.realm.villages[id],{status:'Occupied',patron:'5,7',level:1,city:newTown()})
 const p=beginBattle(s,id,1)
 expect(attackForecast(p)?.defense).toBe(15*1.15)
 const n=resolveBattle(autoAttack(p))
 expect(n.realm.villages[id]).toMatchObject({status:'Claimed',city:newTown()})
 expect(n.realm.armies[0].tile).toBe(id)
})
it('accounts for reserves when capturing a rival capital',()=>{
 const s=initialState(42)
 s.realm.armies=[{id:1,tile:'6,7',count:60,spent:0,heavy:false,leader:false,roster:Array(60).fill('line')}]
 s.troops=65
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const report=autoAttack(beginBattle(s,'5,7',1))
 expect(remaining(report.battle!)).toBe(50)
 const n=resolveBattle(report)
 expect(n.realm.cities).toContain('5,7')
 expect(n.realm.armies[0].count).toBe(50)
 expect(n.realm.armies[0].roster).toHaveLength(50)
 expect(reserve(n)).toBe(5)
})
it('cannot bypass attack requirements, reroll a started battle or replace defense',()=>{
 const {s,id}=village()
 expect(autoAttack(s)).toBe(s)
 const p=beginBattle(s,id,1)
 for(const battle of [startCombat(p.battle!),{...p.battle!,defending:true},{...p.battle!,practice:true}]){
   const n={...p,battle}
   expect(autoAttack(n)).toBe(n)
 }
 s.realm.armies[0].spent=100
 expect(autoAttack(beginBattle(s,id,1))).toBe(s)
})
