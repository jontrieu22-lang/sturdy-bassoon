import {useState} from 'react'
import {Shield,Castle,Flag,Users,ChevronRight} from 'lucide-react'
import {arrows,facing,forecast,inRange,role,roles,stride,turnTo,type Facing,type Role,act,cells,nextRound,reach,remaining,resolveBattle,result,type Battle} from './battle'
import {outcomes} from './realm'
import type {State} from './game'
import './battle.css'

function Insignia({kind}:{kind:Role}){
 return <svg className="crest" viewBox="0 0 40 30" fill="currentColor" aria-hidden="true">
 {kind==='line'?<>
 <path d="M7 29v-5l9-5h8l9 5v5H7M14 11h12v6l-4 4h-4l-4-4zM11 2h17l-2 9H14z"/>
 <path d="M12 13h16M20 3v6" stroke="#142937" strokeWidth="3"/><path d="M16 13h8" stroke="#73ffff" strokeWidth="2"/>
 </>:kind==='rider'?<>
 <path d="M5 11h17l5-8 10 5-2 6-6-3-5 9H8zM12 3h7v7h-7z"/>
 <path d="M10 17l-6 6 4 6m7-12-3 5 6 6m2-10 6 4-2 7m0-13 10 4 3 7" fill="none" stroke="currentColor" strokeWidth="3"/>
 <circle cx="32" cy="8" r="2" fill="#173b45"/></>:<>
 <path d="M6 19h28v5H6zM10 16l6-6 5 5 12-13 4 4-12 13H10z"/>
 <circle cx="12" cy="25" r="5"/><circle cx="28" cy="25" r="5"/>
 </>}
 </svg>
}

export function Battlefield({state,commit}:{state:State,commit:(s:State)=>void}){
 const b=state.battle!,outcome=result(b)
 const [selected,pick]=useState(0),[leaving,confirm]=useState(false)
 const ours=b.squads.filter(u=>!u.enemy)
 const active=ours.find(u=>u.id===selected&&u.ap)||ours.find(u=>u.ap)
 const moves=active?reach(b,active.pos,stride(b,active)):new Map()
 const spec=active&&roles[role(active)]
 const targets=active?b.squads.filter(v=>v.enemy&&inRange(b,active,v.pos)):[]
 const [hover,point]=useState(-1)
 const preview=targets.find(v=>v.pos===hover)??targets[0]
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
   const zone=active&&inRange(b,active,i)
   const hit=active&&u?.enemy&&zone?forecast(b,active,u).loss:0
   const name=String.fromCharCode(65+i%9)+(1+Math.floor(i/9))
   const action=hit?'Attack · '+hit+' damage':moves.has(i)?'Move here':wall?'Blocked':u?(u.enemy?'Enemy':'Select')+' squad '+u.id+' · '+u.hp+' troops':'Out of reach'
   return <button key={i} disabled={!!outcome||(!moves.has(i)&&!hit&&(!u||u.enemy||!u.ap))}
    onPointerEnter={()=>point(i)} onFocus={()=>point(i)} title={name+' · '+(u?roles[role(u)].name+' · ':'')+action+(cover?' · Cover':'')} aria-label={name+' '+action}
    className={['square',cover?'shelter':'',wall?'barrier':'',zone?'zone':'',moves.has(i)?'walk':'',hit?'strike':'',u&&active?.id===u.id?'chosen':''].join(' ')}
    onClick={()=>{if(u&&!u.enemy)pick(u.id);else if(active)update(act(b,active.id,i))}}>
    {wall&&<Castle size="56%"/>}{cover&&<Shield className="shield" fill="#78632e"/>}
    {u&&<span className={'counter '+(u.enemy?'foe':u.ap?'ally':'tired')}>
    <Insignia kind={role(u)}/><b className="number">{roles[role(u)].symbol}{u.id}</b><i className={'bearing '+facing(u)}>{arrows[facing(u)]}</i><span className="pips">{Array.from({length:u.hp},(_,j)=><i key={j}/>)}</span>
    {!u.enemy&&<em>{'•'.repeat(u.ap)||'–'}</em>}</span>}
    {!!hit&&<strong>−{hit}</strong>}
   </button>
 })}
 </div>
 <div className="prediction">{active&&preview?<><b>{roles[role(preview)].name} {preview.id} · −{forecast(b,active,preview).loss}</b> {forecast(b,active,preview).detail}</>:<span>M · Laser musketeers &nbsp; C · Mechanical cavalry &nbsp; A · Arc artillery</span>}</div>
 <div className="fieldkey"><span>Gold · attack range</span><span>◉ Move</span><span>Bars · troops</span><span>Red −N · damage</span><span>♜ Blocked</span><span>♢ Cover · −1 damage</span></div>
 </div>
 <aside aria-label="Squad orders">
 <small>{active?'SQUAD '+active.id+'  /  '+active.ap+' AP':'FIELD ORDERS'}</small>
 <h2>{spec?.name??'Orders complete'}</h2>
 {active&&spec&&<>
 <div className="stats">Move {stride(b,active)} · Range {spec.min===spec.max?spec.max:spec.min+'–'+spec.max}</div>
 <p>{active.attacked?'Strike spent. Use remaining AP to reposition.':role(active)==='battery'&&active.ap<2?'Artillery moved. Fire available next round.':spec.tip}</p>
 <div className="facing">Face {(Object.keys(arrows) as Facing[]).map(f=><button key={f} aria-pressed={f===facing(active)} aria-label={'Face '+f} onClick={()=>update(turnTo(b,active.id,f))}>{arrows[f]}</button>)}</div>
 </>}
 <p>{active?'Click a dot to move or a marked enemy to attack.':'End the round to let the defenders act.'}</p>
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={u.id===active?.id} disabled={!u.ap} onClick={()=>pick(u.id)}>{roles[role(u)].symbol}{u.id} · {u.hp}/5 <span>{u.ap} AP</span></button>)}</div>
 <button className="advance" disabled={!!outcome} onClick={()=>{pick(0);update(nextRound(b))}}>End round <ChevronRight size={18}/></button>
 <p>Front · normal damage<br/>Flank · +1 &nbsp; Rear · +2<br/>Shields reduce damage by 1. Facing is free while a squad has AP.</p>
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
