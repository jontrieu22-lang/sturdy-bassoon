import {afterEach,expect,it,vi} from 'vitest'
import {CAPITAL,deserialize,endTurn,newWorld,serialize} from '../src/game'
import {firstOrder,rememberGuide,resumeGuide,reviewedEconomy} from '../src/firstOrders'
import {claimPrice,claimSite} from '../src/resourceSites'
import {destinations,moveUnit} from '../src/movement'
import {develop,settlement} from '../src/construction'
import {startDiscovery} from '../src/research'

it.each(['quick','grand'] as const)('points at a reachable mine on randomized %s maps',format=>{
 for(const seed of [1,3,8,16,39,42,82,103,590,5119]){
   const s=newWorld(format,seed),order=firstOrder(s)
   if(order.step!=='pioneer')throw Error('No opening mine for '+seed)
   expect(s.explored).toContain(order.mine)
   expect(s.resourceSites[order.mine]).toBe('materials')
   expect(destinations(s,0).has(order.mine)).toBe(true)
   const arrived=moveUnit(s,0,order.mine)
   expect(firstOrder(arrived)).toEqual({step:'claim',mine:order.mine})
 }
})

it('follows real actions and resumes midway without changing campaign state',()=>{
 const s=newWorld('quick',42),before=serialize(s)
 const order=firstOrder(s)
 expect(serialize(s)).toBe(before)
 if(order.step!=='pioneer')throw Error('Missing mine')
 const arrived=deserialize(serialize(moveUnit(s,0,order.mine)))
 expect(firstOrder(arrived).step).toBe('claim')
 const owned=claimSite(arrived,order.mine)
 expect(owned.realm.gold).toBe(s.realm.gold-claimPrice)
 expect(firstOrder(owned).step).toBe('economy')
 expect(firstOrder(owned,true).step).toBe('build')
 const plot=settlement(owned,CAPITAL).plots[2]
 const building=develop(owned,CAPITAL,1,'build',plot)
 expect(firstOrder(building,true).step).toBe('research')
 const ready=startDiscovery(building,building.research.offers[1])
 expect(firstOrder(ready,true).step).toBe('end')
 const next=deserialize(serialize(endTurn(ready)))
 expect(firstOrder(next,true).step).toBe('command')
 expect(next.city.progress[1]).toBeGreaterThan(0)
 expect(next.research.active?.progress).toBeGreaterThan(0)
})

it('accepts alternate plans and never directs a stranded or broke Pioneer to claim',()=>{
 const s=newWorld('quick',42)
 const any=startDiscovery(s,s.research.offers[2])
 expect(firstOrder(any,true).step).toBe('pioneer')
 any.scout.moves=0
 expect(firstOrder(any,true).step).toBe('build')
 const n=develop(any,CAPITAL,5,'build',settlement(any,CAPITAL).plots[4])
 expect(firstOrder(n,true).step).toBe('end')
 s.realm.gold=claimPrice-1
 expect(firstOrder(s,true).step).toBe('build')
})

afterEach(()=>vi.unstubAllGlobals())
it('keeps the guide preference separate from prior saves and temporary games',()=>{
 const storage=new Map<string,string>()
 vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)})
 const s=newWorld('quick',42)
 expect(resumeGuide(s,false,true)).toBe(false)
 expect(resumeGuide(s,false,false)).toBe(true)
 rememberGuide(s,true)
 expect(resumeGuide(s,false,true)).toBe(true)
 expect(resumeGuide(newWorld('quick',43),false,true)).toBe(false)
 expect(reviewedEconomy(s,false)).toBe(false)
 rememberGuide(s,true,true)
 expect(resumeGuide(s,false,true)).toBe(true)
 expect(reviewedEconomy(s,false)).toBe(true)
 expect(reviewedEconomy(s,true)).toBe(false)
 expect(reviewedEconomy(newWorld('grand',43),false)).toBe(false)
 rememberGuide(s,false)
 expect(resumeGuide(s,false,true)).toBe(false)
 expect(resumeGuide(s,true,true)).toBe(true)
 expect(resumeGuide(s,false,true)).toBe(false)
 expect(storage.has('ashfall-save-v2')).toBe(false)
})

it('suggests a charted village approach with movement left and never commits a battle',()=>{
 const start=newWorld('quick',42)
 const s=endTurn(startDiscovery(start,start.research.offers[0]))
 const order=firstOrder(s,true)
 if(order.step!=='command'||!order.approach)throw Error('Expected a village in reach')
 const {tile,village,company}=order.approach
 expect(s.explored).toContain(village)
 expect(s.realm.villages[village].status).toBe('Neutral')
 const moved=moveUnit(s,company,tile)
 expect(destinations(moved,company).get(village)).toBe('Encounter')
 expect(moved.battle).toBeUndefined()
 s.explored=s.explored.filter(id=>!s.realm.villages[id])
 expect(firstOrder(s,true)).toEqual({step:'command',approach:undefined})
})

it('still offers the economy and research lessons after an early end turn',()=>{
 const s=endTurn(newWorld('quick',42))
 expect(firstOrder(s).step).toBe('economy')
 expect(firstOrder(s,true).step).toBe('research')
 const started=startDiscovery(s,s.research.offers[0])
 expect(firstOrder(started,true).step).toBe('command')
})
