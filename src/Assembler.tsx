import {hasTechnology} from './research'
import {useState} from 'react'
import {Miniature} from './Battlefield'
import {roles,type Role} from './battle'
import {kinds,squadPrice,materialCosts,quote,type Order} from './assembly'
import {built,type State} from './game'
import {pace,reserve} from './realm'

export function Assembler({s,buy}:{s:State,buy:(order:Order)=>void}){
 const [order,set]=useState<Order>({line:0,rider:0,battery:0,sapper:0})
 const {count,cost,materials,recruits,error}=quote(s,order)
 const change=(k:Role,d:number)=>set({...order,[k]:order[k]+d})
 return <section className="assembler">
 <h3>Army Assembler</h3>
 {built(s,6)&&<p>Barracks · 20% gold discount included</p>}
 <p>Ironhaven · {s.realm.gold} gold · {s.stock.materials} materials · {reserve(s)} in reserve · {s.civilians} civilians</p>
 {kinds.map(k=><div className="squad-option" key={k}>
  <span><Miniature kind={k}/></span>
  <div><b>{roles[k].name}</b><small>{squadPrice(s,k)} gold · {materialCosts[k]} materials · 5 troops</small>
  <small>{k==='rider'&&!hasTechnology(s,'cavalry')?'Locked · Mechanical Cavalry':k==='battery'&&!hasTechnology(s,'artillery')?'Locked · Field Artillery':{line:'Ranged infantry',rider:'Mechanical cavalry',battery:'Long-range support',sapper:'Builds checkpoints · Range 6 · Move 2/AP · −1 damage taken'}[k]}</small></div>
  <button aria-label={'Remove '+roles[k].name} disabled={!order[k]} onClick={()=>change(k,-1)}>−</button>
  <strong>{order[k]}</strong>
  <button disabled={k==='rider'&&!hasTechnology(s,'cavalry')||k==='battery'&&!hasTechnology(s,'artillery')} title={k==='rider'?'Requires Mechanical Cavalry':k==='battery'?'Requires Field Artillery':''} aria-label={'Add '+roles[k].name} onClick={()=>change(k,1)}>+</button>
 </div>)}
 <p aria-live="polite">{count/5} squads · {count} troops · {cost} gold · {materials} materials {count>0&&" · "+pace(s,{count,heavy:false})}<br/>{count-recruits} from reserve · {recruits} civilians recruited from {s.civilians}{count>40?' · Extra squads enter as reinforcements':''}</p>
 <button disabled={!!error} onClick={()=>buy(order)}>Buy army · {cost} gold · {materials} materials</button> {error||'Ready immediately in Ironhaven'}
 </section>
}
