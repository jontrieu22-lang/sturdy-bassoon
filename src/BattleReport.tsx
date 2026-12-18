import {InstallationNote,CapitalNote} from './Empire'
import {battleForce,campBounty} from './campaign'
import {RankBadge} from './RankBadge'
import {unitLabel} from './roster'
import {useLayoutEffect,useRef,useState} from 'react'
import {CircleCheck,Medal,Shuffle,Undo2} from 'lucide-react'
import {hpLost,retreatCost,survivorRoster,continuePractice,resolveBattle,result,roles,role,squadName,unitsLeft,woundedUnits,type Squad} from './battle'
import {graduate,ranks,serviceRecord,specialties,perks,legendaryPerks,remainingLegends,legendOffer,regularOffer,fitsRole,type Promotion,type Decisions} from './experience'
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

function PromotionChoice<T extends string>({name,label,options,selected,choose,offer,reroll,recommended,exhausted}:{
 name:string,label:string,options:Record<T,string>,selected?:T,choose:(value?:T)=>void,offer?:T[],exhausted?:boolean,reroll?:()=>void,recommended?:(key:T)=>boolean
}){
 return <fieldset className={selected?'specialty-locked':undefined}>
   <legend>{selected?label+' confirmed':label==='Specialization'?'Choose a specialization':'Choose a '+label}</legend>
   {selected?<div className="specialty-summary">
     <CircleCheck aria-hidden="true" size={26}/>
     <div role="status"><strong>{selected} locked in</strong><div>{options[selected]}</div></div>
     <button autoFocus aria-label={'Undo '+selected+' for '+name} onClick={()=>choose()}><Undo2 size={16}/> Undo</button>
   </div>:<>
    {(offer??Object.keys(options) as T[]).map(key=>
     <button key={key} onClick={()=>choose(key)}>{options===legendaryPerks||options===perks?
       <span className="legend-option"><b>{key}{recommended?.(key)&&<span className="role-fit">Class fit</span>}</b>{options[key]}</span>:key+' · '+options[key]}</button>)}
    {offer&&(exhausted?<p>All eligible perks shown</p>:<button type="button" className="perk-reroll" disabled={!reroll} onClick={reroll}>
      <Shuffle size={15}/>{reroll?'Reroll · 1 free':'Reroll used'}
    </button>)}
   </>}
 </fieldset>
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
  {outcome==='Victory'&&b.city&&!b.force&&!b.practice&&<><p>Captured stores · +50 gold and +120 materials</p><CapitalNote id={b.target} held/></>}
  {outcome==='Victory'&&force?.kind==='Legion'&&!b.practice&&<p>Rival training pauses for four turns. Its other legions can still march.</p>}
  {village&&(!choice||choice==='Claimed')&&<InstallationNote v={state.realm.villages[b.target]}/>}
  {village&&!choice?<><p>Choose the village’s fate to review promotions. Claiming it earns the unit that defeated the last defender 8 capture XP.</p>
    {(Object.keys(outcomes) as (keyof typeof outcomes)[]).map(k=><button key={k} onClick={()=>choose(k)}>{outcomes[k]}</button>)}</>:<>
   {!outcome&&cost.gold>0&&<p>Pay {cost.gold} gold and {cost.supplies} supplies. This company loses all remaining movement this turn.</p>}
   {!outcome&&<p>Survivors keep their XP. {b.practice?'Destroyed units are lost permanently.':'Losses and movement spent will stand. '+(b.force?'Enemy losses persist.':'The defenders will recover.')}</p>}
   {rows.map(({u,gains,earned,xp,current,previous,nameDue,choiceDue,perkDue,legendDue,secondDue})=>{
     const draft=decisions[u.id],specialty=draft?.specialty
     const name=draft?.nickname||squadName(u)
     const reroll=(level:Promotion)=>draft?.rerolled?.[level]?undefined:
       ()=>change(u.id,{rerolled:{...draft?.rerolled,[level]:true}})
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
      {choiceDue&&<PromotionChoice name={draft?.nickname||squadName(u)} label="Specialization" options={specialties}
        selected={specialty} choose={value=>change(u.id,{specialty:value})}/>}
      {perkDue.map((level,i)=>{
        if(i&&!draft?.picks?.[150])return null
        return <PromotionChoice key={level} name={name} label={level+' XP perk'} options={perks}
          offer={regularOffer(b,u,level,draft)} recommended={key=>fitsRole(u,key)} reroll={reroll(level)}
          selected={draft?.picks?.[level]} choose={value=>change(u.id,{picks:level===150?{150:value}:{...draft?.picks,250:value}})}/>
      })}
      {legendDue&&<PromotionChoice name={name} label="Legendary perk" options={legendaryPerks}
        offer={legendOffer(b,u,200,draft)} recommended={key=>fitsRole(u,key)} reroll={reroll(200)}
        selected={draft?.legend} choose={value=>change(u.id,{legend:value,secondLegend:undefined})}/>}
      {secondDue&&(!legendDue||draft?.legend)&&<PromotionChoice name={name} label="second Legendary perk" options={legendaryPerks}
        offer={legendOffer(b,u,500,draft)} exhausted={remainingLegends(u,500,draft).length<=3} recommended={key=>fitsRole(u,key)} reroll={reroll(500)}
        selected={draft?.secondLegend} choose={value=>change(u.id,{secondLegend:value})}/>}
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
