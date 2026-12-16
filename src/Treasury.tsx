import {balance,plans,resources,resourceName,target,type Goal} from './economy'
import {turnsToSave} from './forecast'
import {storedFood,growthRate} from './game'
import {tradeCaravan} from './expeditions'
import {councilPreview,income as production,type State} from './game'
import {goldLead} from './resourceSites'
import {goldRate,ledger} from './realm'
import {assessment,changePolicy,policies} from './tax'

const signed=(n:number)=>n>0?'+'+n:String(n)
export function Treasury({s,commit}:{s:State,commit:(n:State)=>void}){
 const {income,costs,net}=ledger(s),{population,towns}=assessment(s)
 const projected=councilPreview(s).state
 const rates=production(projected)
 const funds=balance(s),goal=target(s),eta=goal&&turnsToSave(s,goal)
 const locked=s.turn<s.tax.unlock
 function rows(values:Record<string,number>,sign:number){
   return Object.entries(values).map(([name,value])=><div key={name}>{name}<b>{signed(sign*value)}</b></div>)
 }
 return <section className="treasury">
  <div className="balance"><strong>{s.realm.gold} gold</strong><b>{signed(net)} per turn</b></div>
  <p>Income {Object.values(income).reduce((a,b)=>a+b,0)} · Expenses {Object.values(costs).reduce((a,b)=>a+b,0)} per turn</p>
  {net<0&&<p>At this rate you can cover {Math.floor(s.realm.gold/-net)} more full turns of upkeep.</p>}
  {net<10&&<p>{goldLead(s)} A Trading Post earns +5 gold per turn and costs only construction work.</p>}
  <div className="savings-plan">
    <label>Save for<select aria-label="Savings goal" value={s.saving??''} onChange={e=>{
      const next={...s}
      if(e.target.value)next.saving=e.target.value as Goal
      else delete next.saving
      commit(next)
    }}>
     <option value="">No reserve</option>
     {(Object.keys(plans) as Goal[]).map(key=><option value={key} key={key} disabled={key==='workshop'&&s.factory>=4||key==='truce'&&!target({...s,saving:key})}>{plans[key].name}</option>)}
    </select></label>
    {goal&&<><div className="reserves">{resources.filter(k=>goal[k]>0).map(k=><div key={k}>{funds[k]} / {goal[k]} {resourceName[k]}
      <progress aria-label={resourceName[k]} max={goal[k]} value={Math.min(funds[k],goal[k])}/></div>)}</div>
      <b>{eta===0?'Funded':eta===Infinity?'Income too low to finish saving':'About '+eta+' turns at current rates'}</b>
      <small>{s.saving==='truce'?'Cheapest available truce. ':''}Base costs before discounts. Research and site requirements still apply.</small></>}
    <small>Advisors leave these funds for you. Manual orders, repairs and upkeep can still use them.</small>
  </div>
  <details><summary>Next collection after council orders</summary>
    <p>{projected.realm.gold-s.realm.gold} gold from orders · {signed(goldRate(projected))} net income</p>
    <p>{Math.max(0,projected.realm.gold+goldRate(projected))} gold · {Math.max(0,projected.stock.supplies+storedFood(rates.supplies))} food · {Math.max(0,projected.stock.materials+rates.materials)} materials</p>
    <p>Food surplus {signed(rates.supplies)} · {signed(storedFood(rates.supplies))} to stores · {growthRate(projected,rates.supplies)} growth after taxes</p>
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
  <p>About two thirds of surplus food grows Ironhaven. The rest goes into storage. Production affects construction in Ironhaven and townships. Recruiting civilians reduces future taxes.</p>
 </section>
}
