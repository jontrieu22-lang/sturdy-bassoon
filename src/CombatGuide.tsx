import {Piece} from './Piece'
import {apAfterMove,artilleryDeadZone,columns,role,roles,squadName,type Squad,practiceBudget,squadCosts} from './battle'
import {useState} from 'react'

const lessons=[
 ['Build your company',`You have ${practiceBudget} resources. Recruit as many units as you can afford, or deploy with fewer.`,`Each unit costs ${squadCosts.line} for Laser musketeers, ${squadCosts.rider} for Iron Couriers, ${squadCosts.sapper} for Sappers or ${squadCosts.battery} for Arc artillery.`,'Preview a battlefield before recruiting. Use the shuffle button for a different district in standard practice. Select a unit to recruit it. Select a recruited unit to refund it. Choose Deploy company when ready. You command blue. Defeat all red units to win.'],
 ['Read the ground','You command blue. Defeat the red units to win. Pick Line, Wedge or Spread. Select a unit, then an empty teal square in columns A–C. Placement is free until you press Start battle.','Crates give half cover and reduce incoming damage by one. Hills add one tile of ranged reach. Troughs cost one extra action point to enter. Ruins block movement and direct fire.','Try placing a musketeer on a hill or behind crates.'],
 ['Move and fire','Select a blue unit. Count the marks on a teal tile to see the cost in action points (AP). Their shape tells you whether you can still attack.','Musketeers and Sappers normally start with 2 AP. Campaign attackers get 1 extra AP in round one. Cavalry can strike even at 0 AP. Hover to check a move. On touch, tap once to preview and again to move.','Gold tiles show attack range. A red −3 means the enemy would lose 3 HP. Select the enemy to preview, then choose Attack.'],
 ['Artillery needs distance','Arc artillery needs 2 AP to fire. With 3 AP in the opening round, you can spend 1 AP moving and still fire.','The striped 5×5 square is too close, including its corners. A target must be at least 3 columns away or 3 rows away. Normal maximum range is 6 steps, counting across and down.','Artillery fires over ruins and strips a layer of cover on impact. In practice, or with Siegecraft in the campaign, select artillery or a Sapper and attack a marked wall to clear it in one shot.'],
 ['Know your units','Musketeers move two tiles per AP and fire up to four tiles away. A volley ends their activation. Iron Couriers can move six tiles on open ground and strike an adjacent enemy even at 0 AP. A strike spends 1 AP if available, then grants 1 movement AP immediately. Ride back on the same turn, even after a full charge.','Sappers move two tiles per AP, reach three tiles and absorb one damage per hit. Ranged units lose one damage at their normal maximum range and beyond.','Keep artillery behind the line and use cavalry to reach exposed units.'],
 ['Read the damage preview','The number under a unit shows its current HP. Each bright vertical bar is 1 HP. Bars are grouped in fives. Wounds reduce attack power. At half health, a unit deals 60% of base damage before rounding and defenses. Cavalry deals 1.5× damage before defenses unless facing a Sapper.','Cover, armor and distance reduce damage to a minimum of 1 HP. In the campaign, end a turn at a claimed village or friendly city to heal 20% of each surviving unit’s max HP, rounded to the nearest point.','A unit of either side in the firing line reduces ranged power by 25% once, even for artillery. The screening unit takes no damage. Guardians screening an ally raise this to 40%. Sharpshooters ignore screening and half cover. Open Damage breakdown to see each modifier. Choose Attack to commit or Cancel to keep your AP.'],
 ['Build cover','Select a Sapper and choose Sandbags. A plus sign marks flat ground where you can build half cover. An up arrow upgrades existing cover to full.','Build on your own square or an adjacent square, including one held by a friendly unit. This costs 1 AP and replaces your attack.','Half cover blocks one damage and full cover blocks two. Both sides can use it. Artillery removes one layer after each hit. Sappers can rebuild it.'],
 ['Earn a name','Each hit earns 3 XP, a kill adds 10 and an assist earns 5. Victory gives 5 XP and securing a city or claimed village gives the capturing unit 8 more.','Building cover earns 4 XP, upgrading earns 5 and preventing damage with your sandbags earns 2 per HP. Personal armor earns 1 XP per damage prevented, up to 6 each battle.','Promotions apply after battle. Gain 1 HP at 25 XP. At 50, name the unit and gain 1 damage. Veteran II at 75 removes the damage penalty at normal maximum range. Cavalry gains 1 damage at zero AP instead.'],
 ['Build a legacy','Every promotion offers three perks. A gold star marks a Distinguished perk. It works immediately, even at 25 XP. At 100 XP you also choose Scout or Sentinel.','The chance of a gold choice at 25, 50, 75, 100 and 150 XP is 2%, 5%, 10%, 20% and 40%. At 200 XP one choice is gold, at 250 two are gold, and from 350 all three are gold.','Each promotion adds one permanent perk. You can earn nine different perks, even nine gold ones. One free reroll changes your options while preserving the number of gold choices.'],
 ['Reserves and withdrawal','Each side fields up to eight units. Swap reserves during deployment. After losses, choose replacements at the start of your turn. Arrivals can move immediately. At 75 XP or more they can also attack immediately.','When attacking, move a unit to column A to withdraw it safely. You lose one field slot for this battle. The last unit must stay.','In a campaign, retreating the entire company costs 10 gold and 5 supplies per deployed unit and ends its movement this turn.'],
 ['Finish the round','Hover over the selected unit or tap it for orders. Hold position finishes one unit and selects the next. Select a holding unit and choose Undo hold to use it again. Next unit switches without holding. End round finishes all units. Red units act, then your units recover their AP. Unused AP does not carry over. To skip the rest of the fight, choose Auto-resolve above the board and review the losses before confirming.','Check the banner above the board for battle bonuses. Eliminate all red units to win.','Continue with your company to keep XP and names. New demo battle starts from scratch.']
]

