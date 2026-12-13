import {useState} from 'react'
import {Miniature} from './Battlefield'
import {roles,maxHP,squadSize,type Role} from './battle'
import {assemble,canRecruit,kinds,squadPrice,materialCosts,quote,type Order} from './assembly'
import {Forecast} from './Forecast'
import {unitLabel,wages,enlistFood,deployedUnits} from './roster'
import {built,type State} from './game'
import {pace,reserve} from './realm'

export function Assembler({s,buy}:{s:State,buy:(order:Order)=>void}){
 const [order,set]=useState<Order>({line:0,rider:0,battery:0,sapper:0})
 const {count,cost,materials,recruits,error,supplies}=quote(s,order)
 const proposed=error?undefined:assemble(s,order)
 const change=(k:Role,d:number)=>set({...order,[k]:order[k]+d})
 return <section className="assembler">
 <h3>Army Assembler</h3>
 {built(s,6)&&<p>Barracks · 20% gold discount included</p>}
 <p>Ironhaven · {s.realm.gold} gold · {s.stock.materials} materials · {reserve(s)} in reserve · {s.civilians} civilians</p>
 {kinds.filter(k=>canRecruit(s,k)).map(k=><div className="squad-option" key={k}>
  <span><Miniature kind={k}/></span>
  <div><b>{roles[k].name}</b><small>{squadPrice(s,k)} gold · {materialCosts[k]} materials · {enlistFood} food · {maxHP[k]} HP</small>
  <small>{wages[k]} gold/turn · {{line:'Ranged infantry',rider:'Mechanical cavalry',battery:'Long-range support',sapper:`Builds checkpoints · Range ${roles.sapper.max} · Move ${roles.sapper.move}/AP · −1 damage taken`}[k]}</small></div>
  <button aria-label={'Remove '+roles[k].name} disabled={!order[k]} onClick={()=>change(k,-1)}>−</button>
  <strong>{order[k]}</strong>
  <button aria-label={'Add '+roles[k].name} onClick={()=>change(k,1)}>+</button>
 </div>)}
 {deployedUnits(s.realm.armies)+count/squadSize>5&&<p>Each field unit beyond five uses 5 extra materials per turn.</p>}
 <p aria-live="polite">{unitLabel(count/squadSize)} · {cost} gold · {materials} materials · {supplies} food {count>0&&" · "+pace(s,{count,heavy:false})}<br/>{count-recruits} from reserve · {recruits} civilians recruited from {s.civilians}{count>40?' · Extra units enter as reinforcements':''}</p>
 <Forecast s={s} next={proposed} full/>
 <button disabled={!!error} onClick={()=>buy(order)}>Buy army · {cost} gold · {materials} materials · {supplies} food</button> {error||'Ready immediately in Ironhaven'}
 </section>
}
