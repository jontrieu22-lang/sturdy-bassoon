import {deployed} from './reserves'
import {expect,it} from 'vitest'
import {initialState,serialize,deserialize,endTurn,groundRoutes,moveScout,blocked,distance,tileById,CAPITAL,district,built,world,facility} from '../src/game'
import {goldRate,reserve,speed} from '../src/realm'
import {quote,assemble} from '../src/assembly'
import {exploreSite} from '../src/campaign'
import {beginBattle,resolveBattle} from '../src/battle'
import {startDiscovery} from '../src/research'
import {armyRoutes,moveUnit} from '../src/movement'
import {markers} from '../src/markers'
import {tradeCaravan,finds,isAnomaly} from '../src/expeditions'

it('lets the company claim one site immediately and the Pioneer investigate on turn two',()=>{
 const rewards=new Set<string>()
 for(let seed=0;seed<32;seed++){
   const s=initialState(seed),routes=groundRoutes(s)
   const sites=s.explored.filter(key=>s.campaign.sites[key])
   expect(sites).toHaveLength(2)
   const shared=sites.find(id=>!isAnomaly(s.campaign.sites[id]))!
   const anomaly=sites.find(id=>isAnomaly(s.campaign.sites[id]))!
   expect(markers(s,tileById(anomaly,s)!).base).toContain('Anomaly')
   const looted=exploreSite(moveUnit(s,1,shared),shared,1)
   expect(looted.campaign.sites[shared]).toBeUndefined()
   const arrived=moveScout(looted,anomaly)
   expect(arrived.scout).toEqual({tile:anomaly,moves:0})
   expect(exploreSite(arrived,anomaly)).toBe(arrived)
   const searched=exploreSite(endTurn(arrived),anomaly)
   expect(searched.scout.moves).toBe(1)
   expect(searched.campaign.sites[anomaly]).toBeUndefined()
   for(const id of sites){
     rewards.add(s.campaign.sites[id])
     expect(routes.get(id)!.length).toBe(2)
   }
   const hidden=Object.keys(s.campaign.sites).find(key=>!s.explored.includes(key))!
   expect(markers(s,tileById(hidden,s)!).base).toBe('')
   expect(s.realm.armies[0].roster).toEqual([...Array(10).fill('line'),...Array(5).fill('sapper')])
   expect(reserve(s)).toBe(5)
   expect(s.realm.gold).toBe(100)
   const home=tileById(CAPITAL,s)!
   const foundry=world(s).find(t=>distance(t,home)===2&&facility(t)==='Foundry')!
   const n=moveUnit(moveScout(s,sites[0]),1,foundry.id)
   expect(n.scout.tile).toBe(sites[0])
   expect(blocked(n,'outpost',foundry.id)).toBeNull()
 }
 expect(rewards).toEqual(new Set([...Object.keys(finds),'Vault colony']))
})

it('lets ordinary companies collect unguarded caches once, charging only the selected company',()=>{
 const s=deployed(initialState(42),{line:1,rider:0,battery:0})
 s.campaign.sites[CAPITAL]='Abandoned convoy'
 expect(exploreSite(s,CAPITAL,99)).toBe(s)
 const a=s.realm.armies[1]
 a.spent=speed(s,a)
 expect(exploreSite(s,CAPITAL,2)).toBe(s)
 a.spent=0
 a.tile='26,25'
 expect(exploreSite(s,CAPITAL,2)).toBe(s)
 a.tile=CAPITAL
 s.campaign.forces.push({id:99,tile:CAPITAL,kind:'Raiders',count:10,owner:'',goal:CAPITAL})
 expect(exploreSite(s,CAPITAL,2)).toBe(s)
 s.campaign.forces.pop()
 const n=deserialize(serialize(exploreSite(s,CAPITAL,2)))
 expect(n.realm.gold).toBe(s.realm.gold+20)
 expect(n.realm.armies.map(u=>u.spent)).toEqual([0,1])
 expect(n.scout.moves).toBe(s.scout.moves)
 expect(exploreSite(n,CAPITAL,1)).toBe(n)
 expect(exploreSite(n,CAPITAL,0)).toBe(n)
})
it('reserves anomalies for the Pioneer, even with Sappers on the same tile',()=>{
 for(const site of ['Derelict machinery','Vault colony','Lost metropolis']){
   const s=initialState(42)
   s.campaign.sites[CAPITAL]=site
   const saved=deserialize(serialize(s))
   expect(exploreSite(saved,CAPITAL,1)).toBe(saved)
   expect(exploreSite(saved,CAPITAL,0).campaign.sites[CAPITAL]).toBeUndefined()
 }
})

