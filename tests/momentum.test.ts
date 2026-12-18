import {expect,it} from 'vitest'
import {CAPITAL,newWorld,deserialize,serialize,discover,endTurn,type State} from '../src/game'
import {counterattacks,exposedUntil,garrison} from '../src/provinces'
import {conquerCapital,defeatForce,safeDefenses,type Force} from '../src/campaign'
import {beginBattle,beginDefense,resolveBattle} from '../src/battle'
import {attackForecast,autoAttack,resolveAttack,routineWin} from '../src/autoAttack'
import {enqueueUnit,enqueuePioneer} from '../src/assembly'
import {buildWorks,capacityAt,centers,siteName,cancelBatch} from '../src/mobilization'
import {develop} from '../src/construction'
import {civiliansAt} from '../src/manpower'
import {speed} from '../src/realm'
import {choosePath,nextProject,pathBonus,specialized} from '../src/strategy'
import {researchChoices,researchRate,saveCard,startDiscovery} from '../src/research'
import {learn} from './researchFixtures'

const reload=(s:State)=>deserialize(serialize(s))
function legion(s:State,count=5){
 const f:Force={id:s.campaign.serial++,tile:'26,25',kind:'Legion',goal:CAPITAL,owner:s.campaign.rivals[0].home,count}
 s.campaign.forces.push(f)
 return f
}

it('a legion loss charts its own seat and weakens it through the four following turns only',()=>{
 const s=newWorld('quick',42),r=s.campaign.rivals[0]
 expect(s.explored).not.toContain(r.home)
 defeatForce(s,legion(s))
 expect(reload(s).explored).toContain(r.home)
 expect(counterattacks(s)).toEqual([{name:'Redridge',home:r.home,through:5}])
 expect(garrison(s,r.home)).toBe(50)
 expect(garrison(s,s.campaign.rivals[1].home)).toBe(60)
 s.turn=5
 r.siege=12
 expect(garrison(s,r.home)).toBe(40)
 r.pact=1
 expect(counterattacks(s)).toEqual([])
 r.pact=0
 s.turn=6
 expect(exposedUntil(s,r.home)).toBeUndefined()
 expect(garrison(s,r.home)).toBe(50)
})

it('keeps specialization optional, permanent and separate from the random hand and paid save',()=>{
 const start=newWorld('quick',1)
 expect(choosePath(start,'industry')).toBe(start)
 const s=learn(start,'agriculture')
 const saved=saveCard(s,s.research.offers[0])
 const n=choosePath(saved,'industry')
 expect(n.research).toEqual({...saved.research,path:'industry'})
 expect(choosePath(n,'cavalry')).toBe(n)
 expect(researchChoices(n).filter(id=>id==='metallurgy')).toHaveLength(1)
 const active=reload(startDiscovery(n,'metallurgy'))
 expect(researchRate(active)).toBe(researchRate(n)+pathBonus)
 expect(researchRate(startDiscovery(n,n.research.offers.find(id=>id!=='metallurgy')!))).toBe(researchRate(n))
 expect(()=>reload({...n,research:{...n.research,path:'other' as 'industry'}})).toThrow()
})

it.each([['cavalry',8],['industry',12],['artillery',15]] as const)('enables the %s strategy by turn %i with base knowledge after Agriculture',(path,deadline)=>{
 let s=startDiscovery(newWorld('quick',42),'agriculture')
 while(!specialized(s,path)&&s.turn<deadline){
   if(!s.research.active){
     s=choosePath(s,path)
     s=startDiscovery(s,nextProject(s.research)!)
   }
   s=reload(endTurn(s,'auto'))
 }
 expect(specialized(s,path)).toBe(true)
})

it('gives cavalry mobility to a light mixed column with Couriers and keeps the size penalty',()=>{
 const s=learn(newWorld('quick',6),'cavalry')
 const n=choosePath(s,'cavalry')
 const a=s.realm.armies[0]
 expect(speed(n,a)).toBe(speed(s,a))
 a.roster!.fill('rider',0,5)
 expect(speed(n,a)).toBe(speed(s,a)+1)
 a.heavy=true
 expect(speed(n,a)).toBe(speed(s,a))
 a.heavy=false
 a.count=45
 expect(speed(n,a)).toBe(speed(s,a))
})

