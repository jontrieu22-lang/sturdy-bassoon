import {deployed} from './reserves'
import {expect,it} from 'vitest'
import {initialState,councilPreview,CAPITAL,world,tileById,distance,visibleTiles,serialize,deserialize,civicPlans,groundRoutes,income,district,endTurn} from '../src/game'
import {campaignTurn,conquerCapital,exploreSite,factions,ransom,ransomPrice,truce,trucePrice,connected} from '../src/campaign'
import {resolveRelic,signal,skyline,isRelic,relics} from '../src/legacy'
import {quote} from '../src/assembly'
import {companyUnits} from '../src/roster'
import {markers} from '../src/markers'
import {beginBattle,resolveBattle} from '../src/battle'
import {newTown} from '../src/townCity'
import {destinations} from '../src/movement'
import {canRecover} from '../src/realm'

it('seeds three land-accessible landmarks without revealing the coordinates in fog',()=>{
 const near=new Set()
 for(let seed=0;seed<16;seed++){
   const s=initialState(seed)
   const sites=Object.entries(s.campaign.sites).filter(([,name])=>isRelic(name))
   expect(sites.map(([,name])=>name).sort()).toEqual(Object.keys(relics).sort())
   near.add(sites[0][1])
   expect(signal(s)?.band).toBe('5–7')
   const range=groundRoutes({...s,scout:{tile:CAPITAL,moves:100}})
   for(const [id] of sites){
     expect(s.explored).not.toContain(id)
     expect(markers(s,tileById(id,s)!).base).toBe('')
     expect(range.has(id)).toBe(true)
   }
 }
 expect(near.size).toBe(3)
},15000)

it('offers one irreversible decision per landmark and applies restored benefits across reloads',()=>{
 const s=initialState(42)
 for(const [id,name] of Object.entries(s.campaign.sites)){
   if(!isRelic(name))continue
   const spec=relics[name]
   s.scout={tile:id,moves:2}
   s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
   s.realm.armies[0].tile=id
   expect(exploreSite(s,id)).toBe(s)
   expect(exploreSite(s,id,1)).toBe(s)
   s.stock.materials=spec.cost-1
   expect(resolveRelic(s,id,true)).toBe(s)
   const salvage=resolveRelic(s,id,false)
   expect(salvage.scout.moves).toBe(1)
   expect(salvage.legacy?.sites[id].restored).toBe(false)
   expect(resolveRelic(salvage,id,true)).toBe(salvage)
   s.stock.materials=spec.cost
   const n=deserialize(serialize(resolveRelic(s,id,true)))
   expect(n.stock.materials).toBe(0)
   expect(n.legacy?.events[0].title).toContain(name)
   expect(resolveRelic(n,id,false)).toBe(n)
   if(name==='Glass Meridian')expect(income(n).data-income(s).data).toBe(10)
   if(name==='Titan Works')expect(district(n).production-district(s).production).toBe(5)
   if(name==='Last Relay'){
     expect(companyUnits(n.realm.armies[1])[0]).toMatchObject({nickname:'Ninth Lancers',kind:'rider',xp:50})
     expect(markers(n,tileById(id,n)!).army).toContain('★')
   }
 }
})

