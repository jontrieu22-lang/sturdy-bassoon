import {PioneerRoster} from './PioneerRoster'
import {scouting} from './pioneers'
import {target} from './economy'
import {enlistFood,materialCosts} from './roster'
import {isAnomaly} from './expeditions'
import { useMemo } from 'react';
import { Shield, Factory, Cpu, Check, Pause, UserRound } from 'lucide-react';
import { councilRoles, leaders, councilPreview, councilPlan, setCouncilOrder, setPersonalFocus, approveAdvice, type State, type CouncilRole, type Resource, type CouncilMode } from './game';
const roleIcons = {marshal:Shield,steward:Factory,scholar:Cpu};
export function CouncilPanel({state,onChange}:{state:State;onChange:(s:State)=>void}) {
  const preview=useMemo(()=>councilPreview(state),[state]);
  const anomaly=state.explored.find(id=>state.campaign.sites[id]&&isAnomaly(state.campaign.sites[id]))
  return <div className="council-delegation">
    <h3>End-turn automation</h3>
    <p>Make your moves first. When you press End turn, each enabled advisor may take one action before income arrives. These settings carry over between turns.</p>
    {target(state)&&<p>Saving for {target(state)?.name} · Change the reserve in Treasury.</p>}
    <div className="auto-switches">{preview.plans.map(plan=>{
      const role=plan.role,order=state.council[role],enabled=order.mode==='automate'
      const task={steward:'Manage the economy',scholar:'Research chosen priorities',marshal:leaders.marshal.priorities[order.priority as keyof typeof leaders.marshal.priorities]}[role]
      return <button key={role} type="button" role="switch" aria-checked={enabled} aria-label={'Automate '+leaders[role].title} onClick={()=>onChange(setCouncilOrder(state,role,{mode:enabled?'off':'automate',skip:false}))}>
        <span>{leaders[role].title} <b>{enabled?'On':'Off'}</b></span>
        <strong>{task}</strong>
        <small>{enabled?plan.summary:order.mode==='advise'?'Advice only':'Manual control'}</small>
      </button>
    })}</div>
    {scouting(state)&&<PioneerRoster s={state} commit={onChange}/>}
    <section className="personal-command"><div><h3><UserRound size={18}/> Your personal command</h3><p>Military 5 · Development 5 · Science 5. Choose one focus for a 5% resource discount on manual projects in that discipline. Your focus locks after your first manual project until the next turn.</p></div><label>Personal focus<select aria-label="Personal focus" value={state.personalFocus} disabled={state.focusLocked} onChange={e=>onChange(setPersonalFocus(state,e.target.value as State['personalFocus']))}><option value="none">No assignment</option><option value="marshal">Military training</option><option value="steward">Development</option><option value="scholar">Research</option></select><small>{state.focusLocked?'Assignment locked this turn':'Choose before commissioning projects'}</small></label></section>
    <p className="council-explainer">Order: Steward → Scholar → Marshal. The preview accounts for earlier automated spending. Each position takes at most one action per turn. Manual orders remain under your control.</p>
    <div className="leader-grid">{councilRoles.map(role=>{
      const leader=leaders[role],order=state.council[role],Icon=roleIcons[role],plan=order.mode==='advise'?councilPlan(state,role):preview.plans.find(p=>p.role===role)!;
      // Advice is approved now, before any deferred automation; use the current state for that action.
      const advice=councilPlan(state,role);
      const update=(patch:Parameters<typeof setCouncilOrder>[2])=>onChange(setCouncilOrder(state,role,patch));
      return <section className="leader-card" key={role} aria-label={`${leader.title} orders`}><header><div className={`leader-emblem ${role}`}><Icon size={28} strokeWidth={1.3}/></div><div><small>{leader.title.toUpperCase()}</small><h3>{leader.name}</h3></div></header><div className="leader-perk"><strong>{leader.perk}</strong><p>{leader.description}</p></div><label>Control mode<select aria-label={`${leader.title} mode`} value={order.mode} onChange={e=>update({mode:e.target.value as CouncilMode})}><option value="off">Off — direct control</option><option value="advise">Advise — suggest only</option><option value="automate">Automate — execute on End Turn</option></select></label><label>Priority<select aria-label={`${leader.title} priority`} value={order.priority} onChange={e=>update({priority:e.target.value,...(role==='marshal'?{autoCombat:false}:{})})}>{Object.entries(leader.priorities).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      {role==='marshal'&&['defend','recover'].includes(order.priority)&&<>
        <label>Assigned company<select aria-label="Assigned company" value={order.company??''} onChange={e=>update({company:Number(e.target.value)||undefined,autoCombat:false})}>
          <option value="">Choose a company</option>
          {state.realm.armies.map(a=><option value={a.id} key={a.id}>Company {a.id} · {a.count} troops</option>)}
        </select></label>
        <p>Return and reinforce at Ironhaven up to 40 troops. Manual moves take priority.</p>
        {(order.budget.materials<materialCosts.line||order.budget.supplies<enlistFood)&&<button className="quiet-button" onClick={()=>update({budget:{...order.budget,materials:Math.max(materialCosts.line,order.budget.materials),supplies:Math.max(enlistFood,order.budget.supplies)}})}>Allow 60 materials and 10 food per turn for reinforcements</button>}
        {order.priority==='defend'&&<label><input type="checkbox" disabled={!order.company} checked={!!order.autoCombat} onChange={e=>update({autoCombat:e.target.checked})}/> Allow automatic battles with a 40% strength advantage</label>}
      </>}
      {role==='scholar'&&anomaly&&<p>Suggested Pioneer investigation · {state.campaign.sites[anomaly]} at {anomaly}. Moving a Pioneer manually turns off its automation.</p>}
      {role==='scholar'&&<p>Priority changes affect the next discovery draw, not current choices. Labs favor Lost Technology; foundries favor Industry and Engineering. Extraction remains a separate refinement track.</p>}
      {role==='steward'&&<p>{{gold:'Trading Post (+5), Exchange (+10 gold/turn), then Market (+8) with Steam power. Only the Market spends gold.',supplies:'Start a Granary and develop food deposits.',materials:'Start a civic Workshop, build extractors and upgrade industry.',towns:'Connect claimed villages and grow them into towns.',balanced:'Connect and grow settlements, then develop food or materials.'}[order.priority]} Generators are built only when required.</p>}
      {role==='steward'&&['balanced','towns'].includes(order.priority)&&((order.budget.gold??80)<90||order.budget.materials<540||order.budget.supplies<180)&&
        <button className="quiet-button" onClick={()=>update({budget:{...order.budget,gold:Math.max(90,order.budget.gold??80),materials:Math.max(540,order.budget.materials),supplies:Math.max(180,order.budget.supplies)}})}>
          Raise caps for townships · 90 gold, 540 materials and 180 food
        </button>}
      <div className="budget-grid"><span>Resource</span><span>Turn cap</span><span>Keep at least</span>{(role==='scholar'?['data'] as const:['gold','materials','supplies','data'] as (Resource|'gold')[]).map(resource=><div className="budget-row" key={resource}><span>{{supplies:'Food',materials:'Materials',data:'Knowledge',gold:'Gold'}[resource]}</span>{(['budget','reserve'] as const).map(field=><input key={field} type="number" min="0" max="1000000" step="1" aria-label={`${leader.title} ${resource} ${field}`} value={order[field][resource]??(field==='budget'?80:40)} onChange={e=>{const amount=Number(e.target.value);if(Number.isSafeInteger(amount)&&amount>=0&&amount<=1000000)update({[field]:{...order[field],[resource]:amount}});}}/>)}</div>)}</div>
      <div className={`leader-plan ${plan.status}`}><small>{order.mode==='advise'?'ADVICE FOR TURN END':'NEXT TURN-END ORDER'}</small><strong>{plan.summary}</strong><p>{plan.reason}</p>{plan.status==='ready'&&<p className="plan-cost">Cost: {Object.entries(plan.cost).filter(([,v])=>v>0).map(([k,v])=>`${v} ${k}`).join(' · ')||'None'}</p>}</div>
      {order.mode==='advise'&&<button className="manage-button" disabled={advice.status!=='ready'} title={advice.status!=='ready'?advice.reason:'Rechecks current resources before executing'} onClick={()=>onChange(approveAdvice(state,role))}><Check size={16}/> Approve current advice</button>}
      {order.mode!=='off'&&!order.acted&&<button className="quiet-button" onClick={()=>update({skip:!order.skip})}><Pause size={14}/> {order.skip?'Resume this turn':'Skip this turn'}</button>}
      {order.acted&&<small className="leader-spent">Order already carried out. Used this turn: {Object.entries(order.spent).filter(([,v])=>v>0).map(([k,v])=>`${v} ${k}`).join(' · ')}. Cancelling its project refunds resources but does not restore this council action.</small>}
      </section>;
    })}</div>
    <section className="council-reports"><h3>Turn reports</h3>{state.councilReports.length?state.councilReports.map(report=><article key={report.turn}><h4>Turn {report.turn}</h4><ul>{report.entries.map((entry,i)=><li key={i}>{entry}</li>)}</ul></article>):<p>End a turn to see each leader’s actions and reasons here.</p>}</section>
    <p className="muted">The Marshal commands one assigned company or scouts with the Pioneers you assign. High-risk battles stay under your control.</p>
  </div>;
}
