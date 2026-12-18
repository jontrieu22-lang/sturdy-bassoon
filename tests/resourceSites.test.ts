import {power} from '../src/game'
import {expect,it} from 'vitest'
import {learn} from './researchFixtures'
import {CAPITAL,blocked,deserialize,distance,district,endTurn,facility,groundRoutes,income,influence,initialState,moveScout,restart,restartReason,serialize,startJob,tileById,visibleTiles,world} from '../src/game'
import {connected,conquerCapital,friendlyTerritory} from '../src/campaign'
import {goldRate,ledger,speed} from '../src/realm'
import {industry} from '../src/mobilization'
import {markers} from '../src/markers'
import {rivalOutput} from '../src/rivalIndustry'
import {claimIncome,claimSite,developPlot,openPlot,siteKinds,siteTypes} from '../src/resourceSites'
import {buildSiteRoad,roads,siteRoadQuote} from '../src/towns'

function opening(){
 const s=initialState(42)
 const id=Object.keys(s.resourceSites).find(key=>s.resourceSites[key]==='materials'&&groundRoutes(s).has(key))!
 const arrived=moveScout(s,id)
 return {s,id,arrived,claimed:claimSite(arrived,id)}
}

it('spaces neutral sites across the map with a reachable opening mine and all four resources',()=>{
 for(let seed=0;seed<12;seed++){
   const s=initialState(seed),routes=groundRoutes(s)
   const ids=Object.keys(s.resourceSites)
   expect(ids.some(id=>s.resourceSites[id]==='materials'&&routes.has(id))).toBe(true)
   expect(new Set(Object.values(s.resourceSites))).toEqual(new Set(siteKinds))
   const placed=ids.map(id=>tileById(id,s)!)
   expect(placed.every((t,i)=>!s.realm.villages[t.id]&&!s.campaign.sites[t.id]&&!s.campaign.camps[t.id]&&
     placed.slice(i+1).every(other=>distance(t,other)>=3))).toBe(true)
 }
})

it('charges once on arrival, starts production and keeps only the paid tile after the Pioneer leaves',()=>{
 const {s,id,arrived,claimed}=opening()
 expect(claimSite(s,id)).toBe(s)
 expect(arrived.scout.moves).toBe(0)
 const poor={...arrived,realm:{...arrived.realm,gold:14}}
 expect(claimSite(poor,id)).toBe(poor)
 expect(claimed.claims).toEqual([id])
 expect(claimed.stock).toEqual(arrived.stock)
 expect(claimed.realm.gold).toBe(s.realm.gold-15)
 expect(claimSite(claimed,id)).toBe(claimed)
 expect(world(s).filter(t=>influence(claimed,t)&&!influence(s,t)).map(t=>t.id)).toEqual([id])
 expect(friendlyTerritory(claimed,id)).toBe(false)
 expect(claimed.outposts).toEqual([])
 expect(income(claimed).materials-income(s).materials).toBe(12)
 const left=moveScout(endTurn(deserialize(serialize(claimed))),CAPITAL)
 expect(left.scout.tile).toBe(CAPITAL)
 expect(left.stock.materials).toBe(s.stock.materials+income(claimed).materials)
 expect(industry(left).iron).toBe(1)
 expect(connected(left,id)).toBe(false)
 expect(markers(left,tileById(id,left)!).base).toContain('Alloy mine')
 expect(startJob(left,'extractor',id)).toBe(left)
})

it.each(siteKinds)('collects %s from a distant site without a checkpoint, power or a permanent Pioneer',kind=>{
 const s=initialState(42)
 const id=Object.keys(s.resourceSites).find(k=>s.resourceSites[k]===kind&&!s.explored.includes(k))!
 s.stock.materials=0
 s.extraPioneers=[{tile:id,moves:0}]
 s.explored.push(id)
 const n=claimSite(s,id)
 expect(n).not.toBe(s)
 n.extraPioneers=[]
 expect(visibleTiles(n).has(id)).toBe(true)
 expect(claimIncome(n)[kind]).toBe(siteTypes[kind].base)
 if(kind==='gold')expect(goldRate(n)-goldRate(s)).toBe(4)
 else expect(income(n)[kind]-income(s)[kind]).toBe(siteTypes[kind].base)
 expect(deserialize(serialize(n)).claims).toEqual([id])
})

it('keeps roads optional and removes only the bonus when a route is cut',()=>{
 const {claimed,id}=opening()
 expect(buildSiteRoad(claimed,id)).toBe(claimed)
 const s=learn(claimed,'roads'),q=siteRoadQuote(s,id)!
 expect(q.path).toHaveLength(3)
 expect(q.materials).toBe(40)
 const poor={...s,stock:{...s.stock,materials:q.materials-1}}
 expect(buildSiteRoad(poor,id)).toBe(poor)
 const linked=deserialize(serialize(buildSiteRoad(s,id)))
 expect(roads(linked)).toEqual([q.path])
 expect(connected(linked,id)).toBe(true)
 expect(linked.stock.materials).toBe(s.stock.materials-40)
 expect(income(linked).materials-income(s).materials).toBe(3)
 expect(buildSiteRoad(linked,id)).toBe(linked)
 const base=income(s).materials
 linked.campaign.forces.push({kind:'Legion',id:linked.campaign.serial++,goal:id,tile:q.path[1],owner:'19,20',count:10})
 expect(connected(linked,id)).toBe(false)
 expect(income(linked).materials).toBe(base)
 linked.campaign.forces.pop()
 expect(income(linked).materials).toBe(base+3)
})

