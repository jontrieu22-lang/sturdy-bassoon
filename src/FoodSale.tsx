import {useState} from 'react'
import type {State} from './game'
import {sellFood,tradeCaravan} from './expeditions'

export function FoodSale({s,commit}:{s:State,commit:(s:State)=>void}){
 const [lots,setLots]=useState(1)
 const food=s.stock.supplies,max=Math.floor(food/40)
 const amount=Math.min(max,lots)*40
 const blocked=!!s.battle||!!s.incoming?.length||!!s.campaign.result
 return <section className="relic">
  <h3>Sell stored food</h3>
  <p>{food} food available · One sale per turn</p>
  {s.campaign.traded===s.turn?<p>Traded this turn</p>:!max?<p>Store 40 food to sell a lot.</p>:<>
   {s.campaign.caravan>0&&<button disabled={blocked} onClick={()=>commit(tradeCaravan(s))}>Merchant caravan · {s.campaign.caravan} turns left · Sell 40 food for 20 gold</button>}
   <label>Local buyers · 8 gold per 40 food
    <input type="range" min={1} max={max} value={amount/40} onChange={e=>setLots(Number(e.target.value))}/>
   </label>
   <p>{food-amount} food left after sale</p>
   <button disabled={blocked} onClick={()=>{commit(sellFood(s,amount));setLots(1)}}>Sell {amount} food for {amount/5} gold</button>
  </>}
 </section>
}
