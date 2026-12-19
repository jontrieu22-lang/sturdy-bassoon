import {expect,it} from 'vitest'
import {attackForecast,autoAttack,finishForecast} from '../src/autoAttack'
import {act,cells,exercise,hpLost,nextRound,withdrawUnit,beginDefense,beginBattle,remaining,resolveBattle,result,woundedUnits} from '../src/battle'
import {startCombat} from '../src/deployment'
import {CAPITAL,deserialize,endTurn,initialState,serialize,visibleTiles,type State} from '../src/game'
import {interceptScout} from '../src/movement'
import {companyUnits} from '../src/roster'
import {serviceRecord} from '../src/experience'
import {reserve} from '../src/realm'
import {newTown} from '../src/townCity'
import type {Force} from '../src/campaign'

function namesFor(s:State){
 return Object.fromEntries(s.battle!.squads.filter(u=>!u.enemy).map(u=>[u.id,{nickname:'Guard '+u.id,picks:{25:'keep',50:'keep',75:'keep'} as const}]))
}
function village(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 s.realm.armies[0].tile='27,25'
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return {s,id}
}
function force(s:State,fields:Partial<Force>={}){
 const f:Force={id:s.campaign.serial++,tile:'26,25',kind:'Legion',goal:CAPITAL,owner:'19,20',count:10,...fields}
 s.campaign.forces.push(f)
 return f
}
it('claims a village once when a saved auto-resolve victory is finalized',()=>{
 const {s,id}=village()
 const prepared=beginBattle(s,id,1)
 const prediction=attackForecast(prepared)!
 expect(prediction.outcome).toBe('Victory')
 expect(prediction.damage).toBeGreaterThan(0)
 expect(prepared.battle!.received).toBeUndefined()
 expect(s.realm.villages[id].status).toBe('Neutral')
 expect(s.realm.armies[0].spent).toBe(0)
 const report=deserialize(serialize(autoAttack(prepared)))
 expect(autoAttack(report)).toBe(report)
 expect(report.battle).toEqual(prediction.battle)
 const n=resolveBattle(report,undefined,namesFor(report))
 expect(n.realm.villages[id].status).toBe('Claimed')
 expect(n.log[0]).toContain('Claimed')
 const b=report.battle!,captor=b.squads.find(u=>u.id===b.captor)!
 const {xp,gains}=serviceRecord(b,captor,true)
 expect(gains.Capture).toBe(8)
 expect(n.realm.armies[0].experience).toContain(xp)
 const army=n.realm.armies[0]
 expect(army).toMatchObject({count:15-prediction.lost*5,spent:1,tile:id})
 expect(army.experience!.every(xp=>xp>=5)).toBe(true)
 expect(prediction.damage).toBe(report.battle!.received!.reduce((total,h)=>total+h.before-h.after,0))
 expect(n.realm.gold-s.realm.gold).toBe(25)
 expect(n.stock.materials-s.stock.materials).toBe(60)
 expect(n.troops).toBe(s.troops-prediction.lost*5)
 expect(n.legacy?.events.some(e=>e.detail.includes(prediction.damage+' HP taken'))).toBe(true)
 expect(resolveBattle(n)).toBe(n)
})
it('leaves the garrison and ownership intact after a field victory on the same tile',()=>{
 const {s,id}=village()
 force(s,{tile:id,kind:'Scout',count:1})
 const n=resolveBattle(autoAttack(beginBattle(s,id,1)))
 expect(n.battle).toBeUndefined()
 expect(n.campaign.forces).toHaveLength(0)
 expect(n.realm.villages[id]).toEqual(s.realm.villages[id])
 expect(n.realm.gold).toBe(s.realm.gold)
 expect(n.stock.materials).toBe(s.stock.materials)
 expect(n.realm.armies[0].tile).not.toBe(id)
 expect(beginBattle(n,id,1).battle?.name).toBe(s.realm.villages[id].name)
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
 const names=Object.fromEntries(report.battle!.squads.map(u=>[u.id,{nickname:'Guard '+u.id,picks:{25:'keep',50:'keep',75:'keep'} as const}]))
 const n=resolveBattle(report,undefined,names)
 expect(n.realm.gold-s.realm.gold).toBe(25)
 expect(n.stock.materials-s.stock.materials).toBe(90)
 expect(n.realm.villages[partner].status).toBe('Neutral')
 expect(n.realm.armies[0].honors?.[0]?.nickname).toMatch(/Guard/)
 expect(autoAttack(n)).toBe(n)
})
it('counts only remaining HP on fatal hits and persists surviving enemy units',()=>{
 const s=initialState(42),f=force(s,{count:16})
 s.realm.armies[0].wounds=Array(15).fill(4)
 const p=beginBattle(s,f.tile,1),prediction=attackForecast(p)!
 expect(prediction).toMatchObject({outcome:'Defeat',lost:3,damage:23})
 const report=autoAttack(p)
 expect(report.battle!.received!.map(r=>r.before).sort((a,b)=>a-b)).toEqual([6,6,11])
 expect(report.battle!.received!.every(r=>!r.after)).toBe(true)
 const n=resolveBattle(report)
 expect(n.realm.armies).toHaveLength(0)
 const enemy=n.campaign.forces[0]
 expect(enemy.units).toHaveLength(4-prediction.enemyLost)
 expect(enemy.units!.reduce((sum,u)=>sum+u.crew,0)).toBe(enemy.count)
 expect(enemy.units!.map(u=>[u.hp,u.crew])).toEqual(report.battle!.squads.filter(u=>u.enemy).map(u=>[u.hp,u.crew]))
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
 Object.assign(s.realm.villages[id],{status:'Occupied',patron:'19,20',level:1,city:newTown()})
 s.realm.armies[0].heavy=true
 const p=beginBattle(s,id,1)
 expect(attackForecast(p)?.battle.fortified).toBe(true)
 const report=autoAttack(p)
 const n=resolveBattle(report,undefined,namesFor(report))
 expect(n.realm.villages[id]).toMatchObject({status:'Claimed',city:newTown()})
 expect(n.realm.armies[0].tile).toBe(id)
})
it('accounts for reserves when capturing a rival capital',()=>{
 const s=initialState(42)
 s.realm.armies=[{id:1,tile:'20,20',count:90,spent:0,marchCredit:6,heavy:true,walker:true,leader:true,roster:Array(90).fill('line').fill('battery',0,15)}]
 s.troops=95
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const report=autoAttack(beginBattle(s,'19,20',1))
 const left=remaining(report.battle!)
 expect(report.battle!.reserve).toBeLessThan(50)
 expect(left).toBeLessThan(90)
 const n=resolveBattle(report,undefined,namesFor(report))
 expect(n.realm.cities).toContain('19,20')
 expect(n.realm.armies[0].count).toBe(left)
 expect(n.realm.armies[0].roster).toHaveLength(left)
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

it('protects undeployed reserves and keeps wounds on the individual regiments hit',()=>{
 const s=initialState(42),a=s.realm.armies[0]
 a.count=50;s.troops=55
 a.roster=Array(50).fill('line')
 a.honors=Array.from({length:50},(_,i)=>({regiment:1+Math.floor(i/5)}))
 a.wounds=Array(50).fill(0).fill(9,45)
 s.nextRegiment=11
 const f=force(s,{count:10})
 const p=beginBattle(s,f.tile,1)
 const report=deserialize(serialize(autoAttack(p))),hits=report.battle!.received!
 expect(hits.length).toBeGreaterThan(1)
 expect(woundedUnits(report.battle!)).toBe(hits.length+1)
 const n=deserialize(serialize(resolveBattle(report,undefined,namesFor(report)))),army=n.realm.armies[0]
 expect(army.count).toBe(50)
 const units=companyUnits(army)
 for(const r of hits){
   const unit=units.find(u=>u.regiment===r.id)!
   expect(unit.max-unit.hp).toBe(r.before-r.after)
 }
 expect(units[8]).toMatchObject({regiment:9,hp:10,xp:0})
 expect(units[9]).toMatchObject({regiment:10,hp:1,xp:0})
 expect(reserve(n)).toBe(5)
})

it('matches a manual exchange including cover, prior wounds, XP and later healing',()=>{
 const s=initialState(42),a=s.realm.armies[0],f=force(s,{count:5})
 a.count=5;a.roster=Array(5).fill('line');a.honors=a.honors!.slice(0,5)
 a.wounds=Array(5).fill(2)
 const p=beginBattle(s,f.tile,1),b=p.battle!
 // Only two cells are open. Both commanders can fire but cannot reposition.
 b.walls=Array.from({length:cells},(_,i)=>i).filter(i=>i!==55&&i!==56)
 b.cover=[55];b.hills=[];b.troughs=[]
 const [u,v]=b.squads
 u.pos=55;v.pos=56
 let manual=nextRound(act(startCombat(b),u.id,v.pos))
 manual=act(manual,u.id,v.pos)
 const mid=deserialize(serialize({...p,battle:manual})),before=serialize(mid)
 expect(hpLost(manual)).toBeGreaterThan(0)
 expect(manual.squads[0].ap).toBe(0)
 const preview=finishForecast(mid)!
 expect(serialize(mid)).toBe(before)
 expect(preview.damage).toBe(hpLost(preview.battle)-hpLost(manual))
 // The manual unit has already fired this round. The enemy acts next.
 manual=nextRound(manual)
 for(let i=0;i<20&&!result(manual);i++){
   manual=act(manual,u.id,v.pos)
   if(!result(manual))manual=nextRound(manual)
 }
 const report=deserialize(serialize(autoAttack(p)))
 expect(result(manual)).toBe('Victory')
 expect(preview.battle.squads).toEqual(manual.squads)
 expect(preview.battle.received).toEqual(manual.received)
 expect(preview.battle.round).toBe(manual.round)
 expect(report.battle!.squads).toEqual(manual.squads)
 expect(report.battle!.received).toEqual(manual.received)
 expect(hpLost(manual)).toBeGreaterThan(0)
 expect(manual.received).toEqual([expect.objectContaining({before:8,after:manual.squads[0].hp})])
 const n=deserialize(serialize(resolveBattle(report,undefined,namesFor(report))))
 expect(n.realm.armies).toEqual(resolveBattle({...p,battle:manual}).realm.armies)
 expect(n.realm.armies).toEqual(resolveBattle({...mid,battle:preview.battle}).realm.armies)
 const survivor=companyUnits(n.realm.armies[0])[0]
 expect(survivor.max-survivor.hp).toBe(2+hpLost(manual))
 const healed=companyUnits(endTurn(n).realm.armies[0])[0]
 expect(healed.hp).toBe(Math.min(healed.max,survivor.hp+2))
})

it('shows defensive damage by source, keeping garrison hits separate from company wounds',()=>{
 const s=initialState(42),f=force(s,{count:20})
 s.incoming=[{force:f.id,tile:CAPITAL}]
 const p=beginDefense(s),forecast=attackForecast(p)!
 const report=deserialize(serialize(autoAttack(p)))
 expect(forecast.outcome).toBe('Victory')
 expect(forecast.battle).toEqual(report.battle)
 const hits=report.battle!.received!
 expect(hits.some(r=>r.source===1)).toBe(true)
 expect(hits.some(r=>r.source!==undefined&&r.source<=0)).toBe(true)
 const n=deserialize(serialize(resolveBattle(report,undefined,namesFor(report))))
 expect(n.incoming).toBeUndefined()
 const wounds=companyUnits(n.realm.armies[0]).reduce((total,u)=>total+u.max-u.hp,0)
 expect(wounds).toBe(hits.filter(r=>r.source===1).reduce((sum,r)=>sum+r.before-r.after,0))
 expect(n.log[0]).toContain(forecast.damage+' HP taken')
})

it('finishes a live defense only for the current attack and settles it once',()=>{
 const s=initialState(42),f=force(s,{count:20})
 s.incoming=[{force:f.id,tile:CAPITAL}]
 const p=beginDefense(s)
 expect(finishForecast(p)).toBeUndefined()
 const mid={...p,battle:nextRound(startCombat(p.battle!))}
 expect(finishForecast({...mid,incoming:[]})).toBeUndefined()
 const preview=finishForecast(mid)!
 expect(preview.battle.autoResolved).toBe(true)
 expect(preview.outcome).toBe('Victory')
 const report=deserialize(serialize({...mid,battle:preview.battle}))
 expect(finishForecast(report)).toBeUndefined()
 expect(report.incoming).toEqual(s.incoming)
 const n=resolveBattle(report,undefined,namesFor(report))
 expect(n.incoming).toBeUndefined()
 expect(n.campaign.forces).toHaveLength(0)
 expect(resolveBattle(n)).toBe(n)
})

it('can hand off at the reinforcement prompt without counting earlier casualties twice',()=>{
 const s=initialState(42),f=force(s,{count:5})
 s.troops=50
 Object.assign(s.realm.armies[0],{count:45,roster:Array(45).fill('line')})
 const p=beginBattle(s,f.tile,1),b=startCombat(p.battle!)
 b.squads.shift()
 const mid=nextRound(b)
 expect(mid.reinforcing).toBe(true)
 const preview=finishForecast({...p,battle:mid})!
 expect(preview.battle.reserve).toBe(0)
 expect(preview.battle.reinforcing).toBe(false)
 expect(preview.lost).toBe(0)
 expect(remaining(preview.battle)).toBe(40)
 expect(mid.reserve).toBe(5)
})

it('can finish a practice battle while leaving withdrawn units safe',()=>{
 const p=exercise(initialState(42),false,42,true),b=startCombat(p.battle!)
 const mid=withdrawUnit(b,b.squads[0].id)
 expect(mid.withdrawn).toHaveLength(1)
 const preview=finishForecast({...p,battle:mid})!
 expect(preview.battle.withdrawn).toEqual(mid.withdrawn)
 expect(preview.battle.practice).toBe(true)
 expect(preview.outcome).toBeTruthy()
})