it.each(['Laboratory','Foundry'] as const)('allows a paid restart outside borders for a %s and boosts its actual output by road',kind=>{
 const s=initialState(42)
 const t=world(s).find(t=>facility(t)===kind&&!influence(s,t)&&!t.rival&&!s.campaign.camps[t.id])!
 s.explored=world(s).map(t=>t.id)
 expect(restart(s,t.id)).toBe(s)
 s.scout.tile=t.id
 if(kind==='Laboratory')expect(restartReason(s,t.id)).toMatch(/Recovery/)
 learn(s,'roads','mathematics')
 s.stock.materials=5000
 const active=restart(s,t.id)
 expect(active.city.online).toContain(t.id)
 for(const state of [s,active]){
   const baseline=learn(structuredClone(state),'steam')
   const upgraded=learn(structuredClone(baseline),'electricity')
   expect(power(upgraded).capacity).toBe(power(baseline).capacity)
   expect(district(upgraded).production-district(baseline).production).toBe(state===active?6:3)
 }
 expect(active.realm.gold).toBeLessThan(s.realm.gold)
 expect(active.outposts).toEqual([])
 active.scout.tile=CAPITAL
 const linked=deserialize(serialize(buildSiteRoad(active,t.id)))
 expect(connected(linked,t.id)).toBe(true)
 if(kind==='Laboratory'){
   expect(income(active).data-income(s).data).toBe(15)
   expect(income(linked).data-income(active).data).toBe(4)
 }else{
   expect(district(active).production-district(s).production).toBe(5)
   expect(district(linked).production-district(active).production).toBe(1)
 }
})

it('opens empty city plots with Road Networks and spends materials once per building',()=>{
 const s=initialState(42),id=world(s).find(t=>openPlot(s,t))!.id
 expect(developPlot(s,id,'gold')).toBe(s)
 learn(s,'roads')
 expect(developPlot(s,CAPITAL,'gold')).toBe(s)
 const n=developPlot(s,id,'gold')
 expect(n.stock.materials).toBe(s.stock.materials-120)
 expect(goldRate(n)-goldRate(s)).toBe(4)
 expect(developPlot(n,id,'data')).toBe(n)
 expect(deserialize(serialize(n))).toEqual(n)
})

it('requires a company and peace to end before seizing a rival site, and captures the rest with the capital',()=>{
 const {arrived:s,id}=opening(),r=s.campaign.rivals[0]
 const second=Object.keys(s.resourceSites).find(k=>s.resourceSites[k]==='gold')!
 s.realm.frontier[id]=r.home;s.realm.frontier[second]=r.home
 expect(claimSite(s,id)).toBe(s)
 const output=rivalOutput(s,r,0)
 s.realm.armies[0].tile=id
 r.pact=3
 expect(claimSite(s,id)).toBe(s)
 r.pact=0
 const n=claimSite(s,id)
 expect(n.realm.frontier[id]).toBeUndefined()
 expect(rivalOutput(n,r,0).materials).toBeLessThan(output.materials)
 expect(n.realm.armies[0].spent).toBe(speed(n,n.realm.armies[0]))
 expect(claimIncome(n).materials).toBe(12)
 conquerCapital(n,r.home)
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 expect(claimIncome(n).gold).toBe(4)
 expect(deserialize(serialize(n)).claims).toEqual([id,second])
})

it('rejects guarded, duplicate or forged claims and invalid site roads while migrating old saves',()=>{
 const {s,arrived,id,claimed}=opening()
 expect(claimSite(s,CAPITAL)).toBe(s)
 arrived.campaign.forces.push({id:99,tile:id,kind:'Legion',goal:CAPITAL,owner:'19,20',count:10})
 expect(claimSite(arrived,id)).toBe(arrived)
 expect(()=>deserialize(serialize({...claimed,claims:[id,id]}))).toThrow()
 expect(()=>deserialize(serialize({...claimed,claims:[CAPITAL]}))).toThrow()
 expect(()=>deserialize(serialize({...claimed,siteRoads:{[id]:[id,CAPITAL]}}))).toThrow()
 const old=JSON.parse(serialize(s))
 delete old.claims;delete old.siteRoads;delete old.resourceSites
 expect(deserialize(JSON.stringify(old))).toEqual(s)
})

it('develops empty tiles beside both upgraded townships and conquered cities',()=>{
 const s=learn(initialState(42),'roads')
 const key=Object.keys(s.realm.villages)[0],v=s.realm.villages[key]
 v.status='Claimed';v.level=1
 const home=s.campaign.rivals[0].home
 conquerCapital(s,home)
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 for(const origin of [key,home]){
   const plot=world(s).find(t=>distance(t,tileById(origin,s)!)===1&&openPlot(s,t))!
   const n=developPlot(s,plot.id,'materials')
   expect(deserialize(serialize(n)).claims).toContain(plot.id)
 }
})

it('shows a gold mine on the map and in the ledger, paying 4 gold or 5 with a road',()=>{
 const {claimed:s,id}=opening()
 s.resourceSites[id]='gold'
 learn(s,'roads')
 expect(markers(s,tileById(id,s)!).base).toContain('Gold mine')
 expect(ledger(s).income['Gold mines']).toBe(4)
 const linked=deserialize(serialize(buildSiteRoad(s,id)))
 expect(ledger(linked).income['Gold mines']).toBe(5)
})
