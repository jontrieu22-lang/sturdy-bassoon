import {healthCap} from '../src/roster'
import {reserveStart} from './reserves'
import {startCombat,place,formation} from '../src/deployment'
import {battlefield,cells,openLayouts} from '../src/battleMap'
import {it,expect} from 'vitest'
import {arrivalTiles,reinforce,withdrawUnit,fieldLimit,swapReserve,skipReserves,retreatCost,resourcesLeft,coverLevel,buildCover,renameSquad,isVeteran,toggleHold,canAct,continuePractice,practiceMap,chooseDemoRoster,moveCosts,maxHP,forecast,type Beat,range,route,beginBattle,exercise,act,damage,reach,inRange,stride,nextRound,remaining,result,resolveBattle} from '../src/battle'
import {initialState,serialize,deserialize,visibleTiles} from '../src/game'
import {reserve,speed} from '../src/realm'
const demo=()=>{const s=exercise(initialState(42));s.battle=startCombat(s.battle!);return s}
it('opens with four squads and spends AP only on legal moves',()=>{
 const s=demo(),b=s.battle!,u=b.squads[0]
 expect(b.squads.filter(x=>!x.enemy).map(x=>x.hp)).toEqual([10,10,12,8])
 expect(act(b,u.id,b.walls[0])).toBe(b)
 expect(act(b,u.id,b.squads[1].pos)).toBe(b)
 expect(act(b,u.id,120)).toBe(b)
 const n=act(b,u.id,u.pos+1)
 expect(n.squads[0].ap).toBe(1)
 expect(deserialize(serialize({...s,battle:n})).battle).toEqual(n)
 expect(b.squads[0].ap).toBe(2)
})
it('cover reduces damage and attacking ends an activation',()=>{
 const b=demo().battle!,u=b.squads[0],v=b.squads.find(x=>x.enemy)!
 v.pos=u.pos+2;b.cover=[]
 expect(damage(b,u,v)).toBe(4)
 b.cover=[v.pos]
 const n=act(b,u.id,v.pos)
 expect(n.squads[0].ap).toBe(0)
 expect(n.squads.find(x=>x.id===v.id)?.hp).toBe(7)
 expect(act(n,u.id,v.pos)).toBe(n)
})
it('automatically claims the village after a manual victory and preserves casualties',()=>{
 const s=demo()
 let b=s.battle!
 for(let round=0;round<25&&!result(b);round++){
   for(const u of b.squads.filter(x=>!x.enemy)){
     const enemies=b.squads.filter(v=>v.enemy).sort((a,c)=>a.hp-c.hp)
     let current=u
     if(!enemies.some(v=>inRange(b,current,v.pos))){
       const step=[...reach(b,u.pos,stride(b,u))].find(([pos])=>enemies.some(v=>inRange(b,{...u,pos,ap:u.ap-1},v.pos)))
       if(step){b=act(b,u.id,step[0]);current=b.squads.find(x=>x.id===u.id)!}
     }
     const enemy=enemies.find(v=>inRange(b,current,v.pos))
     if(enemy)b=act(b,u.id,enemy.pos)
   }
   b=nextRound(b)
 }
 expect(result(b)).toBe('Victory')
 const ended=resolveBattle({...s,battle:b},undefined,Object.fromEntries(b.squads.map(u=>[u.id,{picks:{25:'keep'}}])))
 expect(ended.realm.gold).toBe(s.realm.gold+25)
 expect(ended.stock.materials).toBe(s.stock.materials+60)
 expect(ended.realm.villages[b.target].status).toBe('Claimed')
 expect(ended.realm.armies[0].tile).toBe(b.target)
 expect(ended.troops).toBe(remaining(b))
 expect(ended.battle).toBeUndefined()
 expect(reserve(ended)).toBe(0)
 expect(resolveBattle(ended)).toBe(ended)
})
it('supports defeat and retreat without claiming a village',()=>{
 const s=demo()
 let b=s.battle!
 for(let i=0;i<20&&!result(b);i++)b=nextRound(b)
 expect(result(b)).toBe('Defeat')
 const lost=resolveBattle({...s,battle:b})
 expect(lost.realm.armies).toHaveLength(0)
 expect(lost.troops).toBe(0)
 const n=resolveBattle(s,'Retreat')
 expect(n.realm.armies[0].spent).toBe(speed(n,n.realm.armies[0]))
 expect(n.realm.villages[b.target].status).toBe('Neutral')
})
it('stages reinforcements for a large city encounter and captures it once',()=>{
 const s=reserveStart(7)
 s.troops=98
 s.realm.armies.push({id:1,count:93,tile:'20,20',spent:0,heavy:false,leader:false})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const n=beginBattle(s,'19,20',1),b=startCombat(n.battle!)
 expect(b.reserve).toBe(53)
 expect(b.reinforcements).toBe(20)
 b.squads.shift()
 const phase=nextRound(b)
 expect(phase.reinforcing).toBe(true)
 expect(skipReserves(phase).reserve).toBe(53)
 expect(nextRound(phase)).toBe(phase)
 const later=reinforce(phase,1,arrivalTiles(phase)[0])
 expect(later.squads.at(-1)?.attacked).toBe(true)
 expect(later.reserve).toBe(48)
 later.squads=later.squads.filter(x=>!x.enemy);later.reinforcements=0
 const won=resolveBattle({...n,battle:later})
 expect(won.realm.cities).toContain('19,20')
 expect(reserve(won)).toBe(5)
})
it('supports a cavalry move, single strike and withdrawal',()=>{
 const b=demo().battle!,c=b.squads.find(u=>u.role==='rider'&&!u.enemy)!,v=b.squads.find(u=>u.enemy)!
 b.walls=[];b.cover=[];b.troughs=[];b.squads=[c,v];c.pos=33;v.pos=36
 const moved=act(b,c.id,35)
 const hit=act(moved,c.id,36)
 expect(hit.squads[0].ap).toBe(2)
 expect(hit.squads[1].hp).toBe(4)
 expect(act(hit,c.id,36)).toBe(hit)
 const back=act(hit,c.id,33)
 expect(back.squads[0].pos).toBe(33)
 expect(back.squads[0].ap).toBe(1)
})
it('uses the same damage from every side for both teams',()=>{
 const b=demo().battle!
 b.cover=[];b.walls=[];b.bonus=1
 for(const enemy of [false,true]){
   const v={...b.squads[0],pos:60,enemy,role:'line' as const}
   for(const kind of ['line','rider','battery'] as const){
     const distance=kind==='rider'?1:3
     for(const step of [-11,-1,1,11]){
       const u={...v,enemy:!enemy,role:kind,hp:maxHP[kind],pos:60+distance*step}
       for(const role of ['line','rider','battery','sapper'] as const){
         const expected={line:4,rider:role==='sapper'?4:6,battery:6}[kind]-Number(role==='sapper')
         expect(damage(b,u,{...v,role})).toBe(expected)
       }
     }
   }
 }
})
it('applies cover and distant volley penalties together',()=>{
 const b=demo().battle!,u=b.squads[0],v=b.squads.find(x=>x.enemy)!
 u.pos=33;v.pos=37;b.walls=[];b.cover=[];b.hills=[]
 expect(inRange(b,u,v.pos)).toBe(true)
 expect(damage(b,u,v)).toBe(3)
 b.cover=[v.pos];expect(damage(b,u,v)).toBe(2)
 expect(act(b,u.id,v.pos).squads.find(x=>x.id===v.id)?.hp).toBe(8)
 v.pos=38;expect(inRange(b,u,v.pos)).toBe(false)
})
it('arc artillery ignores walls but cannot fire close or after moving',()=>{
 const b=demo().battle!,u=b.squads.find(x=>x.role==='battery')!
 u.pos=55;b.walls=[57]
 expect(inRange(b,u,56)).toBe(false)
 expect(inRange(b,u,61)).toBe(true)
 expect(inRange(b,{...u,role:'line'},59)).toBe(false)
 const moved=act(b,u.id,56)
 expect(inRange(moved,moved.squads.find(x=>x.id===u.id)!,61)).toBe(false)
})
it('plays legal paths around walls and occupied squares',()=>{
 const b=demo().battle!,beats:Beat[]=[]
 b.squads.forEach(u=>u.pos-=22)
 b.troughs=[];b.walls=[34]
 expect(route(b,33,35)).toEqual([])
 b.squads=b.squads.filter(u=>u.pos!==22)
 const path=route(b,33,35)
 expect(path).toHaveLength(5)
 for(const [i,p] of path.entries())if(i){
   expect(range(path[i-1],p)).toBe(1)
   expect([34,...b.squads.map(u=>u.pos)]).not.toContain(p)
 }
 b.walls=[]
 const u=b.squads[0]
 expect(act(b,u.id,35,beats)).toEqual(act(b,u.id,35))
 expect(beats[0].path).toEqual([33,34,35])
})
it('shows enemy cavalry approach, attack and withdrawal in order',()=>{
 const b=demo().battle!,beats:Beat[]=[]
 const rider=b.squads.find(u=>u.enemy&&u.role==='rider')!
 b.squads=[b.squads[0],rider]
 b.squads[0].pos=33;rider.pos=37;b.troughs=[]
 b.walls=[];b.cover=[]
 const end=nextRound(b,beats)
 expect(end).toEqual(nextRound(b))
 expect(beats.map(x=>!!x.loss)).toEqual([false,true,false])
 expect(beats[0].path.at(-1)).toBe(beats[1].path[0])
 expect(beats[2].before.squads[0].hp).toBe(10-beats[1].loss)
 expect(beats[2].path.at(-1)).toBe(end.squads[1].pos)
})
it('opens Ironbridge with eight distinct playable starting positions',()=>{
 const b=exercise(initialState(42),true).battle!
 expect(b.name).toBe('Ironbridge')
 expect(result(b)).toBeNull()
 expect(new Set(b.squads.map(u=>u.pos)).size).toBe(8)
 for(const u of b.squads){
   expect(b.walls).not.toContain(u.pos)
   expect(reach(b,u.pos,1).size).toBeGreaterThan(0)
 }
})
it('blocks the whole artillery square even on hills and across diagonals',()=>{
 const b=demo().battle!
 b.walls=[];b.hills=[60]
 for(const enemy of [false,true]){
   const u={...b.squads[0],role:'battery' as const,pos:60,enemy}
   for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)expect(inRange(b,u,60+x+y*11)).toBe(Math.abs(x)===3||Math.abs(y)===3)
   expect(inRange(b,u,60+4+3*11)).toBe(true)
   expect(inRange(b,u,60+5+3*11)).toBe(false)
   expect(inRange(b,u,60+5+5*11)).toBe(false)
 }
})
it('applies the cavalry multiplier before cover even at low health and zero AP',()=>{
 const b=demo().battle!
 const rider=b.squads.find(u=>!u.enemy&&u.role==='rider')!
 const target=b.squads.find(u=>u.enemy)!
 b.squads=[rider,target];b.walls=[];b.cover=[56];b.bonus=1
 rider.pos=55;rider.ap=0;target.pos=56
 for(const kind of ['line','rider','battery','sapper'] as const){
   target.role=kind;target.hp=maxHP[kind]
   rider.hp=1
   const loss=1
   expect(forecast(b,rider,target)).toMatchObject({base:4,multiplier:kind==='sapper'?1:1.5,power:kind==='sapper'?1:2,cover:1,loss})
   expect(act(b,rider.id,target.pos).squads[1].hp).toBe(target.hp-loss)
 }
})
it('applies the wounded artillery preview exactly when firing',()=>{
 const b=demo().battle!,u=b.squads[0],v=b.squads.find(x=>x.enemy)!
 b.squads=[u,v];b.walls=[];b.cover=[37];b.bonus=1
 u.pos=33;u.role='battery';u.hp=2;v.pos=37
 const preview=forecast(b,u,v)
 expect(preview.loss).toBe(1)
 expect(act(b,u.id,v.pos).squads[1].hp).toBe(v.hp-preview.loss)
})
it('spends multiple AP on a single legal path with an obstacle detour',()=>{
 const b=demo().battle!,u=b.squads[0],beats:Beat[]=[]
 b.squads=[u,b.squads.find(v=>v.enemy)!]
 u.pos=33;b.walls=[34];b.troughs=[]
 expect(moveCosts(b,u).get(35)).toBe(2)
 expect(act(b,u.id,38)).toBe(b)
 const n=act(b,u.id,35,beats)
 expect(n.squads[0]).toMatchObject({pos:35,ap:0})
 expect(beats[0].path).toHaveLength(5)
 expect(beats[0].path).not.toContain(34)
 u.role='rider';u.ap=3
 expect(moveCosts(b,u).get(37)).toBe(3)
 expect(act(b,u.id,37).squads[0].ap).toBe(0)
})
it('extends ranged attacks on hills but preserves melee and minimum range',()=>{
 const b=demo().battle!,u=b.squads[0]
 b.walls=[];b.hills=[44];u.pos=44
 expect(inRange(b,u,49)).toBe(true)
 expect(inRange(b,{...u,role:'battery'},51)).toBe(true)
 expect(inRange(b,{...u,role:'battery'},46)).toBe(false)
 expect(inRange(b,{...u,role:'rider'},46)).toBe(false)
 b.hills=[]
 expect(inRange(b,u,49)).toBe(false)
})
it('charges a full extra AP for entering a trough and animates cheaper detours',()=>{
 const b=demo().battle!,u=b.squads[0],beats:Beat[]=[]
 b.walls=[];b.troughs=[46];u.pos=45;u.specialty='Scout'
 expect(moveCosts(b,u).get(46)).toBe(2)
 expect(act(b,u.id,46).squads[0].ap).toBe(0)
 expect(act(b,u.id,47,beats).squads[0].ap).toBe(0)
 expect(beats[0].path).not.toContain(46)
 u.ap=1
 expect(act(b,u.id,46)).toBe(b)
})
it('limits artillery at close range and reduces long shots on both sides',()=>{
 const b=demo().battle!
 b.bonus=1;b.cover=[];b.hills=[]
 for(const enemy of [true,false]){
   const u={...b.squads[0],enemy,role:'battery' as const,pos:44},v={...b.squads[1],enemy:!enemy,pos:48}
   expect(inRange(b,u,46)).toBe(false)
   expect(inRange(b,u,47)).toBe(true)
   expect(inRange(b,u,48)).toBe(true)
   expect(damage(b,u,v)).toBe(6)
   expect(damage(b,u,{...v,pos:50})).toBe(5)
 }
})
it('keeps every layout connected with open deployment lanes',()=>{
 expect(cells).toBe(121)
 const b=demo().battle!
 b.squads=[]
 const names=new Set<string>()
 for(const fortified of [false,true])for(let seed=0;seed<50;seed++){
   const map=battlefield(seed,fortified)
   names.add(map.layout)
   const ground=[...map.hills,...map.troughs,...map.cover,...map.walls]
   expect(new Set(ground).size).toBe(ground.length)
   expect(ground.every(p=>p>=0&&p<cells&&p%11!==0&&p%11!==10)).toBe(true)
   expect(reach({...b,...map},0,cells).size).toBe(cells-map.walls.length-1)
 }
 expect(names).toEqual(new Set([...openLayouts,'Foundry gates']))
})
it('limits city protection to defenders holding the fortified columns',()=>{
 const b=demo().battle!,u=b.squads[0],v=b.squads.find(x=>x.enemy)!
 u.pos=59;v.pos=62;b.cover=[]
 const base=damage(b,u,v)
 b.fortified=true
 expect(damage(b,u,v)).toBe(base-1)
 expect(forecast(b,u,v).detail).toContain('city defense')
 u.pos--;v.pos--
 expect(damage(b,u,v)).toBe(base)
})
it('varies terrain within each district and keeps the same seed reproducible',()=>{
 for(const [city,bridge] of [[false,false],[true,false],[false,true]]){
   const boards=new Set<string>()
   for(let seed=0;seed<100;seed++){
     const map=battlefield(seed,city,bridge)
     expect(battlefield(seed,city,bridge)).toEqual(map)
     boards.add(JSON.stringify([map.walls,map.cover,map.hills,map.troughs].map(a=>a.sort((x,y)=>x-y))))
   }
   expect(boards.size).toBe(100)
 }
})
it('allows free deployment only before battle and persists custom positions',()=>{
 const s=exercise(initialState(42)),b=s.battle!,u=b.squads[0]
 expect(nextRound(b)).toBe(b)
 expect(act(b,u.id,u.pos+1)).toBe(b)
 expect(place(b,u.id,3)).toBe(b)
 expect(place(b,u.id,b.walls[0])).toBe(b)
 for(const shape of ['Line','Wedge','Spread'] as const){
   const n=formation(b,shape)
   expect(new Set(n.squads.map(x=>x.pos)).size).toBe(n.squads.length)
   expect(n.squads.filter(x=>x.enemy)).toEqual(b.squads.filter(x=>x.enemy))
   expect(n.squads.every(x=>!n.walls.includes(x.pos))).toBe(true)
 }
 const custom=place(b,u.id,0)
 expect(custom.squads[0]).toEqual({...u,pos:0})
 expect(deserialize(serialize({...s,battle:custom})).battle).toEqual(custom)
 const live=startCombat(custom)
 expect(place(live,u.id,1)).toBe(live)
 expect(formation(live,'Line')).toBe(live)
})
it('lets demo players customize six squads against larger opposing forces',()=>{
 for(const bridge of [false,true]){
   const s=exercise(initialState(42),bridge,19,true)
   const n=chooseDemoRoster(s,['rider','battery','line','line','line','rider'])
   const b=n.battle!
   expect(remaining(b)).toBe(30)
   expect(remaining(b,true)).toBe(bridge?40:35)
   expect(b.squads[0]).toMatchObject({role:'rider',ap:3})
   expect(n.realm.armies[0].roster?.length).toBe(30)
   expect(new Set(b.squads.map(u=>u.pos)).size).toBe(b.squads.length)
   expect(b.squads.every(u=>!b.walls.includes(u.pos))).toBe(true)
   expect(b.squads.filter(u=>u.enemy)).toEqual(s.battle!.squads.filter(u=>u.enemy))
 }
})
it('allows one adjacent cavalry strike after a full 6-tile move',()=>{
 const b=demo().battle!,r=b.squads.find(u=>!u.enemy&&u.role==='rider')!
 const [v,w]=b.squads.filter(u=>u.enemy)
 b.squads=[r,v,w];b.walls=[];b.troughs=[];b.cover=[]
 r.pos=36;v.pos=43;w.pos=53
 const moved=act(b,r.id,42),spent=moved.squads[0]
 expect(spent).toMatchObject({pos:42,ap:0})
 expect(canAct(moved,spent)).toBe(true)
 expect(act(moved,r.id,41)).toBe(moved)
 expect(inRange(moved,spent,44)).toBe(false)
 for(const enemy of [v,w]){
   const hit=act(moved,r.id,enemy.pos)
   expect(hit.squads.find(x=>x.id===enemy.id)?.hp).toBe(enemy.hp-6)
   expect(hit.squads[0]).toMatchObject({attacked:true,ap:1})
   expect(canAct(hit,hit.squads[0])).toBe(true)
   expect(act(hit,r.id,40).squads[0]).toMatchObject({attacked:true,ap:0,pos:40})
   expect(act(hit,r.id,enemy===v?w.pos:v.pos)).toBe(hit)
 }
 expect(inRange(moved,{...spent,role:'line'},43)).toBe(false)
 expect(inRange(moved,{...spent,role:'battery'},46)).toBe(false)
})

