import {choosePath,nextProject,paths,pathKeys,pathBonus,specialized,type Path} from './strategy'
import {useState} from 'react'
import {BookOpen,Factory,Shield,Landmark,Cog,CircuitBoard,LockKeyhole} from 'lucide-react'
import {CAPITAL,setCouncilOrder,type State} from './game'
import {centers,siteName} from './mobilization'
import {civiliansAt} from './manpower'
import {resettle,resettlementReason} from './transit'
import {localOpportunity,saveCard,releaseCard,saveCardCost,technologies,technology,disciplines,researchChoices,researchBlocked,researchTarget,researchTurns,researchRate,startDiscovery,cancelDiscovery,hasTechnology,researchContext,operations,operationReason,runOperation,archives,jointProjects,upgradeChoices,type Technology} from './research'

type Props={s:State;commit:(s:State)=>void}
const icons={industry:Factory,military:Shield,civilization:Landmark,engineering:Cog,lost:CircuitBoard}
const pages=['Discoveries','Upgrades','Lost Technology','Completed'] as const
const label=(t:Technology)=>archives.includes(t.id)?'Recovered design':t.kind==='improvement'?'Upgrade':jointProjects.includes(t.id)?'Joint breakthrough':'Breakthrough'
const names=(ids:string[])=>ids.map(id=>technology(id)!.name).join(' + ')
const goods={materials:'materials',data:'knowledge',supplies:'food'}

const symbols={cavalry:Cog,industry:Factory,artillery:Shield}
function Specialization({s,commit}:Props){
 const [pick,select]=useState<Path>()
 const r=s.research,next=nextProject(r)
 if(!r.completed.length)return <small>Complete a breakthrough to choose a specialization.</small>
 if(r.path){
   const path=paths[r.path]
   return <section className="strategy">
     <b>{path.name} specialization · {specialized(s,r.path)?'Active':'Requires '+technology(path.signature)!.name}</b>
     <span>{path.effect}</span>
     {next&&<small>Next · {technology(next)!.name} stays available and gains +{pathBonus} research per turn.</small>}
   </section>
 }
 return <section className="strategy">
   <b>Choose one specialization for this world</b>
   <small>Your next project on this path stays available and gets +{pathBonus} research per turn. You can still research every technology.</small>
   <div className="strategies" role="group" aria-label="Specializations">
     {pathKeys.map(key=>{
       const path=paths[key],Icon=symbols[key]
       return <button key={key} aria-pressed={pick===key} onClick={()=>select(key)}>
         <strong><Icon size={17}/> {path.name}</strong><span>{path.effect}</span>
         <small>{hasTechnology(s,path.signature)?'Ready now':'After '+technology(path.signature)!.name}</small>
       </button>
     })}
   </div>
   {pick&&<><small>{paths[pick].route.map(id=>(hasTechnology(s,id)?'✓ ':'')+technology(id)!.name).join(' → ')}</small>
     <button onClick={()=>commit(choosePath(s,pick))}>Commit to {paths[pick].name} · Permanent</button></>}
 </section>
}

