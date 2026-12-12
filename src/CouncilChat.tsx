import {useState} from 'react'
import {councilPreview,leaders,type State} from './game'
import {allowed,interpret,applyProposal,type Proposal} from './directives'

export function CouncilChat({state,onChange}:{state:State;onChange:(s:State)=>void}){
 const [draft,write]=useState(''),[busy,wait]=useState(false),[ai,enable]=useState(true)
 const [reply,respond]=useState<{message:string,source:string,plan:Proposal}>()
 async function ask(){
   const message=draft.trim()
   if(!message||busy)return
   wait(true);respond(undefined)
   let plan=interpret(message),source='Local interpretation'
   if(ai)try{
     const r=await fetch('/api/council',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message}),signal:AbortSignal.timeout(10000)})
     if(!r.ok)throw Error()
     plan=allowed(await r.json());source='AI interpretation'
   }catch{source='AI unavailable · Local interpretation'}
   respond({message,source,plan});wait(false);write('')
 }
 const preview=reply?councilPreview(applyProposal(state,reply.plan,'automate')).plans.filter(p=>reply.plan[p.role]):[]
 return <section className="council-chat">
 <h3>Address the council</h3>
 <form onSubmit={e=>{e.preventDefault();void ask()}}>
 <input aria-label="Your priority" placeholder="Prioritize materials and explore east" disabled={busy} maxLength={300} value={draft} onChange={e=>write(e.target.value)}/>
 <button disabled={busy||!draft.trim()}>{busy?'Consulting…':'Ask'}</button></form>
 <label><input type="checkbox" checked={ai} onChange={e=>enable(e.target.checked)}/> Use AI · Sends only this message to Vercel AI Gateway</label>
 <div aria-live="polite">{reply&&<>
 <p>“{reply.message}” · {reply.source}</p>
 {/\btanks?\b/i.test(reply.message)&&<p>Tanks are unavailable. We can prepare materials for mechanized units.</p>}
 {preview.map(p=><div key={p.role}><b>{leaders[p.role].name} · {Object.entries(leaders[p.role].priorities).find(([key])=>key===reply.plan[p.role])?.[1]}</b>
 <p>{p.status==="ready"?"My next order":p.status==="held"?"On hold":"Already handled"} — {p.summary} · {p.reason} {Object.entries(p.cost).filter(([,v])=>v).map(([k,v])=>v+' '+k).join(' · ')}</p></div>)}
 {preview.length?<><small>Projected automated orders · Existing budgets and reserves stay in place.</small><br/>
 <button onClick={()=>{onChange(applyProposal(state,reply.plan,'automate'));respond(undefined)}}>Automate at turn end</button>
 <button onClick={()=>{onChange(applyProposal(state,reply.plan,'advise'));respond(undefined)}}>Advice only</button>
 <button onClick={()=>respond(undefined)}>Dismiss</button></>:<p>Try a goal like “connect our towns” or “increase food production”.</p>}
 </>}</div></section>
}
