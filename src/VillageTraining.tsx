import {enlistmentImpact} from './construction'
import {localRecruitRate} from './manpower'
import {Forecast} from './Forecast'
import {priceText} from './economy'
import {companyUnits,unitLabel,enlistFood,wages} from './roster'
import {hasTechnology} from './research'
import {specialties,specialtyBenefits,siteRequirement,roadImpact,connected,blockaded} from './campaign'
import {townQuote,buildTown,yields} from './towns'
import {CAPITAL,distance,tileById,type State} from './game'
import {roles,squadSize,maxHP} from './battle'
import {Miniature} from './Battlefield'
import {recruitPool,specialty,localMaterials,localPrice,improve,improvements,reinforce,type Improvement} from './localRecruits'

export function VillageTraining({s,id,commit,manage}:{manage?:()=>void;s:State,id:string,commit:(n:State)=>void}){
 const v=s.realm.villages[id],kind=specialty(s,id),price=localPrice(v,kind),materials=localMaterials(kind)
 const disrupted=v.road&&!connected(s,id),output=yields(disrupted?{...v,road:undefined}:v)
 const available=Math.min(v.recruits??5,recruitPool(s,v)),companies=s.realm.armies.filter(u=>u.tile===id||v.trade&&distance(tileById(u.tile,s)!,tileById(id,s)!)===1)
 if(blockaded(s,id))return <p>Local recruitment suspended by blockade.</p>
 if(v.status!=='Claimed'&&v.status!=='Neutral')return null
 return <section className="local-training">
 {!v.level&&<details><summary>Township potential · {v.name}</summary>
 <p>Develop a township, then spend 120 materials to choose one specialty.</p>
 {specialties.map((name,k)=><p key={name}><b>{name}</b> · {specialtyBenefits[k]} per turn<br/>{siteRequirement(s,id,k)||'Local requirements met'}</p>)}
 </details>}
 {v.road&&<p>{roadImpact(s,id)}</p>}
 {v.status==='Claimed'&&<>
 <p>+{output.food} food · +{output.materials} materials / turn<br/>{disrupted?'Road blocked':v.road?'Road connected · +25% included':'No road'} · Radius {v.level??0}</p>
 {manage&&!!v.level?<button className="crop" onClick={manage}>Manage {v.name} →<small>Local production, growth and buildings</small></button>:(['grow','road'] as const).map(work=>{
   const q=townQuote(s,id,work)
   if(!hasTechnology(s,work==='road'?'roads':v.level?'commerce':'townships'))return <p key={work}>Requires {work==='road'?'Road Networks':v.level?'Commerce':'Township Charters'} research.</p>
   if(!q)return work==='road'&&!v.road?<p key={work}>Scout a land route to Ironhaven or a connected town.</p>:null
   return <button key={work} className="crop" disabled={s.realm.gold<q.gold||s.stock.materials<q.materials||s.stock.supplies<q.supplies} onClick={()=>{commit(buildTown(s,id,work));if(work==='grow')manage?.()}}>{q.title} · {priceText(q)}<small>{work==='grow'&&!v.level?'Unlock city management · ':''}{q.benefit}</small><Forecast s={s} next={buildTown(s,id,work)} full/></button>
 })}
 </>}
 <div><span><Miniature kind={kind}/></span><b>{roles[kind].name}<small>{v.status==='Neutral'&&!v.trade?'Claim to unlock training':(available>=squadSize?'Unit ready':available+' recruits available')+' · +' +localRecruitRate(v)+' per turn'}</small></b></div>
 {(v.status==='Claimed'||v.trade)&&<>
 <p>Train one unit · {maxHP[kind]} HP · {price*squadSize} gold · {materials*squadSize} materials · {enlistFood} food · {wages[kind]} gold/turn<br/>{v.status==='Claimed'?squadSize+' civilians from '+(v.level?v.name:'Ironhaven'):'Hired locally · no civilian cost'}<br/>Available · {s.realm.gold} gold · {s.stock.materials} materials</p>
 {v.status==='Claimed'&&<small>{enlistmentImpact(s,v.level?id:CAPITAL,squadSize)}</small>}
 {!companies.length&&<p>Move a company {v.trade?'beside':'onto'} this village to reinforce it.</p>}
 {companies.map(a=><div key={a.id}><b>Company {a.id}<small>{unitLabel(companyUnits(a).length)}</small></b>
 <button disabled={available<squadSize||s.stock.supplies<enlistFood||s.realm.gold<squadSize*price||s.stock.materials<squadSize*materials} onClick={()=>commit(reinforce(s,id,a.id,squadSize))}>Train one unit</button><Forecast s={s} next={reinforce(s,id,a.id,squadSize)} full/></div>)}
 </>}
 {v.status==='Claimed'&&<>
 <h4>Village improvements</h4>
 {(Object.keys(improvements) as Improvement[]).map(key=>{
   const item=improvements[key]
   return <button key={key} className="crop" disabled={v[key]||s.realm.gold<item.cost} onClick={()=>commit(improve(s,id,key))}>{item.name} · {v[key]?'Built':item.cost+' gold'}<small>{item.benefit}</small><Forecast s={s} next={improve(s,id,key)}/></button>
 })}
 </>}
 </section>
}
