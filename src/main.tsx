import {achievement,nextMove,openingTurns,type Dispatch} from './dispatch'
import {DispatchCard} from './DispatchCard'
import {FormationChoice} from './FormationChoice'
import {Welcome} from './Welcome'
import {FirstTurnGuide} from './FirstTurnGuide'
import {EconomyTutorial,ResearchTutorial,LessonLink} from './Lessons'
import {lessons,practiceLesson,type Lesson} from './tutorials'
import {firstOrder,onFrontier,openingRecruit,trainOpeningRecruit,villageApproach,rememberGuide,resumeGuide,reviewedEconomy,type Approach} from './firstOrders'
import {Map as MapIcon} from 'lucide-react'
import {MaterialSale} from './EconomicOperations'
import {FoodSale} from './FoodSale'
import {ResourceBrowser,ResourcePanel} from './ResourcePanel'
import {claimReason,claimSite,claimPrice,siteTypes,type SiteKind} from './resourceSites'
import {DutySelect} from './MarshalRoster'
import {PioneerRoster,PioneerSwitch} from './PioneerRoster'
import {managed,pioneer,pioneers,pioneerName,scouting} from './pioneers'
import {InstallationNote,CapitalNote} from './Empire'
import {fieldReports} from './intelligence'
import {milestones} from './milestones'
import {counterattacks,exposedUntil,bombardment,controller,garrison,factionAt,estate,bonusText} from './provinces'
import {expansionTargets} from './frontierVillages'
import {workOrder,planAt} from './development'
import {signal,skyline,resolveRelic,relics,isRelic} from './legacy'
import {CityProduction} from './CityProduction'
import {companyHealth} from './armyStatus'
import {ArmyPreview,FormationButton} from './ArmyPreview'
import {SiteActions} from './SiteActions'
import {raidSize} from './raids'
import {companyUnits,squadSize,unitLabel} from './roster'
import {advantage} from './battleMap'
import {Treasury} from './Treasury'
import {growthRate,storedFood} from './game'
import {Forecast} from './Forecast'
import {ResearchPanel} from './ResearchPanel'
import {nextBlueprint,type BlueprintSource,hasTechnology,refitCompany,researchChoices,researchTurns,researchBlocked,technology} from './research'
import {buildFarm,buildMarket,splitCompany,assignCommander} from './realm'
import {fieldConditions,incomingAttack,ransom,ransomPrice} from './campaign'
import {SkirmishOrders,GarrisonOrders,PatrolNotice,CampaignPanel,CompanyTools,MergeCompanies} from './CampaignPanel'
import {villageStores,campBounty,forceLabel,visibleForce,exploreSite,ownerName,reorganize} from './campaign'
import {TownPanel} from './TownPanel'
import {townNames} from './towns'
import {VillageDevelopment} from './VillageDevelopment'
import {deposit,depositBonus} from './rivalIndustry'
import {Assembler,TrainingQueue} from './Assembler'
import {kinds} from './assembly'
import {Battlefield} from './Battlefield'
import {automataExercise,exercise,beginDefense,beginBattle,roles,unitsLeft} from './battle'
import {councilRoles,leaders} from './game'
import {autoAttack,attackForecast,routineWin,resolveAttack} from './autoAttack'
import {AutoResolvePreview,Prediction} from './AutoResolvePreview'
import {distance,rivalLand,rivalOwner} from './game'
import {landscape,harvest,cultivate} from './game'
import {destinations,moveUnit,tokenUnit,scoutApproach,interceptScout} from './movement'
import {occupants} from './markers'
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Factory, Cpu, Users, Zap, Box, Droplets, Flag, X, Plus, Check, Save, RotateCcw, BookOpen, Shield, Pickaxe, Radio, Crosshair, Home, Compass, Minus, Eye, EyeOff, Navigation } from 'lucide-react';
import { WorldMap, type MapCommand } from './Map';
import { CouncilPanel } from './CouncilPanel';
import {bounds,formats,type WorldFormat} from './worldSize'
import { capitalPlans,newWorld,pioneerMoves, workshopReady, checkpointBuilder, maintenance, facility, jobTitle, district, availableBuildings, cityPlans, built, priorities, initialState, tileById, CAPITAL, influence, income, quote, blocked, startJob, cancelJob, endTurn, serialize, deserialize, titles, moveScout, scoutBlocked, type State, type JobKind, type Resource } from './game';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import './style.css';
const KEY='ashfall-save-v2';
const demo=new URLSearchParams(window.location.search).has("battle")
const firstPlay = demo|| new URLSearchParams(window.location.search).get('fresh') === '1';
const welcomeTitle='Welcome to Ironhaven'
const practiceTopic=practiceLesson(new URLSearchParams(window.location.search))
function loadCampaign(){if(demo&&new URLSearchParams(window.location.search).get("battle")==="automata")return {state:automataExercise(initialState(42),crypto.getRandomValues(new Uint32Array(1))[0]),message:''};if(demo)return {state:exercise(initialState(42),new URLSearchParams(window.location.search).get("battle")==="2",crypto.getRandomValues(new Uint32Array(1))[0],true),message:''};if(firstPlay)return {state:newWorld(),message:''};try{const raw=localStorage.getItem(KEY);if(raw)return {state:deserialize(raw),message:'',saved:true};return {state:newWorld(),message:localStorage.getItem('ashfall-save-v1')?'Welcome to the new world update. Your earlier prototype save is retained separately.':''};}catch{return {state:newWorld(),message:'The saved world could not be loaded. A new world has been generated.'};}}
const icons={materials:Box,supplies:Droplets,data:Cpu};
const jobIcons={factory:Factory,research:Cpu,recruit:Users,outpost:Flag,extractor:Pickaxe};
function ProjectCard({state,kind,tile,onStart}:{state:State;kind:JobKind;tile?:string;onStart:(kind:JobKind,tile?:string)=>void}){
  const Icon=jobIcons[kind],reason=blocked(state,kind,tile),{cost,turns}=quote(state,kind);
  const descriptions:Record<JobKind,string>={factory:'+20 materials per turn. Level 3 adds 1 training point.',research:'+10 yield per extractor. Unlock three levels.',recruit:'Train 25 villagers. Adds 2–3 food upkeep per turn.',outpost:'Controls adjacent tiles. Connected checkpoints grant +10% strength and normal wages. Costs 4 gold per turn.',extractor:`+${15+state.tech*10} ${tile?tileById(tile,state)?.resource:'resources'} per turn.`};
  return <article className="project"><div className={`project-art ${kind}`}><Icon size={32} strokeWidth={1}/></div><div className="project-body"><div className="project-heading"><h3>{titles[kind]}</h3><small>{turns} turns</small></div><p>{descriptions[kind]}</p><div className="project-bottom"><div className="costs">{!!cost.gold&&<span title="Gold"><Coins size={15}/>{cost.gold} gold</span>}{(['materials','supplies','data'] as const).filter(k=>cost[k]>0).map(k=>{const I=icons[k];return <span key={k} title={names[k]}><I size={15}/>{cost[k]} <span className="sr-only">{names[k]}</span></span>;})}</div><button className="add-project" disabled={!!reason} aria-label={titles[kind]} title={reason||titles[kind]} onClick={()=>onStart(kind,tile)}><Plus size={18}/></button></div>{!reason&&<Forecast s={state} next={startJob(state,kind,tile)} full/>}{reason&&<span className="reason">{reason}</span>}</div></article>;
}
function Modal({title,children,onClose,wide=false}:{title:string;children:React.ReactNode;onClose?:()=>void;wide?:boolean}){
  const ref=useRef<HTMLElement>(null);
  useEffect(()=>{const prior=document.activeElement as HTMLElement|null;ref.current?.querySelector<HTMLButtonElement>(onClose?'button':'[data-primary]')?.focus();const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();onClose?.()}if(e.key==='Tab'){const nodes=Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),select,input,summary,[tabindex="0"]')||[]);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',handler);return()=>{document.removeEventListener('keydown',handler);prior?.focus();};},[]);
  return <div className="modal-backdrop"><section ref={ref} className={`modal ${wide?'village-modal':''}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title">{onClose&&<button className="close-modal" onClick={onClose} aria-label="Close window"><X/></button>}<small>STEEL AND ALLOY · {onClose?title===welcomeTitle?'THE MACHINE AGE':title.endsWith('tutorial')?'FIELD GUIDE':title.startsWith('First ')?'FIRST ORDERS':'COUNCIL CHAMBERS':'INCOMING ATTACK'}</small><h2 id="dialog-title">{title}</h2>{children}</section></div>;
}
import {canRecover,stages,goldRate,mobility,pace,speed,strength,reserve} from './realm'
import {Coins,Wheat,Book,Menu,Castle,Swords} from 'lucide-react'
import './world.css'
import './firstOrders.css'
import './opening.css'
const names={data:'Knowledge',materials:'Materials',supplies:'Food'}
function WorldPicker({start,initialGuide}:{start:(format:WorldFormat,showGuide:boolean)=>void;initialGuide:boolean}){
 const [showGuide,setGuide]=useState(initialGuide)
 const [format,choose]=useState<WorldFormat>('quick')
 return <section className="world-picker">
   <div role="group" aria-label="World size">
     {(['quick','grand'] as const).map(key=>{
       const map=formats[key]
       return <button key={key} aria-pressed={format===key} onClick={()=>choose(key)}>
         <span>{map.size} × {map.size}</span>
         <strong>{map.name}</strong>
         <b>{key==='quick'?'3 rivals':'5 rivals'} · {map.villages} villages · {map.camps} camps</b>
         <small>{key==='quick'?'Capture three capitals to win. Keep playing after victory.':'Expand at your own pace on the original, open-ended map.'}</small>
       </button>
     })}
   </div>
   <p>{firstPlay?'Temporary world. Your saved game stays intact.':'Starting a new world replaces your current save on this device.'}</p>
   <label className="guide-choice"><input type="checkbox" checked={showGuide} onChange={e=>setGuide(e.target.checked)}/> Guide me through the opening</label>
   <button className="start-world" onClick={()=>start(format,showGuide)}>Start {formats[format].name.toLowerCase()}</button>
 </section>
}

function App(){
 const [loaded]=useState(loadCampaign),[s,set]=useState(loaded.state),[note,tell]=useState(loaded.message)
 const [economySeen,setEconomySeen]=useState(()=>reviewedEconomy(loaded.state,firstPlay))
 const [guided,guide]=useState(()=>!demo&&resumeGuide(loaded.state,firstPlay,'saved' in loaded))
 const [frontier,reachFrontier]=useState(()=>onFrontier(loaded.state,firstPlay))
 const [event,celebrate]=useState<Dispatch>()
 const [dismissed,dismiss]=useState(0)
 const [mapTools,setMapTools]=useState(false)
 const [firstMarch,setFirstMarch]=useState<Approach>()
 const guiding=guided&&s.turn<=openingTurns&&!s.campaign.result
 const order=React.useMemo(()=>guiding&&!frontier&&s.turn<=2&&!s.battle?firstOrder(s,economySeen):null,[guiding,frontier,s,economySeen])
 const [resourceTab,setResourceTab]=useState<SiteKind>('materials')
 function showResources(kind:SiteKind){setResourceTab(kind);show('Economy');open('Ironhaven')}
 const [panel,open]=useState<string>(()=>practiceTopic?lessons[practiceTopic]:guided&&!('saved' in loaded)?welcomeTitle:''),[tab,show]=useState('City'),[id,select]=useState(CAPITAL),[army,pick]=useState(0)
 const [command,send]=useState<MapCommand>({action:'home',sequence:0})
 const focus=(action:MapCommand['action'])=>send(c=>({action,sequence:c.sequence+1}))
 const [moving,aim]=useState<number|null>(null)
 const [pending,setPending]=useState<{target:string,company:number}|null>(null)
 const teaching=order&&!panel&&!pending&&(moving===null||moving===0&&order.step==='pioneer')?order:null
 const approach=firstMarch&&moving===firstMarch.company?firstMarch:undefined
 const staged=approach&&s.realm.armies.some(a=>a.id===approach.company&&a.tile===approach.tile)
 const marked=teaching?.step==='pioneer'?teaching.mine:staged?approach.village:approach?.tile
 useEffect(()=>{
   if(!demo&&!firstPlay)rememberGuide(s,guiding,economySeen,frontier)
 },[s.seed,guiding,economySeen,frontier])
 function leaveGuide(){
   guide(false);setMapTools(false);celebrate(undefined)
 }
 const targets=React.useMemo(()=>moving===null?new Map<string,string>():destinations(s,moving),[s,moving])
 useEffect(()=>{
   if(panel){aim(null);setFirstMarch(undefined)}
   if(panel==='Realm'||panel==='Council')tell('')
   const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'){aim(null);setFirstMarch(undefined)}}
   window.addEventListener('keydown',cancel)
   return()=>window.removeEventListener('keydown',cancel)
 },[panel])
 const [honor,award]=useState('')
 useEffect(()=>{if(!honor)return;const timer=setTimeout(()=>award(''),5000);return()=>clearTimeout(timer)},[honor])
 const commit=(n:State)=>{
   if(s.campaign.result&&n.seed===s.seed&&n!==s)return
   const news=n!==s?achievement(s,n):undefined
   aim(null);setFirstMarch(undefined);set(n)
   if(n.seed!==s.seed){award('');setMapTools(false);celebrate(undefined);dismiss(0);reachFrontier(false);tell('')}
   else if(n!==s){
     if(news||s.turn!==n.turn||n.battle)celebrate(news)
     if(n.battle||n.turn>2||n.campaign.milestones.outreach)reachFrontier(true)
     const earned=milestones(n).filter(m=>m.earned&&!s.campaign.milestones[m.id])
     if(earned.length&&!news)award('★ Milestone · '+earned.map(m=>m.title).join(' · '))
   }
   if(n.seed===s.seed&&n.explored.length>s.explored.length&&!s.battle){
     const found=n.explored.find(key=>isRelic(n.campaign.sites[key])&&!s.explored.includes(key))
     const camp=Object.values(n.campaign.camps).find(f=>f.count&&n.explored.includes(f.tile)&&!s.explored.includes(f.tile))
     const prize=n.explored.find(key=>n.realm.villages[key]?.installation&&!s.explored.includes(key))
     const village=prize?n.realm.villages[prize]:undefined,asset=estate(village)
     if(village&&asset)tell(asset.name+' discovered at '+village.name+' · Claim for '+bonusText(asset)+'/turn')
     else if(camp)tell(forceLabel(camp)+' discovered · '+campBounty(camp)+' gold · Locate in Frontier')
     else if(found)tell(n.campaign.sites[found]+' discovered · Open Frontier to locate it')
   }
   if(!firstPlay)try{localStorage.setItem(KEY,serialize(n))}catch{tell('Storage unavailable')}
   return news
 }
 useEffect(()=>{commit(loaded.state)},[])
 useEffect(()=>{if(!note)return;const timer=setTimeout(()=>tell(''),4500);return()=>clearTimeout(timer)},[note])
 const map=bounds(s)
 const r=s.realm,t=tileById(id,s)!,known=s.explored.includes(id),rate=income(s),a=r.armies.find(v=>v.id===army)
 const mutate=(fn:(n:State)=>void)=>{const n=structuredClone(s);fn(n);commit(n)}
 const visit=(key:string)=>{select(key);open('Sector')}
 const center=(key:string)=>{visit(key);focus('selection')}
 const project=(kind:JobKind,tile?:string)=><ProjectCard state={s} kind={kind} tile={tile} onStart={(k,i)=>{commit(startJob(s,k,i));tell(jobTitle(s,k,i)+' queued')}}/>

 const stack=occupants(s,id),workers=pioneers(s)
 function orderMove(unit:number,key:string){
   const next=moveUnit(s,unit,key)
   if(next===s)return s
   commit(next)
   if(managed(s,unit))tell(pioneerName(s,unit)+' · Auto off after manual move')
   return next
 }
 function locatePioneer(){
   if(workers.length>1){open('Pioneers');return}
   choose(s.scout.tile,0);focus('scout')
 }
 const poi=known?s.resourceSites[id]:undefined
 const land=known&&!poi?landscape(t):undefined
 const site=known?facility(t):undefined
 const village=known?r.villages[id]:undefined
 const asset=known&&r.frontier[id]?deposit(t,s):undefined
 const enemy=known&&t.rival&&t.name&&!r.cities.includes(id)
 const conditions=known?fieldConditions(s,id):undefined
 const contact=visibleForce(s,id)
 const scout=contact?.kind==='Scout'
 const scoutOwner=scout?s.campaign.rivals.find(x=>x.home===contact.owner):undefined
 const intercepts=scout?r.armies.flatMap(company=>{
   const plan=scoutApproach(s,company,id)
   return plan?[{company,...plan}]:[]
 }).sort((a,b)=>Number(b.company.id===army)-Number(a.company.id===army)||a.cost-b.cost):[]
 const nearby=village||enemy||contact?r.armies.filter(u=>distance(tileById(u.tile,s)!,t)===1):[]
 const attacker=nearby.find(u=>u.id===army)??nearby.find(u=>u.spent<speed(s,u))??nearby[0]
 const suggestion=[...workers.map(({p})=>p.tile),...r.armies.filter(a=>a.roster?.includes('sapper')).map(a=>a.tile)].find(key=>!claimReason(s,key))
 const d=district(s),c=s.city,active=c.active
 const turns=(i:number)=>{
   const {total,done}=workOrder(c,cityPlans,i)
   const remaining=total-done
   const boosted=Math.min(s.campaign.machinery,Math.ceil(remaining/d.production))
   return boosted+Math.ceil(Math.max(0,remaining-boosted*d.production)/d.normalProduction)
 }

 const upgradeWorkshop=workshopReady(s)&&s.factory<4

 const upgradeFarm=hasTechnology(s,'agriculture')&&r.farm<4
 const market=!r.market&&hasTechnology(s,'steam')
 const idle=active<0&&availableBuildings(s).length>0
 const city=()=>{show('City');open(order?.step==='build'?'First building':'Ironhaven')}
 function showLesson(topic:Lesson){open(lessons[topic])}
 function finishLesson(next:State){
   if(panel===lessons.economy&&!openingRecruit(next))setEconomySeen(true)
   if(next!==s)commit(next)
   close()
 }
 const research=()=>open(order?.step==='research'?lessons.research:'Research')
 const guidedProject=(next:State)=>{
   if(next===s)return
   commit(next);close();focus('home')
 }
 function takeOrder(){
   if(!order)return
   switch(order.step){
     case 'pioneer':
       if(moving!==0)choose(s.scout.tile,0)
       focus('objective')
       break
     case 'claim':guidedProject(claimSite(s,order.mine));break
     case 'economy':{
       const next=trainOpeningRecruit(s)
       if(next===s)showLesson('economy')
       else {setEconomySeen(true);guidedProject(next)}
       break
     }
     case 'build':city();break
     case 'research':research();break
     case 'command':{
       reachFrontier(true);setMapTools(false)
       const unit=r.armies[0]
       if(unit){choose(unit.tile,unit.id);setFirstMarch(order.approach);focus(order.approach?'objective':'selection')}
       else open('Armies')
     }
   }
 }
 const dispatch=!order&&!s.campaign.result&&!panel&&!pending&&moving===null?
   event??(guiding&&dismissed!==s.turn?nextMove(s,idle):undefined):undefined
 function follow(item:Dispatch){
   celebrate(undefined)
   switch(item.action){
     case 'site':if(item.tile)center(item.tile);break
     case 'research':open('Research');break
     case 'city':city();break
     case 'army':open('Armies');break
     case 'pioneer':locatePioneer();break
     case 'realm':open('Realm');break
     case 'march':{
       const unit=r.armies[0]
       if(unit){
         const approach=villageApproach(s)
         choose(unit.tile,unit.id);setFirstMarch(approach);focus(approach?'objective':'selection')
       }
       break
     }
   }
 }
 const pendingCompany=pending&&r.armies.find(u=>u.id===pending.company)
 const windowOpen=!!pendingCompany||!!panel&&panel!=='Sector'
 const header=[['Gold',r.gold,goldRate(s),Coins],['Food',s.stock.supplies,storedFood(rate.supplies),Wheat],['Materials',s.stock.materials,rate.materials,Box],['Knowledge',s.stock.data,rate.data,Book]] as const
 const blueprintHint=(source:BlueprintSource)=>{
   const id=nextBlueprint(s,source)
   if(id&&source==='lab'&&!hasTechnology(s,'mathematics'))return <small>Ancient Data Recovery will decode this lab’s blueprint.</small>
   return id?<small>Recover blueprint · {technology(id)!.name}</small>:null
 }
 const discovery=s.research.active
 const available=researchChoices(s).filter(key=>!researchBlocked(s,key)).length
 const researchStatus=discovery?technology(discovery.id)!.name+' · '+researchTurns(s)+' turns remaining':available+' available discoveries'
 const reports=React.useMemo(()=>fieldReports(s),[s])
 const occupied=Object.values(r.villages).find(v=>v.status==='Occupied')
 const raid=s.campaign.raid
 const raidDue=raid?.owner===CAPITAL?raid.departure-s.turn:0
 const opening=counterattacks(s)[0]
 const exposed=exposedUntil(s,id)
 const danger=!!occupied||reports.length>0||raidDue>0
 const alert=s.campaign.fort<100||danger
 const patrol=s.campaign.forces.find(f=>f.patrol&&(f.tile===id||f.goal===id))
 const finds=s.explored.filter(key=>s.campaign.sites[key])
 const landmark=finds.find(key=>isRelic(s.campaign.sites[key]))
 const rumor=!finds.length&&signal(s)
 const expansion=s.turn>5?expansionTargets(s):undefined
 const historic=s.legacy?.sites[id]
 const localPatrol=s.campaign.forces.find(f=>f.patrol)
 const enabled=councilRoles.filter(role=>s.council[role].mode==='automate')
 const reporting=councilRoles.filter(role=>s.council[role].mode!=='off')
 const end=()=>{
   const next=endTurn(s)
   const news=commit(next)
   if(next.incoming?.length){close();tell('');return}
   if(order&&s.turn===1&&!next.campaign.result){
     close();tell('');select(CAPITAL);focus('home');return
   }
   if(next.campaign.result||panel==='Town'&&!next.realm.captured[id]&&next.realm.villages[id]?.status!=='Claimed')open('Realm')
   const summary=next.councilReports[0].entries.filter((_,i)=>reporting.includes(councilRoles[i])).map(entry=>entry.split('. ')[0])
   // The dispatch already gives the breakthrough and its next action.
   tell(news?'':[next.log[0],...summary].join(' · '))
 }
 const close=()=>open('')
 const assembler=<Assembler s={s} commit={commit}/>
 const orders=<>{s.jobs.map(j=><div className="line" key={j.id}>{jobTitle(s,j.kind,j.tile)} {j.tile} · {j.remaining} turns<button onClick={()=>commit(cancelJob(s,j.id))}>Cancel & refund</button></div>)}</>
 function choose(key:string,unit:number){
   if(moving===unit){aim(null);setFirstMarch(undefined);return}
   close();select(key);pick(unit);aim(unit);setFirstMarch(undefined)
 }
 function clickTile(key:string){
   if(marked===key&&moving===null){takeOrder();return}
   if(moving!==null&&moving>0&&targets.get(key)==='Encounter'){setPending({target:key,company:moving});return}
   if(visibleForce(s,key)?.kind==='Scout'){visit(key);return}
   if(moving!==null){
     if(targets.has(key)){
       const next=orderMove(moving,key)
       select(key)
       if(approach?.tile===key&&next!==s){
         aim(moving);setFirstMarch(approach);focus('objective');tell('');return
       }
       if(key===marked&&moving===0&&next!==s&&!claimReason(next,key)){
         tell('');focus('selection');return
       }
       if(next.campaign.sites[key]||next.resourceSites[key]||moving>0&&occupants(next,key).companies.length>1)visit(key)
       else if(moving>0&&(next.realm.villages[key]?.status==="Claimed"||next.realm.armies.find(u=>u.id===moving)?.roster?.includes('sapper')&&(facility(tileById(key,next)!)||!blocked(next,'outpost',key))))visit(key)
       else if(moving<=0&&(facility(tileById(key,next)!)||!blocked(next,'outpost',key)))visit(key)
     }else{
       aim(null)
       if(key===id||(r.villages[key]||s.campaign.sites[key])&&s.explored.includes(key))visit(key)
     }
     return
   }
   if((r.villages[key]||s.campaign.sites[key]||s.resourceSites[key]||s.claims.includes(key))&&s.explored.includes(key)){visit(key);return}
   const group=occupants(s,key)
   if(group.count===1)choose(key,group.workers[0]?.unit??group.companies[0].id)
   else if(!group.count&&key===CAPITAL)city()
   else visit(key)
 }
 if(s.battle)return <Battlefield demo={demo} state={s} commit={n=>{const news=commit(n);if(!n.battle){
   const returning=n.realm.armies.find(u=>u.id===s.battle!.company)
   if(returning&&s.campaign.forces.some(f=>f.id===s.battle!.force&&f.patrol))choose(returning.tile,returning.id)
   else {open(n.campaign.result?'Realm':n.campaign.milestones.conquest&&!s.campaign.milestones.conquest?'Conquest victory':'');select(s.battle!.target)}
   focus('selection');tell(news?'':n.log[0])
 }}}/>
 const incoming=incomingAttack(s)
 if(incoming){
   const {force,name,tile,defenders,base,capital,fortified,pass,towerGuards}=incoming
   const ready=capital?base-8:0
   const guards=Math.ceil(ready/squadSize)+Math.ceil((base-ready)/squadSize)
   const prepared=beginDefense(s)
   return <Modal key={force.id} title={'Defend '+name+'?'}>
     <p>Turn {s.turn} · {tile} · {s.incoming!.length} engagement{s.incoming!.length===1?'':'s'} pending</p>
     <div className="defense-line"><Swords/><div><b>{force.owner?ownerName(force.owner)+' ':''}{force.kind}</b><br/>{unitLabel(force.units?.length??Math.ceil(force.count/squadSize))} attacking from {force.tile}</div></div>
     <div className="defense-line"><Castle/><div><b>Defending {name}</b><br/>{[...defenders.map(a=>'Company '+a.id+' ('+unitLabel(companyUnits(a).length)+')'),base?unitLabel(guards)+' in garrison':'',towerGuards?towerGuards+' fixed watchtower'+(towerGuards===1?'':'s'):''].filter(Boolean).join(' · ')}</div></div>
     <p>{advantage(fortified,true)}{pass&&defenders.length>0&&' · Ridge boosts company strength by 40%'}</p>
     {towerGuards>0&&<p>Watchtowers · {incoming.emplacements.map(t=>t.health+'/'+t.max).join(' · ')} HP. Fixed on high ground. Damage persists after battle.</p>}
     <p>Set your formation and fight to the finish. No retreat during a defense.</p>
     <GarrisonOrders s={s} commit={commit}/>
     <AutoResolvePreview state={prepared}/>
     <div className="engage-actions"><button onClick={()=>commit(autoAttack(prepared))}>Auto-resolve</button><button data-primary onClick={()=>commit(prepared)}>Command defense</button></div>
   </Modal>
 }
 function confirmEncounter(target:string,company:NonNullable<typeof a>){
   const force=visibleForce(s,target),v=r.villages[target],health=companyHealth(company)
   const name=force?forceLabel(force):v?.name??tileById(target,s)?.name
   const owner=force?.owner??v?.patron??controller(s,target)
   const truce=s.campaign.rivals.some(f=>f.home===owner&&f.pact)
   const marchCost=force?.kind==='Scout'?(scoutApproach(s,company,target)?.cost??1)-1:0
   const cancel=()=>setPending(null)
   const prepared=force?.kind==='Scout'?interceptScout(s,company.id,target):beginBattle(s,target,company.id)
   const render=(prepared:State,preview=attackForecast(prepared),formations?:React.ReactNode)=>{
     const quick=routineWin(prepared,preview)
     const fight=(auto:boolean)=>{
       if(!prepared.battle)return
       cancel();close();pick(company.id)
       const n=auto?resolveAttack(prepared,preview):prepared
       commit(n)
       if(!n.battle){select(target);focus('selection');tell(n.log[0])}
     }
     return <Modal title={'Engage '+name+'?'} onClose={cancel}>
       <p>Company {company.id} · {unitLabel(health.units.length)} · {health.hp}/{health.max} HP · {marchCost>0?marchCost+' to march + ':''}1 move to attack</p>
       {prepared.battle?<><p>{unitLabel(unitsLeft(prepared.battle,true))} defending{prepared.battle.fortified?' · Fortified':''}</p>
         <p>Attackers · +1 AP in round 1{prepared.battle.fortified?' · Defenders take −1 damage in H–K':''}</p>
         {formations??(preview&&<Prediction forecast={preview}/>)}
         {force&&!force.camp&&!prepared.battle.fortified&&<SkirmishOrders s={s} commit={commit}/>}</>:<p>This target is out of reach.</p>}
       {force?.camp&&<p>Clear the camp for {campBounty(force)} gold and stop future raids from this site. You cannot settle here. {force.kind==='Automata'&&blueprintHint('camp')}</p>}
       {!force&&v&&<InstallationNote v={v}/>}
       {!force&&<CapitalNote id={target}/>}
       {prepared.battle?.city&&exposedUntil(s,target)&&<p>Exposed through turn {exposedUntil(s,target)} · Two fewer defenders.</p>}
       {prepared.battle?.city&&bombardment(s,company)&&<p>Artillery specialization · One fewer defender.</p>}
       {prepared.battle?.city&&blueprintHint('capital')}
       {!force&&v?.status==="Occupied"&&<p>Defeat the fortified garrison to restore {v.name} and its buildings.</p>}
       {truce&&<p>Attacking breaks your treaty with {ownerName(owner)}.</p>}
       {!force&&v?.status==='Neutral'&&<p>Victory automatically claims {v.name} and grants {villageStores.gold} gold, {villageStores.materials} materials and local maps.</p>}
       <div className="engage-actions"><button onClick={cancel}>Cancel</button>
         {prepared.battle&&<><button onClick={()=>fight(true)}>{quick?'Resolve & return to map':'Auto-resolve'}</button><button onClick={()=>fight(false)}>Command battle</button></>}
       </div>
     </Modal>
   }
   if(!force&&v?.status==='Neutral'&&prepared.battle?.deploying&&s.turn<=openingTurns)
     return <FormationChoice key={target+':'+company.id} prepared={prepared}>
       {(plan,picker)=>render(plan.state,plan.forecast,picker)}
     </FormationChoice>
   return render(prepared)
 }
 const engage=scout?<div className="relic">
   {distance(t,tileById(CAPITAL,s)!)<=3&&scoutOwner&&!scoutOwner.located&&!scoutOwner.pact&&
     <p>Intercept before ending the turn to keep Ironhaven hidden.</p>}
   {!!scoutOwner?.pact&&<p>Attacking breaks your truce.</p>}
   {intercepts.map(({company,cost})=><button key={company.id} className="crop" onClick={()=>setPending({target:id,company:company.id})}>Attack scout · Company {company.id}<br/>
   <small>{unitLabel(companyUnits(company).length)} · {cost>1?(cost-1)+' to march + ':''}1 to attack</small></button>)}
   {!intercepts.length&&<><p>No company can reach this scout and spend one more move to attack.</p>
     <button onClick={()=>open('Armies')}>Manage armies</button></>}
 </div>:<div className="relic">
 <p>{advantage(!!(t.rival&&t.name&&!s.realm.cities.includes(id))||(!contact&&village?.status==="Occupied"))}</p>
 {nearby.length>1&&<select aria-label="Attacking company" value={attacker.id} onChange={e=>pick(Number(e.target.value))}>{nearby.map(u=><option key={u.id} value={u.id}>Company {u.id} · {unitLabel(companyUnits(u).length)}</option>)}</select>}
 {attacker?<><p>Company {attacker.id} · {unitLabel(companyUnits(attacker).length)} against {Math.ceil((contact?.count??village?.defense??garrison(s,id,attacker))/squadSize)}</p>
 <button className="crop" disabled={attacker.spent>=speed(s,attacker)} onClick={()=>setPending({target:id,company:attacker.id})}>{attacker.spent>=speed(s,attacker)?'No moves left':'Engage · 1 move'}<small>Command battle or auto-resolve</small></button>
 <p>Losses carry over. Defeat the defenders to {contact?'clear the sector.':village?.status==='Occupied'?'liberate the town.':village?'claim the village.':'capture the city.'}</p></>:<><p>Move a company to a neighboring hex to attack.</p><button onClick={()=>open('Armies')}>Manage armies</button></>}
 </div>
 return <><main className={'board'+(s.compact?' quick':'')+(teaching?' learning':'')+(teaching&&mapTools?' tools-open':'')} data-order={teaching?.step} inert={windowOpen}>
 <WorldMap key={map.size} quiet={(!!teaching&&!mapTools)||!!approach} objective={marked} march={!!approach} state={s} targets={targets} onSettlement={(key,destination)=>{
   aim(null);pick(0);select(key);show('City');if(destination==='Ironhaven')city();else open(destination)
 }} onToken={(key,pioneer)=>{
   const unit=tokenUnit(s,key,pioneer)
   if(unit===undefined)visit(key)
   else choose(key,unit)
 }} selected={id} command={command} disabled={windowOpen} onSelect={clickTile}/>
 {teaching&&<>
   <FirstTurnGuide s={s} order={teaching} selected={moving===0} skip={leaveGuide} decline={()=>setEconomySeen(true)} act={takeOrder} showLesson={showLesson} cancelMove={()=>aim(null)}/>
   <button className="map-options" aria-pressed={mapTools} onClick={()=>setMapTools(!mapTools)}><MapIcon size={16}/>{mapTools?'Hide tools':'Map tools'}</button>
 </>}
 {moving!==null&&!teaching&&<div className="move-hint"><b>{moving>0&&a?'Company '+moving+' · '+mobility(s,a):pioneerName(s,moving)+' · '+pioneer(s,moving)?.moves+'/'+pioneerMoves(s)+' moves'}</b>
 {moving>0&&a&&s.council.marshal.mode==='automate'&&<DutySelect s={s} a={a} commit={next=>{commit(next);aim(moving)}}/>}
 {moving<=0&&(pioneer(s,moving)?.steward?s.council.steward.mode==='automate':scouting(s)&&s.council.marshal.mode==='automate')&&<PioneerSwitch s={s} unit={moving} commit={next=>{commit(next);aim(moving)}}/>}
 <span>{approach?(staged?'Review battle at ':'Move beside ')+approach.name:targets.size?moving<=0?`Reach a neutral site · Claim for ${claimPrice} gold`:'Choose a tile · numbers show move cost · ⚔ engage':'No moves available'}</span>
 {moving<=0&&<button onClick={()=>open('Pioneers')}>Orders</button>}
 <button onClick={()=>visit(id)}>Inspect</button><button onClick={()=>{aim(null);setFirstMarch(undefined)}}>Cancel</button></div>}
 {moving!==null&&moving>0&&a&&<ArmyPreview initiallyFolded={!!approach} s={s} a={a} companies={stack.companies} select={unit=>choose(id,unit)}/>}
 <div className="chart-overlay"/>
 <header><b>Steel and Alloy</b>{header.map(([name,value,delta,Icon])=><button className="stock" key={name} title={name} onClick={()=>{if(name==='Gold')return open('Treasury');if(name==='Knowledge')return research();showResources(name==='Food'?'supplies':'materials')}}><Icon size={18}/><span>{name}<strong>{value} <em>{delta>=0?'+':''}{delta}</em></strong></span></button>)}
 <button className="people" aria-label="Council and end-turn automation" title={enabled.length?'Automatic orders · '+enabled.map(role=>leaders[role].title).join(', '):'Set up end-turn automation'} onClick={()=>open('Council')}><span> Council </span>{enabled.length>0&&<em className="auto-count">Auto {enabled.length}</em>}{['Mara Voss','Ivo Calder','Elara Quill'].map((name,i)=><svg viewBox="0 0 40 40" key={name} width="32"><title>{name}</title><circle cx="20" cy="20" r="19" fill={['#884739','#96753e','#416b6b'][i]} stroke="#edca83"/><path fill="#192c2c" d="M5 32Q20 17 35 32Q21 45 5 32"/><path fill={['#d7a074','#ae734a','#edbd84'][i]} d="M12 13Q20 3 28 13L26 24L20 29L14 24Z"/><path fill={i===2?'#eee0bc':'#322421'} d={['M8 14L12 7H28L32 14Z','M11 16Q10 3 23 6L30 13L17 11ZM13 20L20 25L27 20L23 30H17Z','M10 24Q5 7 21 5Q33 6 30 24L20 11Z'][i]}/><path stroke="#432e20" d="M15 17h3m4 0h3m-7 6h4"/></svg>)}</button><button aria-label="Menu" onClick={()=>open('Menu')}><Menu/></button></header>
 <div className="tools">{(['in','out','home','scout'] as const).map((k,i)=>{const I=[Plus,Minus,Home,Compass][i];return <button key={k} aria-label={['Zoom in','Zoom out','Center village','Find Pioneer'][i]} onClick={()=>{if(k==='scout'&&workers.length>1){open('Pioneers');return}if(k==='scout')visit(s.scout.tile);focus(k)}}><I size={18}/></button>})}</div>
 {!teaching&&!dispatch&&moving===null&&!panel&&opening&&<button className={'war-status opportunity'+(alert?' secondary':'')} onClick={()=>center(opening.home)}>
   Counterattack {opening.name} · {opening.through===s.turn?'Last turn':'Through turn '+opening.through} →
 </button>}
 {moving===null&&alert&&!dispatch?.warning&&<button className="war-status alert" onClick={()=>open('Realm')}>{raid&&raidDue?raidSize(raid.departure)+'-unit raid leaves in '+raidDue+(raidDue===1?' turn · ':' turns · '):occupied?occupied.name+' occupied · ':reports.length?'⚔ '+reports[0].location+' · ':''}Ironhaven {s.campaign.fort}%</button>}
 {!teaching&&!dispatch&&moving===null&&!panel&&!opening&&!alert&&(localPatrol||finds.length>0||rumor||expansion?.hint||!!expansion?.found.length)&&
   <button className="war-status" onClick={()=>open('Realm')}>{localPatrol?'Contested materials':expansion?.found.length?expansion.found.length+' neutral '+(expansion.found.length===1?'village':'villages'):expansion?.hint?'Village · Scout '+expansion.hint.direction:landmark?'✧ '+s.campaign.sites[landmark]:rumor?'Signal · Search '+rumor.direction:'◇ '+finds.length+' expedition '+(finds.length===1?'site':'sites')} · Frontier →</button>}
 <div className="territory-key"><span>Yours</span><span>Rivals</span></div>
 <svg className="mini" viewBox={`${map.min-2} ${map.min-2} ${map.size+4} ${map.size+4}`} aria-label="Charted world" onClick={e=>{
   const transform=e.currentTarget.getScreenCTM()
   if(!transform)return
   const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
   const clamp=(v:number)=>Math.min(map.max,Math.max(map.min,Math.floor(v)))
   center(clamp(x)+','+clamp(y))
 }}>
 {s.explored.map(key=>{const v=tileById(key,s)!;return <rect key={key} x={v.q} y={v.r} width="1.1" height="1.1" fill={s.campaign.camps[key]?.count?'#ff482c':r.villages[key]?.installation?'#ffcb42':influence(s,v)?'#6ecaff':r.villages[key]?'#fff3ce':rivalLand(s,v)?factionAt(rivalOwner(s,v)??'')?.color??'#ff7960':v.terrain==='water'?'#639493':'#b9ac76'}/>})}
 {reports.map(report=>{const v=tileById(report.tile,s)!;return <circle key={report.id} cx={v.q+.5} cy={v.r+.5} r="1.65" stroke="#ff795d" fill="none" strokeWidth=".65"/>})}
 {[CAPITAL,id,...workers.map(({p})=>p.tile)].map((key,i)=>{const v=tileById(key,s)!;return <circle key={i} cx={v.q+.5} cy={v.r+.5} r={i===1?2:1} fill={i===0?'gold':i===1?'none':'white'} stroke={i===1?'#fff':'none'} strokeWidth=".4"/>})}</svg>
 {panel==='Sector'&&<aside className="context"><button className="dismiss" aria-label="Close" onClick={close}><X size={16}/></button><small>SECTOR {id} · {known?'IN SIGHT':'UNKNOWN'}</small>
 {reports.filter(f=>f.tile===id).map(f=><p key={f.id}><b>⚔ {f.source} · {f.order} {f.location}</b><br/>{f.detail}{f.contact&&f.contact!==id&&<button onClick={()=>center(f.contact!)}>Locate force →</button>}</p>)}
 {patrol&&<PatrolNotice council={()=>open('Council')} f={patrol} center={center}/>}
 {contact&&<section className="relic"><b>⚔ {ownerName(contact.owner)} · {forceLabel(contact)}{!scout&&' × '+Math.ceil(contact.count/squadSize)}</b>
   {contact.camp&&<p>+{campBounty(contact)} gold for clearing this camp. Stops future raids from here. Cannot be settled. {contact.kind==='Automata'&&blueprintHint('camp')}</p>}
   {contact.origin&&s.explored.includes(contact.origin)&&<button onClick={()=>center(contact.origin!)}>Locate {s.campaign.camps[contact.origin]?.count?'camp':'ruins'} · {contact.origin}</button>}
   {engage}</section>}
 {known&&s.campaign.camps[id]?.count===0&&<p>Camp ruins · Cleared permanently. Cannot be settled.</p>}
 {known&&historic&&<section className="relic"><b>{historic.name}</b><p>{historic.restored?relics[historic.name].benefit:'Salvaged · '+relics[historic.name].salvage}</p></section>}
 {known&&s.campaign.sites[id]&&<SiteActions decide={(restore,unit)=>{
   const next=resolveRelic(s,id,restore,unit)
   if(next!==s){commit(next);tell(next.log[0])}
 }} s={s} id={id} preferred={army}
   locate={locatePioneer}
   send={unit=>{orderMove(unit,id);pick(unit)}}
   collect={unit=>{
     const next=exploreSite(s,id,unit)
     if(next===s)return
     commit(next);tell(next.log[0])
     if(next.campaign.caravan>s.campaign.caravan)open('Treasury')
   }}/>}
 {known&&t.terrain==='ridge'&&<p>Mountain pass · +40% garrison defense</p>}
 <h2>{known?village?.name||t.name||site||(poi&&siteTypes[poi].name)||land||(s.outposts.includes(id)?'Checkpoint':t.resource&&influence(s,t)?names[t.resource]:t.terrain):'Uncharted land'}</h2>
 {known&&r.captured[id]&&<button className="crop" onClick={()=>open('Town')}>Manage {t.name} →<small>Captured capital · Build and train armies</small></button>}
 {village?.status==='Occupied'&&<section className="relic">
   <b>{ownerName(village.patron!)} holds {village.name}</b>
   <p>Production, taxes and training have stopped. Reclaim the town to recover its people and buildings.</p>
   {!contact&&engage}
   <button className="crop" disabled={r.gold<ransomPrice(s,id)} onClick={()=>commit(ransom(s,id))}>Negotiate withdrawal · {ransomPrice(s,id)} gold<small>Payment goes to the occupying empire.</small></button><Forecast s={s} next={ransom(s,id)} full/>
 </section>}
 {village&&village.status!=='Occupied'&&<section className="relic">
 <b>◇ {townNames[village.level??0]} · {village.patron?ownerName(village.patron):village.status}</b>
 <InstallationNote v={village}/>
 <VillageDevelopment s={s} id={id} commit={commit} manage={()=>open("Town")}/>
 {village.status==='Neutral'&&<>
 <p>Claimed villages provide food and heal troops at turn end. Upgrade to a township to build and train units.</p>
 <p>Village defense · {Math.ceil(village.defense/squadSize)} units</p>
 {!contact&&engage}
 </>}
 </section>}
 {asset&&!poi&&<section className="relic"><b>{ownerName(r.frontier[id])} · {depositBonus[asset]}</b>
 <p>{s.campaign.rivals.find(x=>x.home===r.frontier[id])?.pact?'Truce protects this deposit.':r.armies.some(a=>a.tile===id)?'Output blocked while your company holds this tile.':'Station a company here to interrupt production.'}</p></section>}
 {known&&!village&&<p>{land||t.terrain} · {poi&&!s.claims.includes(id)&&!asset?'Neutral site':s.claims.includes(id)?'Your site':influence(s,t)?'Your territory':rivalLand(s,t)?ownerName(rivalOwner(s,t)??'')+' territory':'Frontier'}</p>}
 {known&&<ResourcePanel s={s} t={t} preferred={resourceTab} send={unit=>{orderMove(unit,id);pick(unit)}} blueprint={site==='Laboratory'?blueprintHint('lab'):null} commit={next=>{
   if(next===s)return
   commit(next)
   tell(next.log[0]!==s.log[0]?next.log[0]:site+' online')
 }}/>}
 {d.worked.filter(p=>p.t.id===id).map(p=><p key={id}>Worked by Ironhaven · {p.food} food · {p.production} production · {p.knowledge} knowledge</p>)}
 {land&&influence(s,t)&&<div className="relic"><strong>Land use · {harvest(t,c.land[id]).name}</strong>
 <p>{d.worked.some(p=>p.t.id===id)?'Your crew works this tile each turn.':'Yields apply when staffed. Choose Growth in the city to prioritize food.'}</p>
 {(['farm','graze','fiber'] as const).map(use=>{
   if(use==='fiber'&&!hasTechnology(s,'agriculture'))return null
   const h=harvest(t,use)
   return <button className="crop" key={use} aria-pressed={c.land[id]===use} onClick={()=>commit(cultivate(s,id,use))}>
   <b>{use==='farm'?'Farm':use==='fiber'?'Grow fiber':'Graze'} · {h.name}</b><br/>{h.food} food · {h.production} production / turn</button>
 })}</div>}
 {known&&!poi&&!land&&t.resource&&(site||s.outposts.includes(id)||t.name)&&<p>{names[t.resource]} deposit</p>}
 {s.jobs.filter(j=>j.tile===id&&j.kind!=='extractor').map(j=><p key={j.id}>{jobTitle(s,j.kind,j.tile)} · {j.remaining} turns left</p>)}
 {r.cities.includes(id)&&<><CapitalNote id={id} held/><p>Friendly territory and healing</p></>}
 {id===CAPITAL&&<button onClick={city}>Manage Ironhaven · {reserve(s)} in reserve</button>}
 {stack.count>0&&<section className="roster"><strong>Select a formation</strong>
 {stack.workers.map(({unit,p})=><button key={unit} data-unit={unit} data-tile={id} aria-pressed={army===unit} onClick={()=>choose(id,unit)}><b><span className="pioneer-art" aria-hidden="true"/> {pioneerName(s,unit)}</b>{managed(s,unit)&&' · Auto'} <span>{p.moves}/{pioneerMoves(s)} moves</span></button>)}
 {stack.troops>0&&<small>⚔ {stack.companies.length} {stack.companies.length===1?'company':'companies'} · {unitLabel(stack.unitCount)}</small>}
 {stack.companies.map(u=><FormationButton key={u.id} s={s} a={u} selected={u.id===army} choose={()=>choose(id,u.id)}/>)}
 </section>}
 {stack.companies.length>1&&<MergeCompanies key={id} s={s} companies={stack.companies} preferred={army} onMerge={(from,to)=>{
   const next=reorganize(s,from,to)
   if(next===s)return
   commit(next);pick(to);tell('Company '+from+' merged into Company '+to)
 }}/>}
 {s.outposts.includes(id)&&<p>Checkpoint · −4 gold per turn</p>}
 {conditions&&stack.companies.length>0&&<p>{conditions.zone} · {conditions.effect}{!conditions.percent&&' · Normal wages'}</p>}
 {!village&&known&&!['water','ridge'].includes(t.terrain)&&(!rivalLand(s,t)||influence(s,t))&&
   checkpointBuilder(s,id)&&id!==CAPITAL&&!s.outposts.includes(id)&&!r.cities.includes(id)&&
   (poi||t.resource||site?<details><summary>Military checkpoint</summary>{project('outpost',id)}</details>:project('outpost',id))}
  {enemy&&<><p><b>Held by {ownerName(controller(s,id))}</b> · {garrison(s,id,attacker)/squadSize} defenders
  {exposed&&<><br/>Exposed through turn {exposed} · −2 defenders</>}
  {bombardment(s,attacker)&&<><br/>Artillery · −1 defender</>}
  {s.campaign.rivals.some(r=>r.home===id&&(r.siege??0)>=6)&&' · Siege damage'}<br/>{factionAt(controller(s,id))?.doctrine} Expands every four turns.</p><CapitalNote id={id}/>{engage}</>}</aside>}
 <nav>{[Castle,Compass,Swords,Book].map((I,i)=><button key={i} title={i===3?researchStatus:undefined} onClick={()=>{if(i===0)city();else if(i===1)locatePioneer();else if(i===3)research();else open('Armies')}}><I size={20}/>{[teaching?'City':stages[skyline(s)],teaching?'Pioneer':workers.length>1?'Pioneers · '+workers.length:'Pioneer · '+s.scout.moves,'Armies','Research'][i]}{i===2&&s.mobilization.queue.length>0&&<em className="auto-count">{s.mobilization.queue.length} queued</em>}{i===3&&!teaching&&(discovery||available>0)&&<em className="auto-count">{discovery?Math.floor(100*discovery.progress/discovery.total)+'%':available}</em>}</button>)}</nav>
 <button className="turn" onClick={()=>s.campaign.result?open('Realm'):end()}>{s.campaign.result||'End turn · '+s.turn}</button>
 {dispatch&&<DispatchCard item={dispatch} follow={()=>follow(dispatch)} dismiss={()=>{if(event)celebrate(undefined);else dismiss(s.turn)}}/>}
 {!dispatch&&!teaching&&moving===null&&panel!=='Sector'&&<button className="orders" onClick={city}>
 <strong>{idle?'Build in town →':active>=0?planAt(c,capitalPlans(s),active)[0]+(built(s,active)?' upgrade':'')+' · '+turns(active)+(turns(active)===1?' turn':' turns'):'Manage Ironhaven'}</strong>
 {idle?'Ironhaven has idle builders':active>=0&&s.turn<6?'Send the Pioneer and company out':active>=0?'Select Pioneer, then a tile':'Grow your territory'}</button>}
 </main>
 {pending&&pendingCompany&&confirmEncounter(pending.target,pendingCompany)}
 {panel&&panel!=='Sector'&&<Modal key={panel} title={panel==='Town'?village?.name??t.name??panel:panel} wide onClose={close}>
 {panel===welcomeTitle&&<Welcome compact={!!s.compact} begin={close} skip={()=>{leaveGuide();close()}}/>}
 {panel==='First building'&&<CityProduction s={s} commit={guidedProject} end={end} full={()=>open('Ironhaven')}/>}
 {panel===lessons.economy&&<EconomyTutorial s={s} finish={finishLesson} full={()=>{if(!openingRecruit(s))setEconomySeen(true);open('Treasury')}}/>}
 {panel===lessons.research&&<ResearchTutorial s={s} finish={finishLesson} full={()=>open('Research')}/>}
 {panel==='Pioneers'&&<PioneerRoster s={s} selected={id} commit={commit} council={()=>open('Council')} locate={unit=>{
   choose(pioneer(s,unit)!.tile,unit);focus('selection')
 }}/>}
 {panel==='Treasury'&&<><LessonLink topic="economy" show={showLesson}/><button onClick={()=>showResources('gold')}>Gold sites</button><Treasury s={s} commit={commit}/></>}
 {panel==='Realm'&&<><CampaignPanel council={()=>open('Council')} s={s} commit={commit} center={center}/>{s.campaign.result&&<button onClick={()=>open('New world')}>Start a new world</button>}</>}
 {panel==='Town'&&(r.captured[id]||village?.status==='Claimed'&&!!village.level)&&<TownPanel end={end} s={s} id={id} commit={commit}/>}
 {panel==='Ironhaven'&&<><div className="capital-summary"><Castle size={18}/>{stages[skyline(s)]} · {s.civilians} villagers · {s.troops} troops</div>
 <div className="council-tabs">{['City','Army Assembler','Economy'].map(k=><button className={tab===k?'active':''} key={k} onClick={()=>show(k)}>{k}</button>)}</div>
 {tab==='City'?<div className="civic">
 <CityProduction s={s} commit={commit} end={end}/>
 <div className="yieldrow"><span>Growth · {c.growth}/{d.threshold} <progress value={c.growth} max={d.threshold}/>{growthRate(s,rate.supplies)>0?Math.max(1,Math.ceil((d.threshold-c.growth)/growthRate(s,rate.supplies)))+' turns to +90 villagers':'More food needed'}</span>
 <span>Production<strong>{d.production} / turn</strong>{active<0?'Idle':planAt(c,capitalPlans(s),active)[0]}</span>
 <span>Worked tiles<strong>{d.worked.length} / {d.workers}</strong>One per 90 villagers</span></div>
 {s.campaign.machinery>0&&<p>Recovered machinery · +5 production for {s.campaign.machinery} turns</p>}
 <details><summary>Citizen priority · {priorities[c.focus]}</summary>
 <div className="council-tabs">{priorities.map((name,i)=><button key={i} aria-pressed={c.focus===i} className={c.focus===i?'active':''} onClick={()=>mutate(n=>n.city.focus=i)}>{name}</button>)}</div>
 <p>Villagers work nearby land. Surplus food grows the population and production advances construction.</p>
 {d.worked.map(p=><button key={p.t.id} onClick={()=>center(p.t.id)}>{p.t.id} · {p.food} food · {p.production} production · {p.knowledge} knowledge</button>)}</details>
  {r.cities.length>0&&<><h3>Captured capitals</h3>{r.cities.map(key=><button key={key} onClick={()=>{select(key);open('Town')}}>{tileById(key,s)?.name} · {r.captured[key].active<0?'Idle':'Building'}</button>)}</>}
  {Object.entries(r.villages).some(([,v])=>v.level)&&<><h3>Manage towns</h3>{Object.entries(r.villages).filter(([,v])=>v.level&&v.status==='Claimed').map(([key,v])=><button key={key} onClick={()=>{select(key);open('Town')}}>{v.name} · {(v.city?.active??-1)<0?'Idle':'Building'}</button>)}</>}
 <button onClick={()=>open('Orders')}>Work orders & turn history</button></div>:tab==='Army Assembler'?assembler:<>
 <LessonLink topic="economy" show={showLesson}/>
 {resourceTab==='materials'&&<MaterialSale s={s} commit={commit}/>}
 {resourceTab==='supplies'&&<FoodSale s={s} commit={commit}/>}
 <ResourceBrowser s={s} kind={resourceTab} select={setResourceTab} center={center}/>
 {header.map(([key,v,d])=><div className="line" key={key}>{key} · {v} <span>{d} per turn</span></div>)}
 <p>Food · {rate.supplies} net harvest · {growthRate(s,rate.supplies)} growth after taxes · {storedFood(rate.supplies)} to stores</p>
 {!!(d.labs||d.foundries||s.outposts.length)&&<p>{d.labs} labs · +{d.labKnowledge} knowledge &nbsp; {d.foundries} foundries · +{d.foundryProduction} production &nbsp; {s.outposts.length} checkpoints · −{maintenance*s.outposts.length} gold / turn</p>}
 {(upgradeWorkshop||upgradeFarm||market)&&<h3>Available upgrades</h3>}

 {upgradeWorkshop&&project('factory')}
 {upgradeFarm&&<div className="line">Farmland {r.farm}/4 · +15 food and +2 growth per turn<Forecast s={s} next={buildFarm(s)}/><button disabled={r.gold<40} onClick={()=>commit(buildFarm(s))}>Improve · 40 gold</button></div>}
 {market&&<div className="line">Market · +8 gold per turn<Forecast s={s} next={buildMarket(s)}/><button disabled={r.gold<80} onClick={()=>commit(buildMarket(s))}>Build · 80 gold</button></div>}
 </>}
 {orders}</>}
 {panel==='Research'&&<><LessonLink topic="research" show={showLesson}/><button onClick={()=>showResources('data')}>Knowledge sites</button><ResearchPanel s={s} commit={commit}/>{s.extractors.length>0&&s.tech<3&&<><h3>Extraction refinements</h3>{project('research')}</>}{orders}</>}
 {panel==='Armies'&&<>
 {s.turn<=5&&s.frontierMap&&r.armies[0]?.id===1&&<div className="relic"><b>Expeditionary company</b><p>Move alongside a village to engage. Sappers can also claim sites, restart facilities and build checkpoints.</p>
 <button onClick={()=>{const u=r.armies[0];choose(u.tile,u.id);focus('selection')}}>Command Company {r.armies[0].id}</button></div>}
 {assembler}
 {r.armies.map(u=><div key={u.id} className="unit"><h3>Company {u.id} · {unitLabel(companyUnits(u).length)} · {strength(s,u)} strength · {mobility(s,u)} · {pace(s,u)}</h3>
 <label className="army-order-label">Marshal {s.council.marshal.mode==='off'?'· Off in Council':s.council.marshal.mode==='advise'?'· Advice only':'· End turn'} <DutySelect s={s} a={u} commit={commit}/></label>
 <CompanyTools s={s} a={u} commit={commit}/>

 {u.roster&&<p>{kinds.filter(k=>u.roster!.includes(k)).map(k=>roles[k].name+" × "+companyUnits(u).filter(unit=>unit.kind===k).length).join(" · ")}</p>}
 <button onClick={()=>{choose(u.tile,u.id);focus('selection')}}>Command on map</button>
 <p>{u.walker?'Walker chassis · absorbs 2 damage, heavy strategic pace, normal tactical stride':u.heavy?'Ironside armor · absorbs 1 damage, slower movement':'Light equipment'}{hasTechnology(s,'ironsides')&&' · Armor refits require a settlement and a full turn.'}</p>
 {hasTechnology(s,'ironsides')&&<button disabled={!!u.spent||!canRecover(s,u)} onClick={()=>commit(refitCompany(s,u.id,u.heavy?'light':'heavy'))}>{u.heavy?'Remove heavy equipment':'Fit Ironside armor · double wages'}<Forecast s={s} next={refitCompany(s,u.id,u.heavy?'light':'heavy')}/></button>}
 {hasTechnology(s,'walkers')&&<button disabled={!!u.spent||!canRecover(s,u)||!!u.walker||s.stock.materials<100} onClick={()=>commit(refitCompany(s,u.id,'walker'))}>Walker refit · 100 materials · double wages<Forecast s={s} next={refitCompany(s,u.id,'walker')}/></button>}
 <button disabled={companyUnits(u).length<2} onClick={()=>commit(splitCompany(s,u.id))}>Split</button>
 <button disabled={!hasTechnology(s,'professional')} onClick={()=>commit(assignCommander(s,u.id))}>{u.leader?'Field officer assigned':!hasTechnology(s,'professional')?'Needs Professional Armies':'Assign field officer · +20%'}</button>
 {u.tile===CAPITAL&&!u.spent&&<button onClick={()=>mutate(n=>n.realm.armies=n.realm.armies.filter(v=>v.id!==u.id))}>Return to garrison</button>}</div>)}
 <button onClick={()=>{pick(0);close()}}>Release command</button></>}
 {panel==='Council'&&<>{suggestion&&<div className="line">Claim the site at {suggestion} for {claimPrice} gold.<button onClick={()=>center(suggestion)}>Review site</button></div>}<CouncilPanel state={s} selected={id} onChange={commit}/></>}
 {panel==='Orders'&&<><TrainingQueue s={s} commit={commit}/><p>{s.jobs.length}/{hasTechnology(s,'mass-production')?5:4} crews working. Select a visible deposit to build. Click the Pioneer, then a highlighted hex.</p>{orders}<button onClick={()=>open('Council')}>Review council orders</button>{s.log.slice(0,5).map((l,i)=><p key={i}>{l}</p>)}</>}
 {panel==='Menu'&&<>
 <div className="tutorial-picker"><LessonLink topic="economy" show={showLesson}/><LessonLink topic="research" show={showLesson}/></div>
 {guiding?<button onClick={()=>{leaveGuide();close()}}>Skip opening guide</button>:
   s.turn===1&&!s.campaign.result&&<button onClick={()=>{guide(true);reachFrontier(false);open(welcomeTitle);focus('home')}}>Show opening guide</button>}
 <a className="practice-link" href="?fresh=1" target="_blank" rel="noopener">Practice the first turn · Opens a temporary game</a>
 <button onClick={()=>open('Realm')}>Realm · Frontier, rivals and milestones</button><button onClick={()=>window.open('?battle=1','_blank','noopener')}>Practice battle · Build your company</button><button onClick={()=>window.open('?battle=2','_blank','noopener')}>Practice · Ironbridge</button><button onClick={()=>window.open('?battle=automata','_blank','noopener')}>Practice · Automata cyborgs</button><button onClick={()=>open('Council')}>Advisor settings · {enabled.length} of 3 automated</button>{firstPlay&&<p>First-play preview · Refresh to restart. <a href="/">Return to saved world</a></p>}<p>Move a Pioneer onto a neutral resource site. Pay {claimPrice} gold to start production. Open Economy to find sites. Roads boost output by 10%, rising to 25% with Road Networks.</p><p>Drag terrain to pan, scroll to zoom. Click a unit, then a highlighted tile. Tap a stack to choose a company. Escape cancels movement. Click Ironhaven to build or recruit. Use the Pioneer to reveal land. A Pioneer or a company with Sappers can establish checkpoints within three hexes of a settlement. Attack rival capitals from an adjacent hex.{s.compact&&' Capture all three to win. Check Realm → Rivals for scouting directions.'}</p><p>{map.name} · {map.size} × {map.size} · Seed {s.seed} · {s.explored.length}/{map.size*map.size} charted · {firstPlay?'Temporary':'Autosave enabled'}</p><button onClick={()=>{commit(s);close()}}>Save world</button><button onClick={()=>open('New world')}>New world</button></>}
 {panel==='New world'&&<WorldPicker initialGuide={guiding} start={(format,showGuide)=>{guide(showGuide);setEconomySeen(false);commit(newWorld(format));pick(0);select(CAPITAL);focus('home');open(showGuide?welcomeTitle:'')}}/>}
 {panel==='Conquest victory'&&<>
   <p>You captured all three rival capitals on turn {s.campaign.milestones.conquest}. Ironhaven rules the frontier.</p>
   <button onClick={close}>Keep playing</button><button onClick={()=>open('New world')}>New world</button>
 </>}
 </Modal>}
 {(note||honor)&&<div className="toast" role="status">{honor&&<b>{honor}</b>}{honor&&note&&<br/>}{note}</div>}</>
}
createRoot(document.getElementById('root')!).render(<App/>)