it('ties extra training to completed workshops and caps the bonus at one per site',()=>{
 const s=learn(newWorld('quick',1),'steam')
 const n=choosePath(s,'industry')
 const points=capacityAt(n,CAPITAL).points
 let city=develop(n,CAPITAL,1,'build',0)
 city=develop(city,CAPITAL,1,'build',1)
 for(let t=0;t<8;t++)city=endTurn(city,'auto')
 expect(capacityAt(city,CAPITAL).points).toBe(points+1)
})

it('combines artillery with temporary exposure in the actual capital battle',()=>{
 const s=choosePath(learn(newWorld('quick',42),'artillery'),'artillery')
 defeatForce(s,legion(s))
 const a=s.realm.armies[0],id=s.campaign.rivals[0].home
 a.tile='22,22'
 discover(s)
 expect(beginBattle(s,id,a.id).battle?.defense).toBe(50)
 a.roster!.fill('battery',0,5)
 expect(beginBattle(s,id,a.id).battle?.defense).toBe(40)
})

it('opens a local training queue at a captured capital and charts the remaining Quick targets',()=>{
 const s=newWorld('quick',42),id=s.campaign.rivals[0].home
 defeatForce(s,legion(s))
 conquerCapital(s,id)
 discover(s)
 expect(counterattacks(s)).toEqual([])
 expect(s.campaign.rivals.every(r=>s.explored.includes(r.home))).toBe(true)
 expect(centers(s)).toContain(id)
 expect(siteName(s,id)).toBe('Redridge')
 expect(capacityAt(s,id).points).toBe(3)
 const n=reload(enqueuePioneer(enqueueUnit(s,'line',id),id))
 expect(civiliansAt(n,id)).toBe(civiliansAt(s,id)-6)
 expect(n.civilians).toBe(s.civilians)
 expect(civiliansAt(cancelBatch(n,n.mobilization.queue[0].id),id)).toBe(civiliansAt(s,id)-1)
 const arrived=reload(endTurn(n,'auto'))
 expect(arrived.extraPioneers?.[0].tile).toBe(id)
 expect(arrived.realm.armies.at(-1)?.tile).toBe(id)
 expect(arrived.mobilization.queue).toHaveLength(0)
 const grand=newWorld('grand',42)
 conquerCapital(grand,grand.campaign.rivals[0].home)
 expect(grand.explored).not.toContain(grand.campaign.rivals[1].home)
 expect(buildWorks(grand,grand.campaign.rivals[0].home)).toBe(grand)
})

it('only fast-forwards confirmed small encounters with little damage and no decisions',()=>{
 const s=newWorld('quick',42),f=legion(s)
 expect(resolveAttack(beginBattle(s,f.tile,1)).battle).toBeDefined()
 s.autoSkirmishes=true
 const prepared=beginBattle(s,f.tile,1),prediction=attackForecast(prepared)!
 expect(prediction.damage).toBeGreaterThan(0)
 const n=reload(resolveAttack(prepared))
 expect(n.battle).toBeUndefined()
 const ordinary=resolveBattle(autoAttack(prepared))
 expect(n.realm.armies).toEqual(ordinary.realm.armies)
 expect(n.battleNumber).toBe(1)
 expect(n.campaign.forces).toHaveLength(0)
 expect(n.campaign.reports[0]).toContain('HP taken')
 expect(n.campaign.rivals[0].rebuildUntil).toBe(6)
 for(const change of [{lost:1},{damage:6},{outcome:'Defeat' as const}]){
   expect(routineWin(prepared,{...prediction,...change})).toBe(false)
 }
 s.realm.armies[0].experience=Array(15).fill(49)
 const promotion=resolveAttack(beginBattle(s,f.tile,1))
 expect(promotion.battle?.autoResolved).toBe(true)
 expect(resolveBattle(promotion)).toBe(promotion)
})

it('automates safe field defenses, then stops at the first dangerous fight',()=>{
 const s=newWorld('quick',42),first=legion(s),second=legion(s,60)
 second.tile='25,26'
 s.incoming=[first,second].map(f=>({tile:CAPITAL,force:f.id}))
 expect(safeDefenses(s)).toBe(s)
 s.autoSkirmishes=true
 const n=safeDefenses(reload(s))
 expect(n.incoming).toEqual(s.incoming!.slice(1))
 expect(n.battleNumber).toBe(1)
 expect(beginDefense(n).battle?.force).toBe(second.id)
 expect(safeDefenses(n)).toBe(n)
 expect(()=>reload({...s,autoSkirmishes:1 as unknown as boolean})).toThrow()
})
