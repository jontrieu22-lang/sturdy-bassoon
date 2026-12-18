import {useRef,useState} from 'react'
import {Plus,X} from 'lucide-react'
import {Miniature} from './Battlefield'
import {roles,type Role} from './battle'
import {enqueuePioneer,pioneerReason,enqueueUnit,singleUnit,canRecruit,kinds,quote} from './assembly'
import {Forecast} from './Forecast'
import {healthCap,wages,deployedUnits} from './roster'
import {CAPITAL,hasCivic,type State} from './game'
import {reserve} from './realm'
import {enlistmentImpact} from './construction'
import {civiliansAt} from './manpower'
import {recruitXP,pioneerPrice,pioneerTraining,buildWorks,capacityAt,cancelBatch,centers,projectedDeployment,schedule,siteName,trainingCost,workLeft,worksCost,worksReason} from './mobilization'

type Props={s:State,commit:(next:State)=>void,local?:string}
const eta=(turns:number)=>turns===1?'Next turn':isFinite(turns)?turns+' turns':'Paused'
const description:Record<Role,string>={line:'Ranged infantry',rider:'Mobile flanker',battery:'Long-range support',sapper:'Claims sites & builds checkpoints',walker:'Heavy chassis · 2 armor',guard:'Fast clockwork infantry'}