function Project({s,commit,id}:{id:string}&Props){
 const t=technology(id)!,r=s.research,Icon=icons[t.discipline]
 const missing=t.requires.filter(key=>!hasTechnology(s,key))
 const hidden=archives.includes(id)&&!r.blueprints?.includes(id)
 const reason=hidden?'Find a blueprint':missing.length?'Requires '+names(missing):researchBlocked(s,id)
 const follow=technologies.filter(next=>next.requires.includes(id)&&next.kind!=='improvement'&&!hasTechnology(s,next.id))
 const hint=localOpportunity(s,id)
 return <article className={'discovery-card project '+t.discipline}>
   <div className="project-meta"><Icon size={22}/>{disciplines[t.discipline]}<strong aria-label={researchTarget(s,id)+' knowledge'}><BookOpen size={15}/>{researchTarget(s,id)}</strong></div>
   <small>{r.saved===id?'Saved · ':''}{id===nextProject(r)?'Specialization · +'+pathBonus+' per turn':hidden?'Lost design':label(t)}</small>
   <h3>{t.name}</h3>
   <p>{t.unlock}</p>
   {!reason&&!!r.bank&&<small>{r.bank>=researchTarget(s,id)?'Completes immediately':(researchTarget(s,id)-r.bank)+' points left after applying savings'}</small>}
   {hint&&<p className="local-use">{hint}</p>}
   {!!follow.length&&<small>Leads toward {follow.map(n=>n.name).join(', ')}</small>}
   {t.guaranteedTurn&&<small>Available until researched</small>}
   <div className="project-actions">
     {hidden||missing.length?<span><LockKeyhole size={14}/> {reason}</span>:
       <button disabled={!!reason} onClick={()=>commit(startDiscovery(s,id))}>{r.active?.id===id?'In progress':'Research '+t.name}</button>}
     {reason&&!r.active&&!hidden&&!missing.length&&<small>{reason}</small>}
     {r.active?.id!==id&&r.offers.includes(id)&&(id!==nextProject(r)||id===r.saved)&&(r.saved===id
       ?<button onClick={()=>commit(releaseCard(s))}>Release card · no refund</button>
       :!r.saved&&id!=='agriculture'&&<button disabled={s.realm.gold<saveCardCost} onClick={()=>commit(saveCard(s,id))}>Save for {saveCardCost} gold</button>)}
   </div>
 </article>
}

function Resettlement({s,commit}:Props){
 const sites=centers(s)
 const [origin,setOrigin]=useState(CAPITAL),[target,setTarget]=useState('')
 const from=sites.includes(origin)?origin:CAPITAL
 const to=sites.includes(target)&&target!==from?target:sites.find(id=>id!==from)??''
 const reason=resettlementReason(s,from,to)
 const option=(id:string)=><option key={id} value={id}>{siteName(s,id)} · {civiliansAt(s,id)} residents</option>
 return <article className="discovery-card">
 <h3>Resettlement</h3>
 <label>From<select value={from} onChange={e=>setOrigin(e.target.value)}>{sites.map(option)}</select></label>
 <label>To<select value={to} onChange={e=>setTarget(e.target.value)}>{sites.filter(id=>id!==from).map(option)}</select></label>
 <button disabled={!!reason} onClick={()=>commit(resettle(s,from,to))}>Move 30 residents · 30 food</button>
 {reason&&<small>{reason}</small>}
 </article>
}

function Operations({s,commit}:Props){
 const available=(Object.keys(operations) as (keyof typeof operations)[]).filter(key=>hasTechnology(s,operations[key].tech))
 const migration=hasTechnology(s,'relief')
 if(!available.length&&!migration)return null
 return <section><h3>Operations</h3>
 <p>Use one operation per turn. Your {s.stock.data} stored knowledge pays for operations independently of research progress.</p>
 <div className="discovery-grid">
 {migration&&<Resettlement s={s} commit={commit}/>}
 {available.map(key=>{
   const op=operations[key],reason=operationReason(s,key)
   return <article className="discovery-card" key={key}><h3>{op.name}</h3><p>{op.benefit}</p>
   <button disabled={!!reason} onClick={()=>commit(runOperation(s,key))}>{op.name} · {Object.entries(op.cost).map(([k,v])=>v+' '+goods[k as keyof typeof goods]).join(', ')}</button>
   {reason&&<small>{reason}</small>}</article>
 })}
 </div></section>
}