export function MoveMarks({cost,moveOnly}:{cost:number,moveOnly:boolean}){
 return <span className={'move-marks'+(moveOnly?' move-only':'')} aria-hidden="true">
   {Array.from({length:cost},(_,i)=><i key={i}/>)}
 </span>
}

function RangeExample(){
 return <div className="range-example">
  <div className="range-grid" aria-hidden="true">{Array.from({length:49},(_,i)=>{
    const pos=Math.floor(i/7)*columns+i%7
    const near=artilleryDeadZone(3*columns+3,pos)
    return <i key={i} className={near?'dead-zone':''}>{i===24?<Piece name="battery"/>:i===26?'×':i===27?'✓':''}</i>
  })}</div>
  <div><b>Arc artillery</b><br/>× Two tiles away<br/>Too close<br/>✓ Three tiles away<br/>Can fire</div>
 </div>
}

export function CombatGuide({start=0,campaign=false}:{start?:number,campaign?:boolean}){
 const [step,go]=useState(start)
 const [open,setOpen]=useState(false)
 const [title,first,second,tip]=lessons[step]
 const begin=campaign?1:0,end=lessons.length-1
 const close=()=>setOpen(false)
 return <>
  <button className="guide-open" aria-expanded={open} onClick={()=>{go(start);setOpen(!open)}}>Field manual</button>
  {open&&<div className="field-manual">
   <small>COMBAT SCHOOL · {step-begin+1} / {end-begin+1}</small>
   <div aria-live="polite"><h2 id="lesson">{title}</h2><p>{first}</p>
    {step===2&&<div className="move-examples">
      <b>Musketeer · 2 AP ready</b>
      <div><MoveMarks cost={1} moveOnly={false}/>1 AP · Move and still shoot if in range</div>
      <div><MoveMarks cost={2} moveOnly/>2 AP · Move only, no shot left</div>
      <div><MoveMarks cost={1} moveOnly/>1 AP · Last AP spent, no shot left</div>
    </div>}
    {step===3&&<RangeExample/>}
    <p>{second}</p><p className="lesson-tip">{campaign&&step===lessons.length-1?'The battle report shows XP and promotions. Confirm your choices to return to the campaign.':tip}</p>
   </div>
   <div className="lesson-actions"><button onClick={close}>Close</button>
    <button disabled={step===begin} onClick={()=>go(step-1)}>Back</button>
    <button onClick={()=>step===end?close():go(step+1)}>{step===end?'Finish':'Next'}</button>
   </div>
  </div>}
 </>
}

export type TourStep='deploy'|'unit'|'move'|'attack'|'artillery'

export function FieldTour({step,unit,price,canFire,sample,skip,advance}:{
 step:TourStep,unit:Squad,price?:number,canFire:boolean,sample:boolean,skip:()=>void,advance:()=>void
}){
 const kind=role(unit),spec=roles[kind]
 const title={deploy:'Order your troops',unit:spec.name,move:'Read your moves',attack:'Find a target',artillery:'Mind the blind spot'}[step]
 const button={deploy:'Confirm positions',unit:'Show moves',move:'Attack range',attack:'Artillery',artillery:'Finish'}[step]
 return <section className={'field-tour tour-'+step} aria-label="Battle walkthrough">
   <div className="tour-heading"><small>FIELD TRAINING · {['deploy','unit','move','attack','artillery'].indexOf(step)+1}/5</small>
     {step!=='artillery'&&<button onClick={skip}>Skip</button>}
   </div>
   <div aria-live="polite">
    <h2>{title}</h2>
    {step==='deploy'&&<p>Select a blue unit, then an empty teal tile. Try a formation or keep your positions. Confirm to start the battle.</p>}
    {step==='unit'&&<p>Hover over or tap the highlighted unit, <b>{squadName(unit)}</b>. The bars show its {unit.hp} HP. You have {unit.ap} action points (AP).</p>}
    {step==='move'&&<>
      <p><b>Each mark costs 1 AP.</b> ● keeps an attack available. ◇ means move only.</p>
      <p>{kind==='rider'?'Cavalry can strike once even at 0 AP, then ride back.':kind==='battery'?'Artillery needs 2 AP to fire. Keep 2 AP after moving to shoot.':'With 2 AP, ● lets you move and shoot. With 3 AP, even ●● leaves a shot.'}</p>
      <p className="tour-hint">{price===undefined?'Hover or tap once to preview. Click or tap again to move.':price+' AP move · '+(apAfterMove(unit,price))+' left · '+(canFire?'Can attack in range':'Move only')}</p>
    </>}
    {step==='attack'&&<p>Gold outlines show attack range. {canFire?'':'No target in reach yet. '}A red −3 means 3 HP lost. Firing through a unit costs 25% power. Flank for a clear shot. Select a marked enemy to preview, then Attack to confirm. Hold position ends one unit’s turn. End round lets the enemy act.</p>}
    {step==='artillery'&&<p>{sample&&<b>This example shows where artillery can’t fire. </b>}{!sample&&unit.perks?.includes('Close Support')?'Close Support shrinks the blind spot to 3×3. Aim at least 2 rows or columns away':'The striped 5×5 area is too close, even diagonally. Aim at least 3 rows or columns away'}, within 6 steps normally or 7 with Eagle Eye or high ground. Keep 2 AP to fire.</p>}
   </div>
   <button className="tour-next" onClick={advance}>{button} {'→'}</button>
 </section>
}
