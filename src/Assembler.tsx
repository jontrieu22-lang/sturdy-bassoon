import {useRef,useState} from 'react'
import {Miniature} from './Battlefield'
import {roles,maxHP,squadSize,type Role} from './battle'
import {assemble,canRecruit,kinds,squadPrice,materialCosts,quote,type Order} from './assembly'
import {Forecast} from './Forecast'
import {unitLabel,wages,enlistFood,deployedUnits} from './roster'
import {CAPITAL,built,type State} from './game'
import {pace,reserve} from './realm'
import {civiliansAt} from './manpower'
import {buildWorks,capacityAt,cancelBatch,centers,projectedDeployment,schedule,siteName,trainingCost,worksCost,worksReason} from './mobilization'

type Props={s:State,commit:(next:State)=>void,local?:string}
const empty={line:0,rider:0,battery:0,sapper:0}
const eta=(turns:number)=>turns===1?'Next turn':turns+' turns'
export function TrainingQueue({s,commit,local}:Props){
 const sites=new Set(s.mobilization.queue.map(b=>b.site))
 return <div className="training-queue" aria-live="polite">
 {[...sites].filter(site=>!local||site===local).map(site=><div key={site}>
 {schedule(s,site).map(({batch:b,turns})=><div className="training-row" key={b.id}>
  <div><b>{b.reinforce?'Reinforce Company '+b.reinforce:'Company '+b.id} · {siteName(s,site)}</b>
   <small>{b.trained}/{b.units.length} trained · {isFinite(turns)?eta(turns):'Paused until liberated'}</small>
   <small>{kinds.filter(k=>b.units.includes(k)).map(k=>b.units.filter(u=>u===k).length+' × '+roles[k].name).join(' · ')}</small>
  </div>
  <button onClick={()=>commit(cancelBatch(s,b.id))}>Cancel & refund</button>
 </div>)}
 </div>)}
 </div>
}
export function Assembler({s,commit,local}:Props){
 const heading=useRef<HTMLHeadingElement>(null)
 const [order,set]=useState<Order>(empty)
 const [choice,select]=useState(CAPITAL)
 const sites=centers(s),site=local??(sites.includes(choice)?choice:CAPITAL)
 const {count,cost,materials,recruits,error,supplies}=quote(s,order,site)
 const proposed=error?undefined:assemble(s,order,site)
 const turns=proposed&&schedule(proposed,site).at(-1)?.turns
 const {points,sources,fast,works,linked,iron}=capacityAt(s,site)
 const reason=worksReason(s,site)
 const civilians=civiliansAt(s,site),queued=s.mobilization.queue.reduce((n,b)=>n+b.units.length,0)
 const droppedCrew=site!==CAPITAL&&Math.floor(civilians/60)>Math.floor((civilians-recruits)/60)
 const change=(k:Role,d:number)=>set({...order,[k]:order[k]+d})
 return <section className="assembler">
 <h3 ref={heading} className="training-heading">Army Assembler</h3>
 <TrainingQueue s={s} commit={commit} local={local}/>
 {!local&&sites.length>1&&<label className="training-site">Train at <select value={site} onChange={e=>select(e.target.value)}>
 {sites.map(key=><option key={key} value={key}>{siteName(s,key)}</option>)}
 </select></label>}
 <details className="training-info"><summary>{siteName(s,site)} · {points} training points / turn</summary>
 <p>{Object.entries(sources).filter(([,v])=>v).map(([k,v])=>k+' +'+v).join(' · ')}</p>
 <p>Companies deploy together in order. Industrial towns train independently. {site===CAPITAL?'Barracks, 360 residents and a level 3 workshop each add 1 point.':'A workshop, 180 residents and a working road each add 1 point.'}</p>
 <p>{fast?'Foundry online · Cavalry and artillery train for 1 point.':'A linked foundry halves cavalry and artillery training time.'}</p>
 <b>Military works · +2 points</b>
 <p>{works?(!iron?'Offline · Restore the materials extractor':!linked?'Offline · Reopen the road':'Operating'):'Requires Mass Production, a materials extractor and a supply link.'}</p>
 {!works&&<><button disabled={!!reason} onClick={()=>commit(buildWorks(s,site))}>Build · {worksCost.gold} gold · {worksCost.materials} materials</button> {reason}</>}
 </details>
 <p>{site===CAPITAL&&reserve(s)+' in reserve · '}{civilians} civilians · {s.realm.gold} gold · {s.stock.materials} materials{built(s,6)&&' · Barracks discount applied'}</p>
 {kinds.filter(k=>canRecruit(s,k)).map(k=><div className="squad-option" key={k}>
  <span><Miniature kind={k}/></span>
  <div><b>{roles[k].name}</b><small>{squadPrice(s,k)} gold · {materialCosts[k]} materials · {enlistFood} food · {maxHP[k]} HP · {trainingCost(k,fast)} pt</small>
  <small>{wages[k]} gold/turn · {{line:'Ranged infantry',rider:'Mechanical cavalry',battery:'Long-range support',sapper:`Builds checkpoints · Range ${roles.sapper.max} · Move ${roles.sapper.move}/AP · −1 damage taken`}[k]}</small></div>
  <button aria-label={'Remove '+roles[k].name} disabled={!order[k]} onClick={()=>change(k,-1)}>−</button>
  <strong>{order[k]}</strong>
  <button aria-label={'Add '+roles[k].name} onClick={()=>change(k,1)}>+</button>
 </div>)}
 {count>0&&deployedUnits(s.realm.armies)+queued+count/squadSize>5&&<p>Each field unit beyond five uses 5 extra materials per turn.</p>}
 {count>0&&<p aria-live="polite">{unitLabel(count/squadSize)} · {cost} gold · {materials} materials · {supplies} food · {pace(s,{count,heavy:false})}<br/>{count-recruits} from reserve · {recruits} local civilians{count>40?' · Extra units enter as reinforcements':''}</p>}
 {proposed&&<><small>After all companies deploy</small>
 <Forecast s={s} next={projectedDeployment(proposed)} full/>
 {droppedCrew&&<p>Fewer residents will slow local production.</p>}</>}
 <button disabled={!proposed} onClick={()=>{if(proposed){commit(proposed);set(empty);requestAnimationFrame(()=>heading.current?.scrollIntoView({block:'start'}))}}}>{turns?'Queue company · '+eta(turns):error}</button>
 {proposed&&<small> Pay now. Wages start after deployment.</small>}
 </section>
}
