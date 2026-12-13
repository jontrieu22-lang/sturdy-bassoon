import {it,expect} from 'vitest'
import {act,buildCover,chooseDemoRoster,continuePractice,exercise,forecast,nextRound,resolveBattle,stride,unitMax} from '../src/battle'
import {graduate,serviceRecord,xpOf} from '../src/experience'
import {startCombat} from '../src/deployment'
import {deserialize,initialState,serialize} from '../src/game'
import {companyUnits} from '../src/roster'

function arena(){
 const state=exercise(initialState(42))
 const b=state.battle=startCombat(state.battle!)
 b.hills=[];b.cover=[];b.troughs=[];b.walls=[];b.reinforcements=0
 const [first,second]=b.squads,enemy=b.squads.find(u=>u.enemy)!
 first.pos=55;second.pos=56;enemy.pos=57
 b.squads=[first,second,enemy]
 return {state,b,first,second,enemy}
}
it('credits a single assist per contributor and stacks hit, elimination, victory and capture once',()=>{
 const {b,first,second,enemy}=arena()
 const hit=act(b,first.id,enemy.pos)
 hit.squads[0].attacked=false;hit.squads[0].ap=2
 const twice=act(hit,first.id,enemy.pos)
 const won=act(twice,second.id,enemy.pos)
 expect(serviceRecord(won,won.squads[0],true).gains).toEqual({Hit:4,Assist:3,Victory:5})
 expect(serviceRecord(won,won.squads[1],true).gains).toEqual({Hit:2,Elimination:10,Victory:5,Capture:5})
 expect(serviceRecord(won,won.squads[1],false).earned).toBe(17)
 expect(first.gains).toBeUndefined()
})
it('awards each sapper only its own cover layer and excludes damage that would overkill',()=>{
 const {b,first,second,enemy}=arena()
 first.role='sapper';second.role='sapper';enemy.role='rider';enemy.hp=12
 // Rider can only strike the unit on 56 from position 57 with no movement.
 enemy.ap=0
 const half=buildCover(b,first.id,56)
 const full=buildCover(half,second.id,56)
 expect(buildCover(full,first.id,56)).toBe(full)
 const after=nextRound(deserialize(serialize({...initialState(42),battle:full})).battle!)
 expect(after.squads[0].gains).toEqual({Construction:2,Protection:1})
 expect(after.squads[1].gains).toEqual({Upgrade:3,Protection:1})
 full.squads[1].hp=1
 expect(nextRound(full).squads[0].gains).toEqual({Construction:2})
 b.cover=[56]
 expect(nextRound(buildCover(b,first.id,56)).squads[0].gains).toEqual({Upgrade:3,Protection:1})
})
it('applies rank rewards only on exit and blocks missing names and specializations',()=>{
 const {state,b,first,second,enemy}=arena()
 first.xp=Array(5).fill(48);first.hp=11
 second.xp=Array(5).fill(100);second.nickname='Old Guard'
 state.battle=act(b,first.id,enemy.pos)
 expect(forecast(state.battle,state.battle.squads[0],enemy).veteran).toBe(0)
 expect(resolveBattle(state,'Retreat')).toBe(state)
 const choices={ [first.id]:{nickname:'  Riveters  '},[second.id]:{specialty:'Scout' as const} }
 expect(graduate(state.battle,false,{...choices,[first.id]:{nickname:'   '}})).toBeUndefined()
 const retreated=deserialize(serialize(resolveBattle(state,'Retreat',choices)))
 const units=companyUnits(retreated.realm.armies[0])
 expect(units[0]).toMatchObject({xp:50,nickname:'Riveters',hp:11})
 expect(units[1]).toMatchObject({xp:100,specialty:'Scout'})
})
it('carries promotions into fresh practice maps and resets action and contribution counters',()=>{
 const state=chooseDemoRoster(exercise(initialState(42),false,42,true),['line','sapper','rider'])
 const b=state.battle=startCombat(state.battle!)
 const [a,c,d]=b.squads
 a.xp=[23];a.gains={Hit:2};a.attacked=true
 c.xp=[99];c.nickname='Masons';c.gains={Construction:2}
 d.xp=[198];d.nickname='Rooks';d.specialty='Sentinel';d.gains={Hit:2}
 const next=continuePractice(state,{[c.id]:{specialty:'Scout'}},43).battle!
 const [line,sapper,rider]=next.squads
 expect(unitMax(line)).toBe(11)
 expect(line.hp).toBe(11)
 expect(line.gains).toBeUndefined()
 expect(line.attacked).toBeFalsy()
 expect(stride(next,sapper)).toBe(3)
 expect(xpOf(rider)).toBe(200)
 rider.pos=55;line.pos=56
 const enemy=next.squads.find(u=>u.enemy)!
 expect(forecast(next,line,enemy).standard).toBe(1)
 expect(forecast(next,enemy,rider).armor).toBe(1)
 expect(forecast(next,rider,enemy).standard).toBe(0)
})
it('migrates legacy victories once for armies and current battles',()=>{
 const s=exercise(initialState(42))
 delete s.contributionXP
 s.realm.armies[0].squadNames={line:['Ash','Elm']}
 s.realm.armies[0].experience=Array(20).fill(4)
 s.battle!.squads[0].xp=Array(5).fill(2)
 const restored=deserialize(serialize(deserialize(serialize(s))))
 expect(companyUnits(restored.realm.armies[0]).map(u=>u.nickname).slice(0,2)).toEqual(['Ash','Elm'])
 expect(restored.realm.armies[0].experience?.[0]).toBe(100)
 expect(restored.battle!.squads[0]).toMatchObject({hp:11,xp:Array(5).fill(50)})
})
