import {Shield} from 'lucide-react'
import {armyDuty,duties,setArmyDuty,type Duty} from './assignments'
import {companyHealth} from './armyStatus'
import {leaders,setCouncilOrder,type State} from './game'
import {scouting} from './pioneers'
import {PioneerRoster} from './PioneerRoster'
import {mobility,type Army} from './realm'

type Props={s:State,commit:(n:State)=>void}

export function DutySelect({s,a,commit}:Props&{a:Army}){
 const duty=armyDuty(s,a)
 return <select className="army-duty" aria-label={'Marshal orders for Company '+a.id} value={duty??'manual'}
    onChange={e=>commit(setArmyDuty(s,a.id,e.target.value as Duty|'manual'))}>
   <option value="manual">Manual</option>
   {(duty==='defend'||duty==='guard')&&<option value={duty}>{duty==='defend'?'Defend & reinforce':'Guard & reinforce'}</option>}
   {Object.entries(duties).map(([key,label])=><option key={key} value={key}>{label}</option>)}
 </select>
}

export function MarshalRoster({s,commit,selected}:Props&{selected?:string}){
 const c=s.council.marshal
 return <div className="marshal-roster">
   <section className="pioneer-roster" aria-label="Army assignments">
     <h3><Shield size={19}/> Marshal orders</h3>
     <p>{c.mode==='off'?'Turn on the Marshal above to run these orders.':c.mode==='advise'?'Orders wait for your approval.':c.skip?'Paused for this turn.':'Assigned companies act when you end your turn.'} A manual move or attack returns that company to Manual.</p>
     {s.realm.armies.map(a=>{
       const {hp,max}=companyHealth(a)
       return <div className="pioneer-row" key={a.id}>
         <div><b>Company {a.id}</b><small>{a.tile} · {hp}/{max} HP · {mobility(s,a)}</small></div>
         <DutySelect {...{s,a,commit}}/>
       </div>
     })}
     {!s.realm.armies.length&&<p>Train a company to assign an order.</p>}
     <small><b>Explore</b> avoids visible enemies. Your company still pays field wages and can be attacked.</small>
     <small><b>Auto-attack</b> engages nearby enemy forces with a 40% strength advantage and a predicted win without unit losses. Units can take damage. You choose when to attack settlements.</small>
     <small><b>Return &amp; reinforce</b> goes home and buys one Musketeer per turn up to 40 troops, while the shared budget allows and income stays positive.</small>
   </section>
   <div>
     <label className="scouting-direction">Marshal scouting
       <select aria-label="Pioneer direction" value={scouting(s)?c.priority:'standby'}
         onChange={e=>commit(setCouncilOrder(s,'marshal',{priority:e.target.value}))}>
         {Object.entries(leaders.marshal.priorities).filter(([id])=>!['defend','recover'].includes(id)).map(([id,label])=>
           <option key={id} value={id}>{label}</option>)}
       </select>
     </label>
     <PioneerRoster s={s} selected={selected} commit={commit}/>
   </div>
 </div>
}
