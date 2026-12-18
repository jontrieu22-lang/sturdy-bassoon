import {range} from './battleMap'
import {seededRandom} from './random'
import type {Battle,Squad,Role} from './battle'

export const ranks=[
 {name:'Recruit',xp:0,reward:''},
 {name:'Seasoned',xp:25,reward:'+1 max HP'},
 {name:'Veteran',xp:50,reward:'Medal, nickname and +1 damage'},
 {name:'Veteran II',xp:75,reward:'Full damage at normal maximum range. Cavalry gains +1 damage at 0 AP. Can attack on arrival.'},
 {name:'Elite',xp:100,reward:'+1 max HP and a specialization'},
 {name:'Elite II',xp:150,reward:'40% chance of a gold offer'},
 {name:'Legendary',xp:200,reward:'One guaranteed gold option'},
 {name:'Legendary II',xp:250,reward:'Two guaranteed gold options'},
 {name:'Legendary III',xp:350,reward:'Three gold options'},
 {name:'Immortal',xp:500,reward:'Three gold options and a turquoise crown'}
] as const
export const rank=(score:number)=>ranks.filter(r=>score>=r.xp).at(-1)??ranks[0]
export const nextRank=(score:number)=>ranks.find(r=>r.xp>score)
export const specialties={Scout:'+1 tile per movement AP',Sentinel:'−1 incoming damage'} as const
export const perks={
 Marksman:'+1 damage when firing without moving this round.',
 'Shock Cavalry':'+1 damage after moving at least four tiles this round.',
 'Rapid Construction':'Build once per round for 1 AP without spending your attack.',
 'Close Support':'Fire from two tiles away. Only the adjacent eight tiles are too close.',
 Anchored:'+1 armor when stationary, up to the armor limit of 3.',
 'Swarm Tactics':'+1 damage when another friendly Clockwork Guard stands beside your target.',
 Vanguard:'Deploy through column E and gain 1 movement AP in round one.',
 Pathfinder:'Ignore trough penalties and pass through allies. The first allied tile each round is free. Claim 1 movement AP once per battle.',
 Courier:'Pass through allies. The first allied tile crossed each round costs no distance.',
 Entrenched:'End your turn without moving to gain half cover during the enemy turn.',
 Skirmisher:'Gain 1 movement AP after your first attack each battle.',
 Hunter:'+1 damage against enemies below half HP.',
 Ambusher:'+2 damage on your first attack each battle.',
 Resilient:'Once per battle, recover 2 HP after surviving a hit below half HP.',
 'Rear Guard':'Withdraw from any column. You still lose a field slot.',
 'Relief Force':'Can attack on the round you enter from reserves.',
 Guardian:'Screen allies behind you for a 40% ranged power penalty instead of 25%.',
 Mentor:'On victory, allies below 100 XP gain 5 extra XP. Mentors do not stack.'
} as const
export type Perk=keyof typeof perks
export const legendaryPerks={
 'Steady Nerves':'Wounds no longer reduce your attack power.',
 'Second Wind':'Start each new round below half health with 1 extra movement AP.',
 Rally:'On your first elimination, adjacent allies gain 1 movement AP for this round. Does not stack with another free move.',
 Quickstep:'Strike without moving to gain 1 movement AP after the attack.',
 Crossfire:'+1 damage against a target already hit by another ally this battle.',
 Breach:'Your strikes strip one layer of cover after impact.',
 'Chain Charge':'Once per battle, your first elimination allows a second strike at half damage this round.',
 'Field Architect':'Your first new barricade each battle also builds half cover on open tiles above and below it.',
 Overclock:'Once per battle, trade 2 HP for 2 AP before attacking.',
 'Sharpshooter':'Ignore screening and half cover. Full cover still applies.',
 'Eagle Eye':'+1 maximum attack range. Does not stack with high ground. Normal distance penalties still apply.',
 'Standard Bearer':'Adjacent allies deal +1 damage. Multiple standards do not stack.',
 'Field Commander':'Every other round, give an adjacent ally 1 movement AP for this round.',
 'Inspiring Presence':'Allies within 2 tiles at battle end earn 50% extra XP, rounded. Does not stack.',
 'Master Tactician':'Deploy up to three other units as far forward as column E.',
 Overwatch:'Hold without attacking to fire at half damage when an enemy enters range.',
 Unstoppable:'Gain 2 extra movement AP after eliminating an enemy.',
 'Thunderous Barrage':'Once per battle, choose a shot that also deals 2 damage to adjacent enemies.',
 'Fortress Engineer':'Build full cover in a single action.',
 Juggernaut:'Ignore the first damaging hit each battle.',
 'Last Stand':'Survive the first lethal hit of each tactical battle with 1 HP.'
} as const
export type Legend=keyof typeof legendaryPerks
const exclusive:Partial<Record<Perk|Legend,Role>>={
 Marksman:'line','Shock Cavalry':'rider','Rapid Construction':'sapper','Close Support':'battery',Anchored:'walker','Swarm Tactics':'guard',
 'Chain Charge':'rider','Field Architect':'sapper',Overclock:'guard',
 Overwatch:'line',Unstoppable:'rider','Thunderous Barrage':'battery','Fortress Engineer':'sapper',Juggernaut:'walker'
}
// Retired abilities stay in the description tables and combat rules for existing saves.
export const regularPool:readonly Perk[]=['Marksman','Shock Cavalry','Rapid Construction','Close Support','Anchored','Swarm Tactics','Vanguard','Pathfinder','Entrenched','Skirmisher','Ambusher','Resilient','Guardian']
export const legendPool:readonly Legend[]=['Steady Nerves','Second Wind','Rally','Quickstep','Crossfire','Breach','Chain Charge','Field Architect','Overclock','Sharpshooter','Eagle Eye','Standard Bearer','Field Commander','Overwatch','Unstoppable','Thunderous Barrage','Juggernaut','Last Stand']
export function eligibleLegends(u:Squad){
 const role=u.role??'line'
 return legendPool.filter(k=>(!exclusive[k]||exclusive[k]===role)&&
   !(role==='battery'&&k==='Breach')&&!(role==='rider'&&(k==='Eagle Eye'||k==='Sharpshooter')))
}
const fits:Record<Role,readonly (Perk|Legend)[]>={
 line:['Entrenched','Skirmisher','Guardian','Overwatch','Sharpshooter','Eagle Eye'],
 rider:['Pathfinder','Vanguard','Ambusher','Unstoppable','Last Stand','Field Commander'],
 sapper:['Guardian','Resilient','Vanguard','Standard Bearer','Last Stand','Field Commander'],
 walker:['Guardian','Resilient','Pathfinder','Juggernaut','Last Stand','Standard Bearer'],
 guard:['Skirmisher','Pathfinder','Ambusher','Eagle Eye','Field Commander','Sharpshooter'],
 battery:['Entrenched','Ambusher','Skirmisher','Thunderous Barrage','Eagle Eye','Sharpshooter']
}
export type Ability=Perk|Legend
export const isGold=(key:Ability):key is Legend=>Object.hasOwn(legendaryPerks,key)
export const abilityText=(key:Ability)=>isGold(key)?legendaryPerks[key]:perks[key]
export const exclusiveRole=(key:Ability)=>exclusive[key]
export const fitsRole=(u:Squad,key:Ability)=>exclusive[key]===(u.role??'line')||fits[u.role??'line'].includes(key)
export type Promotion=Exclude<typeof ranks[number]['xp'],0>
export const goldChances:Record<Promotion,number>={25:2,50:5,75:10,100:20,150:40,200:100,250:100,350:100,500:100}
export type Honors={reviewedXP?:number,legend?:Legend,secondLegend?:Legend,additionalLegends?:Legend[],regiment?:number,nickname?:string,specialty?:keyof typeof specialties,perks?:Perk[]}
export type Pick={key:Ability}|'keep'
export type Decision={nickname?:string,specialty?:Honors['specialty'],picks?:Partial<Record<Promotion,Pick>>,rerolled?:Partial<Record<Promotion,true>>}
export type Decisions=Record<number,Decision>

