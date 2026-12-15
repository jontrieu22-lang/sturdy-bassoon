import {expect,it} from 'vitest'
import {cultivate,initialState,deserialize,serialize,world,restart,facility,CAPITAL,visibleTiles,type State,district} from '../src/game'
import {archives,recoverBlueprint,researchChoices,saveCard,advanceResearch,startDiscovery,refitCompany,eligible} from '../src/research'
import {exploreSite,conquerCapital,expenses} from '../src/campaign'
import {learn} from './researchFixtures'
import {railStops,resettle,transferByRail} from '../src/transit'
import {splitCompany,speed} from '../src/realm'
import {companyUnits} from '../src/roster'
import {enqueueUnit} from '../src/assembly'
import {capacityAt,train} from '../src/mobilization'
import {buildTown} from '../src/towns'
import {beginBattle,role,armorValue,stride,resolveBattle} from '../src/battle'
import {startCombat} from '../src/deployment'
const reload=(s:State)=>deserialize(serialize(s))
function rich(){
 const s=initialState(42)
 s.realm.gold=3000
 s.stock.materials=s.stock.supplies=4000
 return s
}
function finish(s:State){
 for(let i=0;s.research.active&&i<30;i++){
   s.turn++
   advanceResearch(s,[])
 }
 expect(s.research.active).toBeUndefined()
 return reload(s)
}
it('keeps upgrades out of the draw and preserves all three cards, a saved project and the seed',()=>{
 const s=learn(rich(),'cavalry','militia')
 const card=s.research.offers.find(id=>id!=='agriculture')!
 const n=saveCard(s,card)
 const hand=n.research.offers
 expect(eligible(n.research).every(t=>t.kind==='breakthrough')).toBe(true)
 expect(researchChoices(n)).toContain('laser-1')
 expect(researchChoices(n)).not.toContain('laser-2')
 expect(saveCard(n,'laser-1')).toBe(n)
 const m=finish(reload(startDiscovery(n,'laser-1')))
 expect(m.research).toMatchObject({offers:hand,seed:n.research.seed,cycles:n.research.cycles,saved:card})
 expect(researchChoices(m)).toContain('laser-2')
 expect(researchChoices(m)).not.toContain('laser-1')
})
it('prorates a revision 2 active upgrade, refunds a retired reserved slot once, and preserves other cards',()=>{
 const s=learn(rich(),'cavalry')
 Object.assign(s.research,{revision:2,offers:['agriculture','cavalry-drill','militia'],saved:'cavalry-drill',
   active:{id:'cavalry-drill',progress:20,total:50,cost:{gold:0,data:0,materials:0,supplies:0},delegated:false}})
 const n=reload(s)
 expect(n.research.active).toMatchObject({id:'cavalry-drill',total:35,progress:14})
 expect(n.research.saved).toBeUndefined()
 expect(n.research.offers).toEqual(expect.arrayContaining(['agriculture','militia']))
 expect(n.research.offers).not.toContain('cavalry-drill')
 expect(n.realm.gold).toBe(s.realm.gold+10)
 expect(reload(n)).toEqual(n)
 expect(finish(n).research.completed).toContain('cavalry-drill')
})
it('requires both a recovered design and its prerequisites, with no duplicate blueprints',()=>{
 const s=rich()
 const id=s.scout.tile
 s.campaign.sites[id]='Derelict machinery'
 const n=exploreSite(s,id)
 expect(n.research.blueprints).toEqual(['ancients'])
 expect(startDiscovery(n,'ancients')).toBe(n)
 learn(n,'ironsides','mathematics','militia')
 expect(startDiscovery(n,'automata')).toBe(n)
 const m=finish(startDiscovery(n,'ancients'))
 const lab=world(m).find(t=>facility(t)==='Laboratory'&&m.explored.includes(t.id))!
 const ready=restart(m,lab.id)
 expect(ready.research.blueprints).toContain('administration')
 expect(restart(ready,lab.id)).toBe(ready)
 conquerCapital(ready,ready.campaign.rivals[0].home)
 ready.explored=[...new Set([...ready.explored,...visibleTiles(ready)])]
 expect(ready.research.blueprints).toContain('ai')
 recoverBlueprint(ready,'camp')
 expect(new Set(ready.research.blueprints)).toEqual(new Set(archives))
 expect(recoverBlueprint(ready,'lab')).toBe('')
 expect(researchChoices(reload(ready))).toContain('automata')
 ready.research.blueprints!.push('ai')
 expect(()=>reload(ready)).toThrow()
})
it('lets a company split immediately, move by rail once, and lose the route under blockade',()=>{
 const s=rich(),id=Object.keys(s.realm.villages)[0]
 expect(splitCompany(s,1).realm.armies).toHaveLength(2)
 s.realm.villages[id].status='Claimed'
 const town=buildTown(s,id,'grow')
 expect(capacityAt(town,id).points).toBe(1)
 const linked=buildTown(learn(town,'roads'),id,'road')
 expect(transferByRail(linked,1,id)).toBe(linked)
 learn(linked,'logistics')
 expect(capacityAt(linked,id).points).toBe(2)
 const n=reload(transferByRail(linked,1,id))
 expect(n.realm.armies[0].tile).toBe(id)
 expect(railStops(n,n.realm.armies[0])).toEqual([])
 linked.campaign.forces.push({id:100,kind:'Raiders',owner:'',goal:id,tile:linked.realm.villages[id].road![1],count:5})
 expect(transferByRail(linked,1,id)).toBe(linked)
})
it('migrates people without generating residents or allowing multiple operations',()=>{
 const s=learn(rich(),'relief'),id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Claimed'
 expect(resettle(s,CAPITAL,id)).toBe(s)
 const town=buildTown(s,id,'grow')
 const next=reload(resettle(town,id,CAPITAL))
 expect(next.civilians).toBe(town.civilians+30)
 expect(next.realm.villages[id].city!.population).toBe(30)
 expect(resettle(next,CAPITAL,id)).toBe(next)
 next.turn++
 expect(resettle(next,id,CAPITAL)).toBe(next)
})
it('trains and deploys distinct machines with their own defenses, health and experience',()=>{
 const s=rich()
 for(const k of ['walker','guard'] as const)expect(enqueueUnit(s,k)).toBe(s)
 learn(s,'walkers','automata','ancients','professional')
 const n=reload(enqueueUnit(enqueueUnit(s,'guard'),'walker'))
 for(let i=0;i<6;i++)train(n,[])
 const a=n.realm.armies[1]
 expect(companyUnits(a).map(u=>u.kind)).toEqual(['guard','walker'])
 expect(a.experience).toEqual(Array(10).fill(25))
 n.campaign.forces.push({id:72,tile:'26,25',kind:'Raiders',count:5,goal:CAPITAL,owner:''})
 const fight=beginBattle(reload(n),'26,25',a.id)
 const b=fight.battle=startCombat(fight.battle!)
 const guard=b.squads.find(u=>role(u)==='guard')!,walker=b.squads.find(u=>role(u)==='walker')!
 expect([armorValue(b,guard),stride(b,guard),armorValue(b,walker),stride(b,walker)]).toEqual([1,4,3,2])
 walker.hp-=3
 b.squads=b.squads.filter(u=>!u.enemy)
 const won=reload(resolveBattle(reload(fight),undefined,{},true))
 const survivor=companyUnits(won.realm.armies.find(u=>u.id===a.id)!).find(u=>u.kind==='walker')!
 expect(survivor.hp).toBe(survivor.max-3)
 expect(survivor.xp).toBeGreaterThan(25)
})
it('applies the corps bonus to all-cavalry companies only and allows field repairs',()=>{
 const s=rich(),a=s.realm.armies[0]
 const before=speed(s,a)
 learn(s,'corps','modular')
 expect(speed(s,a)).toBe(before)
 a.roster=Array(a.count).fill('rider')
 expect(speed(s,a)).toBe(before+2)
 a.tile='26,25'
 a.wounds=Array(a.count).fill(3)
 const n=refitCompany(s,a.id,'repair')
 expect(n.stock.materials).toBe(s.stock.materials-20)
 expect(companyUnits(n.realm.armies[0]).filter(u=>u.hp===u.max)).toHaveLength(2)
})
it('makes automation work at an empty workshop and pays for expansion with AI',()=>{
 const s=learn(rich(),'steam')
 s.city.progress[1]=20
 s.city.development={lots:{1:{plot:2,level:1}},staff:[]}
 const [id]=Object.keys(s.realm.villages)
 s.realm.villages[id].status='Claimed'
 expect(expenses(s).administration).toBeGreaterThan(0)
 const before=district(s).production
 learn(s,'automation','administration')
 expect(expenses(s).administration).toBe(0)
 expect(district(s).production).toBeGreaterThan(before)
 const points=capacityAt(s,CAPITAL).points
 learn(s,'ai')
 expect(capacityAt(s,CAPITAL).points).toBe(points*2)
})
it('opens a production-focused crop and gives the crew the yield shown on its tile',()=>{
 const s=rich()
 const tile=world(s).find(t=>t.resource==='supplies'&&s.explored.includes(t.id)&&cultivate(s,t.id,'farm')!==s)!
 expect(cultivate(s,tile.id,'fiber')).toBe(s)
 learn(s,'agriculture')
 s.city.focus=1
 const n=reload(cultivate(s,tile.id,'fiber'))
 expect(district(n).worked.find(p=>p.t.id===tile.id)?.production).toBeGreaterThanOrEqual(5)
})
it('rewards linked town manufacturing, open trade routes and joint military production',()=>{
 let s=learn(rich(),'commerce')
 const id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Claimed'
 s=buildTown(buildTown(s,id,'grow'),id,'road')
 const city=s.realm.villages[id].city!
 city.progress[1]=32
 city.development.lots[1]={plot:2,level:1}
 expect(capacityAt(s,id).sources['Metropolitan Manufacturing']).toBe(0)
 learn(s,'metro')
 expect(capacityAt(s,id).sources['Metropolitan Manufacturing']).toBe(1)
 expect(expenses(s).trade).toBe(7)
 s.city.progress[6]=54
 s.city.development.lots[6]={plot:3,level:1}
 learn(s,'mechanized')
 expect(capacityAt(s,CAPITAL).sources['Mechanized Mass Production']).toBeGreaterThan(0)
})
