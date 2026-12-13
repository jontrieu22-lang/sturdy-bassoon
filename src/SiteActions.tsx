import {Forecast} from './Forecast'
import {resolveRelic,isRelic,relics} from './legacy'
import {canExploreSite,visibleForce} from './campaign'
import {isAnomaly,siteAccess,siteDescription,siteKind} from './expeditions'
import {groundRoutes,type State} from './game'
import {armyRoutes} from './movement'
import {speed} from './realm'

type Props={
 s:State;id:string;preferred:number
 decide:(restore:boolean)=>void;send:(unit:number)=>void;collect:(unit:number)=>void;locate:()=>void
}

export function SiteActions({s,id,preferred,send,collect,locate,decide}:Props){
 const site=s.campaign.sites[id],kind=siteKind(site)
 const action=kind==='Cache'?'Claim cache':kind==='Contact'?'Visit':'Explore anomaly'
 const units=[{unit:0,name:'Pioneer',tile:s.scout.tile,moves:s.scout.moves}]
 if(!isAnomaly(site)){
   for(const a of s.realm.armies){
     if(a.count>0)units.push({unit:a.id,name:'Company '+a.id,tile:a.tile,moves:speed(s,a)-a.spent})
   }
 }
 const here=units.filter(u=>u.tile===id).sort((a,b)=>Number(b.unit===preferred)-Number(a.unit===preferred))
 const guarded=visibleForce(s,id)
 const ready=here.some(u=>canExploreSite(s,id,u.unit))
 const routes=guarded||ready?[]:units.flatMap(u=>{
   if(u.tile===id||u.moves<1)return []
   const cost=u.unit===0?groundRoutes(s).get(id)?.length:armyRoutes(s,u.unit).get(id)?.cost
   return cost?[{...u,cost}]:[]
 }).sort((a,b)=>Number(b.unit===preferred)-Number(a.unit===preferred)||a.cost-b.cost)
 return <section className="relic">
   <b className={isAnomaly(site)?'anomaly-title':''}>{kind} · {siteAccess(site)}</b>
   <p><strong>{site}</strong> · {siteDescription(site)}</p>
   {guarded?<p>Clear the defenders to access this site.</p>:<>
     {isRelic(site)?<div className="relic-choices">
       <small>One permanent choice · Pioneer · 1 move</small>
       <button className="site-action" disabled={!ready||s.stock.materials<relics[site].cost} onClick={()=>decide(true)}>
         <b>{relics[site].action} · {relics[site].cost} materials</b><small>{relics[site].benefit}</small><Forecast s={s} next={resolveRelic(s,id,true)}/>
       </button>
       <button className="site-action" disabled={!ready} onClick={()=>decide(false)}>{relics[site].salvage}</button>
       {here.length>0&&!ready&&<p>Investigate next turn with a fresh move.</p>}
     </div>:here.map(u=><button className="site-action" key={u.unit} disabled={!canExploreSite(s,id,u.unit)} onClick={()=>collect(u.unit)}>
       {action} · {u.name} · {u.moves>0?'1 move':'No moves left'}
     </button>)}
     {routes.map(u=><button className="site-action" key={u.unit} onClick={()=>send(u.unit)}>
       Send {u.name} · {u.cost} {u.cost===1?'move':'moves'}{u.cost===u.moves?' · search next turn':''}
     </button>)}
     {!here.length&&!routes.length&&<><p>Out of reach this turn.</p><button onClick={locate}>Locate Pioneer</button></>}
   </>}
 </section>
}
