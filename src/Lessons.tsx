import {useState} from 'react'
import {BookOpen,Box,Coins,Wheat,ChevronRight,GraduationCap} from 'lucide-react'
import {income,type State} from './game'
import {changePolicy,policies} from './tax'
import {researchBlocked,researchTarget,saveCardCost,startDiscovery,technology} from './research'
import {budgetExample,lessons,studyExample,type Lesson} from './tutorials'
import './tutorials.css'

type Props={s:State;finish:(next:State)=>void;full:()=>void}
const signed=(n:number)=>n>0?'+'+n:String(n)

export function LessonLink({topic,show}:{topic:Lesson;show:(topic:Lesson)=>void}){
 return <button className="lesson-link" onClick={()=>show(topic)}><GraduationCap size={17}/>{lessons[topic]}</button>
}

export function EconomyTutorial({s,finish,full}:Props){
 const [compare,setCompare]=useState(false)
 const [index,pick]=useState(s.tax.index)
 const now=budgetExample(s)
 const trial=budgetExample(s,index)
 const locked=s.tax.unlock>s.turn
 const changed=index!==s.tax.index
 const apply=changed&&changePolicy(s,index)!==s
 return <section className="lesson">
   {!compare?<div>
     <h3>Read your resource bar</h3>
     <p>The large number is what you have now. The smaller number is your change each turn at current rates.</p>
     <dl className="lesson-stocks">
       <div><dt><Coins/>Gold <strong>{s.realm.gold}</strong><em>{signed(now.net)}</em></dt>
         <dd>{now.revenue} income − {now.cost} upkeep = {signed(now.net)} gold per turn. Wages account for {now.wages}. Gold mines raise income.</dd></div>
       <div><dt><Wheat/>Food <strong>{s.stock.supplies}</strong><em>{signed(now.stored)}</em></dt>
         <dd>{now.stored<0?'Your population and army eat more than you harvest. A Granary helps close the gap.':'Surplus food fills your stores and adds '+now.growth+' growth per turn. More people pay more taxes.'}</dd></div>
       <div><dt><Box/>Materials <strong>{s.stock.materials}</strong><em>{signed(now.materials)}</em></dt>
         <dd>{now.mines?'Claimed mines supply '+now.mines+' per turn.':'Claim alloy mines to raise your income.'} Spend materials on roads, buildings and troops.</dd></div>
       <div><dt><BookOpen/>Knowledge <strong>{s.stock.data}</strong><em>{signed(now.knowledge)}</em></dt>
         <dd>Each turn’s output advances research. With Metallurgy, trade stored knowledge for materials.</dd></div>
     </dl>
     <button className="lesson-action" onClick={()=>setCompare(true)}>Compare tax policies <ChevronRight size={18}/></button>
   </div>:<div>
     <h3>Balance growth and gold</h3>
     <p>Ironhaven puts {now.production} production into construction each turn. Preview how higher taxes cover wages but slow construction and growth.</p>
     <div role="group" aria-label="Preview tax rate" className="lesson-rates">
       {policies.map((p,i)=><button key={p.name} aria-pressed={index===i} onClick={()=>pick(i)}>{p.name}</button>)}
     </div>
     <table aria-live="polite">
       <thead><tr><th>Per turn</th><th>Current</th><th>{trial.name}</th></tr></thead>
       <tbody>{([['Tax income','taxes'],['Net gold','net'],['City growth','growth'],['Production','production']] as const).map(([label,key])=>
         <tr key={key}><th scope="row">{label}</th><td>{signed(now[key])}</td><td>{signed(trial[key])}</td></tr>)}</tbody>
     </table>
     <p>{locked?'Your tax rate is locked until turn '+s.tax.unlock+'.':apply?'Applying this rate locks it for five turns.':'Keep your current rate to leave your options open.'}</p>
     {apply&&<button className="lesson-action" onClick={()=>finish(changePolicy(s,index))}>Apply {trial.name} taxes</button>}
     <button className={apply?'lesson-quiet':'lesson-action'} onClick={()=>finish(s)}>Keep {now.name} taxes and continue</button>
   </div>}
   <div className="lesson-links">
     {compare&&<button onClick={()=>setCompare(false)}>← Resources</button>}
     <button onClick={full}>Open Treasury →</button>
   </div>
 </section>
}

export function ResearchTutorial({s,finish,full}:Props){
 const r=s.research
 const [picked,pick]=useState<string>()
 const study=studyExample(s,picked)
 const t=study&&technology(study.id)
 const blocked=r.offers.length?researchBlocked(s,r.offers[0]):null
 return <section className="lesson">
   {study&&t?<div>
     <h3>{t.name}</h3>
     <p>{t.unlock}</p>
     {r.active&&<p>Knowledge advances your project each turn. When no project is active, points are banked for your next one.</p>}
     <div className="lesson-meter">
       <div><span>{r.active?'Progress now':'From banked research'}</span><b>{study.progress} / {study.total}</b></div>
       <progress value={study.progress} max={study.total} aria-label="Starting research progress"/>
       {study.progress<study.total&&<>
         <div><span>After one turn at this rate</span><b>{study.projected} / {study.total}</b></div>
         <progress value={study.projected} max={study.total} aria-label="Projected research progress"/>
       </>}
     </div>
     <p>{study.progress===study.total?'Your banked points cover the full cost. This discovery will finish immediately.':
       'End turn to add '+study.rate+' research points'+(study.cache?' and '+study.cache+' cached points':'')+', up to the project cost. Restart labs to increase knowledge income.'}</p>
     {!r.completed.length&&<p>After your first discovery, open Research to choose a specialization. It speeds up the next project on that path.</p>}
     <details><summary>How do I keep another card?</summary>
       <p>Breakthroughs draw new cards. Before you finish one, open Research and spend {saveCardCost} gold to save one eligible card. Upgrades keep your current hand.</p>
     </details>
     {r.active?<button className="lesson-action" onClick={()=>finish(s)}>Continue current research</button>:
       <button className="lesson-action" onClick={()=>finish(startDiscovery(s,study.id))}>{study.progress===study.total?'Complete':'Start'} {t.name}</button>}
   </div>:<div>
     <h3>Turn knowledge into discoveries</h3>
     <p>You can start with zero knowledge. Choose one project and each turn’s knowledge automatically advances it. Idle turns bank points for later.</p>
     <p className="lesson-bank"><BookOpen size={18}/>{signed(income(s).data)} knowledge per turn · {r.bank??0} points banked</p>
     {blocked||!r.offers.length?<p>{blocked||'No new discovery cards. Check Upgrades, Lost Technology and Completed in Research.'}</p>:<>
       <p>Pick a card to preview its progress. You’ll confirm before starting.</p>
       <div className="lesson-cards">{r.offers.map(id=>{
         const option=technology(id)!
         return <button key={id} onClick={()=>pick(id)}>
           <b>{option.name}</b><strong>{researchTarget(s,id)} knowledge</strong>
           <span>{option.unlock}</span>
         </button>
       })}</div>
     </>}
   </div>}
   <small>You have {s.stock.data} stored knowledge for operations. Spending it leaves research progress intact.</small>
   <div className="lesson-links">
     {picked&&!r.active&&<button onClick={()=>pick(undefined)}>← Other cards</button>}
     <button onClick={full}>All research and operations →</button>
   </div>
 </section>
}
