import {learn} from './researchFixtures'
import {expect,it} from 'vitest'
import {campaignTurn,upkeep} from '../src/campaign'
import {CAPITAL,deserialize,initialState,serialize,visibleTiles} from '../src/game'
import {goldRate,refreshMarch,strength} from '../src/realm'

it('applies the territory bonus once, drops the old meter and never damages paid armies for distance',()=>{
 const s=initialState(42),a=s.realm.armies[0],base=goldRate(s)
 expect(strength(s,a,true)).toBeCloseTo(16.5)
 a.tile='31,25'
 expect(strength(s,a,true)).toBe(15)
 expect(goldRate(s)).toBe(base-2)
 s.realm.frontier[a.tile]='19,20'
 expect(goldRate(s)).toBe(base-4)
 Object.assign(a,{supply:0})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const n=deserialize(serialize(s))
 expect(n.realm.armies[0]).not.toHaveProperty('supply')
 n.stock.materials=n.stock.supplies=0
 for(let i=0;i<12;i++)campaignTurn(n,[])
 expect(n.realm.armies[0].wounds?.some(Boolean)).toBeFalsy()
 expect(n.realm.armies[0].count).toBe(15)
})
it('makes a working road extend support and gives the quartermaster an extra road AP',()=>{
 const s=initialState(42),id=Object.keys(s.realm.villages)[0],a=s.realm.armies[0]
 Object.assign(s.realm.villages[id],{status:'Claimed',level:1,road:[id,'27,25','26,25',CAPITAL]})
 a.tile='27,25'
 refreshMarch(s,a)
 expect(a.roadMove).toBe(0)
 learn(s,'roads')
 refreshMarch(s,a)
 expect(a.roadMove).toBe(2)
 a.commander=1;refreshMarch(s,a)
 expect(a.roadMove).toBe(1)
 a.tile='27,24'
 expect(upkeep(s,a).zone).toBe('Friendly')
 s.campaign.forces.push({id:333,tile:'26,25',owner:'19,20',goal:CAPITAL,kind:'Legion',count:10})
 expect(upkeep(s,a).zone).toBe('Neutral')
})
