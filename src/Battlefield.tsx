import {RankBadge,RankKey} from './RankBadge'
import {AutomatonPiece,AutomataRoster} from './AutomataRoster'
import type {Automaton} from './automata'
import {Piece} from './Piece'
import {CombatGuide,MoveMarks,FieldTour,type TourStep} from './CombatGuide'
import {autoAttack,finishForecast} from './autoAttack'
import {AutoResolvePreview,FinishBattleDialog} from './AutoResolvePreview'
import {deploymentWidth,canPlace,place,formation,formations,startCombat} from './deployment'
import {advantage,openLayouts,differentLayout,terrainNotes,type OpenLayout} from './battleMap'
import {kinds,companyUnits,unitLabel} from './roster'
import {isAttackBeat,canBreach,minimumRange,overclock,buildsFullCover,claimPathfinder,barrageTargets,apAfterMove,movementAP,commandTargets,grantMove,practiceBudget,squadCosts,resourcesLeft,buildCover,canBuild,coverLevel,squadName,renameSquad,isVeteran,toggleHold,canAct,practiceMap,chooseDemoRoster,researchAbilityReason,researchAbilities,researchAbility} from './battle'
import {usePlayback} from './usePlayback'
import type {Beat} from './battle'
import {useLayoutEffect,useRef,useState} from 'react'
import {Crosshair,FastForward,Shield,ShieldHalf,Mountain,Waves,Flag,Shuffle,ChevronRight} from 'lucide-react'
import {arrivalTiles,fieldLimit,reinforce,reserveChoices,retreatCost,skipReserves,swapReserve,withdrawUnit,fortifiedCell,columns,maxRange,type Squad,maxHP,artilleryDeadZone,forecast,inRange,role,roles,stride,type Role,act,cells,nextRound,moveCosts,unitsLeft,unitMax,result,type Battle} from './battle'
import {BattleReport} from './BattleReport'
import {hasLegend,legendaryPerks,legendOf,rank,nextReward,perks,xpOf,total,specialties} from './experience'
import type {State} from './game'
import {TowerArt} from './TowerArt'
import './battle.css'

function terrain(b:Battle,i:number,u?:Squad){
 if(coverLevel(b,i)===2)return 'Full cover · −2 damage'
 if(b.cover.includes(i))return 'Half cover · −1 damage'
 if(b.hills.includes(i))return u&&role(u)==='rider'?'Hill · melee unchanged':u&&hasLegend(u,'Eagle Eye')?'Hill · range already extended by Eagle Eye':'Hill · +1 ranged reach'
 if(b.troughs.includes(i))return u?.perks?.includes('Pathfinder')?'Pathfinder · no trough penalty':'Trough · +1 AP to enter'
 return ''
}

function attackAvailability(u:Squad,ap=u.ap){
 if(u.arrived&&u.attacked)return 'Reinforcement · Attack next round.'
 if(u.chainReady)return 'Chain Charge · One more strike at half damage.'
 if(u.built&&u.attacked)return 'Cover built. Attack spent this round.'
 if(u.attacked&&ap>0)return role(u)==='rider'?'Ride back · Move again this turn. No second strike.':'Movement only. Attack spent.'
 if(u.attacked)return 'Attack already used this round.'
 if(role(u)==='rider')return 'One adjacent strike available, even at 0 AP.'
 if(role(u)==='battery')return ap>=2?'Can fire: costs 2 AP.':'Cannot fire: needs 2 AP.'
 return ap>=1?'Can shoot: needs 1 AP and uses all remaining AP.':'Cannot shoot: needs 1 AP.'
}

function movePreview(u:Squad,cost:number){
 return `Move costs ${cost} AP · ${apAfterMove(u,cost)} AP left afterward · ${attackAvailability(u,apAfterMove(u,cost))}`
}

function AttackPreview({battle,attacker,target,cancel,attack}:{
 battle:Battle,attacker:Squad,target:Squad|{pos:number,wall:true},cancel:()=>void,attack:(barrage?:boolean)=>void
}){
 const row=Math.floor(target.pos/columns)
 const center=(target.pos%columns+.5)*100/columns
 const below=row<5||(row===5&&attacker.pos<target.pos-columns+1)
 const panel=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
   panel.current?.focus({preventScroll:true})
   panel.current?.scrollIntoView({block:'nearest'})
 },[target.pos])
 return <div ref={panel} className={'attack-preview '+(below?'below':'above')} role="group" tabIndex={-1} aria-label="Attack preview"
  style={{left:'clamp(0px, calc('+center+'% - 112px), 100% - 224px)',
    ...(below?{top:(row+1)*100/columns+'%'}:{bottom:(columns-row)*100/columns+'%'})}}>
  {'wall' in target?<><div className="attack-result"><b>Wall</b><strong>Clears tile</strong></div>
   <div>Spend {attacker.ap} AP to open a path for movement and fire.</div>
  </>:<UnitAttackDetails battle={battle} attacker={attacker} target={target} attack={attack}/>}
  <div className="lesson-actions">
   <button onClick={cancel}>Cancel</button>
   <button onClick={()=>attack()}>Attack</button>
  </div>
 </div>
}