it('holds a squad without spending AP, persists it and clears holds next round',()=>{
 const s=demo(),b=s.battle!,u=b.squads[0],enemy=b.squads.find(v=>v.enemy)!
 b.walls=[];b.troughs=[];enemy.pos=u.pos+2
 const moved=act(b,u.id,u.pos+1)
 const held=deserialize(serialize({...s,battle:toggleHold(moved,u.id)})).battle!
 const unit=held.squads[0]
 expect(unit.ap).toBe(1)
 expect(moveCosts(held,unit).size).toBe(0)
 expect(act(held,u.id,enemy.pos)).toBe(held)
 expect(toggleHold(held,enemy.id)).toBe(held)
 const resumed=toggleHold(held,u.id)
 expect(act(resumed,u.id,enemy.pos).squads[0].attacked).toBe(true)
 expect(nextRound(held).squads.every(v=>!v.holding)).toBe(true)
})

it('spends one AP and the attack to build and later upgrade cover for either side',()=>{
 const state=demo(),b=state.battle!,[u,ally]=b.squads,foe=b.squads.find(x=>x.enemy)!
 b.squads=[u,ally,foe];u.role='sapper';u.pos=55;ally.pos=56;foe.pos=66
 b.walls=[44];b.cover=[];b.troughs=[];b.hills=[]
 for(const pos of [44,54,57,66])expect(buildCover(b,u.id,pos)).toBe(b)
 expect(buildCover(b,ally.id,56)).toBe(b)
 expect(buildCover(toggleHold(b,u.id),u.id,55).cover).toEqual([])
 const half=buildCover(b,u.id,56)
 expect(half.squads[0]).toMatchObject({ap:1,attacked:true})
 expect(damage(half,foe,ally)).toBe(3)
 expect(act(half,u.id,66)).toBe(half)
 expect(buildCover(half,u.id,56)).toBe(half)
 const later=nextRound(half)
 const full=buildCover(later,u.id,56)
 expect(full.fullCover).toEqual([56])
 expect(forecast(full,foe,ally)).toMatchObject({cover:2,loss:2})
 expect(damage(full,ally,{...foe,pos:56})).toBe(2)
 expect(deserialize(serialize({...state,battle:full})).battle).toEqual(full)
 expect(buildCover(nextRound(full),u.id,56).fullCover).toEqual([56])
})
it('keeps a surviving squad nickname across battles and grants veteran damage instead of extra AP',()=>{
 const state=demo(),b=state.battle!,u=b.squads[0]
 u.xp=Array(5).fill(50);u.hp=11
 const named=renameSquad(b,u.id,'  Riveters  ')
 const n=deserialize(serialize(resolveBattle({...state,battle:named},'Retreat')))
 n.realm.armies[0].spent=0
 const again=startCombat(beginBattle(n,b.target,b.company).battle!)
 const returned=again.squads.find(v=>v.nickname==='Riveters')!
 expect(returned).toMatchObject({role:'line',ap:3,hp:11}) // Opening initiative, like every attacker
 expect(forecast(again,returned,again.squads.find(u=>u.enemy)!).veteran).toBe(1)
 expect(isVeteran(returned)).toBe(true)
 expect(nextRound(again).squads.find(v=>v.id===returned.id)?.ap).toBe(2)
})

