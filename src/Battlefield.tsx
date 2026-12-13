import {CombatGuide} from './CombatGuide'
import {canPlace,place,formation,formations,startCombat} from './deployment'
import {advantage} from './battleMap'
import {canAct,chooseDemoRoster,researchAbilities,researchAbility} from './battle'
import {usePlayback} from './usePlayback'
import type {Beat} from './battle'
import {useState} from 'react'
import {ShieldHalf,Mountain,Waves,Flag,Users,ChevronRight} from 'lucide-react'
import {columns,maxRange,type Squad,attackPercent,forecast,inRange,role,roles,stride,type Role,act,cells,nextRound,moveCosts,remaining,resolveBattle,result,type Battle} from './battle'
import {outcomes} from './realm'
import type {State} from './game'
import './battle.css'

function terrain(b:Battle,i:number,u?:Squad){
 if(b.cover.includes(i))return 'Half cover · −1 damage'
 if(b.hills.includes(i))return u&&role(u)==='rider'?'Hill · melee unchanged':'Hill · +1 ranged reach'
 if(b.troughs.includes(i))return 'Trough · +1 AP to enter'
 return ''
}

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
export function Miniature({kind,enemy=false}:{kind:Role,enemy?:boolean}){
 if(kind==='sapper')return <svg aria-hidden="true" viewBox="0 0 80 80" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}} fill={enemy?'#a6382d':'#326180'} stroke="#201c1a" strokeWidth="2.4" strokeLinejoin="round">
  <path fill="#514336" d="M18 32V9h7v23h30V9h7v23l6 29H12Z"/>
  <path fill="#ce9451" d="M24 29V18Q40 -2 56 18v11L40 39Z"/>
  <path fill="#152831" d="M24 20h32l-4 9H28Z"/><path stroke="#9bf9ed" d="M31 24h18"/>
  <path d="M17 33l23 6 23-6 5 24-14 4 5 13H41l-1-12-2 12H21l4-14-14-3Z"/>
  <path fill="#daa65e" d="M5 43l5-13 16-4 4 14-15 7Zm70 0-5-13-16-4-4 14 15 7Z"/>
  <path d="M23 35h34v19L40 68 23 54Z" stroke="#ecc27b"/><path fill="none" stroke="#ffdb91" strokeWidth="4" d="M30 48l10-7 10 7m-20 7 10-7 10 7"/>
 </svg>
 return <Piece name={enemy?`red${kind}`:kind}/>
}

function Muster({b,onReady}:{b:Battle,onReady:(order:Role[])=>void}){
 const [order,setOrder]=useState(()=>b.squads.filter(u=>!u.enemy).map(role))
 const [slot,select]=useState(0)
 const enemies=b.squads.filter(u=>u.enemy)
 return <main className="battle muster"><section>
 <small>STEEL AND ALLOY · {b.name.toUpperCase()}</small>
 <div className="muster-title"><h1>Choose your company</h1><CombatGuide/></div>
 <p>6 squads of 5 against {enemies.length} enemy squads · {b.layout}</p>
 <div className="slots">{order.map((k,i)=><button key={i} aria-label={'Squad '+(i+1)+' '+roles[k].name} aria-pressed={slot===i} onClick={()=>select(i)}><span><Miniature kind={k}/></span>{roles[k].symbol}{i+1}</button>)}</div>
 <h2>Assign squad {slot+1}</h2>
 <p>Pick a unit below to fill this slot and advance. Select any slot above to change it.</p>
 <div className="choices">{(['line','rider','battery','sapper'] as const).map(k=><button key={k} onClick={()=>{setOrder(order.map((v,i)=>i===slot?k:v));select((slot+1)%order.length)}}>
 <span><Miniature kind={k}/></span><strong>{roles[k].name}</strong>
 <small>{roles[k].ap} AP · Range {roles[k].min}–{roles[k].max}</small>
 {k==='line'?'Ranged volleys':k==='rider'?'Strike and reposition':k==='sapper'?'Armored · Move 2/AP':'Long range · 2 AP to fire'}
 </button>)}</div>
 <button className="advance" onClick={()=>onReady(order)}>Deploy company <ChevronRight size={18}/></button>
 </section></main>
}

