import {CAPITAL,world,facility,facilities,restart} from '../src/game'
import {claimReason,claimSite,claimPrice} from '../src/resourceSites'
import {deployed} from './reserves'
import {reserveStart} from './reserves'
import {it,expect} from 'vitest'
import {blocked,endTurn,influence,initialState,deserialize,serialize,startJob,tileById} from '../src/game'
import {moveUnit} from '../src/movement'
import {chooseDemoRoster,damage,exercise,inRange,stride} from '../src/battle'
import {damageCompany} from '../src/roster'

it('lets a mixed company establish a connected checkpoint without moving the Pioneer',()=>{
 const s=reserveStart(42)
 s.stock.materials=260
 const a=deployed(s,{line:1,rider:0,battery:0,sapper:1})
 expect(a.realm.gold).toBe(s.realm.gold-60)
 expect(a.stock.materials).toBe(s.stock.materials-140)
 const id='27,25',n=moveUnit(a,1,id)
 expect(n.realm.armies[0].tile).toBe(id)
 expect(n.scout).toEqual(s.scout)
 expect(blocked(n,'outpost',id)).toBeNull()
 expect(blocked(n,'outpost','26,25')).toMatch(/Sappers/)
 const built=deserialize(serialize(endTurn(endTurn(startJob(n,'outpost',id)))))
 expect(built.outposts).toContain(id)
 expect(influence(n,tileById('27,24',n)!)).toBe(false)
 expect(influence(built,tileById('27,24',built)!)).toBe(true)
 expect(influence(built,tileById('28,25',built)!)).toBe(false) // Neutral village
 damageCompany(n,n.realm.armies[0],8)
 expect(blocked(n,'outpost',id)).toMatch(/Sappers/)
})
it('uses armored Sappers with short direct range and minimum one damage',()=>{
 const s=exercise(initialState(42),false,42,true)
 const b=chooseDemoRoster(s,['sapper','line','battery','line','rider','line']).battle!
 const u=b.squads[0],v=b.squads.find(x=>x.enemy)!
 b.walls=[];b.hills=[];b.cover=[];u.pos=55;v.pos=58
 expect(stride(b,u)).toBe(2)
 expect(inRange(b,u,58)).toBe(true)
 expect(inRange(b,u,59)).toBe(false)
 expect(damage(b,v,u)).toBe(3)
 b.cover=[55]
 expect(damage(b,v,u)).toBe(2)
 b.fullCover=[55]
 expect(damage(b,{...v,hp:1},u)).toBe(1)
})

it('lets a Sapper company activate a neutral site for the usual price without a Pioneer',()=>{
 const s=initialState(42),id='26,23'
 const n=moveUnit(s,1,id)
 expect(n.scout.tile).toBe(CAPITAL)
 expect(n.realm.armies[0].tile).toBe(id)
 expect(influence(n,tileById(id,n)!)).toBe(false)
 expect(claimReason(n,id)).toBeUndefined()
 const claimed=claimSite(n,id)
 expect(claimed.realm.gold).toBe(n.realm.gold-claimPrice)
 expect(deserialize(serialize(claimed)).claims).toEqual([id])
 expect(claimSite(claimed,id)).toBe(claimed)
 n.realm.armies[0].roster=['line','line','line']
 expect(claimReason(n,id)).toMatch(/Sappers/)
 expect(claimSite(n,id)).toBe(n)
})
it('allows Sappers to restart a foundry outside the borders at the full price',()=>{
 const s=initialState(42)
 const id=world(s).find(t=>facility(t)==='Foundry'&&s.explored.includes(t.id)&&!influence(s,t))!.id
 s.realm.armies[0].tile=id
 const n=restart(s,id)
 expect(n.city.online).toContain(id)
 expect(n.claims).toContain(id)
 expect(n.realm.gold).toBe(s.realm.gold-facilities.Foundry.cost)
 expect(n.stock.materials).toBe(s.stock.materials-facilities.Foundry.materials)
})