it('enforces practice budgets and resizes both companies without changing defenders',()=>{
 for(const bridge of [false,true]){
   const s=exercise(initialState(42),bridge,19,true)
   expect(chooseDemoRoster(s,[])).toBe(s)
   expect(chooseDemoRoster(s,Array(7).fill('battery'))).toBe(s)
   const large=chooseDemoRoster(s,Array(8).fill('line'))
   const b=large.battle!
   expect(remaining(b)).toBe(40)
   expect(large.realm.armies[0].roster).toHaveLength(40)
   expect(new Set(b.squads.map(u=>u.id)).size).toBe(b.squads.length)
   expect(new Set(b.squads.map(u=>u.pos)).size).toBe(b.squads.length)
   expect(b.squads.every(u=>!b.walls.includes(u.pos))).toBe(true)
   for(const shape of ['Line','Spread','Wedge'] as const){
     const slots=formation(b,shape).squads.filter(u=>!u.enemy).map(u=>u.pos)
     expect(new Set(slots).size).toBe(8)
     expect(slots.every(p=>p>=0&&p<cells&&!b.walls.includes(p))).toBe(true)
   }
   const small=chooseDemoRoster(large,['sapper'])
   expect(small.troops).toBe(5)
   expect(small.realm.armies[0].count).toBe(5)
   expect(remaining(small.battle!)).toBe(5)
   expect(small.battle!.squads.filter(u=>u.enemy)).toEqual(s.battle!.squads.filter(u=>u.enemy))
 }
 const campaign=exercise(initialState(42))
 expect(chooseDemoRoster(campaign,['line'])).toBe(campaign)
})

