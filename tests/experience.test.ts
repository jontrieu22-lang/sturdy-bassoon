import {it,expect} from 'vitest'
import {armorValue,overclock,claimPathfinder,reinforce,withdrawUnit,toggleHold,act,grantMove,inRange,maxRange,moveCosts,route,buildCover,chooseDemoRoster,continuePractice,exercise,forecast,nextRound,resolveBattle,stride,unitMax} from '../src/battle'
import {hasLegend,applyPick,promotionOffer,goldCount,isGold,exclusiveRole,learned,type Promotion,type Decision,eligibleLegends,fitsRole,graduate,nextReward,serviceRecord,xpOf} from '../src/experience'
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
 expect(serviceRecord(won,won.squads[0],true).gains).toEqual({Hit:6,Assist:5,Victory:5})
 expect(serviceRecord(won,won.squads[1],true).gains).toEqual({Hit:3,Elimination:10,Victory:5,Capture:8})
 expect(serviceRecord(won,won.squads[1],false).earned).toBe(18)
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
 expect(after.squads[0].gains).toEqual({Construction:4,Protection:2})
 expect(after.squads[1].gains).toEqual({Upgrade:5,Protection:2,Mitigation:1})
 full.squads[1].hp=1
 expect(nextRound(full).squads[0].gains).toEqual({Construction:4})
 b.cover=[56]
 expect(nextRound(buildCover(b,first.id,56)).squads[0].gains).toEqual({Upgrade:5,Protection:2})
})
it('applies rank rewards only on exit and blocks missing names and specializations',()=>{
 const {state,b,first,second,enemy}=arena()
 first.xp=Array(5).fill(48);first.hp=11
 second.xp=Array(5).fill(100);second.nickname='Old Guard'
 state.battle=act(b,first.id,enemy.pos)
 expect(forecast(state.battle,state.battle.squads[0],enemy).veteran).toBe(0)
 expect(resolveBattle(state,'Retreat')).toBe(state)
 const choices={ [first.id]:{nickname:'  Riveters  ',picks:{50:'keep' as const}},[second.id]:{specialty:'Scout' as const} }
 expect(graduate(state.battle,false,{...choices,[first.id]:{nickname:'   '}})).toBeUndefined()
 const retreated=deserialize(serialize(resolveBattle(state,'Retreat',choices)))
 const units=companyUnits(retreated.realm.armies[0])
 expect(units[0]).toMatchObject({xp:51,nickname:'Riveters',hp:11})
 expect(units[1]).toMatchObject({xp:100,specialty:'Scout'})
})
it('carries promotions into fresh practice maps and resets action and contribution counters',()=>{
 const state=chooseDemoRoster(exercise(initialState(42),false,42,true),['line','sapper','rider'])
 const b=state.battle=startCombat(state.battle!)
 const [a,c,d]=b.squads
 a.xp=[23];a.gains={Hit:2};a.attacked=true
 c.xp=[99];c.nickname='Masons';c.gains={Construction:2}
 d.xp=[198];d.nickname='Rooks';d.specialty='Sentinel';d.gains={Hit:2}
 const perk=promotionOffer(b,d,150).first.find(k=>!isGold(k))!
 const legend=promotionOffer(b,applyPick(b,d,150,{key:perk})!,200).first.find(isGold)!
 const next=continuePractice(state,{[a.id]:{picks:{25:'keep'}},[c.id]:{specialty:'Scout',picks:{100:'keep'}},[d.id]:{picks:{150:{key:perk},200:{key:legend}}}},43).battle!
 const [line,sapper,rider]=next.squads
 expect(unitMax(line)).toBe(11)
 expect(line.hp).toBe(11)
 expect(line.gains).toBeUndefined()
 expect(line.attacked).toBeFalsy()
 expect(stride(next,sapper)).toBe(3)
 expect(rider.perks).toEqual([perk])
 expect(rider.legend).toBe(legend)
 expect(xpOf(rider)).toBe(200)
 rider.legend='Standard Bearer';rider.pos=55;line.pos=56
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
it('offers missed perks to existing Elites, rejects repeats and keeps them through campaign saves',()=>{
 const {state,b,first,enemy}=arena()
 first.xp=[450];first.nickname='Fox';first.specialty='Sentinel'
 const perk=promotionOffer(b,first,150).first.find(k=>!isGold(k))!
 const after=applyPick(b,first,150,{key:perk})!
 const legend=promotionOffer(b,after,200).first.find(isGold)!
 const next=applyPick(b,after,200,{key:legend})!
 const second=promotionOffer(b,next,250).first.find(k=>!isGold(k))!
 const picks={150:{key:perk},200:{key:legend},250:{key:second}}
 expect(serviceRecord(b,first).perkDue).toEqual([150,200,250])
 expect(graduate(b,false,{[first.id]:{picks:{150:{key:perk}}}})).toBeUndefined()
 expect(graduate(b,false,{[first.id]:{picks:{...picks,250:{key:perk}}}})).toBeUndefined()
 const decisions={[first.id]:{picks,specialty:'Scout' as const}}
 const unit=graduate(b,false,decisions)![0]
 expect(nextReward(unit)?.xp).toBe(500)
 expect(unitMax(unit)).toBe(12)
 expect(forecast(b,enemy,unit).armor).toBe(1)
 const saved=deserialize(serialize(resolveBattle(state,'Retreat',decisions)))
 expect(companyUnits(saved.realm.armies[0])[0]).toMatchObject({specialty:'Sentinel',legend,perks:[perk,second]})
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
it('keeps columns D and E exclusive to Vanguard even on swaps',()=>{
 const {b,first,second}=arena()
 b.deploying=true;first.perks=['Vanguard']
 expect(canPlace(b,58,first)).toBe(true)
 expect(canPlace(b,59,first)).toBe(true)
 expect(canPlace(b,60,first)).toBe(false)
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
 expect(serviceRecord(b,second).earned).toBe(10)
 second.xp=[100]
 expect(serviceRecord(b,second).earned).toBe(5)
})
it('offers one gold at 200 and never grants a free standard after a regular pick',()=>{
 const {b,first,second,enemy}=arena()
 Object.assign(first,{xp:[198],gains:{Hit:2},nickname:'Old Guard',specialty:'Scout',perks:['Courier']})
 expect(graduate(b,false,{})).toBeUndefined()
 const hand=promotionOffer(b,first,200).first
 expect(hand.filter(isGold)).toHaveLength(1)
 const key=hand.find(k=>!isGold(k))!
 const unit=graduate(b,false,{[first.id]:{picks:{200:{key}}}})![0]
 b.squads[0]=unit
 expect(forecast(b,second,enemy).standard).toBe(0)
 delete unit.reviewedXP
 expect(forecast(b,second,enemy).standard).toBe(1)
 expect(serviceRecord(b,unit).perkDue).toEqual([200])
})
it('grants movement only once in a round, without restoring attacks or spending normal AP first',()=>{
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
 expect(serviceRecord(b,second).earned).toBe(12)
 second.pos=55
 expect(serviceRecord(b,second).earned).toBe(8)
})
it('uses three forward slots per tactician for other allies only',()=>{
 const {b,first,second,enemy}=arena()
 b.deploying=true;enemy.pos=65
 first.xp=[200];first.legend='Master Tactician'
 const third={...second,id:999,pos:67}
 b.squads.push(third)
 expect(canPlace(b,59,first)).toBe(false)
 expect(canPlace(b,60,second)).toBe(false)
 const moved=place(b,second.id,59)
 expect(moved.squads[1].pos).toBe(59)
 expect(canPlace(moved,70,third)).toBe(true)
 const fourth={...second,id:1000,pos:81},fifth={...second,id:1001,pos:88}
 moved.squads.push(fourth,fifth)
 const full=place(moved,third.id,70)
 expect(canPlace(full,92,fifth)).toBe(false)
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
 const picks={[first.id]:{picks:{200:{key:'Eagle Eye' as const}}}}
 first.role='rider'
 expect(graduate(b,false,picks)).toBeUndefined()
 expect(maxRange(b,{...first,legend:'Eagle Eye'})).toBe(1)
 first.role='line'
 expect(eligibleLegends(first)).toContain('Eagle Eye')
})
it('offers Sharpshooter only to Legendary ranged units',()=>{
 const {b,first}=arena()
 first.nickname='Lanterns';first.specialty='Scout';first.perks=['Mentor'];first.xp=[200]
 const choices={[first.id]:{picks:{200:{key:'Sharpshooter' as const}}}}
 first.role='rider'
 expect(graduate(b,false,choices)).toBeUndefined()
 for(const role of ['line','sapper','battery'] as const){
   first.role=role
   expect(eligibleLegends(first)).toContain('Sharpshooter')
 }
})

it('Veteran II restores base-range damage without giving free reach or stacking with Eagle Eye',()=>{
 const {b,first,enemy}=arena()
 enemy.pos=59;first.xp=[74]
 expect(forecast(b,first,enemy).drop).toBe(1)
 first.xp=[75]
 expect(forecast(b,first,enemy).drop).toBe(0)
 expect(inRange(b,first,60)).toBe(false)
 b.hills=[55];enemy.pos=60
 expect(forecast(b,first,enemy).drop).toBe(1)
 first.role='rider';first.ap=0;enemy.pos=44
 expect(forecast(b,first,enemy).charge).toBe(1)
 first.ap=1
 expect(forecast(b,first,enemy).charge).toBe(0)
})
it('requires a distinct legal second legend at 500 and preserves both across saves',()=>{
 const {state,b,first}=arena()
 Object.assign(first,{xp:[497],nickname:'Storm',specialty:'Scout',legend:'Eagle Eye',perks:['Hunter','Guardian','Mentor'],gains:{Hit:3}})
 expect(graduate(b,false,{})).toBeUndefined()
 for(const secondLegend of ['Eagle Eye','Juggernaut','Unstoppable','Thunderous Barrage','Fortress Engineer'] as const)
   expect(graduate(b,false,{[first.id]:{picks:{500:{key:secondLegend}}}})).toBeUndefined()
 const secondLegend=promotionOffer(b,first,500).first[0]
 const decisions={[first.id]:{picks:{500:{key:secondLegend}}}}
 const unit=graduate(b,false,decisions)![0]
 expect(nextReward(unit)).toBeUndefined()
 expect(maxRange(b,unit)).toBe(5)
 const saved=deserialize(serialize(resolveBattle(state,'Retreat',decisions)))
 expect(companyUnits(saved.realm.armies[0])[0]).toMatchObject({legend:'Eagle Eye',secondLegend,xp:500,max:12,perks:['Hunter','Guardian','Mentor']})
})
it('Vanguard and Pathfinder grant movement only, and Courier discounts the first friendly tile',()=>{
 const {b,first,enemy}=arena()
 enemy.pos=65;first.perks=['Vanguard','Pathfinder','Courier']
 const n=startCombat({...b,deploying:true})
 expect(n.squads[0].commandMove).toBe(true)
 const moved=act(n,first.id,58)
 expect(moved.squads[0]).toMatchObject({ap:2,pos:58,courierUsed:true})
 const extra=claimPathfinder(moved,first.id)
 expect(extra.squads[0].commandMove).toBe(true)
 const back=act(extra,first.id,57)
 expect(claimPathfinder(back,first.id)).toBe(back)
 expect(back.squads[0].ap).toBe(2)
})
it('Ambusher and Skirmisher trigger once while Hunter depends on enemy health',()=>{
 const {b,first,enemy}=arena()
 first.perks=['Hunter','Skirmisher','Ambusher']
 expect(forecast(b,first,enemy)).toMatchObject({ambush:2,hunter:0})
 const hit=act(b,first.id,57)
 expect(hit.squads[0]).toMatchObject({ap:1,attacked:true})
 enemy.hp=4
 expect(forecast(hit,hit.squads[0],enemy)).toMatchObject({ambush:0,hunter:1})
 expect(act(hit,first.id,57)).toBe(hit)
})
it('protects allies with Guardian and uses half cover only when stationary',()=>{
 const {b,first,second,enemy}=arena()
 second.perks=['Guardian']
 first.perks=['Entrenched']
 const hit=forecast(b,enemy,first)
 expect(hit.screenLoss).toBe(hit.power-Math.round(hit.power*.6))
 expect(hit.cover).toBe(1)
 first.moved=true
 expect(forecast(b,enemy,first).cover).toBe(0)
})
it('caps mitigation at six and heals a surviving Resilient unit once',()=>{
 const {b,first,second,enemy}=arena()
 first.pos=0;second.role='walker';second.hp=7;second.perks=['Resilient'];second.gains={Mitigation:5}
 enemy.ap=0;enemy.role='rider'
 const hit=forecast(b,enemy,second)
 const after=nextRound(b)
 expect(after.squads[1]).toMatchObject({hp:7-hit.loss+2,recovered:true,gains:{Mitigation:6}})
 const next=nextRound(after)
 expect(next.squads[1].hp).toBe(after.squads[1].hp-forecast(after,after.squads[2],after.squads[1]).loss)
})
it('lets Rear Guard leave from the interior and Relief Force fire on arrival',()=>{
 const {b,second}=arena()
 expect(withdrawUnit(b,second.id)).toBe(b)
 second.perks=['Rear Guard']
 const n=withdrawUnit(b,second.id)
 expect(n.withdrawn).toHaveLength(1)
 n.reserve=5;n.waiting=Array(5).fill('line');n.waitingHonors=Array(5).fill({perks:['Relief Force']});n.reinforcing=true
 const later=reinforce(n,0,56)
 expect(inRange(later,later.squads.at(-1)!,57)).toBe(true)
})
it('fires Overwatch on entry and stops a defeated mover before it can attack',()=>{
 const {b,first,enemy}=arena()
 b.squads=[first,enemy];first.xp=[200];first.legend='Overwatch';enemy.pos=60;enemy.hp=2
 const beats:import('../src/battle').Beat[]=[]
 const n=nextRound(toggleHold(b,first.id),beats)
 expect(n.squads).toHaveLength(1)
 expect(beats.map(x=>x.path)).toEqual([[60,59],[55,59]])
 expect(n.squads[0].hp).toBe(first.hp)
})
it('grants the class bonuses for a killing charge, full sandbags and an absorbed hit',()=>{
 const {b,first,second,enemy}=arena()
 second.xp=[200];second.role='rider';second.legend='Unstoppable';second.ap=0;enemy.hp=1
 expect(act(b,second.id,57).squads[1].ap).toBe(3)
 second.role='sapper';second.ap=2;second.legend='Fortress Engineer'
 expect(buildCover(b,second.id,56).fullCover).toContain(56)
 first.pos=0;second.role='walker';second.legend='Juggernaut';enemy.role='rider';enemy.ap=0
 const after=nextRound(b)
 expect(after.squads[1]).toMatchObject({shieldUsed:true,hp:second.hp})
 expect(forecast(after,after.squads[2],after.squads[1]).loss).toBeGreaterThan(0)
})
it('spends the optional barrage only on confirmation and only damages adjacent enemies',()=>{
 const {b,first,second,enemy}=arena()
 first.role='battery';first.xp=[200];first.legend='Thunderous Barrage'
 enemy.pos=59;second.pos=48
 b.squads.push({...enemy,pos:60,id:900,hp:2},{...enemy,pos:71,id:901})
 expect(act(b,first.id,59).squads).toHaveLength(5)
 const n=act(b,first.id,59,[],true)
 expect(n.squads.find(u=>u.id===900)).toBeUndefined()
 expect(n.squads[1].hp).toBe(second.hp)
 expect(n.squads[3].hp).toBe(enemy.hp)
 expect(n.squads[0].barrageUsed).toBe(true)
})
it('refreshes Field Commander every other round',()=>{
 const {b,first,second,enemy}=arena()
 first.legend='Field Commander';first.xp=[200];enemy.pos=65
 const once=nextRound(grantMove(b,first.id,second.id))
 expect(grantMove(once,first.id,second.id)).toBe(once)
 const twice=nextRound(once)
 expect(grantMove(twice,first.id,second.id)).not.toBe(twice)
})

it('matches every probability boundary and guarantees the same rarity on reroll',()=>{
 for(const [level,percent] of [[25,2],[50,5],[75,10],[100,20],[150,40]] as const){
   expect(Array.from({length:100},(_,i)=>goldCount(level,(i+.5)/100)).filter(Boolean)).toHaveLength(percent)
 }
 const {b,first}=arena()
 for(const role of ['line','sapper','battery','rider','walker','guard'] as const){
   const u={...first,role,perks:['Guardian','Vanguard'] as typeof first.perks}
   for(const level of [25,50,75,100,150,200,250,350,500] as const){
     const {first:hand,other}=promotionOffer(b,u,level)
     expect(other.filter(isGold)).toHaveLength(hand.filter(isGold).length)
     for(const cards of [hand,other]){
       expect(new Set(cards).size).toBe(3)
       expect(cards.some(k=>fitsRole(u,k))).toBe(true)
       expect(cards.every(k=>!learned(u).includes(k)&&(!exclusiveRole(k)||exclusiveRole(k)===role))).toBe(true)
       if(level>=200)expect(cards.filter(isGold)).toHaveLength(level===200?1:level===250?2:3)
     }
   }
 }
})
it('preserves offers after reload and rejects unoffered, retired or discarded choices',()=>{
 const {state,b,first}=arena()
 Object.assign(first,{xp:[149],gains:{Hit:3},specialty:'Scout',nickname:'Fog'})
 const {first:hand,other}=promotionOffer(b,first,150)
 const saved=deserialize(serialize(state)).battle!
 expect(promotionOffer(saved,saved.squads[0],150)).toEqual({first:hand,other,canReroll:true})
 const rerolled={150:true} as const
 for(const key of ['Hunter','Mentor','Courier','Relief Force','Rear Guard',other.find(k=>!hand.includes(k))!] as const){
   expect(graduate(b,false,{[first.id]:{picks:{150:{key}}}})).toBeUndefined()
 }
 expect(graduate(b,false,{[first.id]:{picks:{150:{key:hand.find(k=>!other.includes(k))!}},rerolled}})).toBeUndefined()
 expect(learned(graduate(b,false,{[first.id]:{picks:{150:{key:other[0]}},rerolled}})![0])).toContain(other[0])
})
it('retains previously earned retired perks and legends across campaign saves',()=>{
 const {state,first}=arena()
 const honors={nickname:'Old Guard',specialty:'Sentinel',perks:['Courier','Rear Guard','Hunter'],legend:'Master Tactician',secondLegend:'Inspiring Presence'}
 Object.assign(first,honors,{xp:[500]})
 const returned=deserialize(serialize(resolveBattle(state,'Retreat')))
 expect(companyUnits(returned.realm.armies[0])[0]).toMatchObject(honors)
})
it('allows Veteran II reinforcements to fire and folds Courier transit into Pathfinder',()=>{
 const {b,first,second,enemy}=arena()
 first.perks=['Pathfinder'];first.ap=1;enemy.pos=60
 expect(moveCosts(b,first).get(58)).toBe(1)
 expect(moveCosts(b,first).has(second.pos)).toBe(false)
 b.reinforcing=true;b.reserve=5;b.waiting=Array(5).fill('line')
 for(const xp of [74,75,200]){
   b.waitingXP=Array(5).fill(xp)
   const n=reinforce(b,0,45)
   expect(inRange(n,n.squads.at(-1)!,46)).toBe(xp>=75)
 }
})
it('activates lucky gold immediately and saves it before the naming milestone',()=>{
 const {state,b,first}=arena()
 first.xp=[23];first.gains={Hit:3}
 for(let id=1;id<=5000;id++){
   first.regiment=id
   if(promotionOffer(b,first,25).first.includes('Eagle Eye'))break
 }
 const deferred=graduate(b,false,{},true)![0]
 expect(serviceRecord(b,{...deferred,gains:{}},false).perkDue).toEqual([25])
 const choices={[first.id]:{picks:{25:{key:'Eagle Eye'}}}} as const
 const trained=graduate(b,false,choices)![0]
 expect(maxRange(b,trained)).toBe(maxRange(b,first)+1)
 const n=deserialize(serialize(resolveBattle(state,'Retreat',choices)))
 const unit=companyUnits(n.realm.armies[0]).find(u=>u.legend==='Eagle Eye')
 expect(unit).toMatchObject({xp:26,reviewedXP:26})
 expect(unit?.nickname).toBeFalsy()
})
it('offers three distinct choices through nine lucky promotions for every role',()=>{
 for(const role of ['line','sapper','battery','rider','walker','guard'] as const){
   const {state,b,first}=arena()
   first.role=role
   let unit=first
   const levels=[25,50,75,100,150,200,250,350,500] as const
   for(const level of levels){
     // Vary the battlefield between promotions to exercise the rare all-gold path.
     for(let i=0;i<2000;i++){
       b.hills=[i%121,Math.floor(i/121)]
       if(promotionOffer(b,unit,level).first.some(isGold))break
     }
     const {first:hand,other}=promotionOffer(b,unit,level)
     for(const cards of [hand,other]){
       expect(new Set(cards).size).toBe(3)
       expect(cards.every(k=>!learned(unit).includes(k))).toBe(true)
     }
     const key=hand.find(isGold)!
     expect(key).toBeDefined()
     unit=applyPick(b,unit,level,{key})!
     expect(applyPick(b,unit,level,{key})).toBeUndefined()
   }
   expect(new Set(learned(unit)).size).toBe(9)
   for(const key of learned(unit))expect(isGold(key)&&hasLegend(unit,key)).toBe(true)
   Object.assign(first,unit,{xp:[500],reviewedXP:500,nickname:'Falcon',specialty:'Scout'})
   const saved=deserialize(serialize(resolveBattle(state,'Retreat')))
   expect(learned(companyUnits(saved.realm.armies[0]).find(u=>u.nickname==='Falcon')!)).toEqual(learned(unit))
 }
})
it('adds a fifth regular perk without losing any prior abilities',()=>{
 const {b,first}=arena()
 first.perks=['Ambusher','Guardian','Vanguard','Resilient']
 first.legend='Eagle Eye';first.secondLegend='Last Stand'
 const key=promotionOffer(b,first,150).first.find(k=>!isGold(k))!
 const next=applyPick(b,first,150,{key})!
 expect(next.perks).toEqual([...first.perks,key])
 expect(learned(next)).toEqual(expect.arrayContaining(learned(first)))
})
it('combines new support and combat perks beyond the old slot limit',()=>{
 const {b,first,second,enemy}=arena()
 first.legend='Steady Nerves';first.secondLegend='Crossfire'
 first.additionalLegends=['Breach','Rally','Quickstep','Second Wind']
 first.hp=2;enemy.hp=1;enemy.contributors=[second.id];b.cover=[57]
 expect(forecast(b,first,enemy)).toMatchObject({condition:1,crossfire:1,stripsCover:true})
 const n=act(b,first.id,57)
 expect(n.cover).toEqual([])
 expect(n.squads[0].ap).toBe(1)
 expect(n.squads[1].commandMove).toBe(true)
 enemy.pos=65;enemy.ap=0
 expect(nextRound(b).squads[0].commandMove).toBe(true)
})
it('checks stationary perks and the reduced artillery blind spot',()=>{
 const {b,first,enemy}=arena()
 first.perks=['Marksman']
 expect(forecast(b,first,enemy).power).toBe(forecast(b,{...first,moved:true},enemy).power+1)
 first.role='walker';first.perks=['Anchored']
 expect(armorValue(b,first)).toBe(3)
 expect(armorValue(b,{...first,moved:true})).toBe(2)
 first.role='battery';first.perks=['Close Support']
 expect(inRange(b,first,57)).toBe(true)
 expect(inRange(b,first,56)).toBe(false)
})
it('lets guards coordinate and trade health for AP once',()=>{
 const {b,first,second,enemy}=arena()
 first.role=second.role='guard';first.perks=['Swarm Tactics'];first.legend='Overclock'
 expect(forecast(b,first,enemy).classBonus).toBe('Swarm Tactics')
 const n=overclock(b,first.id)
 expect(n.squads[0]).toMatchObject({hp:first.hp-2,ap:first.ap+2})
 expect(overclock(n,first.id)).toBe(n)
})
it('builds flanking cover and retains one attack without a second construction',()=>{
 const {b,second,enemy}=arena()
 second.role='sapper';second.perks=['Rapid Construction'];second.legend='Field Architect'
 const n=buildCover(b,second.id,56)
 expect(n.cover).toEqual(expect.arrayContaining([45,56,67]))
 expect(buildCover(n,second.id,56)).toBe(n)
 expect(act(n,second.id,enemy.pos).squads[2].hp).toBeLessThan(enemy.hp)
})
it('rewards a long cavalry charge and allows one half-strength follow-up',()=>{
 const {b,first,second,enemy}=arena()
 first.role='rider';first.ap=3;first.perks=['Shock Cavalry'];first.legend='Chain Charge'
 second.enemy=true;second.pos=60;second.hp=1;enemy.pos=61
 const moved=act(b,first.id,59)
 expect(forecast(moved,moved.squads[0],second).classBonus).toBe('Shock Cavalry')
 const follow=act(act(moved,first.id,60),first.id,60)
 const rider=follow.squads[0]
 expect(rider.chainReady).toBe(true)
 const full=forecast(follow,{...rider,chainReady:false},enemy).uncapped
 const after=act(follow,first.id,61)
 expect(after.squads[0].attacked).toBe(true)
 expect(after.squads.find(u=>u.id===enemy.id)?.hp).toBe(enemy.hp-Math.ceil(full/2))
})
