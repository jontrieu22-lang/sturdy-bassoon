import type {State} from './game'
import {roles} from './battle'
import {Miniature} from './Battlefield'
import {specialty,localMaterials,localPrice,improve,improvements,reinforce,type Improvement} from './localRecruits'

export function VillageTraining({s,id,commit}:{s:State,id:string,commit:(n:State)=>void}){
 const v=s.realm.villages[id],kind=specialty(s,id),price=localPrice(v,kind),materials=localMaterials(kind)
 const available=v.recruits??5,companies=s.realm.armies.filter(u=>u.tile===id)
 if(v.status!=='Claimed'&&v.status!=='Neutral')return null
 return <section className="local-training">
 <div><span><Miniature kind={kind}/></span><b>{roles[kind].name}<small>{v.status==='Neutral'?'Claim to unlock training':available+'/5 ready · +'+(v.yard?2:1)+' per turn'}</small></b></div>
 {v.status==='Claimed'&&<>
 <p>{price} gold · {materials} materials per troop<br/>Available · {s.realm.gold} gold · {s.stock.materials} materials</p>
 {!companies.length&&<p>Move a company onto this village to reinforce it.</p>}
 {companies.map(a=><div key={a.id}><b>Company {a.id}<small>{a.count} troops</small></b>
 {available>0&&[1,available].filter((n,i)=>!i||n>1).map(n=><button key={n} disabled={s.realm.gold<n*price||s.stock.materials<n*materials} onClick={()=>commit(reinforce(s,id,a.id,n))}>+{n} · {price*n}g{materials>0&&<small>{materials*n} mat.</small>}</button>)}</div>)}
 <h4>Village improvements</h4>
 {(Object.keys(improvements) as Improvement[]).map(key=>{
   const item=improvements[key]
   return <button key={key} className="crop" disabled={v[key]||s.realm.gold<item.cost} onClick={()=>commit(improve(s,id,key))}>{item.name} · {v[key]?'Built':item.cost+' gold'}<small>{item.benefit}</small></button>
 })}
 </>}
 </section>
}