function UnitAttackDetails({battle,attacker,target,attack}:{
 battle:Battle,attacker:Squad,target:Squad,attack:(barrage?:boolean)=>void
}){
 const splash=barrageTargets(battle,attacker,target.pos)
 const {crossfire,classBonus,charge,ambush,hunter,screenText,ignoresCover,base,multiplier,condition,power,counter,screen,screenLoss,sharpshooter,veteran,standard,drop,cover,coverChange,fort,armor,loss}=forecast(battle,attacker,target)
 const moveBonus=Number(!attacker.moved&&hasLegend(attacker,'Quickstep'))+Number(role(attacker)==='rider')+Number(!attacker.firstAttackSpent&&attacker.perks?.includes('Skirmisher'))+2*Number(hasLegend(attacker,'Unstoppable')&&loss===target.hp)
 const adjusted=power-screenLoss-drop-cover-fort-armor
 return <>
  <div className="attack-result"><b>{squadName(target)}</b><strong>−{loss} damage</strong></div>
  <div>Enemy HP <b>{target.hp} → {target.hp-loss}</b></div>
  {screen!==undefined&&<div className="screen-note">{screenText}</div>}
  {coverChange&&<div>After impact · <b>{coverChange}</b></div>}
  {hasLegend(attacker,'Chain Charge')&&!attacker.chainUsed&&loss===target.hp&&<div>Chain Charge · Strike again at half damage</div>}
  {moveBonus>0&&<div>+{moveBonus} movement AP after striking</div>}
  <details>
  <summary>Damage breakdown</summary>
  <dl className="damage-rows">
   <div><dt>Base damage</dt><dd>{base}</dd></div>
   {multiplier>1&&<div><dt>Cavalry bonus</dt><dd>{base} × 1.5 = {Math.round(base*multiplier)}</dd></div>}
   {condition<1&&<div><dt>Wounded</dt><dd>{Math.round(condition*100)}% → {power-veteran-standard-counter-charge-ambush-hunter-crossfire-Number(!!classBonus)}</dd></div>}
   {role(attacker)==='rider'&&role(target)==='sapper'&&<div><dt>Charge resisted</dt><dd>No bonus</dd></div>}
   {!!veteran&&<div><dt>Veteran</dt><dd>+1</dd></div>}
   {!!charge&&<div><dt>Veteran II charge</dt><dd>+1</dd></div>}
   {!!ambush&&<div><dt>Ambusher</dt><dd>+2</dd></div>}
   {!!crossfire&&<div><dt>Crossfire</dt><dd>+1</dd></div>}
   {classBonus&&<div><dt>{classBonus}</dt><dd>+1</dd></div>}
   {attacker.chainReady&&<div><dt>Chain Charge</dt><dd>Half damage</dd></div>}
   {!!hunter&&<div><dt>Hunter</dt><dd>+1</dd></div>}
   {ignoresCover&&<div><dt>Sharpshooter</dt><dd>Half cover ignored</dd></div>}
   {!!standard&&<div><dt>Legendary standard</dt><dd>+1</dd></div>}
   {!!counter&&<div><dt>Counter-battery</dt><dd>+{counter}</dd></div>}
   {screen!==undefined&&!sharpshooter&&<div><dt>Screened shot</dt><dd>{power} → {power-screenLoss}</dd></div>}
   {!!drop&&<div><dt>Long range</dt><dd>−1</dd></div>}
   {!!armor&&<div><dt>Armor</dt><dd>−{armor}</dd></div>}
   {!!cover&&<div><dt>{cover===2?'Full':'Half'} cover</dt><dd>−{cover}</dd></div>}
   {!!fort&&<div><dt>City defense</dt><dd>−1</dd></div>}
   {adjusted<1&&<div><dt>Minimum damage</dt><dd>1</dd></div>}
   {(attacker.chainReady?Math.ceil(adjusted/2):adjusted)>target.hp&&<div><dt>Limited by remaining HP</dt><dd>{target.hp}</dd></div>}
   <div className="damage-total"><dt>Final damage</dt><dd>{loss}</dd></div>
  </dl>
  </details>
  {!!splash.length&&<button className="legend-option" onClick={()=>attack(true)}>Thunderous Barrage · 2 damage to {splash.length} adjacent {splash.length===1?'enemy':'enemies'} · once per battle</button>}
 </>
}

function Experience({unit}:{unit:Squad}){
 const legend=legendOf(unit)
 const xp=xpOf(unit),earned=total(unit.gains??{}),next=nextReward(unit)
 return <div className="xp-readout">
   <div className="xp-line"><b><RankBadge name={rank(xp).name}/>{rank(xp).name}</b><span>{xp+earned} XP{earned>0&&' (+'+earned+')'}</span></div>
   {next&&<><progress aria-label={'Progress to '+next.name} max={next.xp} value={Math.min(next.xp,xp+earned)}/>
     {xp+earned>=next.xp?'Promotion after battle':Math.max(0,next.xp-xp-earned)+' XP to '+next.name}</>}
   {xp>=75&&<div>Veteran II · {role(unit)==='rider'?'+1 damage at 0 AP':'Full damage at base maximum range'}</div>}
   {unit.specialty&&<div>{unit.specialty} · {specialties[unit.specialty]}</div>}
   {unit.perks?.map(p=><div key={p}>{p} · {perks[p]}</div>)}
   {[legend,unit.secondLegend,...(unit.additionalLegends??[])].map(key=>key&&<div key={key} className="legend-info"><b>★ {key}</b> · {legendaryPerks[key]}
     {key==='Field Commander'&&unit.commandUsed&&' Recharging.'}
     {((key==='Last Stand'&&unit.standUsed)||(key==='Thunderous Barrage'&&unit.barrageUsed)||(key==='Juggernaut'&&unit.shieldUsed))&&' Used this battle.'}</div>)}
 </div>
}

function UnitHealth({hp,max}:{hp:number,max:number}){
 return <span className="unit-health" role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}>
   <span>{hp}</span>
   <svg viewBox={'0 0 '+(4*max+4*Math.floor((max-1)/5))+' 24'} aria-hidden="true">
     {Array.from({length:max},(_,i)=>{
       const x=2+4*i+4*Math.floor(i/5)
       return <path key={i} className={i<hp?'lit':''} d={`M${x} 3v18`}/>
     })}
   </svg>
 </span>
}

function UnitArt({unit}:{unit:Squad}){
 if(unit.towerMax)return <svg className="tower-piece" aria-hidden="true" viewBox="-51 -115 102 134">
   <ellipse cx="0" cy="0" rx="46" ry="15" fill="#1c3437" stroke="#ffdf91" strokeWidth="4"/>
   <TowerArt damaged={unit.hp*2<=unit.towerMax}/>
 </svg>
 return <Miniature kind={role(unit)} enemy={unit.enemy} automaton={unit.automaton}/>
}
export function Miniature({kind,enemy=false,automaton}:{kind:Role,enemy?:boolean,automaton?:Automaton}){
 if(automaton)return <AutomatonPiece model={automaton}/>
 if(kind==='walker'||kind==='guard')return <span aria-hidden="true" className={'piece machine '+kind}/>
 if(kind==='sapper')return <span aria-hidden="true" className={'piece sapper'+(enemy?' red-sapper':'')}/>
 return <Piece name={enemy?`red${kind}`:kind}/>
}