it('leaves room to maneuver from forward deployment on standard practice maps',()=>{
 const state=initialState(42)
 for(let seed=0;seed<50;seed++){
   const s=chooseDemoRoster(exercise(state,false,seed,true),['line','rider','battery','sapper'])
   const b=startCombat(formation(s.battle!,'Wedge'))
   const enemies=b.squads.filter(u=>u.enemy)
   for(const u of b.squads.filter(u=>!u.enemy)){
     const options=moveCosts(b,u)
     options.set(u.pos,0)
     for(const [pos,cost] of options){
       expect(enemies.some(v=>inRange(b,{...u,pos,ap:u.ap-cost},v.pos))).toBe(false)
     }
   }
 }
})

it('keeps each role within its open-ground movement and firing limits on either team',()=>{
 const b=demo().battle!
 b.walls=[];b.troughs=[];b.hills=[]
 for(const enemy of [false,true]){
   for(const [role,ap,move,fire] of [['line',2,4,4],['sapper',2,4,3],['battery',2,2,6],['rider',3,6,1]] as const){
     const u={...b.squads[0],role,ap,enemy,pos:55}
     b.squads=[u]
     const options=moveCosts(b,u)
     expect(options.get(55+move)).toBe(ap)
     expect(options.has(56+move)).toBe(false)
     expect(inRange(b,u,55+fire)).toBe(true)
     expect(inRange(b,u,56+fire)).toBe(false)
   }
 }
})

