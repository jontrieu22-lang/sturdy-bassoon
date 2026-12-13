import {expect,it} from 'vitest'
import {assemble,enqueueUnit} from '../src/assembly'
import {factions,negotiateWithdrawal,upkeep,truce,withdrawalPrice,type Force} from '../src/campaign'
import {CAPITAL,civicPlans,deserialize,distance,endTurn,facility,income,initialState,serialize,tileById,world} from '../src/game'
import {buildWorks,cancelBatch,capacityAt,schedule,train} from '../src/mobilization'
import {refitCompany} from '../src/research'
import {recoverTroops,reserve} from '../src/realm'
import {rivalOutput,rivalTurn} from '../src/rivalIndustry'
import {materialCosts,prices} from '../src/roster'
import {newTown} from '../src/townCity'
import {learn} from './researchFixtures'

const line=(n:number)=>({line:n,rider:0,battery:0})
function rich(){
 const s=initialState(42)
 s.realm.gold=s.stock.materials=s.stock.supplies=3000
 return s
}
function legion(tile:string,id=100):Force{
 return {id,tile,kind:'Legion',owner:factions[0].home,goal:CAPITAL,count:20}
}
it('commits the reserve once, trains FIFO, and deploys whole companies after reload',()=>{
 const s=rich()
 const n=assemble(assemble(s,line(3)),line(1))
 expect(n.realm.gold).toBe(2900)
 expect(n.civilians).toBe(165)
 expect(reserve(n)).toBe(0)
 expect(schedule(n,CAPITAL).map(x=>x.turns)).toEqual([2,2])
 const t=endTurn(n)
 expect(t.realm.armies).toHaveLength(1)
 expect(t.mobilization.queue.map(b=>b.trained)).toEqual([2,0])
 const u=endTurn(deserialize(serialize(t)))
 expect(u.realm.armies.map(a=>[a.id,a.count])).toEqual([[1,15],[2,15],[3,5]])
 expect(u.mobilization.queue).toEqual([])
 expect(reserve(u)).toBe(0)
 expect(s.realm.armies).toHaveLength(1)
})
it('returns all committed people and resources exactly once and rejects forged refunds',()=>{
 const s=rich(),n=assemble(s,line(3))
 train(n,[])
 const resumed=deserialize(serialize(n)),refund=cancelBatch(resumed,2)
 expect(refund.realm.gold).toBe(s.realm.gold)
 expect(refund.stock).toEqual(s.stock)
 expect(refund.civilians).toBe(s.civilians)
 expect(reserve(refund)).toBe(5)
 expect(cancelBatch(refund,2)).toBe(refund)
 n.mobilization.queue[0].paid.materials++
 expect(()=>deserialize(serialize(n))).toThrow()
})
it.each([1,2])('pauses the occupied level %i town queue, then finishes from local manpower',level=>{
 const s=rich(),id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id]
 v.status='Claimed'
 expect(assemble(s,line(1),id)).toBe(s)
 v.level=level;v.city=newTown()
 const n=assemble(assemble(s,line(3)),line(2),id)
 expect(n.realm.villages[id].city?.population).toBe(50)
 train(n,[])
 n.realm.villages[id].status='Occupied'
 expect(schedule(n,id)[0].turns).toBe(Infinity)
 train(n,[])
 expect(n.realm.armies.map(a=>a.tile)).toEqual([CAPITAL,CAPITAL])
 n.realm.villages[id].status='Claimed'
 train(n,[])
 expect(n.realm.armies.at(-1)?.tile).toBe(id)
 expect(n.mobilization.queue).toHaveLength(0)
})
it('uses roads, workshops, foundries, population, barracks and active ore for training',()=>{
 const s=learn(rich(),'mass-production','cavalry'),id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id]
 v.status='Claimed';v.level=2;v.city=newTown()
 v.city.population=200;v.city.progress[1]=32;v.road=[id,'25,26',CAPITAL]
 s.city.progress[6]=civicPlans[6][1];s.civilians=360;s.factory=3
 expect(capacityAt(s,CAPITAL).points).toBe(5)
 expect(capacityAt(s,id).points).toBe(4)
 expect(buildWorks(s,id)).toBe(s)
 const home=tileById(CAPITAL,s)!
 const ore=world(s).find(t=>distance(t,home)===1&&t.resource==='materials')!
 s.extractors=[ore.id]
 const n=buildWorks(s,id)
 expect(n.realm.gold).toBe(2860)
 expect(n.stock.materials).toBe(2580)
 expect(capacityAt(n,id).points).toBe(6)
 const foundry=world(s).find(t=>distance(t,home)===2&&facility(t)==='Foundry')!
 n.city.progress[3]=civicPlans[3][1];n.city.online=[foundry.id]
 expect(capacityAt(n,id).fast).toBe(true)
 n.campaign.forces.push({...legion(ore.id),occupation:2})
 expect(capacityAt(n,id).points).toBe(4)
 n.campaign.forces=[legion('25,26')]
 expect(capacityAt(n,id)).toMatchObject({points:3,fast:false})
})
it('carries partial training across turns and finishes early if a foundry opens',()=>{
 const s=learn(rich(),'cavalry'),n=assemble(s,{...line(1),rider:2})
 train(n,[])
 expect(n.mobilization.queue[0]).toMatchObject({trained:1,partial:1})
 expect(schedule(n,CAPITAL)[0].turns).toBe(2)
 n.city.progress[3]=civicPlans[3][1]
 n.city.online=[world(n).find(t=>distance(t,tileById(CAPITAL,n)!)===2&&facility(t)==='Foundry')!.id]
 expect(schedule(n,CAPITAL)[0].turns).toBe(1)
 train(n,[])
 expect(n.realm.armies[1].count).toBe(15)
})
it('heals wounded units in every visiting company for free and reports actual HP',()=>{
 const s=rich(),a=s.realm.armies[0]
 a.wounds=Array(15).fill(2)
 s.realm.armies.push({...structuredClone(a),id:2})
 s.troops+=15
 s.civilians=0
 const stock={...s.stock}
 expect(recoverTroops(s)).toEqual(['Company 1 · Healed 3 units for 6 HP.','Company 2 · Healed 3 units for 6 HP.'])
 expect(recoverTroops(s)).toEqual([])
 expect(s.realm.armies.map(u=>u.count)).toEqual([15,15])
 expect(s.civilians).toBe(0)
 expect(s.stock).toEqual(stock)
 expect(a.wounds!.every(x=>!x)).toBe(true)
})
it('charges only a territory premium on wages and cuts off disconnected checkpoints',()=>{
 const s=rich(),a=s.realm.armies[0],home=income(s)
 expect(upkeep(s,a)).toMatchObject({zone:'Friendly',percent:0,total:7})
 a.tile='31,25'
 expect(upkeep(s,a)).toMatchObject({zone:'Neutral',percent:25,total:9})
 expect(income(s)).toEqual(home)
 s.realm.frontier[a.tile]=factions[0].home
 expect(upkeep(s,a)).toMatchObject({zone:'Enemy',percent:50,total:11})
 delete s.realm.frontier[a.tile]
 s.outposts=['28,25','31,25']
 expect(upkeep(s,a).zone).toBe('Friendly')
 s.campaign.forces.push({...legion('28,25'),occupation:2})
 expect(upkeep(s,a).zone).toBe('Neutral')
})
it('requires rival budgets, charges once and deploys the paid roster',()=>{
 const s=rich(),r=s.campaign.rivals[0],f=factions[0]
 s.turn=10
 Object.assign(r,{gold:1000,materials:0})
 rivalTurn(s,0,f,[])
 expect(r.training).toBeUndefined()
 r.materials=1000
 const out=rivalOutput(s,r,f.income)
 rivalTurn(s,0,f,[])
 const units=r.training!.units
 expect(r.gold).toBe(1000+2*out.gold-units.reduce((sum,k)=>sum+prices[k],0))
 expect(r.materials).toBe(1000+out.materials-units.reduce((sum,k)=>sum+materialCosts[k],0))
 expect(r.population).toBe(180-5*units.length)
 let n=deserialize(serialize(s))
 for(let i=0;i<6&&!n.campaign.forces.some(u=>u.owner===r.home&&u.kind==='Legion');i++)n=endTurn(n)
 expect(n.campaign.forces.find(u=>u.owner===r.home&&u.kind==='Legion')?.units?.map(u=>u.role)).toEqual(units)
})
it('blocks rival production by holding a deposit and protects the site during a truce',()=>{
 const s=rich(),f=factions[0],r=s.campaign.rivals[0]
 const id=world(s).find(t=>t.resource==='materials'&&!facility(t)&&!t.rival)!.id
 s.realm.frontier[id]=f.home
 const base=rivalOutput(s,r,f.income)
 s.realm.armies[0].tile=id
 expect(rivalOutput(s,r,f.income)).toMatchObject({blocked:1,materials:base.materials-15})
 const n=truce(s,f.home)
 expect(rivalOutput(n,n.campaign.rivals[0],f.income).blocked).toBe(0)
 expect(n.campaign.rivals[0].gold).toBe(r.gold+80)
})
it('buys a single withdrawal without pausing other armies or allowing repeat purchases',()=>{
 const s=rich(),f=legion('26,25'),other=legion('25,26',101)
 s.campaign.forces=[f,other]
 const n=negotiateWithdrawal(s,f.id)
 expect(n.realm.gold).toBe(s.realm.gold-withdrawalPrice(f))
 expect(n.campaign.rivals[0]).toMatchObject({pact:0,gold:100+withdrawalPrice(f)})
 expect(n.campaign.forces).toEqual([other])
 expect(negotiateWithdrawal(n,f.id)).toBe(n)
})
it('upgrades pre-training worlds without replacing saved treasuries',()=>{
 const old=JSON.parse(serialize(initialState(42)))
 delete old.mobilization
 old.campaign.rivals[0]={home:factions[0].home,gold:7,pact:3,located:true}
 const s=deserialize(JSON.stringify(old))
 expect(s.mobilization).toEqual({queue:[],works:[]})
 expect(s.campaign.rivals[0]).toMatchObject({gold:7,pact:3,located:true,population:180,materials:240})
})