function MapPicker({map,change}:{map:Battle,change:(layout:OpenLayout)=>void}){
 const layout=map.layout as keyof typeof terrainNotes
 const fixed=layout==='Bridge crossing'
 return <div className="map-picker">
   <div className="terrain-sample" data-district={layout} aria-hidden="true">
     {Array.from({length:cells},(_,i)=><div key={i}>
       {map.walls.includes(i)?<Piece name={i%2?'boiler':'ruin'}/>:map.cover.includes(i)?<Piece name="crates"/>:
         map.hills.includes(i)?<i className="rise"/>:map.troughs.includes(i)?<i className="hollow"/>:null}
     </div>)}
   </div>
   <div>
     <small>BATTLEFIELD · {map.squads.filter(u=>u.enemy).length} ENEMY UNITS</small>
     {fixed?<b>{layout}</b>:<div className="district-controls">
       <select aria-label="Battlefield" value={layout} onChange={e=>change(e.target.value as OpenLayout)}>
         {openLayouts.map(name=><option key={name}>{name}</option>)}
       </select>
       <button aria-label="Shuffle battlefield" title="Shuffle battlefield" onClick={()=>change(differentLayout(layout,crypto.getRandomValues(new Uint32Array(1))[0]))}><Shuffle size={17}/></button>
     </div>}
     <p aria-live="polite">{terrainNotes[layout]}</p>
   </div>
 </div>
}

function Muster({b,onReady}:{b:Battle,onReady:(order:Role[],map:Battle)=>void}){
 const [map,setMap]=useState(b)
 const [order,setOrder]=useState<Role[]>(()=>b.rosterChosen?b.squads.filter(u=>!u.enemy).map(role):[])
 const left=resourcesLeft(order)
 return <main className="battle muster"><section>
 <small>STEEL AND ALLOY · {b.name.toUpperCase()}</small>
 <h1>Choose your company</h1><CombatGuide/>
 {b.automata&&<AutomataRoster/>}
 <MapPicker map={map} change={layout=>setMap(practiceMap(b,layout,crypto.getRandomValues(new Uint32Array(1))[0]))}/>
 <div className="budget" aria-live="polite">
   <strong>{left} of {practiceBudget} resources left</strong>
   <span>{order.length} {order.length===1?'unit':'units'}</span>
 </div>
 <p>Select a card to train one unit. You can deploy with any affordable lineup. {!b.guideSeen&&'Try Laser musketeers for the guided battlefield walkthrough.'}</p>
 <div className="choices">{kinds.map(k=><button key={k} disabled={left<squadCosts[k]} onClick={()=>setOrder([...order,k])}>
 <span><Miniature kind={k}/></span><strong>{roles[k].name}</strong>
 <b>{squadCosts[k]} resources</b>
 <small>{maxHP[k]} HP · {roles[k].ap} AP · Move {roles[k].move}/AP · Range {roles[k].min}–{roles[k].max}</small>
 {k==='line'?'Ranged volleys':k==='rider'?'×1.5 except vs Sappers':k==='walker'?'Heavy chassis · 2 armor':k==='guard'?'Fast automaton':k==='sapper'?'Armor and sandbags':'2 AP to fire · Strips cover'}
 </button>)}</div>
 <h2>Your company</h2>
 {order.length?<><p>Remove a unit to refund its full cost.</p>
 <div className="slots">{order.map((k,i)=><button key={i} aria-label={'Remove '+roles[k].name+' for '+squadCosts[k]+' resources'} onClick={()=>setOrder(order.filter((_,j)=>j!==i))}><span><Miniature kind={k}/></span>+{squadCosts[k]}</button>)}</div></>:<p>Recruit at least one unit to deploy.</p>}
 <button className="advance" disabled={!order.length} onClick={()=>onReady(order,map)}>Deploy company <ChevronRight size={18}/></button>
 </section></main>
}

