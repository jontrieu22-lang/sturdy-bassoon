import {InstallationNote,CapitalNote} from './Empire'
import {battleForce,campBounty,ownerName} from './campaign'
import {RankBadge} from './RankBadge'
import {unitLabel} from './roster'
import {useLayoutEffect,useRef,useState} from 'react'
import {CircleCheck,Medal,Shuffle,Undo2} from 'lucide-react'
import {hpLost,retreatCost,survivorRoster,continuePractice,resolveBattle,result,roles,role,squadName,unitsLeft,woundedUnits,type Battle,type Squad} from './battle'
import {goldChances,graduate,ranks,serviceRecord,specialties,rank,abilityText,applyPick,promotionOffer,replacements,exclusiveRole,isGold,fitsRole,type Ability,type Pick,type Promotion,type Decision,type Decisions} from './experience'
import {outcomes} from './realm'
import type {State} from './game'

const names={
 walker:['The Colossi','Copper Giants','Titan Guard'],
 guard:['The Winders','Brass Legion','Springbound'],
 line:['The Copper Guard','Ashfall Regulars','The Last Line'],
 rider:['Black Hussars','The Storm Riders','Ironhaven Lancers'],
 sapper:['The Iron Masons','Trench Saints','The Last Wall'],
 battery:['The Bell Ringers','Copper Thunder','The Long Watch']
}
function suggestion(u:Squad,value?:string){
 const list=names[role(u)]
 return list[(list.indexOf(value??'')+1)%list.length]
}

function Locked({label,value,description,undo}:{label:string,value:string,description:string,undo:()=>void}){
 return <fieldset className="specialty-locked">
   <legend>{label} confirmed</legend>
   <div className="specialty-summary">
    <CircleCheck aria-hidden="true" size={26}/>
    <div role="status"><strong>{value} locked in</strong>{description}</div>
    <button autoFocus aria-label={'Undo '+value} onClick={undo}><Undo2 size={16}/> Undo</button>
   </div>
 </fieldset>
}

function PerkHand({b,u,level,again,choose,reroll}:{
 b:Battle,u:Squad,level:Promotion,again:boolean,choose:(pick:Pick)=>void,reroll:()=>void
}){
 const [pending,inspect]=useState<Ability>()
 const {first,other,canReroll}=promotionOffer(b,u,level)
 const cards=again?other:first
 const stars=cards.filter(isGold).length
 return <fieldset className="perk-hand">
  <legend>{rank(level).name} · {level} XP</legend>
  {pending?<><p>Choose a perk to replace with <b>{pending}</b>.</p>
    {replacements(u,pending).map(key=><button key={key} onClick={()=>choose({key:pending,replace:key})}>
      <span className="legend-option"><b>Replace {key}</b>{abilityText(key)}</span>
    </button>)}
    <button onClick={()=>inspect(undefined)}>Back to choices</button></>:<>
   <p>Choose one perk. {level<200?goldChances[level]+"% chance of a ★ Distinguished perk.":stars+" guaranteed ★ Distinguished "+(stars===1?"perk.":"perks.")}</p>
   {cards.map(key=>{
     const full=replacements(u,key).length>0
     return <button className={isGold(key)?'gold-perk':undefined} key={key}
       onClick={()=>full?inspect(key):choose({key})}>
       <span className="legend-option">
         <b>{isGold(key)&&<span aria-label="Distinguished">★ </span>}{key}
           {fitsRole(u,key)&&<span className="role-fit">{exclusiveRole(key)?roles[role(u)].name:'Class fit'}</span>}
         </b>
         {abilityText(key)}
         {full&&<span className="replace-hint">Replace a {isGold(key)?'gold':'regular'} perk ›</span>}
       </span>
     </button>
   })}
   <div className="perk-tools">
    {canReroll?<button type="button" className="perk-reroll" disabled={again} onClick={reroll}>
      <Shuffle size={15}/>{again?'Reroll used':'Reroll · 1 free'}
    </button>:<span>All eligible perks shown</span>}
    <button onClick={()=>choose('keep')}>Keep current perks</button>
   </div>
  </>}
 </fieldset>
}