it('retains the tactical features of each district across terrain rolls',()=>{
 for(let seed=0;seed<50;seed++){
   const map=(name:typeof openLayouts[number])=>battlefield(seed,false,false,name)
   const fields=map('Larkspur fields'),ice=map('Frostwater pass'),town=map('Brassmarket'),pit=map('Cinder quarry')
   expect(fields.walls.every(p=>p<44||p>=77)).toBe(true)
   expect(fields.troughs).toHaveLength(0)
   expect(ice.troughs).toHaveLength(21)
   expect(new Set(ice.troughs.map(p=>Math.floor(p/11))).size).toBe(7)
   expect(town.walls).toHaveLength(20)
   expect(town.walls.every(p=>Math.floor(p/11)!==5)).toBe(true)
   expect(pit.hills).toHaveLength(14)
   expect(pit.troughs).toContain(60)
 }
})

it('keeps map changes in practice deployment and avoids repeating the previous district',()=>{
 const s=chooseDemoRoster(exercise(initialState(42),false,42,true),Array(8).fill('line'))
 const b=s.battle!
 const placed=place(b,b.squads[0].id,2)
 for(const name of openLayouts){
   const map=practiceMap(placed,name,77)
   expect(map.layout).toBe(name)
   expect(map.squads.every(u=>!map.walls.includes(u.pos))).toBe(true)
   expect(new Set(map.squads.map(u=>u.pos)).size).toBe(map.squads.length)
   const live=startCombat(map)
   expect(practiceMap(live,name,21)).toBe(live)
   expect(continuePractice({...s,battle:live},{},42).battle!.layout).not.toBe(name)
 }
 for(const locked of [exercise(initialState(42)).battle!,exercise(initialState(42),true,42,true).battle!]){
   expect(practiceMap(locked,'Brassmarket',42)).toBe(locked)
 }
})