export function Battlefield({state,commit,demo=false}:{demo?:boolean,state:State,commit:(s:State)=>void}){
 const [picking,setPicking]=useState(demo)
 const {beat,actor,board,caption,play,skip}=usePlayback()
 const b=beat?.before??state.battle!,outcome=beat?null:result(b)
 const [selected,pick]=useState(0),[leaving,confirm]=useState(false)
 const [handoff,setHandoff]=useState<ReturnType<typeof finishForecast>>()
 const ours=b.squads.filter(u=>!u.enemy)
 const towerCount=ours.filter(u=>u.towerMax).length
 const [reserveIndex,setReserveIndex]=useState(0)
 const [withdrawId,setWithdrawId]=useState(0)
 const reinforcing=!!b.reinforcing&&!beat
 const choices=(reinforcing||b.deploying)?reserveChoices(b):[]
 const tiles=reinforcing?arrivalTiles(b):[]
 const costToLeave=retreatCost(state)
 const active=beat||reinforcing?undefined:ours.find(u=>u.id===selected)||ours.find(u=>canAct(b,u))||ours[0]
 const ready=ours.filter(u=>canAct(b,u))
 const start=active?ours.indexOf(active)+1:0
 const nextSquad=[...ours.slice(start),...ours.slice(0,start)].find(u=>u!==active&&canAct(b,u))
 const [building,setBuilding]=useState(false)
 const tactics=b.researchAbilities?.filter((id):id is keyof typeof researchAbilities=>Object.hasOwn(researchAbilities,id))??[]
 const nameDialog=useRef<HTMLDialogElement>(null)
 const [draft,setDraft]=useState('')
 function editName(u:Squad){
   showOrders(false)
   setDraft(u.nickname??'')
   nameDialog.current?.showModal()
 }
 const [orders,showOrders]=useState(false)
 const [pendingMove,previewMove]=useState(-1)
 const touch=useRef(false)
 function selectSquad(id:number){
   setWithdrawId(0)
   setBuilding(false)
   showOrders(false)
   previewMove(-1)
   point(-1)
   pick(id)
 }
 function hold(u:Squad){
   update(toggleHold(b,u.id))
   selectSquad(u.holding?u.id:nextSquad?.id??u.id)
 }
 const deploying=!!b.deploying
 useLayoutEffect(()=>{
   if(!deploying&&window.matchMedia('(max-width:800px)').matches){
     board.current?.scrollIntoView({block:'nearest'})
   }
 },[deploying,orders,building,b.round,board])
 const moves=active&&!deploying&&!building?moveCosts(b,active):new Map()
 const spec=active&&(active.towerMax?{...roles.line,name:'Fixed watchtower',tip:'Fires like a Musketeer on high ground. Damage lasts until repaired.'}:roles[role(active)])
 const targets=active&&!deploying&&!building?b.squads.filter(v=>v.enemy&&inRange(b,active,v.pos)):[]
 const walls=active&&!deploying&&!building&&!outcome&&canBreach(b,active)?b.walls.filter(p=>inRange(b,active,p)):[]
 const [hover,point]=useState(-1)
 const [targetPos,setTargetPos]=useState(-1)
 const target=walls.includes(targetPos)?{pos:targetPos,wall:true as const}:targets.find(v=>v.pos===targetPos)
 function dismissAttack(){
   setTargetPos(-1)
   board.current?.querySelector<HTMLButtonElement>('.aimed')?.focus({preventScroll:true})
 }
 const aimingAtWall=target?'wall' in target:walls.includes(hover)
 const preview=target?('wall' in target?undefined:target):targets.find(v=>v.pos===hover)
 const prediction=active&&preview?forecast(b,active,preview):undefined
 const original=b.initialUnits??companyUnits(state.realm.armies.find(a=>a.id===b.company)!).length
 const update=(next:Battle)=>{confirm(false);commit({...state,battle:next})}
 const [lesson,teach]=useState<TourStep|undefined>(()=>b.deploying&&!b.guideSeen&&(demo||state.battleNumber===1)?'deploy':undefined)
 const tour=!beat&&!outcome&&!leaving&&!building&&!target?lesson:undefined
 const focus=ours.find(u=>role(u)==='line'&&canAct(b,u))??ready[0]??active
 const battery=ours.find(u=>role(u)==='battery')
 const student=tour==='unit'?focus:active
 const price=moves.get(hover)
 const artilleryOrigin=battery?.pos??Math.floor(cells/2)
 const artilleryColumn=artilleryOrigin%columns
 const sampleArtillery=tour==='artillery'&&!battery
 const beforeArtillery=useRef<number|undefined>(undefined)
 useLayoutEffect(()=>{
   if(tour&&!picking){
     const area=board.current?.parentElement
     area?.scrollIntoView({block:area.offsetHeight>window.innerHeight?'end':'nearest'})
   }
 },[tour,picking,board])
 function endTour(){
   teach(undefined)
   if(tour==='artillery'&&beforeArtillery.current!==undefined)selectSquad(beforeArtillery.current)
   if(!b.guideSeen)update({...b,guideSeen:true})
 }
 function confirmDeployment(){
   point(-1)
   if(lesson){teach('unit');if(focus)selectSquad(focus.id)}
   update({...startCombat(b),guideSeen:true})
 }
 function inspect(unit:Squad){
   selectSquad(unit.id)
   teach('move')
 }
 function advanceTour(){
   if(tour==='deploy')confirmDeployment()
   else if(tour==='unit'&&student)inspect(student)
   else if(tour==='move'){previewMove(-1);teach('attack')}
   else if(tour==='attack'){
     showOrders(false)
     beforeArtillery.current=active?.id
     previewMove(-1)
     if(battery)selectSquad(battery.id)
     teach('artillery')
   }else endTour()
 }
 function animate(pos?:number,barrage=false){
   if(beat)return
   if(pos===undefined||target)teach(undefined)
   else if(lesson)teach('attack')
   showOrders(false);previewMove(-1);point(-1)
   if(pos!==undefined&&active)pick(active.id)
   const beats:Beat[]=[]
   const next=pos===undefined?nextRound(b,beats):act(b,active!.id,pos,beats,barrage)
   play(beats)
   update(next)
 }
 const recipients=active?commandTargets(b,active):[]
 const instantCover=active&&buildsFullCover(b,active)
 const buildButton=active&&role(active)==='sapper'&&!deploying&&!outcome&&
  <button disabled={!building&&!Array.from({length:cells},(_,p)=>p).some(p=>canBuild(b,active,p))}
    onClick={()=>{showOrders(false);previewMove(-1);setBuilding(!building)}}>
    {building?'Cancel build':'Sandbags · 1 AP'}
  </button>
 if(deploying&&picking)return <Muster b={b} onReady={(order,map)=>{commit(chooseDemoRoster({...state,battle:map},order));selectSquad(0);setPicking(false)}}/>
 return <main className="battle" onClickCapture={e=>{
   if(!target||!(e.target instanceof Element)||e.target.closest('.attack-preview,.strike'))return
   setTargetPos(-1)
   // A click on open ground dismisses the preview without also moving.
   if(e.target.closest('.walk'))e.stopPropagation()
 }}>
 <header><div><small>STEEL AND ALLOY · {b.defending?'DEFENSE':'COMPANY '+b.company}</small><h1>{b.defending&&'Defend '}{b.name} <span> / {b.layout??'Old rail yard'}</span></h1></div>
 <div className="round">{deploying?'Deployment':'Round '+b.round}<small>{actor?.enemy?'Enemy turn':outcome||'Your turn'}</small></div>
 {beat?<button onClick={skip}>Skip playback</button>:<div className="battle-actions">
   {!deploying&&!outcome&&!leaving&&<button className="finish-battle" onClick={()=>setHandoff(finishForecast(state))}>
     <FastForward size={16}/> Auto-resolve
   </button>}
   {!b.defending&&<span title={costToLeave.shortfall}><button onClick={()=>confirm(true)} disabled={!!outcome||!!costToLeave.shortfall||!ours.length}>
     <Flag size={15}/> Retreat{costToLeave.gold>0&&<small>{costToLeave.gold} gold · {costToLeave.supplies} supplies</small>}</button></span>}
 </div>}</header>
 <section className="arena" inert={!!beat}>
 <div className="field">
 <div className="balance"><span>{b.defending?b.name:'Ironhaven'} · {ours.length-towerCount}/{fieldLimit(b)} deployed{towerCount>0&&' + '+towerCount+' tower'+(towerCount===1?'':'s')} {b.reserve>0&&'('+(unitsLeft(b)-ours.length)+' reserve)'}</span><span>{b.automata?'Automata':b.name==='Scout'?'Scout':b.force?'Field force':b.city?'Empire':'Village'} · {unitLabel(unitsLeft(b,true))} {b.reinforcements>0&&'('+Math.ceil(b.reinforcements/5)+' reserve)'}</span></div>
 <div className="battle-perk">{b.practice?'Practice · Standard AP for both sides':advantage(b.fortified??b.city,b.defending,b.round)}</div>
 {building&&<div className="build-hint">Choose your tile or an adjacent tile. + builds {instantCover?'full':'half'} cover. ↑ upgrades to full. {active?.perks?.includes('Rapid Construction')?'Keeps your attack.':'Uses your attack.'} {buildButton}</div>}
 <div className="training-board" data-tour={tour} data-dock={tour==='unit'&&student&&student.pos%columns>=4||undefined}>
 <div className="gridfield" inert={sampleArtillery} data-district={b.layout} ref={board}
  onPointerLeave={()=>{if(!touch.current){showOrders(false);point(-1)}}}
  onKeyDown={e=>{if(e.key==='Escape'){if(target)dismissAttack();setBuilding(false);showOrders(false);previewMove(-1);point(-1)}}}>
 {Array.from({length:cells},(_,i)=>{
   const u=b.squads.find(v=>v.pos===i),cover=b.cover.includes(i),wall=b.walls.includes(i)
   const deployTile=reinforcing?tiles.includes(i):canPlace(b,i,u??active)
   const cost=sampleArtillery?undefined:moves.get(i)
   const attackCost=active&&role(active)==='battery'?2:active&&role(active)==='rider'?0:1
   const moveOnly=!!active&&cost!==undefined&&(active.attacked||apAfterMove(active,cost)<attackCost)
   const buildHere=building&&active&&canBuild(b,active,i)
   const full=coverLevel(b,i)===2
   const tooClose=!deploying&&active&&role(active)==='battery'&&i!==active.pos&&artilleryDeadZone(active.pos,i,active)
   const zone=!sampleArtillery&&!building&&!deploying&&active&&inRange(b,active,i)
   const hit=active&&u?.enemy&&zone?forecast(b,active,u).loss:0
   const breach=!sampleArtillery&&wall&&walls.includes(i)
   const name=String.fromCharCode(65+i%columns)+(1+Math.floor(i/columns))
   const promotion=u&&!u.enemy&&!u.towerMax?rank(xpOf(u)).name:undefined
   const hill=b.hills.includes(i),trough=b.troughs.includes(i)
   const effect=terrain(b,i,u??active)
   const Icon=full?Shield:cover?ShieldHalf:hill?Mountain:Waves
   const action=buildHere?(cover?'Upgrade to full cover':instantCover?'Build full cover':'Build half cover'):deployTile&&!u?'Deploy selected unit':breach?'Preview wall attack · Clears tile':hit?'Preview attack · '+hit+' HP lost':moves.has(i)&&active?movePreview(active,moves.get(i)!):wall?'Wall · Blocked':u?(u.enemy?'Enemy':'Select')+' '+squadName(u)+' · '+u.hp+' HP':'Out of reach'
   const spot=tour==='deploy'?deployTile:tour==='unit'?i===student?.pos:tour==='move'?moves.has(i)||i===active?.pos:
     tour==='attack'?zone||i===active?.pos||!!u?.enemy:tour==='artillery'&&artilleryDeadZone(artilleryOrigin,i,battery)
   return <button key={i} data-screen={prediction?.screen===i||undefined} data-spot={spot||undefined} data-cost={cost} data-move-only={moveOnly||undefined} disabled={reinforcing?!deployTile:building?!buildHere:deploying?!deployTile:!!outcome||(!moves.has(i)&&!hit&&!breach&&(!u||u.enemy))}
    onPointerDown={e=>{touch.current=e.pointerType==='touch'}}
    onPointerEnter={e=>{
      if(e.pointerType==='touch')return
      if(tour==='unit'&&u&&u===student){inspect(u);return}
      previewMove(-1)
      touch.current=false
      point(i)
      showOrders(!tour&&!target&&!building&&!!active&&i===active.pos)
    }}
    onFocus={()=>point(i)} title={moves.has(i)?undefined:name+' · '+(u?squadName(u)+' · '+(promotion?promotion+' · ':'')+u.hp+'/'+unitMax(u)+' HP · '+(tooClose?'Too close for artillery · ':''):'')+action+(effect?' · '+effect:'')} aria-label={name+' '+(promotion?promotion+' ':'')+(u?(u.enemy||u.towerMax?squadName(u):roles[role(u)].name)+' ':'')+action+(effect?' · '+effect:'')}
    className={['square',tooClose?'dead-zone':'',target?.pos===i?'aimed':'',buildHere?'build-here':'',full?'full-cover':'',deployTile&&'deploy-tile',fortifiedCell(b,i)?'fortified':'',actor&&actor.pos===i?'acting':'',beat?.path.at(-1)===i?'destination':'',cover?'shelter':'',wall?'barrier':'',zone?'zone':'',cost!==undefined?'walk':'',hit||breach?'strike':'',!sampleArtillery&&u&&active?.id===u.id?'chosen':''].join(' ')}
    onClick={()=>{if(reinforcing){
       update(reinforce(b,reserveIndex,i));setReserveIndex(0);selectSquad(b.serial)
     }else if(tour==='unit'&&u&&!u.enemy){
       inspect(u)
     }else if(buildHere&&active){
       update(buildCover(b,active.id,i))
       setBuilding(false)
       point(-1)
     }else if(u&&!u.enemy){
       selectSquad(u.id)
       if(tour&&!deploying&&u.id!==active?.id)teach('move')
       showOrders(!deploying&&(!tour||u.id===active?.id)&&(!touch.current||u.id===active?.id))
     }else if(active&&deploying)update(place(b,active.id,i))
     else if(hit||breach){showOrders(false);previewMove(-1);setTargetPos(targetPos===i?-1:i)}
     else if(active){
       showOrders(false)
       if(touch.current&&pendingMove!==i){point(i);previewMove(i)}
       else animate(i)
     }}}>
    {sampleArtillery&&spot&&<span className="sample-zone">{i===artilleryOrigin&&<Miniature kind="battery"/>}</span>}
    {(hill||trough)&&<span className={hill?'rise':'hollow'}/>}
    {effect&&<span className={'ground-mark '+(cover?'guard':hill?'peak':'dip')}><Icon/>{u&&<b>{cover?(full?'1':'½'):hill?(role(u)==='rider'||hasLegend(u,'Eagle Eye')?'':'+1'):u.perks?.includes('Pathfinder')?'':'+1'}</b>}</span>}
    {wall&&<Piece name={i%2?'boiler':'ruin'} flip={i%3===0}/>}
    {breach&&<Crosshair aria-hidden="true" className="wall-target"/>}
    {cover&&<span className={'barricade'+(u?' occupied':'')}><Piece name="crates" flip={i%2===0}/></span>}
    {u&&<span data-squad={u.id} className={'counter '+(xpOf(u)>=200?'legend ':'')+(u.enemy?'foe':canAct(b,u)?'ally':'tired')}>
    <UnitArt unit={u}/>
    {promotion&&<RankBadge name={promotion}/>}
    {hasLegend(u,'Standard Bearer')&&<Flag className="legend-standard" aria-label="Legendary standard"/>}
    <UnitHealth hp={u.hp} max={unitMax(u)}/>
    {u.holding&&<em>Hold</em>}</span>}
    {beat&&isAttackBeat(beat)&&actor&&role(actor)!=='rider'&&i===beat.path[0]&&<span className="pulse"/>}
    {beat&&isAttackBeat(beat)&&i===beat.path[1]&&<strong className="hit-loss" key={beat.actor}>{beat.wall?'Breach':beat.blocked?'Blocked':beat.lastStand?'Saved':'−'+beat.loss}</strong>}
    {cost!==undefined&&<MoveMarks cost={cost} moveOnly={moveOnly}/>}
    {moves.has(i)&&hover===i&&!target&&!orders&&<span className={'move-price'+(i<columns?' below':'')}>{pendingMove===i?'Tap to move · ':''}{moves.get(i)} AP</span>}
    {buildHere&&<span className="build-mark">{cover?'↑': '+'}</span>}
    {!!hit&&<strong>−{hit}</strong>}
   </button>
 })}
 {tour==='artillery'&&<div className="artillery-pin" style={{
   left:artilleryColumn*100/columns+'%',top:Math.floor(artilleryOrigin/columns)*100/columns+'%'
 }}>
   <span className={artilleryOrigin<columns?'below':''}
     data-align={artilleryColumn<3?'left':artilleryColumn>=columns-3?'right':'center'}>{sampleArtillery?'Example artillery':'Arc artillery'} · Stripes are too close</span>
 </div>}
 {active&&target&&!outcome&&<AttackPreview key={target.pos} battle={b} attacker={active} target={target}
   cancel={dismissAttack} attack={barrage=>{setTargetPos(-1);animate(target.pos,barrage)}}/>}
 {active&&!deploying&&!outcome&&orders&&
  <div role="group" aria-label="Unit actions" className="unit-menu"
    style={{
      left:'clamp(0px, calc('+((active.pos%columns+.5)*100/columns)+'% - 71px), 100% - 142px)',
      ...(active.pos<columns*5?{top:(Math.floor(active.pos/columns)+1)*100/columns+'%'}:{bottom:(columns-Math.floor(active.pos/columns))*100/columns+'%'})
    }}>
   <div><b>{squadName(active)} · {active.holding?'Holding':canAct(b,active)?active.ap+' AP'+(active.commandMove?' + 1 move':''):'Done'}</b>
    <button aria-label="Close orders" onClick={()=>showOrders(false)}>×</button></div>
   {(active.holding||canAct(b,active))&&<button onClick={()=>hold(active)}>{active.holding?'Undo hold':'Hold position'}</button>}
   {nextSquad&&<button onClick={()=>selectSquad(nextSquad.id)}>Next unit</button>}
   {buildButton}
  </div>}
 </div>
 {tour&&student&&<FieldTour step={tour} unit={student} price={price} sample={!battery}
   canFire={tour==='move'?(!student.attacked&&apAfterMove(student,price??0)>=(role(student)==='rider'?0:role(student)==='battery'?2:1)):!!(targets.length||walls.length)}
   skip={endTour} advance={advanceTour}/>}
 </div>
 {!reinforcing&&!deploying&&!beat&&<div className="board-help">Hover or tap the selected unit for orders · <span className="mouse-help">Hover to preview movement</span><span className="touch-help">Tap a tile to preview, then tap again to move</span></div>}
 <div className="prediction" aria-live="polite">{reinforcing?<b>Place {choices[reserveIndex]?.name||roles[choices[reserveIndex]?.kind]?.name} on a teal tile. {choices[reserveIndex]?.relief?'Can attack on arrival.':'Move only this round.'}</b>:building?<b>Sandbags · Half cover −1 · Full cover −2</b>:deploying?<b>Select a unit, then a highlighted tile · Free placement</b>:beat?<b>{caption}</b>:active?.holding?<b>Holding position · Undo hold to use this unit again.</b>:active&&!target&&moves.has(hover)?<><b>{movePreview(active,moves.get(hover)!)}</b><span>{terrain(b,hover,active)||'Open ground'}{!active.attacked&&' · Attack still needs a target in range.'}</span></>:aimingAtWall?<b>Wall · One shot clears this tile.</b>:prediction&&preview?<><b>{squadName(preview)} · Enemy HP {preview.hp} → {preview.hp-prediction.loss}</b> {prediction.detail}</>:active?<b>{active.ap} AP{active.commandMove&&' + 1 movement AP'} left · {attackAvailability(active)}</b>:<span>Select a blue unit to see its orders.</span>}</div>
 <div className="fieldkey"><span>1 mark = 1 AP</span><span>● Can still attack</span><span>◇ Move only</span><span>Gold · attack range</span><span>Red −3 · enemy loses 3 HP</span><span>Bars · health</span>{walls.length?<span><Crosshair/> Attackable wall</span>:<span>Ruins · blocked</span>}<span><ShieldHalf/> Half cover −1</span><span><Shield/> Full cover −2</span><span><Mountain/> Hill +1 ranged reach</span><span><Waves/> {active?.perks?.includes('Pathfinder')?'Pathfinder · no trough penalty':'Trough +1 AP to enter'}</span></div>
 <RankKey/>
 </div>
 <aside aria-label="Unit orders">
 {!reinforcing&&!beat&&!outcome&&<>
   {!lesson&&<button className="guide-open" onClick={()=>{setBuilding(false);showOrders(false);setTargetPos(-1);teach(deploying?'deploy':'unit')}}>Tutorial</button>}
   <CombatGuide start={deploying?1:2} campaign={!demo}/>
 </>}
 {reinforcing?<div className="deployment">
 <small>RESERVES · {fieldLimit(b)-ours.length+towerCount} OPEN</small>
 <h2>Choose reinforcements</h2>
 <p>Select a reserve, then a teal tile. New arrivals can move now and attack next round. Veteran II and higher can attack immediately.</p>
 <div className="squadlist">{choices.map((u,i)=><button key={i} aria-pressed={reserveIndex===i} onClick={()=>setReserveIndex(i)}>
 <span><RankBadge name={rank(u.xp).name}/>{u.name||roles[u.kind].name} · {u.hp} HP{u.relief&&" · Can attack now"}</span><span>{roles[u.kind].name} · {u.xp} XP</span></button>)}</div>
 <button className="advance" disabled={!ours.length} onClick={()=>{setReserveIndex(0);update(skipReserves(b))}}>Finish reinforcements</button>
 </div>:deploying?<div className="deployment">
 <small>DEPLOYMENT · A–{String.fromCharCode(64+deploymentWidth(b,active))}</small>
 {deploymentWidth(b,active)===5&&<p>{active?.perks?.includes('Vanguard')?'Vanguard · Deploy through E and gain 1 movement AP in round one.':'Master Tactician · Deploy up to three allies through column E per leader.'}</p>}
 <h2>Arrange your units</h2>
 {b.automata&&<AutomataRoster/>}
 {b.layout&&<p><b>{b.layout}</b> · {terrainNotes[b.layout as keyof typeof terrainNotes]}</p>}
 {demo&&<button onClick={()=>setPicking(true)}>Change units</button>}
 {ours.some(u=>u.towerMax)&&<p>Watchtowers stay fixed on high ground. Select one in combat to fire up to 5 tiles. Damage persists until repaired.</p>}
 <p>Choose a formation or place units individually. Select a unit, then an empty teal tile. Changes cost no AP.</p>
 <div className="formations">{formations.map(shape=><button key={shape} onClick={()=>update(formation(b,shape))}>{shape}</button>)}</div>
 {active&&<p>{squadName(active)} · {spec?.name} {isVeteran(active)&&<button onClick={()=>editName(active)}>Rename</button>}</p>}
 {active&&!active.towerMax&&<Experience unit={active}/>}
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={active?.id===u.id} onClick={()=>selectSquad(u.id)}><span><RankBadge name={rank(xpOf(u)).name}/>{b.defending&&!u.towerMax&&((u.source??0)<-1?'Watchtower · ':u.source===-1?'Militia · ':u.source?'Co. '+u.source+' · ':'Reserve · ')}{squadName(u)} · {u.hp}/{unitMax(u)} HP</span> <span>{u.towerMax?'Fixed · Range 5':roles[role(u)].name} · {!u.ap&&canAct(b,u)?'Strike':u.ap+' AP'}</span></button>)}</div>
 {active&&!active.towerMax&&choices.length>0&&<label>Swap {squadName(active)} with a reserve
 <select className="reserve-swap" value="" onChange={e=>{
   const next=swapReserve(b,active.id,Number(e.target.value))
   if(next!==b){update(next);selectSquad(b.serial)}
 }}><option value="" disabled>Choose reserve</option>{choices.map((u,i)=><option key={i} value={i}>{u.name} {roles[u.kind].name} · {u.hp} HP · {u.xp} XP</option>)}</select></label>}
 <button className="advance" onClick={confirmDeployment}>Start battle <ChevronRight size={18}/></button>
 {!b.practice&&<><AutoResolvePreview state={state}/><button onClick={()=>commit(autoAttack(state))}>Auto-resolve</button></>}
 </div>:actor?<><div className="portrait"><UnitArt unit={actor}/></div><small>{actor.automaton?'AUTOMATA':actor.enemy?(b.defending?'ATTACKERS':'DEFENDERS'):'IRONHAVEN'}</small><h2>{caption}</h2></>:<>
 {active&&<div className="portrait"><UnitArt unit={active}/></div>}
 {active&&<div className="identity"><b>{squadName(active)}</b>{isVeteran(active)&&<button onClick={()=>editName(active)}>Rename</button>}</div>}
 <h2>{spec?.name??'Orders complete'}</h2>
 {active&&spec&&<>
 {!active.towerMax&&<Experience unit={active}/>}
 {hasLegend(active,'Overclock')&&!active.overclockUsed&&<button disabled={active.hp<=2||active.attacked||active.holding} onClick={()=>update(overclock(b,active.id))}>Overclock · −2 HP for +2 AP</button>}
 {active.perks?.includes('Pathfinder')&&!active.pathfinderUsed&&<button disabled={active.holding||active.commandMove} onClick={()=>update(claimPathfinder(b,active.id))}>Pathfinder · +1 movement AP once</button>}
 {hasLegend(active,'Overwatch')&&!active.attacked&&(active.holding||canAct(b,active))&&<p>{active.holding?'Overwatch ready':'Hold position to arm Overwatch'}</p>}
 {active.perks?.includes('Entrenched')&&!active.moved&&<p>Entrenched · Stay here for half cover.</p>}
 {hasLegend(active,'Field Commander')&&!active.commandUsed&&!active.holding&&<div className="command-orders">
   {recipients.length?recipients.map(ally=><button key={ally.id} onClick={()=>{
     update(grantMove(b,active.id,ally.id));selectSquad(ally.id)
   }}>Give {squadName(ally)} +1 movement AP</button>):<p>Move next to an available ally to give an order.</p>}
 </div>}
 {buildButton&&<div className="sandbag-orders">{buildButton}<p>{active.perks?.includes('Rapid Construction')?'Build once and keep your attack.':'Build or upgrade cover instead of attacking.'} Use your tile or an adjacent flat tile.</p></div>}
 <div className="order-status" aria-live="polite">
 {active.holding?<><strong>Holding position</strong><p>{active.ap} AP{active.commandMove&&' + 1 movement AP'} left. Undo hold to resume orders this round.</p></>:<>
 <strong>{active.ap} AP{active.commandMove&&' + 1 movement AP'} left</strong>
 <p>{active.towerMax?'Fixed position · Repair in town after battle.':movementAP(active)?`Move up to ${stride(b,active)} ${stride(b,active)===1?'tile':'tiles'} per AP on open ground.`:'No movement left this round.'}</p>
 <p><b>{attackAvailability(active)}</b> {role(active)==='rider'&&!active.attacked&&'Sappers resist the ×1.5 charge. Spend 1 AP if available, then gain 1 movement AP immediately.'}</p>
 {!active.attacked&&(role(active)==='rider'||active.ap>=(role(active)==='battery'?2:1))&&<span>{targets.length?`${targets.length} ${targets.length===1?'enemy is':'enemies are'} in range. Select a marked enemy to preview damage.`:'No enemy in attack range from here.'}</span>}
 {!!walls.length&&<span>Select a marked wall to clear it with this unit’s attack.</span>}
 {!!b.walls.length&&(role(active)==='battery'||role(active)==='sapper')&&!canBreach(b,active)&&<span>Research Siegecraft to attack walls.</span>}
 {!active.towerMax&&role(active)==='line'&&active.ap===2&&!active.commandMove&&!active.attacked&&<span>Move for 1 AP to keep a shot. Moving for 2 AP leaves no shot.</span>}
 {role(active)==='battery'&&<span>Striped tiles are too close. The {active.perks?.includes('Close Support')?'3×3':'5×5'} blind spot includes diagonals.</span>}
 </>}
 </div>
 <div className="stats">Attack range: {spec.min===spec.max?spec.max:minimumRange(active)+'–'+maxRange(b,active)} {maxRange(b,active)===1?'tile':'tiles'}<br/>{active.hp}/{unitMax(active)} HP{terrain(b,active.pos)&&<div>{terrain(b,active.pos,active)}</div>}</div>
 </>}

 <p aria-live="polite">{ready.length?ready.length+' of '+ours.length+' units can still act.': 'All units are done. Choose End round when ready.'}</p>
 <div className="squadlist">{ours.map(u=><button key={u.id} aria-pressed={u.id===active?.id} onClick={()=>selectSquad(u.id)}><span><RankBadge name={rank(xpOf(u)).name}/>{b.defending&&!u.towerMax&&((u.source??0)<-1?'Watchtower · ':u.source===-1?'Militia · ':u.source?'Co. '+u.source+' · ':'Reserve · ')}{squadName(u)} · {u.hp}/{unitMax(u)} HP</span> <span>{roles[role(u)].name} · {u.holding?'Holding':!u.ap?canAct(b,u)?'Strike':'Done':u.ap+' AP'+(u.commandMove?' + 1 move':'')+' left'}</span></button>)}</div>
 {!!tactics.length&&<div className="research-tactics">{tactics.map(key=>{
   const reason=researchAbilityReason(b,key,active?.id)
   return <button key={key} title={reason||researchAbilities[key].description} disabled={!!reason}
     onClick={()=>update(researchAbility(b,key,active?.id))}>{researchAbilities[key].name} · once per battle</button>
 })}</div>}
 {active&&<div className="order-buttons">
   {(active.holding||canAct(b,active))&&<button onClick={()=>hold(active)}>{active.holding?'Undo hold':'Hold position'}</button>}
   {nextSquad&&<button onClick={()=>selectSquad(nextSquad.id)}>Next unit</button>}
 </div>}
 {active&&!b.defending&&ours.length>1&&!outcome&&(withdrawId===active.id?<div className="sandbag-orders">
 <p>Withdraw {squadName(active)}? This unit leaves safely. Your field limit drops to {fieldLimit(b)-1} for this battle.</p>
 <button onClick={()=>{update(withdrawUnit(b,active.id));selectSquad(0)}}>Confirm withdrawal</button>
 <button onClick={()=>setWithdrawId(0)}>Cancel</button></div>:
 <button disabled={active.pos%columns!==0&&!active.perks?.includes('Rear Guard')} onClick={()=>setWithdrawId(active.id)}>Withdraw unit{active.pos%columns!==0&&!active.perks?.includes('Rear Guard')&&' · Move to column A'}</button>)}
 <button className="advance" disabled={!!outcome||building} onClick={()=>{selectSquad(0);animate()}}>End round <ChevronRight size={18}/></button>
 <p className="round-help">End round lets the enemy act, then restores your units’ AP and attacks.</p>
 </>}
 {!deploying&&<><small>FIELD REPORT</small>
 {b.log.slice(0,3).map((l,i)=><div className="dispatch" key={i}>{l}</div>)}</>}
 </aside>
 </section>
 {handoff&&<FinishBattleDialog forecast={handoff} cancel={()=>setHandoff(undefined)} finish={()=>{
   setHandoff(undefined)
   update(handoff.battle)
 }}/>}
 <dialog ref={nameDialog} className="combat-guide" aria-label="Rename unit">
  <form onSubmit={e=>{e.preventDefault();if(active)update(renameSquad(b,active.id,draft));nameDialog.current?.close()}}>
   <h2>Unit nickname</h2>
   <input aria-label="Nickname" maxLength={22} placeholder="Enter a name" value={draft} onChange={e=>setDraft(e.target.value)}/>
   <p>Veterans need a nickname. {demo?'Continue with your company to keep names.':'Names stay with the company’s units by unit type.'}</p>
   <p>At 50 XP, survivors earn a medal, a nickname and +1 damage.</p>
   <div className="lesson-actions"><button type="button" onClick={()=>nameDialog.current?.close()}>Cancel</button><button disabled={!!active&&isVeteran(active)&&!draft.trim()}>Save name</button></div>
  </form>
 </dialog>

 {(outcome||leaving)&&<BattleReport state={state} original={original} cancel={()=>confirm(false)} finish={next=>{
   confirm(false);teach(undefined);selectSquad(0);setTargetPos(-1);commit(next)
 }}/>}
 </main>
}