export function Battlefield({state,commit,demo=false}:{demo?:boolean,state:State,commit:(s:State)=>void}){
 const [picking,setPicking]=useState(demo)
 const {beat,actor,board,caption,play,skip}=usePlayback()
 const b=beat?.before??state.battle!,outcome=beat?null:result(b)
 const [selected,pick]=useState(0),[leaving,confirm]=useState(false)
 const ours=b.squads.filter(u=>!u.enemy)
 const active=beat?undefined:ours.find(u=>u.id===selected&&canAct(b,u))||ours.find(u=>canAct(b,u))
 const deploying=!!b.deploying
 const moves=active&&!deploying?moveCosts(b,active):new Map()
 const spec=active&&roles[role(active)]
 const targets=active&&!deploying?b.squads.filter(v=>v.enemy&&inRange(b,active,v.pos)):[]
 const [hover,point]=useState(-1)
 const preview=targets.find(v=>v.pos===hover)??targets[0]
 const original=state.realm.armies.find(a=>a.id===b.company)!.count
 const update=(next:Battle)=>{confirm(false);commit({...state,battle:next})}
 function animate(pos?:number){
   if(beat)return
   const beats:Beat[]=[]
   const next=pos===undefined?nextRound(b,beats):act(b,active!.id,pos,beats)
   play(beats)
   update(next)
 }
 const finish=(choice?:keyof typeof outcomes|'Retreat')=>commit(resolveBattle(state,choice))
 if(deploying&&picking)return <Muster b={b} onReady={order=>{commit(chooseDemoRoster(state,order));setPicking(false)}}/>
 return <main className="battle">
 <header><div><small>STEEL AND ALLOY · COMPANY {b.company}</small><h1>{b.name} <span> / {b.layout??'Old rail yard'}</span></h1></div>
 <div className="round">{deploying?'Deployment':'Round '+b.round}<small>{actor?.enemy?'Enemy turn':outcome||'Your turn'}</small></div>
 {beat?<button onClick={skip}>Skip playback</button>:<button onClick={()=>confirm(true)} disabled={!!outcome}><Flag size={15}/> Retreat</button>}</header>
 <section className="arena" inert={!!beat}>
 <div className="field">
 <div className="balance"><span>Ironhaven · {remaining(b)} {b.reserve>0&&'('+b.reserve+' reserve)'}</span><span>{b.force?'Field force':b.city?'Empire':'Village'} · {remaining(b,true)} {b.reinforcements>0&&'('+b.reinforcements+' reserve)'}</span></div>
 <div className="battle-perk">{advantage(b.fortified??b.city,!!b.force,b.round)}</div>
 <div className="gridfield" ref={board}>
 {Array.from({length:cells},(_,i)=>{
   const u=b.squads.find(v=>v.pos===i),cover=b.cover.includes(i),wall=b.walls.includes(i)
   const deployTile=canPlace(b,i)
   const zone=!deploying&&active&&inRange(b,active,i)
   const hit=active&&u?.enemy&&zone?forecast(b,active,u).loss:0
   const name=String.fromCharCode(65+i%columns)+(1+Math.floor(i/columns))
   const hill=b.hills.includes(i),trough=b.troughs.includes(i)
   const effect=terrain(b,i,u??active)
   const Icon=cover?ShieldHalf:hill?Mountain:Waves
   const action=deployTile&&!u?'Deploy selected squad':hit?'Attack · '+hit+' damage':moves.has(i)?'Move · '+moves.get(i)+' AP':wall?'Blocked':u?(u.enemy?'Enemy':'Select')+' squad '+u.id+' · '+u.hp+' troops':'Out of reach'
   return <button key={i} data-cost={moves.get(i)} disabled={deploying?!deployTile:!!outcome||(!moves.has(i)&&!hit&&(!u||u.enemy||!canAct(b,u)))}
    onPointerEnter={()=>point(i)} onFocus={()=>point(i)} title={name+' · '+(u?roles[role(u)].name+' · '+u.hp+'/5 troops · '+attackPercent(u.hp)+'% attack power · ':'')+action+(effect?' · '+effect:'')} aria-label={name+' '+(u?roles[role(u)].name+' ':'')+action+(effect?' · '+effect:'')}
    className={['square',deployTile&&'deploy-tile',(b.fortified??b.city)&&i%columns>=7?'fortified':'',actor&&actor.pos===i?'acting':'',beat?.path.at(-1)===i?'destination':'',cover?'shelter':'',wall?'barrier':'',zone?'zone':'',moves.has(i)?'walk':'',hit?'strike':'',u&&active?.id===u.id?'chosen':''].join(' ')}
    onClick={()=>{if(u&&!u.enemy)pick(u.id);else if(active&&deploying)update(place(b,active.id,i));else if(active)animate(i)}}>
    {(hill||trough)&&<span className={hill?'rise':'hollow'}/>}
    {effect&&<span className={'ground-mark '+(cover?'guard':hill?'peak':'dip')}><Icon/>{u&&<b>{cover?'½':hill?(role(u)==='rider'?'':'+1'):'+1'}</b>}</span>}
    {wall&&<Piece name={i%2?'boiler':'ruin'} flip={i%3===0}/>}
    {cover&&<span className={'barricade'+(u?' occupied':'')}><Piece name="crates" flip={i%2===0}/></span>}
    {u&&<span data-squad={u.id} className={'counter '+(u.enemy?'foe':canAct(b,u)?'ally':'tired')}>
    <Miniature kind={role(u)} enemy={u.enemy}/><b className="number">{roles[role(u)].symbol}{u.id}</b><span className="pips">{Array.from({length:u.hp},(_,j)=><i key={j}/>)}</span>
    {!u.enemy&&<em>{'•'.repeat(u.ap)||(canAct(b,u)?'⚡':'–')}</em>}</span>}
    {beat&&beat.loss>0&&actor&&role(actor)!=='rider'&&i===beat.path[0]&&<span className="pulse"/>}
    {beat&&beat.loss>0&&i===beat.path[1]&&<strong className="hit-loss" key={beat.actor}>−{beat.loss}</strong>}
    {!!hit&&<strong>−{hit}</strong>}
   </button>
 })}
 </div>
 <div className="prediction" aria-live="polite">{deploying?<b>Select a squad, then a highlighted tile · Free placement</b>:beat?<b>{caption}</b>:active&&moves.has(hover)?<b>Move · {moves.get(hover)} AP · {terrain(b,hover,active)||'Open ground'}</b>:active&&preview?<><b>{roles[role(preview)].name} {preview.id} · −{forecast(b,active,preview).loss}</b> {forecast(b,active,preview).detail}</>:<span>M · Laser musketeers &nbsp; C · Mechanical cavalry &nbsp; A · Arc artillery &nbsp; S · Sappers</span>}</div>
 <div className="fieldkey"><span>Gold · attack range</span><span>Numbers · AP cost</span><span>Bars · troops</span><span>Red −N · damage</span><span>Ruins · blocked</span><span><ShieldHalf/> Half cover −1 damage</span><span><Mountain/> Hill +1 ranged reach</span><span><Waves/> Trough +1 AP to enter</span></div>
 </div>
 <aside aria-label="Squad orders">
 {demo&&!beat&&<CombatGuide start={deploying?1:2}/>}
 {deploying?<div className="deployment">
 <small>DEPLOYMENT · A–C</small>
 <h2>Arrange your squads</h2>
 {demo&&<button onClick={()=>setPicking(true)}>Change units</button>}
 <p>Choose a formation or place squads individually. Select a squad, then an empty teal tile. Changes cost no AP.</p>
 <div className="formations">{formations.map(shape=><button key={shape} onClick={()=>update(formation(b,shape))}>{shape}</button>)}</div>
 <p>{spec?.name} · Squad {active?.id}</p>
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={active?.id===u.id} onClick={()=>pick(u.id)}>{roles[role(u)].symbol}{u.id} · {u.hp}/5 <span>{!u.ap&&canAct(b,u)?'Strike':u.ap+' AP'}</span></button>)}</div>
 <button className="advance" onClick={()=>{point(-1);update(startCombat(b))}}>Start battle <ChevronRight size={18}/></button>
 </div>:actor?<><div className="portrait"><Miniature kind={role(actor)} enemy={actor.enemy}/></div><small>{actor.enemy?'DEFENDERS':'IRONHAVEN'}</small><h2>{caption}</h2></>:<>
 {active&&<div className="portrait"><Miniature kind={role(active)}/></div>}
 <small>{active?'SQUAD '+active.id+'  /  '+active.ap+' AP':'FIELD ORDERS'}</small>
 <h2>{spec?.name??'Orders complete'}</h2>
 {active&&spec&&<>
 <div className="stats">Move {stride(b,active)}/AP · Range {spec.min===spec.max?spec.max:spec.min+'–'+maxRange(b,active)}<br/>{active.xp?.slice(0,active.hp).every(x=>x>=2)?'Veteran · ':''}{active.hp}/5 troops · {attackPercent(active.hp)}% attack power{terrain(b,active.pos)&&<div>{terrain(b,active.pos,active)}</div>}</div>
 <p>{!active.ap?'Charge ready · Click an adjacent enemy to strike at 0 AP.':active.attacked?'Strike spent. Use remaining AP to reposition.':role(active)==='battery'&&active.ap<2?'Artillery moved. Fire available next round.':spec.tip}</p>
 </>}
 <p>{active?'Numbers show AP cost. Click a tile to move or a marked enemy to attack.':'End the round to let the defenders act.'}</p>
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={u.id===active?.id} disabled={!canAct(b,u)} onClick={()=>pick(u.id)}>{roles[role(u)].symbol}{u.id} · {u.hp}/5 <span>{!u.ap&&canAct(b,u)?'Strike':u.ap+' AP'}</span></button>)}</div>
 <div className="research-tactics">{(b.researchAbilities??[]).filter(id=>id in researchAbilities).map(id=>{const key=id as keyof typeof researchAbilities;return <button key={key} title={researchAbilities[key].description} disabled={!!outcome||b.usedResearchAbilities?.includes(key)||(key==='siegecraft'&&!b.walls.length)} onClick={()=>update(researchAbility(b,key))}>{researchAbilities[key].name} · once per battle</button>})}</div>
 <button className="advance" disabled={!!outcome} onClick={()=>{pick(0);animate()}}>End round <ChevronRight size={18}/></button>
 </>}
 {!deploying&&<><small>FIELD REPORT</small>
 {b.log.slice(0,3).map((l,i)=><div className="dispatch" key={i}>{l}</div>)}</>}
 </aside>
 </section>
 {(outcome||leaving)&&<div className="report" role="dialog" aria-modal="true"><section>
 <small>{b.name} · ROUND {b.round}</small>
 <h2>{outcome||'Withdraw company?'}</h2>

 <p><Users size={17}/> {remaining(b)} survivors · {original-remaining(b)} lost</p>
 {demo?<>{!outcome&&<button onClick={()=>confirm(false)}>Keep fighting</button>}<button onClick={()=>window.location.reload()}>New demo battle</button></>:outcome==='Victory'&&!b.city&&!b.force?(Object.keys(outcomes) as (keyof typeof outcomes)[]).map(k=><button key={k} onClick={()=>finish(k)}>{outcomes[k]}</button>):
 outcome?<button onClick={()=>finish()}>{outcome==='Victory'&&!b.force?'Take city':'Return to world'}</button>:<>
 <p>Your losses and the movement spent will stand. {b.force?'Enemy losses persist.':'The defenders will recover.'}</p>
 <button onClick={()=>confirm(false)}>Keep fighting</button><button onClick={()=>finish('Retreat')}>Withdraw</button></>}
 </section></div>}
 </main>
}
