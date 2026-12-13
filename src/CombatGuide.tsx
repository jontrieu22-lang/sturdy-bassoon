import {practiceBudget,squadCosts} from './battle'
import {useRef,useState} from 'react'

const lessons=[
 ['Build your company',`You have ${practiceBudget} resources. Recruit as many units as you can afford, or deploy with fewer.`,`Each unit costs ${squadCosts.line} for Laser musketeers, ${squadCosts.rider} for Iron Couriers, ${squadCosts.sapper} for Sappers or ${squadCosts.battery} for Arc artillery.`,'Select a unit to recruit it. Select a recruited unit to refund it. Choose Deploy company when ready. You command blue. Defeat all red units to win.'],
 ['Read the ground','Pick Line, Wedge or Spread. Select a unit, then an empty teal square in columns A–C. Placement is free until you press Start battle.','Crates give half cover and reduce incoming damage by one. Hills add one tile of ranged reach. Troughs cost one extra action point to enter. Ruins block movement and direct fire.','Try placing a musketeer on a hill or behind crates.'],
 ['Spend action points','AP means action points. Musketeers, Sappers and artillery start each round with 2 AP; cavalry starts with 3. Hover over a tile to see its cost. On touch, tap once to preview and again to move. Each move costs at least 1 AP.','Dotted movement tiles preserve an attack if a target is in range. Diamonds mean movement only. Gold marks attack range. A red “−3” on an enemy means it will lose 3 HP if you attack. Each unit attacks at most once per round.','With 2 AP, a musketeer can move to a “1 AP” square and then shoot. A “2 AP” move leaves no AP to shoot.'],
 ['Know your units','Laser musketeers fire up to five tiles away. A volley ends their activation. Iron Couriers can strike an adjacent enemy even at 0 AP. A strike spends 1 AP if available. Use any remaining AP to reposition.','Sappers move two tiles per AP, reach six tiles and absorb one damage per hit. Arc artillery fires over ruins up to eight tiles away. The striped 5×5 square around it is too close, even diagonally. It needs 2 AP to fire. Musketeers lose one damage at five or more tiles and artillery at seven or more.','Keep artillery behind the line and use cavalry to reach exposed units.'],
 ['Read the damage preview','The number under a unit shows its current HP. Each bright tally mark is 1 HP. A diagonal stroke completes a group of five. Wounds do not reduce attack power. Cavalry deals 1.5× damage against every unit before defenses.','Cover, armor and distance reduce damage to a minimum of 1 HP. In the campaign, end a turn at a claimed village or friendly city to heal 20% of each surviving unit’s max HP, rounded to the nearest point.','Select a marked enemy to preview losses beside it. Open Damage breakdown to see each modifier. Choose Attack to commit or Cancel to keep your AP.'],
 ['Build cover','Select a Sapper and choose Sandbags. A plus sign marks flat ground where you can build half cover. An up arrow upgrades existing cover to full.','Build on your own square or an adjacent square, including one held by a friendly unit. This costs 1 AP and replaces your attack.','Half cover blocks one damage and full cover blocks two. Both sides can use it. Hits still deal at least one damage.'],
 ['Finish the round','Hover over the selected unit or tap it for orders. Hold position finishes one unit and selects the next. Select a holding unit and choose Undo hold to use it again. Next unit switches without holding. End round finishes all units. Red units act, then your units recover their AP. Unused AP does not carry over.','Check the banner above the board for battle bonuses. These village demos give neither side a bonus. Eliminate all red units to win.','Choose New demo battle after the fight for fresh terrain and a new lineup.']
]

export function CombatGuide({start=0}:{start?:number}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [step,setStep]=useState(start)
 const [title,first,second,tip]=lessons[step]
 const close=()=>dialog.current?.close()
 return <>
  <button className="guide-open" onClick={()=>{setStep(start);dialog.current?.showModal()}}>Tutorial</button>
  <dialog ref={dialog} className="combat-guide" aria-labelledby="lesson">
   <small>COMBAT SCHOOL · {step+1} / {lessons.length}</small>
   <div aria-live="polite"><h2 id="lesson">{title}</h2><p>{first}</p><p>{second}</p><p className="lesson-tip">{tip}</p></div>
   <div className="lesson-actions"><button onClick={close}>Close</button>
    <button disabled={!step} onClick={()=>setStep(step-1)}>Back</button>
    <button onClick={()=>step===lessons.length-1?close():setStep(step+1)}>{step===lessons.length-1?'Finish':'Next'}</button>
   </div>
  </dialog>
 </>
}