// The chance is per promotion. Rerolling changes the choices, never the rarity.
// Use stable unit and battlefield data so reopening a report cannot fish for gold.
function promotionRandom(b:Battle,u:Squad,level:Promotion){
 const key=[b.company,b.target,b.layout,b.hills,u.source,u.regiment??u.id,level].join('/')
 let seed=0
 for(const char of key)seed=Math.imul(seed,31)+char.charCodeAt(0)
 return seededRandom(seed)
}
export function goldCount(level:Promotion,roll:number){
 return level>=350?3:level>=250?2:level>=200?1:Number(roll*100<goldChances[level])
}
export function learned(u:Honors):Ability[]{
 return [...(u.perks??[]),...(u.legend?[u.legend]:[]),...(u.secondLegend?[u.secondLegend]:[]),...(u.additionalLegends??[])]
}
export function promotionOffer(b:Battle,u:Squad,level:Promotion){
 const random=promotionRandom(b,u,level)
 const gold=goldCount(level,random())
 const held=learned(u)
 const pool:Ability[]=[...regularPool.filter(k=>!exclusive[k]||exclusive[k]===(u.role??'line')),...eligibleLegends(u)]
 const available=pool.filter(k=>!held.includes(k))
 function draw(previous:Ability[]){
   const shuffled=available.map(k=>({k,order:random()+Number(previous.includes(k))})).sort((a,c)=>a.order-c.order).map(x=>x.k)
   const cards=[...shuffled.filter(isGold).slice(0,gold),...shuffled.filter(k=>!isGold(k)).slice(0,3-gold)]
   if(!cards.some(k=>fitsRole(u,k))){
     const fit=shuffled.find(k=>fitsRole(u,k)&&cards.some(c=>isGold(c)===isGold(k)))
     if(fit)cards[cards.findIndex(k=>isGold(k)===isGold(fit))]=fit
   }
   return cards
 }
 const first=draw([])
 const other=draw(first)
 return {first,other,canReroll:other.some(k=>!first.includes(k))}
}
export function applyPick(b:Battle,u:Squad,level:Promotion,pick:Pick,again=false):Squad|undefined{
 if(pick==='keep')return u
 const {first,other,canReroll}=promotionOffer(b,u,level)
 if(again&&!canReroll||!(again?other:first).includes(pick.key))return
 if(!isGold(pick.key))return {...u,perks:[...(u.perks??[]),pick.key]}
 // Preserve the original save fields for existing units and older campaign clients.
 if(!u.legend)return {...u,legend:pick.key}
 if(!u.secondLegend)return {...u,secondLegend:pick.key}
 return {...u,additionalLegends:[...(u.additionalLegends??[]),pick.key]}
}
// Old, unreviewed Legendary saves retain their standard until the first review.
export const legendOf=(u:Squad)=>u.legend??(u.reviewedXP===undefined&&xpOf(u)>=200?'Standard Bearer':undefined)
export const hasLegend=(u:Squad,key:Legend)=>legendOf(u)===key||u.secondLegend===key||!!u.additionalLegends?.includes(key)
export const nextReward=(u:Squad)=>nextRank(xpOf(u))
export const awards={Hit:3,Elimination:10,Assist:5,Construction:4,Upgrade:5,Protection:2,Mitigation:1,Capture:8,Victory:5,Mentor:5}
export type Gains=Partial<Record<keyof typeof awards|'Inspiration',number>>
export const score=(xp?:number[])=>Math.max(0,...(xp??[]))
export const xpOf=(u:Squad)=>u.enemy?0:score(u.xp)
export const total=(gains:Gains)=>Object.values(gains).reduce((a,b)=>a+b,0)
export function earn(u:Squad,event:keyof typeof awards){
 const gains=u.gains??={}
 gains[event]=(gains[event]??0)+awards[event]
}
export function serviceRecord(b:Battle,u:Squad,captured=false){
 const gains={...u.gains}
 const withdrawn=b.withdrawn?.some(v=>v.id===u.id)
 if(!withdrawn&&!b.reinforcements&&!b.squads.some(v=>v.enemy)){
   gains.Victory=awards.Victory
   if(xpOf(u)<100&&b.squads.some(a=>!a.enemy&&a.id!==u.id&&a.perks?.includes('Mentor')))gains.Mentor=awards.Mentor
   if(captured&&!b.force&&b.captor===u.id)gains.Capture=awards.Capture
 }
 if(!withdrawn&&b.squads.some(a=>a.id!==u.id&&hasLegend(a,'Inspiring Presence')&&range(a.pos,u.pos)<=2)){
   const bonus=Math.round(total(gains)/2)
   if(bonus)gains.Inspiration=bonus
 }
 const before=xpOf(u),earned=total(gains),xp=before+earned
 // Existing saves only owe previously unclaimed choices. New promotions are tracked
 // explicitly, including those earned during unattended battles.
 const perkDue=ranks.map(r=>r.xp).filter((level):level is Promotion=>{
   if(!level||level>xp)return false
   if(u.reviewedXP!==undefined||level>before)return level>(u.reviewedXP??before)
   return level===150&&!u.perks?.length||level===200&&!u.legend||
     level===250&&(u.perks?.length??0)<2||level===500&&!u.secondLegend
 })
 return {u,gains,earned,xp,previous:rank(before),current:rank(xp),
   perkDue,
   nameDue:xp>=50&&(before<50||!u.nickname),choiceDue:xp>=100&&!u.specialty}
}
export function graduate(b:Battle,captured:boolean,decisions:Decisions,deferPromotions=false){
 const graduates:Squad[]=[]
 for(const u of b.squads.concat(b.withdrawn??[])){
   if(u.enemy)continue
   if((u.source??1)<=0){graduates.push(u);continue}
   const {xp,nameDue,choiceDue,perkDue}=serviceRecord(b,u,captured)
   // Unattended orders grant combat XP without making the player's choices.
   // Outstanding names, specialties and perks remain due at the next review.
   if(deferPromotions){
     graduates.push({...u,reviewedXP:u.reviewedXP??(perkDue.length?perkDue[0]-1:xp),xp:Array(u.crew??5).fill(xp)})
     continue
   }
   const draft=decisions[u.id]
   const nickname=nameDue?decisions[u.id]?.nickname?.trim().slice(0,22):u.nickname
   const specialty=choiceDue?decisions[u.id]?.specialty:u.specialty
   if((nameDue&&!nickname)||(choiceDue&&(!specialty||!Object.hasOwn(specialties,specialty))))return
   let trained=u
   for(const level of perkDue){
     const pick=draft?.picks?.[level]
     if(!pick)return
     const next=applyPick(b,trained,level,pick,draft.rerolled?.[level])
     if(!next)return
     trained=next
   }
   graduates.push({...trained,nickname,specialty,reviewedXP:xp,xp:Array(u.crew??5).fill(xp)})
 }
 return graduates
}