function collect(name:keyof typeof finds){
 const s=initialState(42)
 const id='26,25'
 s.campaign.sites[id]=name
 expect(exploreSite(s,id)).toBe(s)
 const moved=moveScout(s,id)
 const n=deserialize(serialize(exploreSite(moved,id)))
 expect(n.scout.moves).toBe(moved.scout.moves-1)
 expect(exploreSite(n,id)).toBe(n)
 return n
}
it('awards permanent finds once, including a real squad with its own id',()=>{
 const convoy=collect('Abandoned convoy')
 expect(convoy.stock.materials).toBe(310)
 expect(convoy.realm.gold).toBe(120)
 expect(collect('Refugee camp').civilians).toBe(225)
 const barracks=collect('Old barracks')
 expect(barracks.realm.armies[1]).toMatchObject({id:2,count:5,tile:barracks.scout.tile})
 expect(reserve(barracks)).toBe(5)
})
it('holds research caches while idle and only spends points needed for completion',()=>{
 let n=endTurn(collect('Data cache'))
 expect(n.campaign.cachePoints).toBe(18)
 n=startDiscovery(n,'agriculture')
 n.research.active!.progress=24
 n=endTurn(n)
 expect(n.research.completed).toContain('agriculture')
 expect(n.campaign.cachePoints).toBe(14)
})
it('expires temporary production and enforces the three-turn caravan window',()=>{
 let n=collect('Merchant caravan')
 for(let i=0;i<3;i++){
   const sale=tradeCaravan(n)
   expect(sale.realm.gold).toBe(n.realm.gold+20)
   expect(sale.stock.supplies).toBe(n.stock.supplies-40)
   expect(tradeCaravan(sale)).toBe(sale)
   n=endTurn(sale)
 }
 expect(tradeCaravan(n)).toBe(n)
 n=collect('Derelict machinery')
 const base=district(initialState(42)).production
 n.city.active=3
 expect(district(n).production).toBe(base+5)
 n=endTurn(endTurn(endTurn(n)))
 expect(n.campaign.machinery).toBe(0)
 expect(n.city.progress[3]).toBe(base*3+15)
})
it('applies Trading Post income and Barracks prices only after construction',()=>{
 let s=initialState(42)
 s.city.active=5
 const before=goldRate(s)
 s=endTurn(endTurn(endTurn(endTurn(s))))
 expect(built(s,5)).toBe(true)
 const without=structuredClone(s);without.city.progress[5]=0
 expect(goldRate(s)-goldRate(without)).toBe(5)
 expect(goldRate(s)).toBeGreaterThan(before)
 const order={line:1,sapper:1,battery:0,rider:0}
 expect(quote(s,order).cost).toBe(60)
 s.city.active=6
 for(let i=0;i<10&&!built(s,6);i++)s=endTurn(s,'auto')
 expect(quote(s,order)).toMatchObject({materials:140,cost:48})
 expect(assemble(s,order).realm.gold).toBe(s.realm.gold-48)
})
it('keeps patrol combat optional and awards salvage and village trade only for victory',()=>{
 let s=initialState(42)
 while(s.turn<4&&!s.campaign.forces.some(f=>f.patrol))s=endTurn(s)
 const f=s.campaign.forces.find(f=>f.patrol)!
 const dest=[...armyRoutes(s,1)].find(([id,r])=>r.cost<4&&distance(tileById(id,s)!,tileById(f.tile,s)!)===1)![0]
 s=moveUnit(s,1,dest)
 expect(endTurn(s).troops).toBe(20)
 expect(blocked(s,'extractor',f.goal)).toMatch(/patrol/)
 const clash=beginBattle(s,f.tile,1)
 const back=resolveBattle(clash,'Retreat')
 expect(back.realm.gold).toBe(s.realm.gold)
 expect(back.campaign.forces.some(x=>x.id===f.id)).toBe(true)
 clash.battle!.squads=clash.battle!.squads.filter(u=>!u.enemy)
 const win=resolveBattle(clash)
 expect(win.realm.gold).toBe(s.realm.gold+25)
 expect(win.stock.materials).toBe(s.stock.materials+90)
 expect(win.realm.villages[f.patrol!].trade).toBe(true)
 expect(win.campaign.forces.some(x=>x.id===f.id)).toBe(false)
})
it('preserves legacy map generation, armies, and fractional progress across reloads',()=>{
 const old=JSON.parse(serialize(initialState(42)))
 delete old.frontierMap
 delete old.rivalWars
 old.campaign.rivals=['5,7','43,12','37,43'].map((home,i)=>({...old.campaign.rivals[i],home}))
 old.city.progress=[20,13,22,15,36]
 old.city.active=1
 old.campaign.sites={}
 old.realm.armies=[]
 delete old.campaign.machinery
 const n=deserialize(JSON.stringify(old))
 expect(n.city.progress).toEqual([18,10,56,36,80,0,0])
 expect(n.realm.armies).toHaveLength(0)
 expect(n.campaign.sites).toEqual({})
 expect(world(n)).toEqual(world({seed:42}))
 expect(deserialize(serialize(n))).toEqual(n)
})