export function TrainingQueue({s,commit,local}:Props){
 const sites=local?[local]:[...new Set(s.mobilization.queue.map(b=>b.site))]
 return <div className="training-queue" aria-live="polite">
 {sites.map(site=>{
   const orders=schedule(s,site),{fast,points}=capacityAt(s,site)
   const work=orders.reduce((sum,row)=>sum+workLeft(row.batch,fast),0)
   return <section key={site}>
     <div className="queue-title"><b>{local?'Training queue':siteName(s,site)}</b>
       <span>{points?orders.length?work+' points left · '+eta(orders.at(-1)!.turns):'Idle':'Paused until liberated'}</span>
     </div>
     {!orders.length?<div className="queue-empty">Choose a unit below to start training.</div>:
     <ol className="training-strip">
       {orders.map(({batch:b,turns},index)=>{
         const kind=b.units[b.trained],total=b.units.reduce((sum,k)=>sum+trainingCost(k,fast),0)
         const done=total-workLeft(b,fast)
         const label=kind==='pioneer'?'Pioneer':b.units.length===1?roles[kind].name:'Company '+b.id
         return <li key={b.id}>
           <div className="queue-order"><small>{index+1} · {eta(turns)}</small>
             <button aria-label={'Cancel and refund '+label+' at position '+(index+1)} title="Cancel and refund" onClick={()=>commit(cancelBatch(s,b.id))}><X size={16}/></button>
           </div>
           <span className="training-art">{kind==='pioneer'?<span className="pioneer-art" aria-hidden="true"/>:<Miniature kind={kind}/>}</span>
           <strong>{label}</strong>
           <span className="unit-xp"><progress aria-label={label+' training'} value={done} max={total}/></span>
           <small>{done}/{total} points{b.reinforce?' · Co. '+b.reinforce:''}</small>
           {!b.civilian&&b.units.length>1&&<small>{b.trained}/{b.units.length} ready · {b.units.map(k=>roles[k].name).join(', ')}</small>}
         </li>
       })}
     </ol>}
   </section>
 })}
 </div>
}
export function Assembler({s,commit,local}:Props){
 const [choice,select]=useState(CAPITAL)
 const panel=useRef<HTMLElement>(null)
 const sites=centers(s),site=local??(sites.includes(choice)?choice:CAPITAL)
 const {points,sources,fast,works,linked,iron}=capacityAt(s,site)
 const reason=worksReason(s,site)
 const civilians=civiliansAt(s,site),queued=s.mobilization.queue.reduce((n,b)=>n+(b.civilian?0:b.units.length),0)
 const orders=schedule(s,site),work=orders.reduce((n,o)=>n+workLeft(o.batch,fast),0)
 const cannotTrain=pioneerReason(s,site)
 const pioneerWarning=cannotTrain||enlistmentImpact(s,site,1)
 function enqueue(kind:Role|'pioneer'){
   commit(kind==='pioneer'?enqueuePioneer(s,site):enqueueUnit(s,kind,site))
   requestAnimationFrame(()=>{
     const strip=panel.current?.querySelector('.training-strip')
     if(strip)strip.scrollLeft=strip.scrollWidth
   })
 }
 return <section className="assembler" ref={panel}>
 <h3>Army Assembler</h3>
 {!local&&sites.length>1&&<label className="training-site">Train at <select value={site} onChange={e=>select(e.target.value)}>
 {sites.map(key=><option key={key} value={key}>{siteName(s,key)}</option>)}
 </select></label>}
 <details className="training-info"><summary>{siteName(s,site)} · {points} training points / turn</summary>
 <p>{Object.entries(sources).filter(([,v])=>v).map(([k,v])=>k+' +'+v).join(' · ')}</p>
 {s.realm.villages[site]?.level===1?<p>Base township training is 1 per turn. Upgrade to an industrial town to benefit from population, workshops, roads, foundries and military works.</p>:<>
 <p>Each city trains independently. Spare points go straight to the next unit. {site===CAPITAL?'Barracks, 360 residents and a level 3 workshop each add 1 point.':s.realm.cities.includes(site)?'Captured capitals start with 3 points. Add Workshops or grow to 180 residents to train faster.':'A workshop, 180 residents and a working road each add 1 point.'}</p>
 <p>{fast?'Foundry online · Cavalry and artillery cost half the training points.':'An active foundry halves cavalry and artillery training costs in points.'}</p>
 <b>Military works · +2 points</b>
 <p>{works?(!iron?'Offline · Restore the mine':!linked?'Offline · Reopen the road':'Operating'):'Requires Mass Production, a mine and a supply link.'}</p>
 {!works&&<><button disabled={!!reason} onClick={()=>commit(buildWorks(s,site))}>Build · {worksCost.gold} gold · {worksCost.materials} materials</button> {reason}</>}
 </>}
 </details>
 <TrainingQueue s={s} commit={commit} local={site}/>
 <div className="queue-title"><b>Train units</b><span>{site===CAPITAL&&reserve(s)+' in reserve · '}{civilians} civilians</span></div>
 {recruitXP(s)>0&&<p>New recruits · {recruitXP(s)} XP{recruitXP(s)>=25?' · Seasoned · +1 HP':''}</p>}
 <small>Click to pay and queue. Cancel with × for a full refund. Wages start on deployment.</small>
 <div className="recruit-grid">
 {kinds.filter(k=>canRecruit(s,k)).map(k=>{
   const {error,cost,materials,supplies,recruits}=quote(s,singleUnit(k),site)
   const price=trainingCost(k,fast)
   const turns=Math.ceil((work+price)/points)
   const warning=error||enlistmentImpact(s,site,recruits)
   return <button key={k} aria-label={'Train '+roles[k].name} disabled={!!error} onClick={()=>enqueue(k)}>
     <span className="training-art"><Miniature kind={k}/><Plus size={18}/></span>
     <strong>{roles[k].name}</strong>
     <small>{description[k]} · {healthCap(k,recruitXP(s))} HP</small>
     <b>{price} {price===1?'point':'points'} · {eta(turns)}</b>
     <small>{cost} gold · {materials} materials · {supplies} food</small>
     <small>{wages[k]} gold/turn{recruits>0?' · '+recruits+' civilians':''}</small>
     {warning&&<em>{warning}</em>}
   </button>
 })}
 <button aria-label="Train Pioneer" disabled={!!cannotTrain} onClick={()=>enqueue('pioneer')}>
   <span className="training-art"><span className="pioneer-art" aria-hidden="true"/><Plus size={18}/></span>
   <strong>Pioneer</strong>
   <small>Explore and claim resource sites</small>
   <b>{pioneerTraining} points · {eta(Math.ceil((work+pioneerTraining)/points))}</b>
   <small>{pioneerPrice.gold} gold · {pioneerPrice.materials} materials · {pioneerPrice.supplies} food</small>
   <small>1 civilian · Starts on manual</small>
   {pioneerWarning&&<em>{pioneerWarning}</em>}
 </button>
 </div>
 <small>{s.realm.gold} gold · {s.stock.materials} materials · {s.stock.supplies} food{hasCivic(s,6)&&' · Barracks discount'}</small>
 {!!orders.length&&<p>Units deploy as they finish. Pioneers travel independently. Troops join the same company until it leaves or reaches 40 troops.</p>}
 {deployedUnits(s.realm.armies)+queued>=5&&<p>Each field unit beyond five uses 5 extra materials per turn.</p>}
 {queued>0&&<details className="training-info"><summary>Economy after all deployments</summary>
 <Forecast s={s} next={projectedDeployment(s)} full/></details>}
 </section>
}