function invaded(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id]
 const near=world(s).find(t=>distance(t,tileById(id,s)!)===1&&distance(t,tileById(CAPITAL,s)!)===2)!
 Object.assign(v,{status:'Claimed',level:1,city:newTown(),specialization:4,road:[id,near.id,CAPITAL]})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 s.realm.gold=600
 s.campaign.forces.push({id:123,tile:near.id,goal:id,count:40,kind:'Legion',owner:factions[1].home})
 campaignTurn(s,[])
 return {s:deserialize(serialize(s)),id,near}
}
it('suspends a captured township and restores it on a paid withdrawal without duplicating rewards',()=>{
 const {s,id}=invaded()
 expect(s.realm.villages[id].status).toBe('Occupied')
 expect(s.legacy?.events[0].rival).toBe(factions[1].home)
 expect(connected(s,id)).toBe(false)
 expect(canRecover(s,{...s.realm.armies[0],tile:id})).toBe(false)
 const turns=endTurn(s)
 expect(turns.realm.villages[id].city).toEqual(s.realm.villages[id].city)
 expect(truce(s,factions[1].home).realm.villages[id].status).toBe('Occupied')
 const n=ransom(s,id)
 expect(n.realm.gold).toBe(s.realm.gold-ransomPrice(s,id))
 expect(connected(n,id)).toBe(true)
 expect(n.realm.villages[id]).toMatchObject({status:'Claimed',level:1,specialization:4,city:newTown()})
 expect(ransom(n,id)).toBe(n)
 expect(n.legacy?.events[0].title).toContain('liberated')
})
it('lets a company return to liberate the same settlement with its original buildings',()=>{
 const {s,id,near}=invaded()
 s.realm.armies[0].tile=near.id
 expect(destinations(s,1).get(id)).toBe('Encounter')
 const battle=beginBattle(s,id,1)
 expect(battle.battle?.fortified).toBe(true)
 battle.battle!.squads=battle.battle!.squads.filter(u=>!u.enemy)
 const won=deserialize(serialize(resolveBattle(battle)))
 expect(won.realm.villages[id].status).toBe('Claimed')
 expect(won.realm.villages[id].specialization).toBe(4)
 expect(won.realm.armies[0].tile).toBe(id)
 expect(won.legacy?.events.some(e=>e.title.includes('liberated'))).toBe(true)
 expect(won.legacy?.events[0].company).toBe(1)
})
it('scales truce costs independently for each rival',()=>{
 const s=initialState(42),a=factions[0].home
 const n=deserialize(serialize(truce(s,a)))
 expect(trucePrice(n,a)).toBe(120)
 expect(trucePrice(n,factions[1].home)).toBe(80)
 expect(truce(n,a)).toBe(n)
})
it('applies the deployment threshold across purchases and advances the skyline',()=>{
 const s=initialState(42),order={line:3,rider:0,battery:0}
 const n=deployed(s,order)
 expect(quote(s,order).materials).toBe(180)
 expect(quote(n,{...order,line:1}).materials).toBe(60)
 expect(income(s).materials-income(n).materials).toBe(5)
 expect(skyline(s)).toBe(0)
 n.city.progress=civicPlans.map(([,cost])=>cost)
 expect(skyline(n)).toBe(3)
 n.factory++
 expect(skyline(n)).toBe(4)
})
it('upgrades saves without moving units or replacing existing explored sites',()=>{
 const s=initialState(3)
 delete s.legacy
 for(const [key,name] of Object.entries(s.campaign.sites))if(isRelic(name))delete s.campaign.sites[key]
 const n=deserialize(serialize(s))
 expect(n.realm).toEqual(s.realm)
 expect(n.campaign.sites).toMatchObject(s.campaign.sites)
 expect(n.explored).toEqual(s.explored)
 expect(deserialize(serialize(n))).toEqual(n)
})

it('frees occupied settlements immediately when the rival capital falls',()=>{
 const {s,id}=invaded()
 conquerCapital(s,factions[1].home)
 expect(s.realm.villages[id].status).toBe('Claimed')
 expect(connected(s,id)).toBe(true)
 expect(s.legacy?.events[0].title).toContain('liberated')
})

it('remembers a veteran lost in a tactical defeat after reload',()=>{
 const {s,id,near}=invaded()
 const a=s.realm.armies[0]
 a.tile=near.id
 a.experience=Array(5).fill(50)
 a.honors=Array(5).fill({nickname:'The Watch'})
 const fight=beginBattle(s,id,a.id)
 fight.battle!.squads=fight.battle!.squads.filter(u=>u.enemy)
 const lost=deserialize(serialize(resolveBattle(fight)))
 expect(lost.realm.armies).toHaveLength(0)
 expect(lost.realm.villages[id].status).toBe('Occupied')
 expect(lost.legacy?.events).toContainEqual(expect.objectContaining({company:a.id,title:'The Watch fell',tile:id}))
})

it('lets a default Marshal reinforce past five but preserves lower player caps',()=>{
 const s=deployed(initialState(42),{line:2,rider:0,battery:0})
 s.realm.gold=120;s.city.progress[5]=civicPlans[5][1]
 Object.assign(s.council.marshal,{mode:'automate',priority:'defend',company:1})
 const n=councilPreview(s).state
 expect(n.council.marshal.spent.materials).toBe(60)
 expect(n.stock.materials).toBe(s.stock.materials-60)
 expect(n.realm.armies[0].count).toBe(15)
 expect(n.mobilization.queue[0].reinforce).toBe(1)
 s.council.marshal.budget.materials=0
 const held=councilPreview(deserialize(serialize(s))).state
 expect(held.realm.armies).toEqual(s.realm.armies)
 expect(held.stock.materials).toBe(s.stock.materials)
})
