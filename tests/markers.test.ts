import {reserveStart} from './reserves'
import {it,expect} from 'vitest'
import {markers,occupants} from '../src/markers'
import {CAPITAL,tileById} from '../src/game'
it('shows the site, Pioneer, company count and troop total independently',()=>{
 const s=reserveStart(42),home=tileById(CAPITAL,s)!
 for(const id of [1,2,3])s.realm.armies.push({id,count:id+2,spent:0,heavy:false,leader:false,tile:CAPITAL})
 expect(markers(s,home)).toMatchObject({base:'Ironhaven',army:'⚔3',troops:12,pioneer:true})
 expect(occupants(s,CAPITAL).count).toBe(4)
 s.realm.armies[0].tile='26,25'
 expect(markers(s,home)).toMatchObject({army:'⚔2',troops:9})
 expect(occupants(s,'26,25').count).toBe(1)
})
