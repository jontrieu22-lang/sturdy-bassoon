import {expect,it} from 'vitest'
import {CAPITAL,checkpointBuilder,councilPlan,councilPreview,deserialize,endTurn,initialState,serialize,setCouncilOrder,visibleTiles} from '../src/game'
import {assigned,managed,pioneer,pioneers,setPioneerAuto} from '../src/pioneers'
import {cancelBatch,train} from '../src/mobilization'
import {enqueuePioneer} from '../src/assembly'
import {destinations,moveUnit,tokenUnit} from '../src/movement'
import {exploreSite} from '../src/campaign'
import {resolveRelic} from '../src/legacy'
import {newTown} from '../src/townCity'

function pair(){
 const n=enqueuePioneer(setCouncilOrder(initialState(42),'marshal',{mode:'automate'}))
 train(n,[])
 return n
}
it('recruits a separate manual Pioneer, refunds once and keeps old Marshal assignments',()=>{
 const s=initialState(42),n=enqueuePioneer(s)
 const back=cancelBatch(n,n.mobilization.queue[0].id)
 expect(back.civilians).toBe(s.civilians)
 expect(back.stock).toEqual(s.stock)
 expect(back.realm.gold).toBe(s.realm.gold)
 expect(back.troops).toBe(s.troops)
 const done=deserialize(serialize(pair()))
 expect(done.civilians).toBe(s.civilians-1)
 expect(done.troops).toBe(s.troops)
 expect(pioneers(done)).toHaveLength(2)
 expect(managed(done,0)).toBe(true)
 expect(managed(done,-1)).toBe(false)
 expect(tokenUnit(done,CAPITAL,true)).toBeUndefined()
})
it('only a successful manual move takes over the selected Pioneer, until explicitly reassigned',()=>{
 const s=setPioneerAuto(pair(),-1,true)
 expect(destinations(s,-1).has('26,25')).toBe(true)
 expect(moveUnit(s,-1,'1,1')).toBe(s)
 expect(managed(s,-1)).toBe(true)
 const n=moveUnit(s,-1,'26,25')
 expect(tokenUnit(n,'26,25',true)).toBe(-1)
 expect(managed(n,-1)).toBe(false)
 expect(managed(n,0)).toBe(true)
 const next=deserialize(serialize(endTurn(n)))
 expect(next.scout.tile).not.toBe(CAPITAL)
 expect(pioneer(next,-1)).toMatchObject({tile:'26,25',moves:2,auto:false})
 expect(pioneer(endTurn(next),-1)?.tile).toBe('26,25')
 expect(assigned(setPioneerAuto(next,-1,true),-1)).toBe(true)
 expect(setPioneerAuto(next,-20,true)).toBe(next)
})
it('plans distinct journeys and honors shared food caps and reserves',()=>{
 const s=setPioneerAuto(pair(),-1,true)
 const {state,plans}=councilPreview(s)
 expect(plans.find(p=>p.role==='marshal')?.journeys).toHaveLength(2)
 expect(state.stock.supplies).toBe(s.stock.supplies-8)
 expect(new Set(pioneers(state).map(({p})=>p.tile)).size).toBe(2)
 expect(managed(state,-1)).toBe(true)
 expect(pioneer(endTurn(s),-1)?.tile).toBe(pioneer(state,-1)?.tile)
 s.council.marshal.budget.supplies=4
 expect(councilPlan(s,'marshal').journeys).toHaveLength(1)
 s.stock.supplies=s.council.marshal.reserve.supplies
 expect(councilPlan(s,'marshal').status).toBe('held')
})
it('allows a town Pioneer to discover land, build and investigate without spending another unit’s move',()=>{
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 Object.assign(s.realm.villages[id],{city:newTown(),level:2,status:'Claimed'})
 const n=enqueuePioneer(s,id)
 train(n,[]);train(n,[])
 expect(n.realm.villages[id].city?.population).toBe(59)
 expect(checkpointBuilder(n,id)).toBe(true)
 expect(visibleTiles(n).has(id)).toBe(true)
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 n.campaign.sites[id]='Vault colony'
 const explored=exploreSite(n,id,-1)
 expect(explored.scout).toEqual(n.scout)
 expect(pioneer(explored,-1)?.moves).toBe(1)
 explored.campaign.sites[id]='Titan Works'
 const cleared=resolveRelic(explored,id,false,-1)
 expect(pioneer(cleared,-1)?.moves).toBe(0)
 expect(cleared.scout).toEqual(s.scout)
})