it('resets health for every practice role swap, removal and reorder',()=>{
 for(const kind of ['sapper','battery','rider','line'] as const){
   let s=exercise(initialState(42),false,42,true)
   for(const order of [[kind,kind,kind,kind],['rider',kind], [kind,'battery','sapper']] as const){
     s=chooseDemoRoster(s,[...order])
     const ours=s.battle!.squads.filter(u=>!u.enemy)
     expect(ours.map(u=>u.hp)).toEqual(order.map(k=>maxHP[k]))
   }
 }
})
it('scales both teams at half HP before cover and uses rank-adjusted maximum',()=>{
 const b=demo().battle!
 b.cover=[];b.bonus=1
 for(const enemy of [true,false]){
   const u={...b.squads[0],enemy,role:'battery' as const,pos:33,hp:4}
   const v={...b.squads[0],enemy:!enemy,pos:37}
   expect(forecast(b,u,v)).toMatchObject({power:4,loss:4})
   expect(forecast(b,{...u,hp:8},v).loss).toBe(6)
   if(!enemy)expect(forecast(b,{...u,xp:[25]},v).condition).toBeCloseTo(.2+.8*4/9)
 }
})
it('charges 25 for musketeers and 30 for each specialist',()=>{
 expect(resourcesLeft(Array(8).fill('line'))).toBe(0)
 for(const kind of ['battery','rider','sapper'] as const){
   expect(resourcesLeft([kind])).toBe(170)
   expect(resourcesLeft(['line','line',kind,kind,kind,kind,kind])).toBe(0)
 }
})
it('applies cover before artillery strips one layer, even on the killing hit',()=>{
 const b=demo().battle!,v=b.squads.find(u=>u.enemy)!
 b.bonus=1;b.walls=[];b.cover=[37,39];b.fullCover=[37,39];b.builders={37:[11,12]}
 const gun={...b.squads[0],pos:33,role:'battery' as const,hp:8,ap:2}
 const other={...gun,id:99,pos:70}
 v.pos=37;v.hp=9;v.role='line'
 b.squads=[gun,other,v]
 expect(forecast(b,gun,v)).toMatchObject({loss:4,coverChange:'Full → half cover'})
 const half=act(b,gun.id,v.pos)
 expect(coverLevel(b,37)).toBe(2)
 expect(coverLevel(half,37)).toBe(1)
 expect(half.builders?.[37]).toEqual([11])
 expect(half.squads[2].hp).toBe(5)
 const open=act(half,other.id,v.pos)
 expect(open.squads.some(u=>u.enemy)).toBe(false)
 expect(coverLevel(open,37)).toBe(0)
 expect(coverLevel(open,39)).toBe(2)
 expect(open.builders?.[37]).toEqual([])
})
it('credits a sapper for stopping enemy artillery and lets it rebuild destroyed cover',()=>{
 const b=demo().battle!,u=b.squads[0],enemy=b.squads.find(v=>v.enemy)!
 b.squads=[u,enemy];b.walls=[];b.cover=[];b.hills=[];b.troughs=[]
 u.pos=33;u.role='sapper';u.hp=15
 enemy.pos=37;enemy.role='battery';enemy.hp=8;enemy.ap=2
 const after=nextRound(buildCover(b,u.id,u.pos))
 expect(coverLevel(after,33)).toBe(0)
 expect(after.squads[0].gains?.Protection).toBe(2)
 const rebuilt=buildCover(after,u.id,u.pos)
 expect(coverLevel(rebuilt,33)).toBe(1)
 expect(rebuilt.builders?.[33]).toEqual([u.id])
})

