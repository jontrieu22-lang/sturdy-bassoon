import {expect,it} from 'vitest'
import {conquerCapital,defenseAt} from '../src/campaign'
import {changeConstruction,develop,settlement} from '../src/construction'
import {advanceConstruction,buildQueue,deckCost,expansionCost,levelAt,planAt,ringStart,watchtower,workOrder} from '../src/development'
import {CAPITAL,civicPlans,cityPlans,deserialize,endTurn,income,initialState,serialize,tileById,visibleTiles,type State} from '../src/game'
import {markers} from '../src/markers'
import {goldRate} from '../src/realm'
import {newTown,townBuildings} from '../src/townCity'

const reload=(s:State)=>deserialize(serialize(s))
function ready(type:string){
 const s=initialState(42)
 let id=CAPITAL
 if(type==='capital'){
   s.civilians=270
   s.city.progress=civicPlans.map(p=>p[1])
 }else{
   if(type==='captured'){
     id=s.campaign.rivals[0].home
     conquerCapital(s,id)
   }else{
     id=Object.keys(s.realm.villages)[0]
     Object.assign(s.realm.villages[id],{level:1,status:'Claimed',city:{...newTown(),population:120}})
   }
   settlement(s,id).c.progress=townBuildings.map(p=>p[1])
 }
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 s.stock.materials=s.realm.gold=50000
 return {s:reload(s),id}
}

it.each(['capital','town','captured'])('grows a %s repeatedly with independent plots, upgrades and centerpieces',type=>{
 let {s,id}=ready(type)
 const {deck,plans}=settlement(s,id)
 const town=()=>settlement(s,id)
 const build=(i:number,p?:number)=>develop(s,id,i,'build',p)
 expect(deckCost).toEqual({gold:180,materials:600,production:120})
 s=reload(build(deck))
 s=reload(endTurn(s,'auto'))
 expect(town().floors).toHaveLength(1)
 expect(town().c.progress[deck]).toBeGreaterThan(0)
 const finish=()=>{
   advanceConstruction(town().c,plans,2000)
   s=reload(s)
 }
 finish()
 const [center,...ring]=town().floors[1]
 const before=income(s).data
 s=build(deck+3,center)
 for(const plot of ring)s=build(ringStart(deck)+1,plot)
 expect(build(deck)).toBe(s)
 finish()
 expect(income(s).data).toBe(before+10)
 expect(town().cost).toEqual({gold:270,materials:900,production:180})
 const stock=s.stock.materials,gold=s.realm.gold
 s=reload(build(deck))
 expect(s.stock.materials).toBe(stock-900)
 expect(s.realm.gold).toBe(gold-270)
 advanceConstruction(town().c,plans,48)
 s=reload(s)
 expect(build(deck)).toBe(s)
 expect(workOrder(town().c,plans,deck)).toMatchObject({done:48,total:180,level:0})
 expect(town().floors).toHaveLength(2)
 s=reload(changeConstruction(s,id,deck,'cancel'))
 expect(s.stock.materials).toBe(stock)
 expect(s.realm.gold).toBe(gold)
 expect(town().filled).toBe(deck+1)
 expect(town().floors).toHaveLength(2)
 s=build(deck)
 finish()
 const [next,...newPlots]=town().floors[2]
 expect(town().filled).toBe(0)
 expect(build(watchtower,next)).toBe(s)
 expect(build(deck+1,newPlots[0])).toBe(s)
 const initial=s.stock.materials
 s=build(deck+3,next)
 const key=town().c.active
 expect(key).toBeGreaterThan(plans.length)
 s=reload(changeConstruction(s,id,key,'cancel'))
 expect(s.stock.materials).toBe(initial)
 const revenue=goldRate(s)
 s=build(deck+4,next)
 for(const p of newPlots)s=build(ringStart(deck),p)
 finish()
 expect(goldRate(s)).toBe(revenue+6)
 expect(income(s).data).toBe(before+10)
 expect(planAt(town().c,plans,key)[0]).toBe('Sky market')
 s=reload(develop(s,id,key,'upgrade'))
 finish()
 expect(levelAt(town().c,plans,key)).toBe(2)
 expect(goldRate(s)).toBe(revenue+12)
 expect(town().cost).toEqual(expansionCost(3))
 s=build(deck)
 finish()
 expect(town().floors).toHaveLength(4)
 expect(new Set(town().plots).size).toBe(deck+3*(deck+1))
 expect(buildQueue(town().c)).toEqual([])
 town().c.development.floors=5
 expect(()=>reload(s)).toThrow()
})

it('opens captured capitals from old saves and runs their construction independently',()=>{
 const s=initialState(42),id=s.campaign.rivals[0].home
 conquerCapital(s,id)
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 Reflect.deleteProperty(s.realm,'captured')
 let n=reload(s)
 expect(markers(n,tileById(id,n)!).settlement?.panel).toBe('Town')
 expect(settlement(n,id).population).toBe(120)
 n=develop(n,id,watchtower,'build',0)
 for(let k=0;k<5;k++)n=reload(endTurn(n,'auto'))
 expect(defenseAt(n,id).towerGuards).toBe(2)
 expect(defenseAt(n,CAPITAL).towerGuards).toBe(0)
})

it('honors the original work and refund price of an in-flight legacy deck',()=>{
 const {s}=ready('capital'),deck=civicPlans.length
 s.city.progress.push(25,...Array(cityPlans.length-deck-1).fill(0))
 s.city.active=deck
 const n=reload(s)
 const refund=changeConstruction(n,CAPITAL,deck,'cancel')
 expect(refund.realm.gold).toBe(s.realm.gold+60)
 expect(refund.stock.materials).toBe(s.stock.materials+180)
 advanceConstruction(n.city,cityPlans,23)
 expect(settlement(reload(n),CAPITAL).floors).toHaveLength(2)
})
