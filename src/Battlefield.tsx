import {CombatGuide} from './CombatGuide'
import {canPlace,place,formation,formations,startCombat} from './deployment'
import {advantage} from './battleMap'
import {toggleHold,canAct,chooseDemoRoster,researchAbilities,researchAbility} from './battle'
import {usePlayback} from './usePlayback'
import type {Beat} from './battle'
import {useRef,useState} from 'react'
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

function attackAvailability(u:Squad,ap=u.ap){
 if(u.attacked)return 'Attack already used this round.'
 if(role(u)==='rider')return 'One adjacent strike available, even at 0 AP.'
 if(role(u)==='battery')return ap>=2?'Can fire: costs 2 AP.':'Cannot fire: needs 2 AP.'
 return ap>=1?'Can shoot: needs 1 AP and uses all remaining AP.':'Cannot shoot: needs 1 AP.'
}

function movePreview(u:Squad,cost:number){
 return `Move costs ${cost} AP · ${u.ap-cost} AP left afterward · ${attackAvailability(u,u.ap-cost)}`
}

function DamageBreakdown({battle,attacker,target}:{battle:Battle,attacker:Squad,target:Squad}){
 const {base,charge,percent,power,drop,cover,fort,armor,loss}=forecast(battle,attacker,target)
 const adjusted=power-drop-cover-fort-armor
 return <>
  <h2 id="attack-title">{roles[role(attacker)].name} {attacker.id} → {roles[role(target)].name} {target.id}</h2>
  <dl className="damage-rows">
   <div><dt>Base damage</dt><dd>{base}</dd></div>
   {!!charge&&<div><dt>Cavalry vs {roles[role(target)].name}</dt><dd>+1</dd></div>}
   <div><dt>{attacker.hp}/5 troops · {percent}% strength</dt><dd>{base+charge} × {percent}% ≈ {power}</dd></div>
   {!!drop&&<div><dt>Long range</dt><dd>−1</dd></div>}
   {!!armor&&<div><dt>Sapper armor</dt><dd>−1</dd></div>}
   {!!cover&&<div><dt>Half cover</dt><dd>−1</dd></div>}
   {!!fort&&<div><dt>City defense</dt><dd>−1</dd></div>}
   {adjusted<1&&<div><dt>Minimum damage</dt><dd>1</dd></div>}
   {adjusted>target.hp&&<div><dt>Limited by remaining troops</dt><dd>{target.hp}</dd></div>}
   <div className="damage-total"><dt>Final damage</dt><dd>{loss}</dd></div>
   <div><dt>Enemy troops</dt><dd>{target.hp} → {target.hp-loss}</dd></div>
  </dl>
 </>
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
 if(kind==='sapper')return <span aria-hidden="true" className={'piece sapper'+(enemy?' red-sapper':'')}/>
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
 const active=beat?undefined:ours.find(u=>u.id===selected)||ours.find(u=>canAct(b,u))||ours[0]
 const ready=ours.filter(u=>canAct(b,u))
 const start=active?ours.indexOf(active)+1:0
 const nextSquad=[...ours.slice(start),...ours.slice(0,start)].find(u=>u!==active&&canAct(b,u))
 function selectSquad(id:number){
   point(-1)
   pick(id)
 }
 function hold(u:Squad){
   update(toggleHold(b,u.id))
   selectSquad(u.holding?u.id:nextSquad?.id??u.id)
 }
 const deploying=!!b.deploying
 const moves=active&&!deploying?moveCosts(b,active):new Map()
 const spec=active&&roles[role(active)]
 const targets=active&&!deploying?b.squads.filter(v=>v.enemy&&inRange(b,active,v.pos)):[]
 const [hover,point]=useState(-1)
 const attackDialog=useRef<HTMLDialogElement>(null)
 const [targetPos,setTargetPos]=useState(-1)
 const target=targets.find(v=>v.pos===targetPos)
 const preview=targets.find(v=>v.pos===hover)
 const original=state.realm.armies.find(a=>a.id===b.company)!.count
 const update=(next:Battle)=>{confirm(false);commit({...state,battle:next})}
 function animate(pos?:number){
   if(beat)return
   if(pos!==undefined&&active)pick(active.id)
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
   const action=deployTile&&!u?'Deploy selected squad':hit?'Preview attack · '+hit+' troops lost':moves.has(i)&&active?movePreview(active,moves.get(i)!):wall?'Blocked':u?(u.enemy?'Enemy':'Select')+' squad '+u.id+' · '+u.hp+' troops':'Out of reach'
   return <button key={i} data-cost={moves.get(i)} disabled={deploying?!deployTile:!!outcome||(!moves.has(i)&&!hit&&(!u||u.enemy))}
    onPointerEnter={()=>point(i)} onFocus={()=>point(i)} title={name+' · '+(u?roles[role(u)].name+' · '+u.hp+'/5 troops · '+attackPercent(u.hp)+'% attack power · ':'')+action+(effect?' · '+effect:'')} aria-label={name+' '+(u?roles[role(u)].name+' ':'')+action+(effect?' · '+effect:'')}
    className={['square',deployTile&&'deploy-tile',(b.fortified??b.city)&&i%columns>=7?'fortified':'',actor&&actor.pos===i?'acting':'',beat?.path.at(-1)===i?'destination':'',cover?'shelter':'',wall?'barrier':'',zone?'zone':'',moves.has(i)?'walk':'',hit?'strike':'',u&&active?.id===u.id?'chosen':''].join(' ')}
    onClick={()=>{if(u&&!u.enemy)selectSquad(u.id);else if(active&&deploying)update(place(b,active.id,i));else if(hit){setTargetPos(i);attackDialog.current?.showModal()}else if(active)animate(i)}}>
    {(hill||trough)&&<span className={hill?'rise':'hollow'}/>}
    {effect&&<span className={'ground-mark '+(cover?'guard':hill?'peak':'dip')}><Icon/>{u&&<b>{cover?'½':hill?(role(u)==='rider'?'':'+1'):'+1'}</b>}</span>}
    {wall&&<Piece name={i%2?'boiler':'ruin'} flip={i%3===0}/>}
    {cover&&<span className={'barricade'+(u?' occupied':'')}><Piece name="crates" flip={i%2===0}/></span>}
    {u&&<span data-squad={u.id} className={'counter '+(u.enemy?'foe':canAct(b,u)?'ally':'tired')}>
    <Miniature kind={role(u)} enemy={u.enemy}/><b className="number">{roles[role(u)].symbol}{u.id}</b><span className="pips">{Array.from({length:u.hp},(_,j)=><i key={j}/>)}</span>
    {!u.enemy&&<em>{u.holding?'Hold':u.ap+' AP'}</em>}</span>}
    {beat&&beat.loss>0&&actor&&role(actor)!=='rider'&&i===beat.path[0]&&<span className="pulse"/>}
    {beat&&beat.loss>0&&i===beat.path[1]&&<strong className="hit-loss" key={beat.actor}>−{beat.loss}</strong>}
    {!!hit&&<strong>−{hit}</strong>}
   </button>
 })}
 </div>
 {active&&!deploying&&!outcome&&<div className="squad-turn">
   <b aria-live="polite">{roles[role(active)].symbol}{active.id} · {active.holding?'Holding':canAct(b,active)?active.ap+' AP':'Done'}</b>
   {(active.holding||canAct(b,active))&&<button className="hold-order" onClick={()=>hold(active)}>{active.holding?'Undo hold':'Hold position'}</button>}
   {nextSquad&&<button onClick={()=>selectSquad(nextSquad.id)}>Next squad</button>}
   {!ready.length&&<button className="finish-orders" onClick={()=>{selectSquad(0);animate()}}>End round</button>}
 </div>}
 <div className="prediction" aria-live="polite">{deploying?<b>Select a squad, then a highlighted tile · Free placement</b>:beat?<b>{caption}</b>:active?.holding?<b>Holding position · Undo hold to use this squad again.</b>:active&&moves.has(hover)?<><b>{movePreview(active,moves.get(hover)!)}</b><span>{terrain(b,hover,active)||'Open ground'} · Attack still needs a target in range.</span></>:active&&preview?<><b>{roles[role(preview)].name} {preview.id} · Enemy troops {preview.hp} → {preview.hp-forecast(b,active,preview).loss}</b> {forecast(b,active,preview).detail}</>:active?<b>{active.ap} AP left · {attackAvailability(active)}</b>:<span>Select a blue squad to see its orders.</span>}</div>
 <div className="fieldkey"><span>AP = action points</span><span>Empty tile “2 AP” · costs 2 AP to move there</span><span>Gold · attack range</span><span>Red −3 · enemy loses 3 troops</span><span>Bars · surviving troops</span><span>Ruins · blocked</span><span><ShieldHalf/> Half cover −1 damage</span><span><Mountain/> Hill +1 ranged reach</span><span><Waves/> Trough +1 AP to enter</span></div>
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
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={active?.id===u.id} onClick={()=>selectSquad(u.id)}>{roles[role(u)].symbol}{u.id} · {u.hp}/5 <span>{!u.ap&&canAct(b,u)?'Strike':u.ap+' AP'}</span></button>)}</div>
 <button className="advance" onClick={()=>{point(-1);update(startCombat(b))}}>Start battle <ChevronRight size={18}/></button>
 </div>:actor?<><div className="portrait"><Miniature kind={role(actor)} enemy={actor.enemy}/></div><small>{actor.enemy?'DEFENDERS':'IRONHAVEN'}</small><h2>{caption}</h2></>:<>
 {active&&<div className="portrait"><Miniature kind={role(active)}/></div>}
 <small>{active?'SQUAD '+active.id:'FIELD ORDERS'}</small>
 <h2>{spec?.name??'Orders complete'}</h2>
 {active&&spec&&<>
 <div className="order-status" aria-live="polite">
 {active.holding?<><strong>Holding position</strong><p>{active.ap} AP left. Undo hold to resume orders this round.</p></>:<>
 <strong>{active.ap} AP left</strong><span>Action points · refresh to {spec.ap} each round</span>
 <p>{active.ap?`Move up to ${stride(b,active)} ${stride(b,active)===1?'tile':'tiles'} per AP on open ground.`:'No movement left this round.'} Each move click costs at least 1 AP.</p>
 <p><b>{attackAvailability(active)}</b> {role(active)==='rider'&&!active.attacked&&'A strike costs 1 AP if available. +1 vs musketeers and artillery.'}</p>
 {!active.attacked&&(role(active)==='rider'||active.ap>=(role(active)==='battery'?2:1))&&<span>{targets.length?`${targets.length} ${targets.length===1?'enemy is':'enemies are'} in range. Select a marked enemy to preview damage.`:'No enemy in attack range from here.'}</span>}
 {role(active)==='line'&&active.ap===2&&!active.attacked&&<span>Move to a “1 AP” tile, then shoot. A “2 AP” move leaves no shot.</span>}
 {role(active)==='battery'&&active.ap===2&&!active.attacked&&<span>Choose movement or firing this round.</span>}
 </>}
 </div>
 <div className="stats">Attack range: {spec.min===spec.max?spec.max:spec.min+'–'+maxRange(b,active)} {maxRange(b,active)===1?'tile':'tiles'}<br/>{active.xp?.slice(0,active.hp).every(x=>x>=2)?'Veteran · ':''}{active.hp}/5 troops · {attackPercent(active.hp)}% attack power{terrain(b,active.pos)&&<div>{terrain(b,active.pos,active)}</div>}</div>
 </>}
 <p aria-live="polite">{ready.length?ready.length+' of '+ours.length+' squads can still act. Hold position finishes one squad with AP left.': 'All squads are done. Choose End round below the board.'}</p>
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={u.id===active?.id} onClick={()=>selectSquad(u.id)}>{roles[role(u)].symbol}{u.id} · {u.hp}/5 <span>{u.holding?'Holding':!u.ap?canAct(b,u)?'Strike':'Done':u.ap+' AP left'}</span></button>)}</div>
 <div className="research-tactics">{(b.researchAbilities??[]).filter(id=>id in researchAbilities).map(id=>{const key=id as keyof typeof researchAbilities;return <button key={key} title={researchAbilities[key].description} disabled={!!outcome||b.usedResearchAbilities?.includes(key)||(key==='siegecraft'&&!b.walls.length)} onClick={()=>update(researchAbility(b,key))}>{researchAbilities[key].name} · once per battle</button>})}</div>
 {!!ready.length&&<button className="advance" disabled={!!outcome} onClick={()=>{selectSquad(0);animate()}}>End round <ChevronRight size={18}/></button>}
 <p className="round-help">End round lets the enemy act, then restores your squads’ AP and attacks.</p>
 </>}
 {!deploying&&<><small>FIELD REPORT</small>
 {b.log.slice(0,3).map((l,i)=><div className="dispatch" key={i}>{l}</div>)}</>}
 </aside>
 </section>
 <dialog ref={attackDialog} className="combat-guide attack-preview" aria-labelledby="attack-title">
   <small>ATTACK PREVIEW</small>
   {active&&target&&<DamageBreakdown battle={b} attacker={active} target={target}/>}
   <div className="lesson-actions">
    <button onClick={()=>attackDialog.current?.close()}>Cancel</button>
    <button onClick={()=>{if(target){attackDialog.current?.close();animate(target.pos)}}}>Attack</button>
   </div>
 </dialog>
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