export function ResearchPanel({s,commit}:Props){
 const [view,setView]=useState<typeof pages[number]>('Discoveries')
 const r=s.research,a=r.active,context=researchContext(s)
 const choices=researchChoices(s),upgrades=upgradeChoices(r)
 const cards=choices.filter(id=>!archives.includes(id)&&!upgrades.includes(id))
 const recovered=archives.filter(id=>!r.completed.includes(id)).sort((a,b)=>Number(choices.includes(b))-Number(choices.includes(a)))
 const counts=[cards.length,upgrades.length,recovered.filter(id=>choices.includes(id)).length,r.completed.length]
 const grid=(ids:string[])=><div className="discovery-grid">{ids.map(id=><Project key={id} id={id} s={s} commit={commit}/>)}</div>
 return <div className="research-hall">
 <p><strong>{s.research.bank??0} banked research points</strong> · Idle turns save your knowledge output. Starting a project spends only what it needs. Cancelling loses committed points.</p>
 <div className="research-strip">
   <strong><BookOpen size={18}/> {researchRate(s)} knowledge / turn</strong>
   <span>{s.realm.gold} gold{s.campaign.cachePoints>0?' · '+s.campaign.cachePoints+' cached points':''}</span>
 </div>
 {a&&<section className="research-active" aria-live="polite">
   <h3>{technology(a.id)!.name} · {a.progress}/{a.total}</h3>
   <progress max={a.total} value={a.progress}/>
   <span>About {researchTurns(s)} turns remaining</span>
   <button onClick={()=>commit(cancelDiscovery(s))}>{a.cost.data?'Cancel and refund prepaid research':'Cancel and lose progress'}</button>
 </section>}
 <div className="research-tabs" role="group" aria-label="Research view">
   {pages.map((page,i)=><button key={page} aria-pressed={view===page} onClick={()=>setView(page)}>{page} ({counts[i]})</button>)}
 </div>
 {view==='Discoveries'&&<>
   <Specialization s={s} commit={commit}/>
   <p>Choose one project. Each breakthrough draws up to three cards. Save a card for {saveCardCost} gold to keep it across draws.</p>
   {cards.length?grid(cards):<p>All drawn discoveries complete. Check Upgrades and Lost Technology for remaining projects.</p>}
   <div className="research-settings"><label>Scholar priority<select aria-label="Research priority" value={s.council.scholar.priority} onChange={e=>commit(setCouncilOrder(s,'scholar',{priority:e.target.value}))}>{Object.entries({balanced:'All disciplines',...disciplines,extraction:'Extraction refinements',conserve:'Conserve reserves'}).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
   <small>Your last discovery and priority influence the next draw. Labs favor Lost Technology. Foundries favor Industry and Engineering. The Scholar skips saved cards.<br/>{context.labs} labs · {context.foundries} foundries</small></div>
   <Operations s={s} commit={commit}/>
 </>}
 {view==='Upgrades'&&<>
   <p>Upgrades use the same research time as discoveries. Your current cards stay in hand. Unlocked upgrades remain here until completed.</p>
   {upgrades.length?grid(upgrades):<p>{technologies.filter(t=>t.kind==='improvement').every(t=>hasTechnology(s,t.id))?'All upgrades completed.':'Research Cadet Academies or Mechanical Cavalry to unlock your first upgrades.'}</p>}
 </>}
 {view==='Lost Technology'&&<>
   <p>Restart a lab, explore an anomaly, clear an Automaton camp or capture a rival capital to recover a blueprint. Your designs stay here until you research them.</p>
   <h3>{archives.filter(id=>r.blueprints?.includes(id)||hasTechnology(s,id)).length} / {archives.length} designs recovered</h3>
   {recovered.length?grid(recovered):<p>All recovered designs researched.</p>}
 </>}
 {view==='Completed'&&<section aria-label="Completed research">
   {!r.completed.length&&<p>No research completed yet. Choose a project in Discoveries to get started.</p>}
   {[...r.completed].reverse().map(id=>{
     const t=technology(id)!
     return <article className="atlas-entry" key={id}>
       <small>{label(t)} · {disciplines[t.discipline]}</small>
       <h3>{t.name}</h3><p>{t.unlock}</p>
     </article>
   })}
 </section>}
 <details><summary>Research atlas · {r.completed.length}/{technologies.length}</summary>
 <p>Joint breakthroughs combine disciplines. Agriculture stays in the draw until completed. Ironsides is an extra choice from turn 10.</p>
 {Object.entries(disciplines).map(([id,name])=><details key={id}><summary>{name}</summary>
 {technologies.filter(t=>t.discipline===id).map(t=><article className="atlas-entry" key={t.id}>
   <b>{t.name}</b> · {hasTechnology(s,t.id)?'Discovered':a?.id===t.id?'Researching':choices.includes(t.id)?'Available':label(t)}
   <p>{t.unlock}</p><small>{researchTarget(s,t.id)} knowledge · Requires {names(t.requires)||'no prior research'}{archives.includes(t.id)?' and a recovered blueprint':''}{t.guaranteedTurn?' · Available from turn '+t.guaranteedTurn:''}</small>
 </article>)}</details>)}
 </details>
 </div>
}