it('repairs the two most damaged survivors for materials without recruiting',()=>{
 const s=learn(rich(),'modular'),a=s.realm.armies[0]
 expect(refitCompany(s,1,'repair')).toBe(s)
 a.wounds=Array(15).fill(1).fill(5,5,10).fill(6,10)
 s.stock.supplies=s.civilians=0
 const n=refitCompany(s,1,'repair'),restored=n.realm.armies[0]
 expect(n.stock.materials).toBe(s.stock.materials-20)
 expect(n.stock.supplies).toBe(0)
 expect(n.civilians).toBe(0)
 expect(restored.count).toBe(15)
 expect(restored.honors).toEqual(a.honors)
 expect(restored.wounds).toEqual(Array(15).fill(0).fill(1,0,5))
 expect(refitCompany(n,1,'repair')).toBe(n)
})
it('trains clicked units in order, deploying the first two while the third carries progress',()=>{
 const s=learn(rich(),'artillery')
 let n=enqueueUnit(enqueueUnit(enqueueUnit(s,'sapper'),'line'),'battery')
 expect(schedule(n,CAPITAL).map(o=>o.turns)).toEqual([1,1,3])
 train(n,[])
 expect(n.realm.armies[1].roster).toEqual([...Array(5).fill('sapper'),...Array(5).fill('line')])
 expect(n.mobilization.queue).toHaveLength(1)
 train(n,[])
 n=deserialize(serialize(n))
 expect(n.mobilization.queue[0].partial).toBe(2)
 expect(schedule(n,CAPITAL)[0].turns).toBe(1)
 train(n,[])
 expect(n.realm.armies[1].count).toBe(15)
 expect(n.mobilization.queue).toHaveLength(0)
})
it('refunds one cancelled icon and regroups later units if their company has marched away',()=>{
 const s=rich()
 expect(enqueueUnit(s,'battery')).toBe(s)
 let n=enqueueUnit(s,'sapper')
 for(let i=0;i<4;i++)n=enqueueUnit(n,'line')
 n=cancelBatch(n,n.mobilization.queue[0].id)
 expect(n.realm.gold).toBe(s.realm.gold-100)
 train(n,[])
 n.realm.armies[1].tile='26,25'
 train(n,[])
 expect(n.realm.armies.map(a=>a.count)).toEqual([15,10,10])
 expect(n.realm.armies[2].tile).toBe(CAPITAL)
})
