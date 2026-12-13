import {reserveStart} from './reserves'
import {it,expect} from 'vitest'
import {assemble} from '../src/assembly'
import {blocked,endTurn,influence,initialState,deserialize,serialize,startJob,tileById} from '../src/game'
import {moveUnit} from '../src/movement'
import {chooseDemoRoster,damage,exercise,inRange,stride} from '../src/battle'
import {recordLosses} from '../src/roster'

it('lets a mixed company establish a connected checkpoint without moving the Pioneer',()=>{
 const s=reserveStart(42)
 s.stock.materials=260
 const a=assemble(s,{line:1,rider:0,battery:0,sapper:1})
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
 recordLosses(n.realm.armies[0],Array(5).fill('line'))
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
