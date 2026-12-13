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
it('opens the right settlement independently of the occupants and respects exploration',()=>{
 const s=reserveStart(42),id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id],t=tileById(id,s)!
 expect(markers(s,tileById(CAPITAL,s)!).settlement?.panel).toBe('Ironhaven')
 s.explored.push(id)
 expect(markers(s,t).settlement).toBeUndefined()
 v.status='Claimed'
 expect(markers(s,t).settlement).toEqual({name:v.name,panel:'Sector'})
 v.level=1
 expect(markers(s,t).settlement?.panel).toBe('Town')
 s.explored=s.explored.filter(k=>k!==id)
 expect(markers(s,t).settlement).toBeUndefined()
})
