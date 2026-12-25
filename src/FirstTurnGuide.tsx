import {ArrowRight,Check,ChevronRight,Compass,Coins,Factory,Flag,BookOpen,Swords,Sunrise,LocateFixed} from 'lucide-react'
import {capitalPlans,type State} from './game'
import {planAt,workOrder} from './development'
import {technology} from './research'
import {claimPrice,claimIncome,siteTypes} from './resourceSites'
import type {Lesson} from './tutorials'
import {openingRecruit,type Order} from './firstOrders'
import {companyUnits,wages} from './roster'

const stages={pioneer:1,claim:1,economy:2,build:3,research:4,end:5,command:5}
const icons={pioneer:Compass,claim:Flag,economy:Coins,build:Factory,research:BookOpen,end:Sunrise,command:Swords}

type Props={
 s:State;order:Order;selected:boolean;skip:()=>void;decline:()=>void;act:()=>void;cancelMove:()=>void;showLesson:(topic:Lesson)=>void
}
export function FirstTurnGuide({s,order,selected,skip,decline,act,cancelMove,showLesson}:Props){
 const {step}=order,number=stages[step],Icon=icons[step]
 const mine=s.claims.some(id=>s.resourceSites[id]==='materials')
 const building=s.city.active>=0?planAt(s.city,capitalPlans(s),s.city.active)[0]:null
 const work=building&&workOrder(s.city,capitalPlans(s),s.city.active)
 const project=s.research.active
 const discovery=project&&technology(project.id)?.name
 const production='+'+siteTypes.materials.base+' materials each turn'
 const ready=step==='end',done=step==='command'
 const company=s.realm.armies[0]
 const offer=step==='economy'?openingRecruit(s):undefined
 const trained=company&&s.mobilization.queue.some(b=>b.reinforce===company.id)
 const village=order.step==='command'&&order.approach?.name
 const [title,description,action]={
   pioneer:selected?
     ['Move to the mine','Select the gold marker. Numbers on nearby tiles show how many moves they cost.','Center on mine']:
     ['Equip your army','Your first goal is a nearby village. Send your Pioneer to the marked alloy mine to supply reinforcements.','Select Pioneer'],
   claim:['Claim the mine','Pay once for '+production+'. Your Pioneer can leave and the mine will keep producing.','Claim for '+claimPrice+' gold'],
   economy:offer?['Reinforce Company '+offer.company,
     'Laser musketeers cost '+offer.materials+' materials and '+offer.supplies+' food. Keep the company in Ironhaven to join forces next turn. Upkeep is '+wages.line+' gold per turn.',
     'Train for '+offer.cost+' gold']:['Run your economy','See what you earn, what your army costs and how taxes affect your town.','Economy tutorial'],
   build:['Build in Ironhaven','Choose a plot for your first building. A Workshop speeds up construction. A Granary helps your town grow.','Choose a building'],
   research:['Plan your research','Preview a discovery and see how knowledge advances it each turn.','Research tutorial'],
   end:['Advance time','End your turn to collect income, advance projects and refresh your units. Rivals will move too.',''],
   command:[company?'Lead your '+companyUnits(company).length+' units':'Raise an army',village?'Move beside '+village+' and select the crossed swords. Compare formations before you fight. Victory claims the village.':company?'Move next to a neutral village, then select the crossed swords. Win the battle to claim it.':'Open Armies to train a company for your first conquest.',company?'Select Company '+company.id:'Open Armies']
 }[step]
 const confirmation=step==='economy'&&mine?'Mine secured · +'+claimIncome(s).materials+' materials per turn':step==='build'&&trained?'Musketeers training':step==='research'&&building?building+' queued':ready&&discovery?discovery+' started':''
 return <aside className="first-orders" aria-label="First turn guide">
   <div className="guide-heading">
     <span>{done?'First turn complete':'First orders'}</span>
     {!done&&<span className="guide-count">{number} / 5</span>}
     <button type="button" onClick={skip}>{done?'End guide':'Skip guide'}</button>
   </div>
   <div className="guide-track" aria-hidden="true">{[1,2,3,4,5].map(n=><span key={n} className={n<=number?'lit':''}/>)}</div>
   <div className="guide-copy" aria-live="polite" aria-atomic="true">
     <div className="guide-seal"><Icon size={26} strokeWidth={1.6}/></div>
     <div>
       {confirmation&&<small><Check size={14}/>{confirmation}</small>}
       <h2>{title}</h2>
     </div>
     {done&&(work||project)&&<div className="guide-gains">
       {work&&<span><Factory size={15}/>{building}<b>{work.done} / {work.total}</b></span>}
       {project&&<span><BookOpen size={15}/>{discovery}<b>{project.progress} / {project.total}</b></span>}
     </div>}
     <p>{description}</p>
     {done&&<strong>{s.compact?'Capture all three rival capitals to win.':'Expand your territory and capture rival capitals.'}</strong>}
   </div>
   {ready?<div className="guide-direction">Choose End turn <ChevronRight size={16}/></div>:
     <div className="guide-actions">
       {selected&&<button type="button" onClick={cancelMove}>Cancel</button>}
       <button type="button" className={selected?'guide-locate':'guide-go'} onClick={act}>{action}{selected?<LocateFixed size={16}/>:<ArrowRight size={18}/>}</button>
     </div>}
   {offer&&<div className="guide-lessons">
     <button type="button" onClick={()=>showLesson('economy')}>Economy tutorial</button>
     <button type="button" onClick={decline}>Keep resources</button>
   </div>}
   {step==='pioneer'&&!selected&&<div className="guide-lessons">
     Tutorials
     <button type="button" onClick={()=>showLesson('economy')} aria-label="Economy tutorial">Economy</button>
     <button type="button" onClick={()=>showLesson('research')} aria-label="Research tutorial">Research</button>
   </div>}
 </aside>
}
