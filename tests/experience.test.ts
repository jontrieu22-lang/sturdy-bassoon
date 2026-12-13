import {it,expect} from 'vitest'
import {act,grantMove,inRange,maxRange,moveCosts,route,buildCover,chooseDemoRoster,continuePractice,exercise,forecast,nextRound,resolveBattle,stride,unitMax} from '../src/battle'
import {graduate,nextReward,serviceRecord,xpOf} from '../src/experience'
import {canPlace,place,startCombat} from '../src/deployment'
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
 const next=continuePractice(state,{[c.id]:{specialty:'Scout'},[d.id]:{legend:'Standard Bearer',picks:{150:'Courier'}}},43).battle!
 const [line,sapper,rider]=next.squads
 expect(unitMax(line)).toBe(11)
 expect(line.hp).toBe(11)
 expect(line.gains).toBeUndefined()
 expect(line.attacked).toBeFalsy()
 expect(stride(next,sapper)).toBe(3)
 expect(rider.perks).toEqual(['Courier'])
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
it('offers missed perks to existing Elites, caps choices and keeps them through campaign saves',()=>{
 const {state,b,first,enemy}=arena()
 first.xp=[450];first.nickname='Fox';first.specialty='Sentinel'
 const picks={150:'Courier',250:'Mentor',350:'Pathfinder'} as const
 expect(serviceRecord(b,first).perkDue).toEqual([150,250,350])
 expect(graduate(b,false,{[first.id]:{picks:{150:'Courier'}}})).toBeUndefined()
 expect(graduate(b,false,{[first.id]:{picks:{...picks,350:'Courier'}}})).toBeUndefined()
 const decisions={[first.id]:{legend:'Master Tactician' as const,picks,specialty:'Scout' as const}}
 const unit=graduate(b,false,decisions)![0]
 expect(nextReward(unit)).toBeUndefined()
 expect(unitMax(unit)).toBe(11)
 expect(forecast(b,enemy,unit).armor).toBe(1)
 const saved=deserialize(serialize(resolveBattle(state,'Retreat',decisions)))
 expect(companyUnits(saved.realm.armies[0])[0]).toMatchObject({specialty:'Sentinel',legend:'Master Tactician',perks:Object.values(picks)})
})
it('allows Courier transit but never occupation, with Pathfinder waiving only the trough cost',()=>{
 const {b,first,second,enemy}=arena()
 enemy.pos=58;b.troughs=[57];first.ap=1
 first.perks=['Courier']
 expect(moveCosts(b,first).has(57)).toBe(false)
 first.perks.push('Pathfinder')
 expect(moveCosts(b,first).get(57)).toBe(1)
 expect(route(b,55,57)).toEqual([55,56,57])
 expect(moveCosts(b,first).has(second.pos)).toBe(false)
 expect(route(b,55,second.pos)).toEqual([])
 expect(moveCosts(b,first).has(enemy.pos)).toBe(false)
})
it('keeps column D exclusive to Vanguard even on swaps',()=>{
 const {b,first,second}=arena()
 b.deploying=true;first.perks=['Vanguard']
 expect(canPlace(b,58,first)).toBe(true)
 expect(canPlace(b,59,first)).toBe(false)
 expect(canPlace(b,58,second)).toBe(false)
 const moved=place(b,first.id,58)
 expect(moved.squads[0].pos).toBe(58)
 expect(place(moved,first.id,second.pos)).toBe(moved)
})
it('grants Mentor XP once on victory to allies below Elite and shows the next reward',()=>{
 const {b,first,second}=arena()
 first.xp=[149];first.gains={Hit:2}
 expect(nextReward(first)?.xp).toBe(150)
 expect(serviceRecord(b,first).perkDue).toEqual([150])
 first.perks=['Mentor'];first.xp=[199]
 expect(nextReward(first)?.xp).toBe(200)
 first.xp=[200]
 expect(nextReward(first)?.xp).toBe(250)
 b.squads.push({...first,id:999,pos:80})
 expect(serviceRecord(b,second).gains.Mentor).toBeUndefined()
 b.squads=b.squads.filter(u=>!u.enemy)
 expect(serviceRecord(b,second).earned).toBe(8)
 second.xp=[100]
 expect(serviceRecord(b,second).earned).toBe(5)
})
it('requires exactly one Legendary choice at 200, independent of the Elite perks',()=>{
 const {b,first,second,enemy}=arena()
 Object.assign(first,{xp:[198],gains:{Hit:2},nickname:'Old Guard',specialty:'Scout',perks:['Courier']})
 expect(graduate(b,false,{})).toBeUndefined()
 expect(graduate(b,false,{[first.id]:{legend:'Courier' as never}})).toBeUndefined()
 expect(forecast(b,second,enemy).standard).toBe(0)
 const unit=graduate(b,false,{[first.id]:{legend:'Last Stand'}})![0]
 b.squads[0]=unit
 expect(forecast(b,second,enemy).standard).toBe(0)
 expect(graduate(b,false,{[unit.id]:{legend:'Standard Bearer'}})![0].legend).toBe('Last Stand')
 delete unit.legend
 expect(forecast(b,second,enemy).standard).toBe(1)
 expect(serviceRecord(b,unit).legendDue).toBe(true)
})
it('grants movement only once, without restoring attacks or spending normal AP first',()=>{
 const {b,first,second,enemy}=arena()
 first.xp=[200];first.legend='Field Commander'
 second.ap=0;second.attacked=true
 expect(grantMove(b,first.id,enemy.id)).toBe(b)
 const given=grantMove(b,first.id,second.id)
 expect(given.squads[1].commandMove).toBe(true)
 expect(inRange(given,given.squads[1],enemy.pos)).toBe(false)
 const moved=act(given,second.id,45)
 expect(moved.squads[1]).toMatchObject({pos:45,ap:0,attacked:true})
 expect(moveCosts(moved,moved.squads[1]).size).toBe(0)
 expect(grantMove(moved,first.id,second.id)).toBe(moved)
 second.ap=1;second.attacked=false
 expect(act(grantMove(b,first.id,second.id),second.id,45).squads[1].ap).toBe(1)
})
it('awards one rounded Inspiration bonus at distance two, even near two leaders',()=>{
 const {b,first,second}=arena()
 first.xp=[200];first.legend='Inspiring Presence';first.pos=54
 second.pos=52;second.gains={Hit:8}
 b.squads.push({...first,id:999,pos:51})
 expect(serviceRecord(b,second).earned).toBe(10)
 second.pos=55
 expect(serviceRecord(b,second).earned).toBe(8)
})
it('uses one forward slot per tactician for other allies only',()=>{
 const {b,first,second,enemy}=arena()
 b.deploying=true;enemy.pos=65
 first.xp=[200];first.legend='Master Tactician'
 const third={...second,id:999,pos:67}
 b.squads.push(third)
 expect(canPlace(b,59,first)).toBe(false)
 expect(canPlace(b,60,second)).toBe(false)
 const moved=place(b,second.id,59)
 expect(moved.squads[1].pos).toBe(59)
 expect(canPlace(moved,70,third)).toBe(false)
 expect(canPlace(place(moved,second.id,56),70,third)).toBe(true)
})
it.each([1,2])('Last Stand survives a lethal hit at %i HP only once',hp=>{
 const {b,first,second,enemy}=arena()
 b.squads=[first,second,enemy]
 first.pos=0;second.hp=hp;second.xp=[200];second.legend='Last Stand'
 enemy.role='rider';enemy.ap=0
 expect(forecast(b,enemy,second).loss).toBe(hp-1)
 const after=nextRound(b)
 const survivor=after.squads.find(u=>u.id===second.id)!
 expect(survivor).toMatchObject({hp:1,standUsed:true})
 expect(forecast(after,enemy,survivor).loss).toBe(1)
})
it.each([['line',4],['sapper',3],['battery',6]] as const)('extends %s range by one without stacking or bypassing targeting rules',(role,base)=>{
 const {b,first,enemy}=arena()
 first.role=role;first.xp=[200];first.ap=2
 enemy.pos=first.pos+base+1
 expect(inRange(b,first,enemy.pos)).toBe(false)
 first.legend='Eagle Eye'
 expect(inRange(b,first,enemy.pos)).toBe(true)
 expect(forecast(b,first,enemy).drop).toBe(1)
 b.hills=[first.pos]
 expect(maxRange(b,first)).toBe(base+1)
 expect(inRange(b,first,enemy.pos+1)).toBe(false)
 if(role==='battery'){
   expect(inRange(b,first,first.pos+24)).toBe(false)
   expect(inRange(b,{...first,ap:1},enemy.pos)).toBe(false)
 }else{
   b.walls=[first.pos+2]
   expect(inRange(b,first,enemy.pos)).toBe(false)
 }
})
it('only allows ranged Legends to choose Eagle Eye',()=>{
 const {b,first}=arena()
 first.xp=[200];first.nickname='Owls';first.perks=['Courier'];first.specialty='Scout'
 const picks={[first.id]:{legend:'Eagle Eye' as const}}
 first.role='rider'
 expect(graduate(b,false,picks)).toBeUndefined()
 expect(maxRange(b,{...first,legend:'Eagle Eye'})).toBe(1)
 first.role='line'
 expect(graduate(b,false,picks)?.[0].legend).toBe('Eagle Eye')
})
it('offers Sharpshooter only to Legendary ranged units',()=>{
 const {b,first}=arena()
 first.nickname='Lanterns';first.specialty='Scout';first.perks=['Mentor'];first.xp=[200]
 const choices={[first.id]:{legend:'Sharpshooter' as const}}
 first.role='rider'
 expect(graduate(b,false,choices)).toBeUndefined()
 for(const role of ['line','sapper','battery'] as const){
   first.role=role
   expect(graduate(b,false,choices)?.[0].legend).toBe('Sharpshooter')
 }
})