it.each(['line','sapper','battery'] as const)('screens %s fire once across either team without damaging intervening units',kind=>{
 const b=demo().battle!
 b.walls=[];b.cover=[];b.hills=[];b.bonus=1
 const u={...b.squads[0],role:kind,pos:33,hp:maxHP[kind],ap:2}
 const v={...b.squads.find(a=>a.enemy)!,pos:36,role:'line' as const,hp:10}
 const ally={...b.squads[1],pos:34},guard={...v,id:999,pos:35}
 b.squads=[u,v]
 const clear=forecast(b,u,v)
 expect(clear.screen).toBeUndefined()
 for(const screens of [[ally],[guard],[ally,guard]]){
   b.squads=[u,v,...screens]
   const shot=forecast(b,u,v)
   expect(shot.screen).toBe(screens[0].pos)
   expect(shot.loss).toBe(Math.round(clear.power*.75)-clear.drop)
   const after=act(b,u.id,v.pos)
   expect(after.squads[1].hp).toBe(v.hp-shot.loss)
   expect(after.squads.slice(2)).toEqual(screens)
   expect(forecast(b,v,u).screenLoss).toBe(1)
 }
})
it('uses the same diagonal as sight and ignores a moving shooter’s previous position',()=>{
 const b=demo().battle!,[u,guard]=b.squads,v=b.squads.find(a=>a.enemy)!
 u.pos=33;guard.pos=45;v.pos=57;b.squads=[u,guard,v];b.walls=[]
 expect(forecast(b,u,v).screen).toBe(45)
 expect(forecast(b,v,u).screen).toBe(45)
 guard.pos=44
 expect(forecast(b,u,v).screen).toBeUndefined()
 u.pos=45
 expect(forecast(b,{...u,pos:33},v).screen).toBeUndefined()
})
it('lets Sharpshooter bypass screens and half cover while retaining walls, full cover and armor',()=>{
 const b=demo().battle!,[u,guard]=b.squads,v=b.squads.find(a=>a.enemy)!
 u.pos=33;guard.pos=34;v.pos=37;v.role='sapper';b.squads=[u,guard,v]
 b.bonus=1;b.cover=[37];b.walls=[];u.xp=[200];u.hp=11;u.legend='Sharpshooter'
 expect(forecast(b,u,v)).toMatchObject({screen:34,sharpshooter:true,screenLoss:0,drop:0,cover:0,armor:1,loss:4})
 b.fullCover=[37]
 expect(forecast(b,u,v)).toMatchObject({cover:2,loss:2})
 b.walls=[35]
 expect(inRange(b,u,v.pos)).toBe(false)
 u.role='battery'
 expect(inRange(b,u,35)).toBe(false)
 expect(inRange(b,u,v.pos)).toBe(true)
 expect(forecast(b,u,v).screenLoss).toBe(0)
})

