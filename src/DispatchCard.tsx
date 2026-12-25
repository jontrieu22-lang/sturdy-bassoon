import {ArrowRight,BookOpen,Castle,Flag,Swords,X} from 'lucide-react'
import type {Dispatch} from './dispatch'

export function DispatchCard({item,follow,dismiss}:{item:Dispatch;follow:()=>void;dismiss:()=>void}){
 const Icon=item.emblem==='discovery'?BookOpen:item.emblem==='village'?Castle:item.emblem==='capital'?Swords:Flag
 return <aside className={'dispatch'+(item.emblem?' achievement':'')} aria-label="Field dispatch">
   <div className="dispatch-kicker"><Icon size={16}/>{item.emblem?'Milestone':'Next move'}
     <button onClick={dismiss} aria-label={item.emblem?'Dismiss milestone':'Dismiss suggestion for this turn'}><X size={16}/></button>
   </div>
   <div aria-live="polite"><h2>{item.title}</h2><p>{item.detail}</p></div>
   <button onClick={follow}>{item.label} <ArrowRight size={16}/></button>
 </aside>
}
