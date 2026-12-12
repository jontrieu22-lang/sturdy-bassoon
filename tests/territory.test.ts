import {expect,it} from 'vitest'
import {CAPITAL,initialState,moveScout,endTurn,setCouncilOrder,serialize,deserialize} from '../src/game'
import {territory} from '../src/territory'
it('outlines the opening territory without internal lines or hidden enemies',()=>{
 const s=initialState(21),tiles=territory(s)
 expect(tiles).toHaveLength(7)
 expect(tiles.find(v=>v.t.id===CAPITAL)?.edges).toEqual([])
 expect(tiles.flatMap(v=>v.edges)).toHaveLength(18)
 s.explored.push('5,7')
 expect(territory(s).find(v=>v.owner==='rival')?.edges).toHaveLength(6)
 s.realm.cities.push('5,7')
 expect(territory(s).some(v=>v.owner==='rival')).toBe(false)
})
it('defers scouting to turn end and leaves manual Pioneer moves alone',()=>{
 const s=setCouncilOrder(initialState(42),'marshal',{mode:'automate'})
 expect(s.scout.tile).toBe(CAPITAL)
 const n=endTurn(moveScout(s,'26,25'))
 expect(n.scout.tile).toBe('26,25')
 expect(n.councilReports[0].entries.join(' ')).toContain('Pioneer moved manually')
 const next=endTurn(deserialize(serialize(n)))
 expect(next.scout.tile).not.toBe('26,25')
 expect(endTurn(setCouncilOrder(next,'marshal',{mode:'off'})).scout.tile).toBe(next.scout.tile)
})
