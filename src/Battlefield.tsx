import {useState} from 'react'
import {Shield,Castle,Flag,Users,ChevronRight} from 'lucide-react'
import {act,cells,damage,nextRound,reach,remaining,resolveBattle,result,type Battle} from './battle'
import {outcomes} from './realm'
import type {State} from './game'
import './battle.css'

export function Battlefield({state,commit}:{state:State,commit:(s:State)=>void}){
 const b=state.battle!,outcome=result(b)
 const [selected,pick]=useState(0),[leaving,confirm]=useState(false)
 const ours=b.squads.filter(u=>!u.enemy)
 const active=ours.find(u=>u.id===selected&&u.ap)||ours.find(u=>u.ap)
 const moves=active?reach(b,active.pos,b.stride):new Map()
 const attacks=active?reach(b,active.pos,3,false):new Map()
 const original=state.realm.armies.find(a=>a.id===b.company)!.count
 const update=(next:Battle)=>{confirm(false);commit({...state,battle:next})}
 const finish=(choice?:keyof typeof outcomes|'Retreat')=>commit(resolveBattle(state,choice))
 return <main className="battle">
 <header><div><small>STEEL AND ALLOY · COMPANY {b.company}</small><h1>{b.name}</h1></div>
 <div className="round">Round {b.round}<small>{outcome||'Your turn'}</small></div>
 <button onClick={()=>confirm(true)} disabled={!!outcome}><Flag size={15}/> Retreat</button></header>
 <section className="arena">
 <div className="field">
 <div className="balance"><span>Ironhaven · {remaining(b)} {b.reserve>0&&'('+b.reserve+' reserve)'}</span><span>{b.city?'Empire':'Village'} · {remaining(b,true)} {b.reinforcements>0&&'('+b.reinforcements+' reserve)'}</span></div>
 <div className="gridfield">
 {Array.from({length:cells},(_,i)=>{
   const u=b.squads.find(v=>v.pos===i),cover=b.cover.includes(i),wall=b.walls.includes(i)
   const hit=active&&u?.enemy&&attacks.has(i)?damage(b,active,u):0
   const name=String.fromCharCode(65+i%9)+(1+Math.floor(i/9))
   const action=hit?'Attack · '+hit+' damage':moves.has(i)?'Move here':wall?'Blocked':u?(u.enemy?'Enemy':'Select')+' squad '+u.id+' · '+u.hp+' troops':'Out of reach'
   return <button key={i} disabled={!!outcome||(!moves.has(i)&&!hit&&(!u||u.enemy||!u.ap))}
    title={name+' · '+action+(cover?' · Cover':'')} aria-label={name+' '+action}
    className={['square',cover?'shelter':'',wall?'barrier':'',moves.has(i)?'walk':'',hit?'strike':'',u&&active?.id===u.id?'chosen':''].join(' ')}
    onClick={()=>{if(u&&!u.enemy)pick(u.id);else if(active)update(act(b,active.id,i))}}>
    {wall&&<Castle size="56%"/>}{cover&&<Shield className="shield" fill="#78632e"/>}
    {u&&<span className={'counter '+(u.enemy?'foe':u.ap?'ally':'tired')}>
    <b>{u.enemy?'E':'S'}{u.id}</b><span className="pips">{Array.from({length:u.hp},(_,j)=><i key={j}/>)}</span>
    {!u.enemy&&<em>{'•'.repeat(u.ap)||'–'}</em>}</span>}
    {!!hit&&<strong>−{hit}</strong>}
   </button>
 })}
 </div>
 <div className="fieldkey"><span>◉ Move</span><span>Bars · troops</span><span>Red −N · damage</span><span>♜ Blocked</span><span>♢ Cover · −1 damage</span></div>
 </div>
 <aside aria-label="Squad orders">
 <small>FIELD ORDERS</small><h2>{active?'Squad '+active.id+' · '+active.ap+' AP':'Orders complete'}</h2>
 <p>{active?'Click a lit square to move or a marked red squad to attack.':'End the round to let the defenders act.'}</p>
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={u.id===active?.id} disabled={!u.ap} onClick={()=>pick(u.id)}>S{u.id} · {u.hp}/5 <span>{u.ap} AP</span></button>)}</div>
 <button className="advance" disabled={!!outcome} onClick={()=>{pick(0);update(nextRound(b))}}>End round <ChevronRight size={18}/></button>
 <p>Each squad gets 2 action points. Move up to {b.stride} squares for 1 AP. Attack within 3 squares to finish that squad’s turn. Defeat all defenders to win.</p>
 <small>FIELD REPORT</small>
 {b.log.slice(0,3).map((l,i)=><div className="dispatch" key={i}>{l}</div>)}
 </aside>
 </section>
 {(outcome||leaving)&&<div className="report" role="dialog" aria-modal="true"><section>
 <small>{b.name} · ROUND {b.round}</small>
 <h2>{outcome||'Withdraw company?'}</h2>
 <p><Users size={17}/> {remaining(b)} survivors · {original-remaining(b)} lost</p>
 {outcome==='Victory'&&!b.city?(Object.keys(outcomes) as (keyof typeof outcomes)[]).map(k=><button key={k} onClick={()=>finish(k)}>{outcomes[k]}</button>):
 outcome?<button onClick={()=>finish()}>{outcome==='Victory'?'Take city':'Return to campaign'}</button>:<>
 <p>Your losses and the movement spent will stand. The defenders will recover.</p>
 <button onClick={()=>confirm(false)}>Keep fighting</button><button onClick={()=>finish('Retreat')}>Withdraw</button></>}
 </section></div>}
 </main>
}
