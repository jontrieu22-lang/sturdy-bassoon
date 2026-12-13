import {useState} from 'react'
import {setCouncilOrder,type State} from './game'
import {localOpportunity,saveCard,releaseCard,saveCardCost,technologies,technology,disciplines,researchChoices,researchBlocked,researchTarget,researchTurns,researchRate,startDiscovery,cancelDiscovery,hasTechnology,researchContext,discoveryWeight,operations,operationReason,runOperation,type Discipline} from './research'
export function ResearchPanel({s,commit}:{s:State;commit:(s:State)=>void}){
 const [filter,setFilter]=useState<Discipline|'all'>('all'),a=s.research.active,context=researchContext(s)
 const [completedView,setCompletedView]=useState(false)
 const completed=s.research.completed
 return <div className="research-hall">
 {s.campaign.cachePoints>0&&<p>Data cache · {s.campaign.cachePoints} bonus points for your next turn of research. Unused points carry forward.</p>}
 <div className="research-tabs" role="group" aria-label="Research view">
   <button aria-pressed={!completedView} onClick={()=>setCompletedView(false)}>Discoveries</button>
   <button aria-pressed={completedView} onClick={()=>setCompletedView(true)}>Completed ({completed.length})</button>
 </div>
 {completedView?<section aria-label="Completed research">
   {completed.length===0?<p>No research completed yet. Choose a project in Discoveries to get started.</p>:
     [...completed].reverse().map(id=>{
       const t=technology(id)!
       return <article className="atlas-entry" key={id}>
         <small>{t.kind==='improvement'?'Improvement':'Breakthrough'} · {disciplines[t.discipline]}</small>
         <h3>{t.name}</h3>
         <p>{t.unlock}</p>
       </article>
     })}
 </section>:<>
 <p><b>{researchRate(s)} points per turn</b> advance your discovery. Start even at zero knowledge. <b>{s.stock.data} stored knowledge</b> pays for operations and does not speed up research.</p>
 <p>For {saveCardCost} gold, reserve one of the three slots until you research or release that card. The Scholar skips saved cards. Completing a discovery draws up to three new ideas. Your choices make related discoveries more likely. Skipped ideas can return.</p>
 <div className="research-settings"><label>Scholar research priority<select aria-label="Research priority" value={s.council.scholar.priority} onChange={e=>commit(setCouncilOrder(s,'scholar',{priority:e.target.value}))}>{Object.entries({balanced:'All disciplines',...disciplines,extraction:'Extraction refinements',conserve:'Conserve reserves'}).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label><p>{context.labs} laboratories · {context.foundries} foundries<br/>Priorities influence the next draw, even with automation off. Labs favor Lost Technology; foundries favor Industry and Engineering.</p></div>
 {a&&<section className="research-active" aria-live="polite"><h3>Researching {technology(a.id)!.name}</h3><p>{a.progress}/{a.total} points · {researchRate(s)} per turn · about {researchTurns(s)} turns remaining</p><progress max={a.total} value={a.progress}/><button onClick={()=>commit(cancelDiscovery(s))}>{a.cost.data?'Cancel and refund prepaid research':'Cancel and lose progress'}</button></section>}
 <h3>Available discoveries · {researchRate(s,false)} knowledge per turn · {s.realm.gold} gold</h3><p>Ironsides is an extra guaranteed choice from turn 10. Agriculture stays in the draw until researched.</p>
 <div className="discovery-grid">{researchChoices(s).map(id=>{const t=technology(id)!,target=researchTarget(s,id),reason=researchBlocked(s,id),follow=technologies.filter(n=>n.requires.includes(id));return <article className={'discovery-card '+t.discipline} key={id}><small>{t.kind==='improvement'?'Improvement':'Breakthrough'} · {disciplines[t.discipline]} · {t.guaranteedTurn?'Guaranteed turn '+t.guaranteedTurn:t.tags.join(' · ')}</small><h3>{s.research.saved===id?'Saved · ':''}{t.name}</h3><p>{t.unlock}</p>{localOpportunity(s,id)&&<p className="local-use">{localOpportunity(s,id)}</p>}<p>{a?.id===id?'In progress':target+' research points'}</p><small>{follow.length?'Leads toward '+follow.map(n=>n.name).join(', '):'Completes this branch.'}</small><p className="muted">{t.guaranteedTurn?'Available until completed.':'Discovery weight '+discoveryWeight(s.research,t,context)+' from prior discoveries, Scholar priority and facilities. Weights are relative, not percentages.'}</p><button disabled={!!reason} onClick={()=>commit(startDiscovery(s,id))}>Research {t.name}</button>
 {a?.id!==id&&(s.research.saved===id
   ?<button onClick={()=>commit(releaseCard(s))}>Release card · no refund</button>
   :!s.research.saved&&!t.guaranteedTurn&&id!=='agriculture'&&<button disabled={s.realm.gold<saveCardCost} onClick={()=>commit(saveCard(s,id))}>Save card · {saveCardCost} gold</button>)}
 {reason&&<small>{reason}</small>}</article>})}</div>
 {!researchChoices(s).length&&<p>All available breakthroughs complete.</p>}
 <h3>Unlocked operations</h3><p>{s.stock.data} knowledge available · One strategic research operation per turn. Company refits are in Armies; combat abilities appear in battle.</p>
 <div className="discovery-grid">{(Object.keys(operations) as (keyof typeof operations)[]).filter(key=>hasTechnology(s,operations[key].tech)).map(key=><article className="discovery-card" key={key}><h3>{operations[key].name}</h3><p>{operations[key].benefit}</p><p>{Object.entries(operations[key].cost).map(([k,v])=>v+' '+k).join(', ')}</p><button disabled={!!operationReason(s,key)} onClick={()=>commit(runOperation(s,key))}>{operations[key].name}</button><small>{operationReason(s,key)}</small></article>)}</div>
 <h3>Research atlas · {s.research.completed.length}/{technologies.length} discovered</h3><label>Discipline<select aria-label="Filter research discipline" value={filter} onChange={e=>setFilter(e.target.value as Discipline|'all')}><option value="all">All disciplines</option>{Object.entries(disciplines).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
 {Object.entries(disciplines).filter(([id])=>filter==='all'||id===filter).map(([id,name])=><details key={id} open={filter!=='all'}><summary>{name}</summary>{technologies.filter(t=>t.discipline===id).map(t=><article className="atlas-entry" key={t.id}><b>{t.name}</b> · {hasTechnology(s,t.id)?'Discovered':a?.id===t.id?'Researching':researchChoices(s).includes(t.id)?'Offered':'Not offered'}<p>{t.unlock}</p><small>{t.points} points · Requires {t.requires.map(id=>technology(id)!.name).join(' + ')||'no prerequisites'}{t.guaranteedTurn?' · Available from turn '+t.guaranteedTurn:''}</small></article>)}</details>)}
 </>}
 </div>
}
