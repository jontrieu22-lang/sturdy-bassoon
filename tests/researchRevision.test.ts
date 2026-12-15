import {it,expect} from 'vitest'
import {initialState,serialize,deserialize,district,CAPITAL,world,tileById,distance} from '../src/game'
import {startCombat} from '../src/deployment'
import {exercise,damage,armorValue,buildCover,coverLevel,stride,researchAbility,researchAbilityReason} from '../src/battle'
import {learn} from './researchFixtures'
import {technologies,refitCompany} from '../src/research'
import {recoverTroops,strength} from '../src/realm'
import {capacityAt} from '../src/mobilization'
import {upkeep} from '../src/campaign'
function field(){
 const b=startCombat(exercise(initialState(42)).battle!)
 b.walls=[];b.cover=[];b.fullCover=[];b.hills=[];b.troughs=[];b.bonus=1
 b.squads=[{id:1,pos:22,hp:10,ap:2,enemy:false,role:'line'},{id:2,pos:23,hp:15,ap:2,enemy:false,role:'sapper'},{id:3,pos:26,hp:10,ap:2,enemy:true,role:'line'}]
 b.researchAbilities=['combined-arms','siegecraft','ai'];b.usedResearchAbilities=[]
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
it('breaching requires a capable unit, range, AP and an explicitly selected wall',()=>{
 const b=field();b.walls=[99,24]
 expect(researchAbility(b,'siegecraft',1,24)).toBe(b)
 expect(researchAbility(b,'siegecraft',2,99)).toBe(b)
 expect(researchAbility(b,'siegecraft',2)).toBe(b)
 expect(researchAbilityReason(b,'siegecraft',2,24)).toBe('')
 const breached=researchAbility(b,'siegecraft',2,24)
 expect(breached.walls).toEqual([99]);expect(breached.squads[1].ap).toBe(0);expect(breached.squads[1].attacked).toBe(true)
 expect(researchAbility(breached,'siegecraft',2,99)).toBe(breached)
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
