import {it,expect} from 'vitest'
import {CAPITAL,deserialize,endTurn,income,initialState,serialize,visibleTiles,world,type State} from '../src/game'
import {regionalLeads} from '../src/frontierVillages'
import {capacityAt} from '../src/mobilization'
import {ledger,settleVillage} from '../src/realm'
import {conquerCapital,liberate,objective,siteRequirement,treaty} from '../src/campaign'
import {fieldReports} from '../src/intelligence'
import {industries,installations,factions,frontierPriority,type Installation} from '../src/provinces'
import {rivalOutput} from '../src/rivalIndustry'
import {buildTown} from '../src/towns'
import {townBuildings} from '../src/townCity'
import {learn} from './researchFixtures'

const find=(s:State,kind:Installation)=>Object.keys(s.realm.villages).find(id=>s.realm.villages[id].installation===kind)!
const chart=(s:State)=>{s.explored=[...new Set([...s.explored,...visibleTiles(s)])]}

it('rotates scarce installations around the opening without exposing hidden coordinates',()=>{
 const maps=new Set<string>()
 for(let i=0;i<48;i++){
   const s=initialState(i),leads=regionalLeads(s)
   expect(Object.values(s.realm.villages).find(v=>v.name==='Hearth')?.installation).toBeUndefined()
   expect(leads.map(l=>l.charted.length)).toEqual([0,0,0])
   expect(leads.every(l=>l.direction)).toBe(true)
   maps.add(leads.map(l=>l.direction).join())
   for(const kind of industries)expect(Object.values(s.realm.villages).filter(v=>v.installation===kind),String(i)).toHaveLength(3)
 }
 expect(maps.size).toBeGreaterThan(4)
})
it('migrates an old map once and preserves existing holdings and industry',()=>{
 const s=initialState(42),id=find(s,'mint')
 for(const v of Object.values(s.realm.villages))delete v.installation
 s.realm.villages[id].status='Claimed'
 chart(s)
 Reflect.deleteProperty(s.campaign,'regions')
 Reflect.deleteProperty(s.campaign,'milestones')
 const n=deserialize(serialize(s))
 expect(n.realm.villages[id].installation).toBeUndefined()
 expect(n.campaign.regions).toBe(true)
 expect(find(n,'mint')).toBeTruthy()
 expect(deserialize(serialize(n)).realm.villages).toEqual(n.realm.villages)
})

it.each(industries)('awards the %s yield on claim and restores a single staffed building on development',kind=>{
 const s=learn(initialState(42),'townships','commerce'),id=find(s,kind)
 const asset=installations[kind],i=asset.building
 s.realm.gold=s.stock.materials=s.stock.supplies=5000
 const outputs=()=>[income(s).materials,ledger(s).income['Town commerce'],income(s).data]
 const before=outputs()
 settleVillage(s,id,'Claimed')
 expect(outputs().map((v,i)=>v-before[i])).toEqual(kind==='mint'?[0,5,0]:kind==='relay'?[0,0,6]:[12,0,0])
 expect(capacityAt(s,id).points).toBe(0)
 if(kind!=='mint')expect(siteRequirement(s,id,i)).toBe('')
 const n=buildTown(s,id,'grow')
 expect(capacityAt(n,id).points).toBe(2+asset.training)
 expect(n.realm.villages[id].city?.progress[i]).toBe(townBuildings[i][1])
 const final=deserialize(serialize(buildTown(n,id,'grow')))
 expect(final.realm.villages[id].city?.development).toMatchObject({staff:[i],lots:{[i]:{plot:asset.plot,level:1}}})
 expect(Object.keys(final.realm.villages[id].city!.development.lots)).toHaveLength(1)
 expect(final.campaign.milestones).toMatchObject({outreach:1,industry:1})
})
it('stops paying the player during occupation and keeps milestones after losing a holding',()=>{
 const s=initialState(42),id=find(s,'mint')
 for(const kind of industries)settleVillage(s,find(s,kind),'Claimed')
 expect(s.campaign.milestones.regions).toBe(1)
 const before=ledger(s).income['Town commerce']
 Object.assign(s.realm.villages[id],{status:'Occupied',patron:factions[1].home})
 expect(ledger(s).income['Town commerce']).toBe(before-5)
 chart(s)
 expect(deserialize(serialize(s)).campaign.milestones.regions).toBe(1)
 liberate(s,id,'Liberated')
 expect(ledger(s).income['Town commerce']).toBe(before)
})

