import {useState} from 'react'
import {Shield,Flag,Users,ChevronRight} from 'lucide-react'
import {arrows,facing,forecast,inRange,role,roles,stride,turnTo,type Facing,type Role,act,cells,nextRound,reach,remaining,resolveBattle,result,type Battle} from './battle'
import {outcomes} from './realm'
import type {State} from './game'
import './battle.css'

// Sample the illustrated sheet with a small gutter around each silhouette.
const frames={
 line:[30,0,400,408],rider:[410,0,398,408],battery:[812,0,432,408],
 redline:[0,416,398,412],redrider:[416,416,397,412],redbattery:[826,416,428,412],
 boiler:[0,839,410,413],ruin:[412,839,401,413],crates:[821,839,433,413]
} as const
function Piece({name,flip=false}:{name:keyof typeof frames,flip?:boolean}){
 const [x,y,w,h]=frames[name]
 return <span aria-hidden="true" className="piece" style={{
   backgroundSize:(1254/w*100)+'% '+(1254/h*100)+'%',
   backgroundPosition:(100*x/(1254-w))+'% '+(100*y/(1254-h))+'%',
   transform:flip?'scaleX(-1)':undefined
 }}/>
}
function Miniature({kind,enemy=false,face}:{kind:Role,enemy?:boolean,face?:Facing}){
 return <Piece name={enemy?`red${kind}`:kind} flip={enemy?face==='E':face==='W'}/>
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
 <header><div><small>STEEL AND ALLOY · COMPANY {b.company}</small><h1>{b.name} <span> / {b.city?'Foundry district':'Old rail yard'}</span></h1></div>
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
    onPointerEnter={()=>point(i)} onFocus={()=>point(i)} title={name+' · '+(u?roles[role(u)].name+' · ':'')+action+(cover?' · Cover':'')} aria-label={name+' '+(u?roles[role(u)].name+' ':'')+action+(cover?' · cover':'')}
    className={['square',cover?'shelter':'',wall?'barrier':'',zone?'zone':'',moves.has(i)?'walk':'',hit?'strike':'',u&&active?.id===u.id?'chosen':''].join(' ')}
    onClick={()=>{if(u&&!u.enemy)pick(u.id);else if(active)update(act(b,active.id,i))}}>
    {wall&&<Piece name={i%2?'boiler':'ruin'} flip={i%3===0}/>}
    {cover&&<span className={'barricade'+(u?' occupied':'')}><Piece name="crates" flip={i%2===0}/></span>}{cover&&<Shield className="shield" fill="#78632e"/>}
    {u&&<span className={'counter '+(u.enemy?'foe':u.ap?'ally':'tired')}>
    <Miniature kind={role(u)} enemy={u.enemy} face={facing(u)}/><b className="number">{roles[role(u)].symbol}{u.id}</b><i className={'bearing '+facing(u)}>{arrows[facing(u)]}</i><span className="pips">{Array.from({length:u.hp},(_,j)=><i key={j}/>)}</span>
    {!u.enemy&&<em>{'•'.repeat(u.ap)||'–'}</em>}</span>}
    {!!hit&&<strong>−{hit}</strong>}
   </button>
 })}
 </div>
 <div className="prediction">{active&&preview?<><b>{roles[role(preview)].name} {preview.id} · −{forecast(b,active,preview).loss}</b> {forecast(b,active,preview).detail}</>:<span>M · Laser musketeers &nbsp; C · Mechanical cavalry &nbsp; A · Arc artillery</span>}</div>
 <div className="fieldkey"><span>Gold · attack range</span><span>◉ Move</span><span>Bars · troops</span><span>Red −N · damage</span><span>Ruins · blocked</span><span>Crates · −1 damage</span></div>
 </div>
 <aside aria-label="Squad orders">
 {active&&<div className="portrait"><Miniature kind={role(active)}/></div>}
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
