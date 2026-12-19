import {it,expect} from 'vitest'
import {initialState,serialize,deserialize,district,CAPITAL,world,tileById,distance} from '../src/game'
import {startCombat} from '../src/deployment'
import {exercise,damage,armorValue,buildCover,coverLevel,stride,researchAbility,act,inRange,moveCosts,nextRound,simulateBattle,type Beat} from '../src/battle'
import {learn} from './researchFixtures'
import {technologies,refitCompany} from '../src/research'
import {recoverTroops,strength} from '../src/realm'
import {capacityAt} from '../src/mobilization'
import {upkeep} from '../src/campaign'
function field(){
 const b=startCombat(exercise(initialState(42)).battle!)
 b.walls=[];b.cover=[];b.fullCover=[];b.hills=[];b.troughs=[];b.bonus=1
 b.squads=[{id:1,pos:22,hp:10,ap:2,enemy:false,role:'line'},{id:2,pos:23,hp:15,ap:2,enemy:false,role:'sapper'},{id:3,pos:26,hp:10,ap:2,enemy:true,role:'line'}]
 b.researchAbilities=['combined-arms','ai'];b.usedResearchAbilities=[]
 return b
}
it('armor reduces incoming damage rather than increasing tactical attack',()=>{
 const b=field(),[u,,enemy]=b.squads
 const incoming=damage(b,enemy,u),outgoing=damage(b,u,enemy)
 b.equipmentArmor=1
 expect(damage(b,enemy,u)).toBe(incoming-1);expect(damage(b,u,enemy)).toBe(outgoing)
 b.equipmentArmor=2;b.doctrines=['armor-1']
 expect(armorValue(b,u)).toBe(3);expect(armorValue(b,b.squads[1])).toBe(3)
 b.commands={[7]:{bonus:1,stride:3,armor:0}};u.source=7
 expect(armorValue(b,u)).toBe(0)
})
it('combined arms requires adjacent different roles and AI targets one unit without resetting its attack',()=>{
 const b=field();b.squads[0].ap=0;b.squads[0].attacked=true;b.squads[1].ap=0
 b.squads[1].pos=44
 expect(researchAbility(b,'combined-arms')).toBe(b)
 b.squads[1].pos=23
 const rally=researchAbility(b,'combined-arms')
 expect(rally.squads.slice(0,2).map(u=>u.ap)).toEqual([1,1])
 expect(researchAbility(rally,'combined-arms')).toBe(rally)
 const ai=researchAbility(rally,'ai',1)
 expect(ai.squads[0].ap).toBe(2);expect(ai.squads[1].ap).toBe(1);expect(ai.squads[0].attacked).toBe(true)
 expect(researchAbility(ai,'ai',2)).toBe(ai)
})
it('lets a Sapper shoot a wall and immediately opens the tile to movement and fire',()=>{
 const b=field(),[line,sapper,enemy]=b.squads
 b.walls=[24,34];sapper.ap=1
 const beats:Beat[]=[]
 expect(inRange(b,line,enemy.pos)).toBe(false)
 expect(moveCosts(b,sapper).has(24)).toBe(false)
 expect(act(b,line.id,24)).toBe(b)
 const n=act(b,sapper.id,24,beats)
 expect(n.walls).toEqual([34])
 expect(b.walls).toEqual([24,34])
 expect(n.squads[1]).toMatchObject({pos:23,ap:0,attacked:true})
 expect(n.squads[1].gains).toBeUndefined()
 expect(beats).toMatchObject([{actor:2,path:[23,24],loss:0,wall:true}])
 expect(beats[0].before.walls).toContain(24)
 expect(inRange(n,line,enemy.pos)).toBe(true)
 expect(moveCosts(n,{...n.squads[1],ap:2}).has(24)).toBe(true)
 n.squads[1].ap=2
 expect(act(n,2,34)).toBe(n)
 const next=nextRound(n)
 expect(act(next,2,34).walls).toEqual([])
})
it('uses the remaining AP after a move without granting kill rewards for a wall',()=>{
 const b=field(),sapper=b.squads[1]
 sapper.legend='Unstoppable';sapper.secondLegend='Chain Charge'
 b.walls=[36]
 const moved=act(b,2,34)
 expect(moved.squads[1]).toMatchObject({pos:34,ap:1})
 const hit=act(moved,2,36)
 expect(hit.walls).toEqual([])
 expect(hit.squads[1]).toMatchObject({pos:34,ap:0,attacked:true,chainReady:false})
 expect(hit.squads[1].gains).toBeUndefined()
})
it('uses artillery range, high ground, the blind spot and AP for wall attacks',()=>{
 const b=field(),gun=b.squads[1]
 gun.role='battery'
 b.walls=[24,25,29,30,47]
 expect(act(b,2,25)).toBe(b)
 expect(act(b,2,47)).toBe(b)
 expect(act(b,2,30)).toBe(b)
 gun.ap=1
 expect(act(b,2,29)).toBe(b)
 gun.ap=2
 const n=act(b,2,29)
 expect(n.walls).toEqual([24,25,30,47])
 expect(n.squads[1]).toMatchObject({pos:23,attacked:true,ap:0})
 expect(n.squads[2]).toEqual(b.squads[2])
 b.hills=[23]
 expect(act(b,2,30).walls).not.toContain(30)
 gun.perks=['Close Support']
 expect(act(b,2,25).walls).not.toContain(25)
})
it.each(['sapper','battery'] as const)('lets a %s breach from turn one and Siegecraft adds only a move',role=>{
 const b=field(),unit=b.squads[1]
 unit.role=role
 b.squads[2].pos=28
 b.walls=[26,27]
 expect(b.practice).toBeFalsy()
 expect(b.doctrines).not.toContain('siegecraft')
 const basic=act(b,2,26)
 expect(basic.walls).toEqual([27])
 expect(basic.squads[1]).toMatchObject({ap:0,attacked:true})
 const upgraded=act({...b,doctrines:['siegecraft']},2,26)
 expect(upgraded.walls).toEqual([27])
 expect(upgraded.squads[1]).toMatchObject({ap:1,attacked:true})
 expect(act(upgraded,2,27)).toBe(upgraded)
 expect(act(upgraded,2,24).squads[1]).toMatchObject({pos:24,ap:0,attacked:true})
})
it('respects the firing line and combat phase in practice',()=>{
 const b=field()
 b.walls=[24,25]
 b.practice=true
 expect(act(b,2,24).walls).toEqual([25])
 expect(act(b,2,25)).toBe(b)
 for(const patch of [{deploying:true},{reinforcing:true},{autoResolved:true}]){
   const paused={...b,...patch}
   expect(act(paused,2,24)).toBe(paused)
 }
 b.squads[1].holding=true
 expect(act(b,2,24)).toBe(b)
 b.squads[1].holding=false
 b.squads[1].ap=0;b.squads[1].commandMove=true
 expect(act(b,2,24)).toBe(b)
})
it('allows two units to clear different tiles even in a saved battle with the old Siegecraft button',()=>{
 const b=field()
 b.doctrines=[];b.researchAbilities=['siegecraft'];b.usedResearchAbilities=['siegecraft']
 b.squads[0].role='battery'
 b.walls=[24,27]
 const first=act(b,2,24)
 expect(act(first,1,27).walls).toEqual([])
})
it('can open a blocked firing lane on auto-resolve without spending shots on unrelated walls',()=>{
 const b=field()
 b.squads[0].ap=0
 b.squads[1].ap=1
 b.walls=[24,34]
 const n=simulateBattle(b)
 expect(n.walls).not.toContain(24)
 expect(n.walls).toContain(34)
})
it('Sapper training builds full cover once per activation',()=>{
 const b=field();b.doctrines=['fortifications']
 const n=buildCover(b,2,23)
 expect(coverLevel(n,23)).toBe(2);expect(n.builders?.[23]).toEqual([2,2]);expect(buildCover(n,2,24)).toBe(n)
})
it('weapon and deployment improvements have role-specific effects',()=>{
 const b=field(),u=b.squads[0],enemy=b.squads[2]
 b.squads[1].pos=34 // Keep the firing lane clear while comparing upgrades.
 const base=damage(b,u,enemy)
 b.doctrines=['laser-1','laser-2'];expect(damage(b,u,enemy)).toBe(base+2)
 u.role='battery';enemy.role='battery';enemy.hp=20
 b.doctrines=[];const battery=damage(b,u,enemy),move=stride(b,u)
 b.doctrines=['artillery-ammunition','counter-battery','artillery-deployment']
 expect(damage(b,u,enemy)).toBe(battery+3);expect(stride(b,u)).toBe(move+1)
 b.squads[1].pos=23
 expect(damage(b,u,enemy)).toBe(Math.round((battery+3)*.75))
 u.role='line';expect(stride(b,u)).toBe(2)
 u.role='rider';b.doctrines=['cavalry-drill'];expect(stride(b,u)).toBe(3)
})
it('medicine heals survivors without erasing veteran experience',()=>{
 const s=initialState(42);s.realm.armies=[{id:1,tile:CAPITAL,count:5,spent:0,heavy:false,leader:false,roster:Array(5).fill('line'),wounds:Array(5).fill(8),experience:Array(5).fill(50)}]
 const normal=structuredClone(s);recoverTroops(normal)
 learn(s,'field-medicine');recoverTroops(s)
 expect(s.realm.armies[0].wounds![0]).toBe(4)
 learn(s,'medical-1');s.realm.armies[0].wounds!.fill(8);recoverTroops(s)
 expect(s.realm.armies[0].wounds![0]).toBe(3)
 expect(s.realm.armies[0].wounds![0]).toBeLessThan(normal.realm.armies[0].wounds![0])
 expect(s.realm.armies[0].experience).toEqual(Array(5).fill(50))
})
it('modular fabrication fully heals a veteran without recruiting',()=>{
 const s=learn(initialState(42),'modular');s.stock.materials=100
 s.realm.armies=[{id:1,tile:CAPITAL,count:5,spent:0,heavy:false,leader:false,roster:Array(5).fill('line'),wounds:Array(5).fill(7),experience:Array(5).fill(50)}]
 const n=refitCompany(s,1,'repair')
 expect(n.stock.materials).toBe(80);expect(n.civilians).toBe(s.civilians)
 expect(n.realm.armies[0].experience).toEqual(Array(5).fill(50))
 expect(n.realm.armies[0].wounds).toEqual(Array(5).fill(0))
 const automatic=structuredClone(s);recoverTroops(automatic)
 expect(automatic.stock.materials).toBe(100)
})
it('automation improves staffed production and autonomous works and upkeep rather than damage',()=>{
 const s=initialState(42);s.city.progress[1]=20;s.city.development={lots:{1:{plot:2,level:1}},staff:[1]}
 const before=district(s).production;learn(s,'automation');expect(district(s).production).toBe(before+2)
 s.mobilization.works=[CAPITAL];
 // No extractor: automated works cannot conjure a working supply chain.
 const training=capacityAt(s,CAPITAL).points
 const a={id:1,tile:'0,0',count:10,spent:0,heavy:false,leader:false,roster:Array(10).fill('line') as ('line')[]}
 const power=strength(s,a,true),cost=upkeep(s,a).surcharge
 learn(s,'autonomous')
 expect(strength(s,a,true)).toBe(power);expect(upkeep(s,a).surcharge).toBe(Math.ceil(cost/2))
 expect(capacityAt(s,CAPITAL).points).toBe(training)
 const ore=world(s).find(t=>distance(t,tileById(CAPITAL,s)!)===1&&t.resource==='materials')!
 s.extractors=[ore.id]
 const advanced=capacityAt(s,CAPITAL).points
 const old=structuredClone(s);old.research.completed=old.research.completed.filter(id=>id!=='autonomous')
 expect(advanced-capacityAt(old,CAPITAL).points).toBe(2)
 expect(upkeep(old,{...a,walker:true,heavy:true}).surcharge).toBeGreaterThan(upkeep(old,a).surcharge)
})
it('completed catalogs keep upgrades outside the random draw and keep saves readable',()=>{
 const s=learn(initialState(42),...technologies.filter(t=>t.kind==='breakthrough').map(t=>t.id))
 s.research.offers=[];delete s.research.revision
 const n=deserialize(serialize(s))
 expect(n.research.offers).toHaveLength(0);expect(n.research.revision).toBe(3)
 expect(n.research.completed).toEqual(s.research.completed)
 expect(deserialize(serialize(n))).toEqual(n)
})
