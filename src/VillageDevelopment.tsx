import {Forecast} from './Forecast'
import {priceText} from './economy'
import {hasTechnology} from './research'
import {specialties,specialtyBenefits,siteRequirement,roadImpact,connected} from './campaign'
import {townQuote,buildTown,yields} from './towns'
import type {State} from './game'

export function VillageDevelopment({s,id,commit,manage}:{manage?:()=>void;s:State,id:string,commit:(n:State)=>void}){
 const v=s.realm.villages[id]
 const disrupted=v.road&&!connected(s,id),output=yields(disrupted?{...v,road:undefined}:v)
 if(v.status!=='Claimed'&&v.status!=='Neutral')return null
 return <>
 {v.status==='Claimed'&&<p><b>Healing</b> · End a turn here to restore about 20% HP. Replacing losses uses civilians, food and materials.</p>}
 {v.status==='Claimed'&&!v.level&&<p>A township unlocks building plots, roads and unit training.</p>}
 {!v.level&&<details><summary>Township potential · {v.name}</summary>
 <p>Develop a township, then spend 120 materials to choose one specialty.</p>
 {specialties.map((name,k)=><p key={name}><b>{name}</b> · {specialtyBenefits[k]} per turn<br/>{siteRequirement(s,id,k)||'Local requirements met'}</p>)}
 </details>}
 {manage&&v.road&&<p>{roadImpact(s,id)}</p>}
 {v.status==='Claimed'&&<>
 {!v.level&&!v.road?<p>+{output.food} food / turn</p>:<p>+{output.food} food · +{output.materials} materials / turn<br/>{disrupted?'Road blocked':v.road?'Road connected · +25% included':'No road'} · Radius {v.level??0}</p>}
 {manage&&!!v.level?<button className="crop" onClick={manage}>Manage {v.name} →<small>Buildings, training and growth</small></button>:(['grow','road'] as const).map(work=>{
   if(work==='road'?(!v.level||v.road):v.level===2)return null
   const q=townQuote(s,id,work)
   if(!hasTechnology(s,work==='road'?'roads':v.level?'commerce':'townships'))return <p key={work}>Requires {work==='road'?'Road Networks':v.level?'Commerce':'Township Charters'} research.</p>
   if(!q)return work==='road'?<p key={work}>Scout a land route to Ironhaven or a connected town.</p>:null
   return <button key={work} className="crop" disabled={s.realm.gold<q.gold||s.stock.materials<q.materials||s.stock.supplies<q.supplies} onClick={()=>{commit(buildTown(s,id,work));if(work==='grow')manage?.()}}>{q.title} · {priceText(q)}<small>{q.benefit}</small><Forecast s={s} next={buildTown(s,id,work)} full/></button>
 })}
 </>}
 </>
}
