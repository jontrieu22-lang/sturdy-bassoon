import {tradeCaravan} from './expeditions'
import {councilPreview,income as production,type State} from './game'
import {goldRate,ledger} from './realm'
import {assessment,changePolicy,policies} from './tax'

const signed=(n:number)=>n>0?'+'+n:String(n)
export function Treasury({s,commit}:{s:State,commit:(n:State)=>void}){
 const {income,costs,net}=ledger(s),{population,towns}=assessment(s)
 const projected=councilPreview(s).state
 const rates=production(projected)
 const locked=s.turn<s.tax.unlock
 function rows(values:Record<string,number>,sign:number){
   return Object.entries(values).map(([name,value])=><div key={name}>{name}<b>{signed(sign*value)}</b></div>)
 }
 return <section className="treasury">
  <div className="balance"><strong>{s.realm.gold} gold</strong><b>{signed(net)} per turn</b></div>
  <details><summary>Next collection after council orders</summary>
    <p>{projected.realm.gold-s.realm.gold} gold from orders · {signed(goldRate(projected))} net income</p>
    <p>{Math.max(0,projected.realm.gold+goldRate(projected))} gold · {Math.max(0,projected.stock.supplies+rates.supplies)} food · {Math.max(0,projected.stock.materials+rates.materials)} materials</p>
    <small>Before repairs, discoveries, raids or other world events.</small>
  </details>
  {s.campaign.caravan>0&&<section className="relic">
    <b>Merchant caravan · {s.campaign.caravan} turns left</b>
    <p>One trade each turn · {s.stock.supplies} food available</p>
    <button disabled={s.stock.supplies<40||s.campaign.traded===s.turn} onClick={()=>commit(tradeCaravan(s))}>
      {s.campaign.traded===s.turn?'Traded this turn':'Sell 40 food for 20 gold'}
    </button>
  </section>}
  <div className="accounts">
   <section><h3>Income</h3>{rows(income,1)}</section>
   <section><h3>Expenses</h3>{rows(costs,-1)}
    <h3>{population} taxable civilians</h3>
    <div>Ironhaven<b>{s.civilians}</b></div><div>Townships<b>{towns}</b></div>
   </section>
  </div>
  <h3>Tax policy · {policies[s.tax.index].name}</h3>
  <p>{locked?'Next change available on turn '+s.tax.unlock+'.':'Choose a policy to apply it for at least five turns.'} Taxes accrue per 100 civilians. Fractional gold carries over.</p>
  <div className="policies">{policies.map((p,i)=>{
    const selected=i===s.tax.index
    const projected=assessment({...s,tax:{...s.tax,index:i}}).gold
    return <button key={p.name} disabled={selected||locked||!!s.campaign.result} aria-pressed={selected} onClick={()=>commit(changePolicy(s,i))}>
      <strong>{p.name} {selected?'✓':''}</strong>
      <span>{p.rate}g / 100 · {projected}g due</span>
      <span>{signed(p.growth-100)}% growth</span>
      <span>{signed(p.production-100)}% production</span>
    </button>
  })}</div>
  <p>Growth uses surplus food. Production affects construction in Ironhaven and townships. Recruiting civilians reduces future taxes.</p>
 </section>
}
