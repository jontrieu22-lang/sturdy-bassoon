import {useState} from 'react'
import {CAPITAL,type State} from './game'
import {centers,siteName} from './mobilization'
import {civiliansAt} from './manpower'
import {resettle,resettlementReason,transferFood,transferSizes} from './transit'
import {hasTechnology,operations,operationReason,runOperation,tradeGold} from './research'

type Props={s:State;commit:(s:State)=>void}

export function MaterialSale({s,commit}:Props){
 const reason=operationReason(s,'trade')
 return <section className="relic">
   <h3>Export materials</h3>
   <p>{s.stock.materials} materials available · Uses this turn’s research operation</p>
   <button disabled={!!reason} onClick={()=>commit(runOperation(s,'trade'))}>Sell {operations.trade.cost.materials} materials for {tradeGold(s)} gold</button>
   {reason&&<small>{reason}</small>}
 </section>
}

export function Resettlement({s,commit,destination=''}:Props&{destination?:string}){
 const sites=centers(s)
 const [origin,setOrigin]=useState(CAPITAL),[target,setTarget]=useState(destination)
 const from=sites.includes(origin)?origin:CAPITAL
 const to=sites.includes(target)&&target!==from?target:sites.find(id=>id!==from)??''
 const option=(id:string)=><option key={id} value={id}>{siteName(s,id)} · {civiliansAt(s,id)} residents</option>
 if(sites.length<2)return null
 return <article className="discovery-card">
   <h3>Move residents</h3>
   <small>Leave 30 residents behind · Uses this turn’s research operation</small>
   <label>From<select value={from} onChange={e=>setOrigin(e.target.value)}>{sites.map(option)}</select></label>
   <label>To<select value={to} onChange={e=>setTarget(e.target.value)}>{sites.filter(id=>id!==from).map(option)}</select></label>
   {transferSizes(s).map(amount=>{
     const reason=resettlementReason(s,from,to,amount)
     return <div key={amount}>
       <button disabled={!!reason} onClick={()=>commit(resettle(s,from,to,amount))}>Move {amount} residents · {transferFood(s,amount)} food</button>
       {reason&&<small>{reason}</small>}
     </div>
   })}
   {!hasTechnology(s,'relief')&&<small>Research Resettlement to move up to 60 people at half the food cost per resident.</small>}
 </article>
}