it('blocks unaffordable retreat, charges exact funds and keeps deployment free',()=>{
 const s=demo()
 s.realm.gold=39
 s.stock.supplies=20
 expect(retreatCost(s).shortfall).toBe('Short by 1 gold')
 expect(resolveBattle(s,'Retreat')).toBe(s)
 s.realm.gold=40
 s.stock.supplies=19
 expect(resolveBattle(s,'Retreat')).toBe(s)
 s.stock.supplies=20
 const paid=resolveBattle(s,'Retreat')
 expect([paid.realm.gold,paid.stock.supplies,paid.battle]).toEqual([0,0,undefined])
 s.battle!.deploying=true
 const free=resolveBattle(s,'Retreat')
 expect([free.realm.gold,free.stock.supplies]).toEqual([40,20])
})
it('preserves withdrawn veterans across saves without counting them as casualties or field units',()=>{
 const s=demo(),b=s.battle!,u=b.squads[0]
 Object.assign(u,{nickname:'Ember',xp:Array(5).fill(60),hp:7})
 expect(withdrawUnit(b,b.squads.find(v=>v.enemy)!.id)).toBe(b)
 const n=withdrawUnit(b,u.id)
 expect(fieldLimit(n)).toBe(7)
 expect(remaining(n)).toBe(15)
 const saved=deserialize(serialize({...s,battle:n}))
 expect(retreatCost(saved).gold).toBe(30)
 const returned=resolveBattle(saved,'Retreat')
 const army=returned.realm.armies[0],index=army.honors!.findIndex(h=>h?.nickname==='Ember')
 expect(index).toBeGreaterThanOrEqual(0)
 expect(army.experience![index]).toBe(60)
 expect(army.wounds![index]).toBe(healthCap('line',60)-7)
 expect(army.count).toBe(20)
 const last={...n,squads:n.squads.filter(v=>v.enemy||v.id===n.squads[0].id)}
 expect(withdrawUnit(last,last.squads[0].id)).toBe(last)
 last.squads=last.squads.filter(v=>v.enemy)
 expect(result(last)).toBe('Defeat')
 expect(resolveBattle({...s,battle:last}).realm.armies[0].count).toBe(5)
})
it('swaps a chosen reserve with its health, XP and identity intact',()=>{
 const b=exercise(initialState(42)).battle!
 b.reserve=10
 b.waiting=[...Array(5).fill('rider'),...Array(5).fill('sapper')]
 b.waitingXP=[...Array(5).fill(0),...Array(5).fill(60)]
 b.waitingHonors=[...Array(5).fill(null),...Array(5).fill({nickname:'Forge'})]
 b.waitingWounds=[...Array(5).fill(0),...Array(5).fill(2)]
 const swapped=swapReserve(b,b.squads[0].id,1)
 expect(swapped.squads.at(-1)).toMatchObject({nickname:'Forge',role:'sapper',hp:healthCap('sapper',60)-2})
 expect(swapped.waiting).toEqual([...Array(5).fill('rider'),...Array(5).fill('line')])
 expect(remaining(swapped)).toBe(remaining(b))
})
it('requires a replacement after a wipeout and prevents a fresh rider from striking',()=>{
 const b=demo().battle!
 b.squads=b.squads.filter(u=>u.enemy)
 b.waiting=Array(5).fill('rider')
 b.reserve=5
 const phase=nextRound(b)
 expect(result(phase)).toBeNull()
 expect(skipReserves(phase)).toBe(phase)
 expect(reinforce(phase,0,5)).toBe(phase)
 const next=reinforce(phase,0,arrivalTiles(phase)[0])
 const rider=next.squads.at(-1)!
 expect(moveCosts(next,rider).size).toBeGreaterThan(0)
 expect(inRange(next,rider,rider.pos+1)).toBe(false)
 expect(next.reinforcing).toBe(false)
})