it('grants each distinct capital bonus in addition to captured revenue',()=>{
 const s=initialState(25),before=capacityAt(s,CAPITAL).points,materials=income(s).materials
 for(const f of factions)conquerCapital(s,f.home)
 expect(capacityAt(s,CAPITAL).points).toBe(before+1)
 expect(ledger(s).income['Brasswatch customs']).toBe(8)
 expect(ledger(s).income['Captured capitals']).toBe(100)
 expect(income(s).materials).toBe(materials+24)
 expect(s.campaign.milestones.capital).toBe(1)
})
it('gives rival economies distinct targets, border priorities and returns',()=>{
 const s=initialState(13)
 for(const [i,f] of factions.entries()){
   const id=find(s,f.prize),r=s.campaign.rivals[i]
   expect(objective(s,r.home,true,[id])).toBe(id)
   expect(frontierPriority(f.home,['supplies','data','foundry','data','materials'][i])).toBeGreaterThan(frontierPriority(f.home,['data','materials','supplies','supplies','data'][i]))
   const out=()=>rivalOutput(s,r,f.income)
   const initial=out()
   s.realm.villages[id].patron=r.home
   expect(out().materials-initial.materials).toBe(f.prize==='arsenal'?17:5)
   expect(out().gold-initial.gold).toBe(i===1?8:3)
   expect(out().points-initial.points).toBe(f.prize==='relay'?2:1)
 }
})
it('shows only charted objectives and live contacts, and suppresses truced legions',()=>{
 const s=initialState(42),goal=find(s,'arsenal')
 s.campaign.forces=[{tile:'4,6',owner:factions[0].home,kind:'Legion',goal,id:45,count:20}]
 expect(fieldReports(s)).toEqual([])
 s.explored.push(goal)
 expect(fieldReports(s)[0]).toMatchObject({tile:goal,contact:undefined,detail:'Approach hidden by fog'})
 s.campaign.forces[0].tile='26,25'
 expect(fieldReports(s)[0]).toMatchObject({contact:'26,25',detail:expect.stringContaining('4 units')})
 s.campaign.rivals[0].pact=4
 expect(fieldReports(s)).toEqual([])
})

it('grants the same installation by annexation and excludes tribute and looting',()=>{
 const s=initialState(5),id=find(s,'mint')
 s.explored.push(id)
 Object.assign(s.realm.villages[id],{trade:true,protected:true,trust:3})
 const joined=treaty(s,id,'annex')
 expect(joined.campaign.milestones.outreach).toBe(1)
 expect(ledger(joined).income['Town commerce']).toBe(5)
 for(const choice of ['Subjugated','Raided'] as const){
   const n=structuredClone(s)
   settleVillage(n,id,choice)
   expect(ledger(n).income['Town commerce']).toBe(0)
   expect(n.campaign.milestones).toEqual({})
 }
})
it('records border changes on charted tiles only',()=>{
 const s=initialState(42)
 s.turn=4
 const hidden=endTurn(s)
 expect(Object.keys(hidden.realm.frontier)).toHaveLength(5)
 expect(hidden.legacy!.events.some(e=>e.title.endsWith(' expanded'))).toBe(false)
 s.explored=world(s).map(t=>t.id)
 const seen=endTurn(s)
 const claims=seen.legacy!.events.filter(e=>e.title.endsWith(' expanded'))
 expect(claims).toHaveLength(5)
 for(const e of claims)expect(seen.realm.frontier[e.tile]).toBe(e.rival)
})