function Training({b,u,levels,draft={},change}:{
 b:Battle,u:Squad,levels:Promotion[],draft?:Decision,change:(fields:Decision)=>void
}){
 const sections=[]
 let trained=u
 const picks:Decision['picks']={}
 for(const level of levels){
   const prior={...picks}
   const pick=draft.picks?.[level]
   const next=pick&&applyPick(b,trained,level,pick,draft.rerolled?.[level])
   if(!next||!pick){
     sections.push(<PerkHand key={level} b={b} u={trained} level={level} again={!!draft.rerolled?.[level]}
       reroll={()=>change({rerolled:{...draft.rerolled,[level]:true}})}
       choose={value=>change({picks:{...prior,[level]:value}})}/>)
     break
   }
   const keep=pick==='keep'
   sections.push(<Locked key={level} label={rank(level).name+' · '+level+' XP'} value={keep?'Current perks':pick.key}
     description={keep?'No change.':(pick.replace?'Replaces '+pick.replace+'. ':'')+abilityText(pick.key)}
     undo={()=>change({picks:prior})}/>)
   picks[level]=pick
   trained=next
 }
 return <>{sections}</>
}

export function BattleReport({state,original,cancel,finish}:{state:State,original:number,cancel:()=>void,finish:(s:State)=>void}){
 const b=state.battle!,outcome=result(b)
 const wounded=woundedUnits(b)
 const enemyLost=(b.initialEnemies??unitsLeft(b,true))-unitsLeft(b,true)
 const [choice,choose]=useState<keyof typeof outcomes>()
 const [decisions,set]=useState<Decisions>({})
 const dialog=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{
   const el=dialog.current!
   el.showModal()
   return ()=>el.close()
 },[])
 const force=battleForce(state),patrol=force?.patrol
 const partner=patrol&&state.realm.villages[patrol]
 const liberation=outcome==='Victory'&&!b.force&&state.realm.villages[b.target]?.status==='Occupied'
 const village=!liberation&&outcome==='Victory'&&!b.practice&&!b.city&&!b.force
 const captured=liberation||b.city||choice==='Claimed'||!!b.practice
 const cost=retreatCost(state),alive=unitsLeft(b)+(b.withdrawn?.length??0)
 const rows=survivorRoster(b).filter(u=>!u.enemy&&(u.source??1)>0).map(u=>serviceRecord(b,u,captured))
 const ready=!!graduate(b,captured,decisions)
 const change=(id:number,fields:Decisions[number])=>set(old=>({...old,[id]:{...old[id],...fields}}))
 function confirm(){
   if(!ready)return
   if(b.practice)finish(continuePractice(state,decisions,crypto.getRandomValues(new Uint32Array(1))[0]))
   else finish(resolveBattle(state,outcome?choice:'Retreat',decisions))
 }
 return <dialog className="service-report" ref={dialog} aria-labelledby="report-title" onCancel={e=>{e.preventDefault();if(!outcome)cancel()}}>
  <small>{b.name} · {b.autoResolved?'AUTO-RESOLVE':'ROUND '+b.round}</small>
  <h2 id="report-title">{outcome||'Withdraw company?'}</h2>
  <p>{unitLabel(alive)} left · {original-alive} lost{wounded>0&&' · '+wounded+' wounded'}
   {enemyLost>0&&<><br/>Enemy lost {unitLabel(enemyLost)}</>}
   {outcome==='Repelled'&&!b.defending&&' · Your survivors withdrew.'}</p>
  {b.received&&<section className="damage-ledger" aria-label="Damage taken">
   <strong>{hpLost(b)} HP taken · {unitLabel(b.received.length)} hit</strong>
   {b.received.map(r=><div key={r.id}>
     <span>{r.source&&r.source>0?'Co. '+r.source+' · '+r.name:r.name}</span>
     <span>{r.before} → {r.after} HP</span>
     <b>−{r.before-r.after}{!r.after&&' · Lost'}</b>
   </div>)}
  </section>}
  {b.defending&&<p>{outcome==='Victory'?'Attack repelled.':outcome==='Repelled'?'The line held.':'The attackers broke through.'} Field companies keep their injuries and XP.</p>}
  {force?.camp&&outcome==='Victory'&&<p>Camp cleared · +{campBounty(force)} gold. No more raids will start here. The ruins cannot be settled.</p>}
  {patrol&&outcome==='Victory'&&<p>Company {b.company} · +90 materials · +25 gold{partner&&partner.status==='Neutral'&&!partner.patron&&' · '+partner.name+' trade active (+4 gold/turn)'}</p>}
  {liberation&&<p>{b.name} is free. Production, trade and recruitment can resume.</p>}
  {outcome==='Victory'&&b.city&&!b.force&&!b.practice&&<><p>Captured stores · +50 gold and +120 materials</p><CapitalNote id={b.target} held/>{state.compact&&!state.realm.cities.length&&<p>Captured maps reveal the other capitals. Open Armies here to train reinforcements.</p>}</>}
  {outcome==='Victory'&&force?.kind==='Legion'&&!b.practice&&<p>{ownerName(force.owner)} exposed through turn {state.turn+4} · Two fewer capital defenders while training is paused. Other legions can still march.</p>}
  {village&&(!choice||choice==='Claimed')&&<InstallationNote v={state.realm.villages[b.target]}/>}
  {village&&!choice?<><p>Choose the village’s fate to review promotions. Claiming it earns the unit that defeated the last defender 8 capture XP.</p>
    {(Object.keys(outcomes) as (keyof typeof outcomes)[]).map(k=><button key={k} onClick={()=>choose(k)}>{outcomes[k]}</button>)}</>:<>
   {!outcome&&cost.gold>0&&<p>Pay {cost.gold} gold and {cost.supplies} supplies. This company loses all remaining movement this turn.</p>}
   {!outcome&&<p>Survivors keep their XP. {b.practice?'Destroyed units are lost permanently.':'Losses and movement spent will stand. '+(b.force?'Enemy losses persist.':'The defenders will recover.')}</p>}
   {rows.map(({u,gains,earned,xp,current,previous,nameDue,choiceDue,perkDue})=>{
     const draft=decisions[u.id],specialty=draft?.specialty
     return <article key={u.id}>
      <div className="xp-line"><b>{squadName(u)} · {roles[role(u)].name} · {u.hp} HP</b><strong>+{earned} XP</strong></div>
      <div className="xp-line"><span><RankBadge name={current.name}/>{current.name}</span><span>{xp} XP total</span></div>
      {!!earned&&<p>{Object.entries(gains).map(([key,value])=>key+' +'+value).join(' · ')}</p>}
      {ranks.filter(r=>r.xp>previous.xp&&r.xp<=xp).map(r=><div className="rank-up" key={r.name}>{r.name} · {r.reward}</div>)}
      {nameDue&&<div className="ceremony">
        <h3><Medal size={20}/> A name earned</h3>
        <label htmlFor={'honor-'+u.id}>What will {squadName(u)} be remembered as?</label>
        <div className="name-row">
          <input id={'honor-'+u.id} required maxLength={22} placeholder={u.nickname||'Unit nickname'} value={draft?.nickname??''} onChange={e=>change(u.id,{nickname:e.target.value})}/>
          <button aria-label="Suggest nickname" onClick={()=>change(u.id,{nickname:suggestion(u,draft?.nickname)})}><Shuffle size={16}/></button>
        </div>
        {u.nickname&&<button onClick={()=>change(u.id,{nickname:u.nickname})}>Keep {u.nickname}</button>}
      </div>}
      {choiceDue&&(specialty?<Locked label="Specialization" value={specialty} description={specialties[specialty]} undo={()=>change(u.id,{specialty:undefined})}/>:
        <fieldset><legend>Choose a specialization</legend>
         {(Object.keys(specialties) as (keyof typeof specialties)[]).map(key=>
           <button key={key} onClick={()=>change(u.id,{specialty:key})}>{key} · {specialties[key]}</button>)}
        </fieldset>)}
      <Training b={b} u={u} levels={perkDue} draft={draft} change={fields=>change(u.id,fields)}/>
     </article>
   })}
   {b.practice&&outcome!=='Defeat'&&<p>Continue with surviving units at full HP. Refreshing resets practice progress.</p>}
   {!ready&&<p role="status">Complete each promotion above to continue.</p>}
   {(!b.practice||outcome!=='Defeat')&&<button className="advance" disabled={!ready} onClick={confirm}>{b.practice?'Continue with company':!outcome?'Withdraw':liberation?'Liberate '+b.name:choice?outcomes[choice].split(' ·')[0]:outcome==='Victory'&&b.city?'Take city':(state.incoming?.length??0)>1?'Continue':'Return to world'}</button>}
   {b.practice&&<button disabled={!ready} onClick={()=>window.location.reload()}>New demo battle</button>}
   {village&&<button onClick={()=>choose(undefined)}>Change village decision</button>}
   {!outcome&&<button onClick={cancel}>Keep fighting</button>}
  </>}
 </dialog>
}
