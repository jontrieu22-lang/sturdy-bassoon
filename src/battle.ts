import {guardTurns} from './development'
import {controller,garrison} from './provinces'
import {recordMilestones} from './milestones'
import {automata,automatonKinds,automatonHP,type Automaton,type ForceUnit} from './automata'
import {canPlace,startCombat} from './deployment'
import {recordVeterans,remember} from './legacy'
import {hasTechnology,recoverBlueprint} from './research'
import {takeCommand} from './assignments'
import {defeatForce,safeDefenses,battleForce,campBounty,forceLabel,incomingAttack,finishDefense,breach,type Force,liberate,conquerCapital,forceRoster,breakPact,patrolReward,visibleForce,commander} from './campaign'
import {initialState,distance,tileById,discover,world,CAPITAL,type State} from './game'
import {type Army,reserve,speed,strength,settleVillage} from './realm'

import {hasLegend,earn,graduate,score,xpOf,type Honors,type Gains,type Decisions} from './experience'
import {numberRecruits,regimentLabel,effectiveness,healthCap,maxHP,unitHP,unitGroups,kinds,rotation,squadSize,companyRoster,companyUnits,unitLabel} from './roster'
export {rotation,squadSize,maxHP}
import {range,battlefield,columns,cells,differentLayout,type OpenLayout} from './battleMap'
export {range,columns,cells}
export type Squad=Honors & {
 tilesMoved?:number,chainReady?:boolean,chainUsed?:boolean,overclockUsed?:boolean,architectUsed?:boolean,
 towerMax?:number,
 moved?:boolean,courierUsed?:boolean,pathfinderUsed?:boolean,firstAttackSpent?:boolean,
 recovered?:boolean,shieldUsed?:boolean,barrageUsed?:boolean,commandRound?:number,
 automaton?:Automaton,arrived?:boolean,commandUsed?:boolean,commandMove?:boolean,standUsed?:boolean,source?:number,gains?:Gains,contributors?:number[],crew?:number,built?:boolean,xp?:number[],role?:Role,attacked?:boolean,holding?:boolean,id:number,enemy:boolean,pos:number,hp:number,ap:number}
export type DamageRecord={id:number,name:string,source?:number,before:number,after:number}
export type Battle={
 automata?:boolean,
 received?:DamageRecord[],
 // Company ids are positive. Zero denotes reserves, −1 militia and lower IDs plots.
 // Keep the original slot even after a tower is removed from the field.
 towerIds?:{id:number,source:number,slot:number}[],
 reinforcing?:boolean,withdrawn?:Squad[],
 autoResolved?:boolean,defending?:boolean,waitingSources?:number[],initialUnits?:number,initialEnemies?:number,
 equipmentArmor?:number;doctrines?:string[];
 commands?:Record<number,{bonus:number,stride:number,armor?:number}>,
 captor?:number,builders?:Record<number,number[]>,waitingHonors?:(Honors|null)[],
 waitingWounds?:number[],enemyUnits?:ForceUnit[],
 practice?:boolean,rosterChosen?:boolean,
 fullCover?:number[],waitingNames?:Partial<Record<Role,string[]>>,
 researchAbilities?:string[];usedResearchAbilities?:string[];
 guideSeen?:boolean,deploying?:boolean,layout?:string,fortified?:boolean,force?:number,waitingXP?:number[],
 waiting?:Role[],target:string,company:number,name:string,city:boolean,round:number,serial:number,
 squads:Squad[],reserve:number,reinforcements:number,defense:number,
 hills:number[],troughs:number[],walls:number[],cover:number[],stride:number,bonus:number,log:string[]
}

const positions=Array.from({length:cells},(_,i)=>i)
export function unitsLeft(b:Battle,enemy=false){
 const reserves=enemy?(b.enemyUnits?.length??Math.ceil(b.reinforcements/squadSize)):b.waiting?unitGroups(b.waiting,b.waitingSources).length:Math.ceil(b.reserve/squadSize)
 return reserves+b.squads.filter(u=>u.enemy===enemy).length
}
export function woundedUnits(b:Battle){
 const deployed=survivorRoster(b).filter(u=>!u.enemy&&u.hp<unitMax(u)).length
 const waiting=unitGroups(b.waiting??[],b.waitingSources)
 return deployed+waiting.filter(({start,size,kind})=>{
   const xp=score(b.waitingXP?.slice(start,start+size))
   return unitHP(kind,b.waitingWounds?.slice(start,start+size)??[],xp)<healthCap(kind,xp)
 }).length
}
// Strategic manpower accounting is separate from tactical HP.
export function remaining(b:Battle,enemy=false){
 return b.squads.reduce((sum,u)=>u.enemy===enemy?sum+(u.crew??squadSize):sum,enemy?b.reinforcements:b.reserve)
}
export function result(b:Battle){
 return !remaining(b)?'Defeat':!remaining(b,true)?'Victory':b.autoResolved?'Repelled':null
}
function deploy(b:Battle,enemy:boolean,reinforcing=false){
 const pool=enemy?'reinforcements':'reserve'
 const order=[5,6,4,7,3,8,2,9].map(row=>row*columns+(enemy?columns-1:0))
 const spaces=[...order,...positions.filter(i=>!order.includes(i)).sort((a,c)=>enemy?c%columns-a%columns:a%columns-c%columns)]
 for(const pos of spaces){
   if(!b[pool]||b.squads.filter(u=>u.enemy===enemy).length>=8)break
   if(reinforcing&&pos%columns<columns-2&&b.squads.some(u=>u.enemy))break
   if(b.walls.includes(pos)||b.squads.some(u=>u.pos===pos))continue
   drawUnit(b,enemy,pos)
 }
}
function drawUnit(b:Battle,enemy:boolean,pos:number,size=squadSize){
   const pool=enemy?'reinforcements':'reserve'
   const queue=enemy?undefined:b.waiting
   const next=queue?.[0]
   const defender=enemy?b.enemyUnits?.shift():undefined
   let crew=Math.min(b[pool],defender?.crew??size)
   if(queue&&next){
     const boundary=queue.slice(0,crew).findIndex((k,i)=>k!==next||b.waitingSources?.[i]!==b.waitingSources?.[0])
     if(boundary>0)crew=boundary
     queue.splice(0,crew)
   }
   const index=b.squads.filter(u=>u.enemy===enemy).length
   const kind=defender?.role??next??rotation[index%rotation.length]
   const xp=enemy?undefined:b.waitingXP?.splice(0,crew)
   const honors=enemy?undefined:b.waitingHonors?.splice(0,crew).find(Boolean)
   const hp=defender?.hp??unitHP(kind,enemy?[]:b.waitingWounds?.splice(0,crew)??[],score(xp))
   const source=enemy?undefined:b.waitingSources?.splice(0,crew)[0]
   b.squads.push({...(defender?.automaton?{automaton:defender.automaton}:{}),source,hp,nickname:enemy?undefined:b.waitingNames?.[kind]?.shift()||undefined,...honors,xp,id:b.serial++,pos,enemy,crew,role:kind,ap:roles[kind].ap})
   b[pool]-=crew
   return b.squads.at(-1)!
}
export function survivorRoster(b:Battle){return b.squads.concat(b.withdrawn??[])}
export function fieldLimit(b:Battle){return 8-(b.withdrawn?.length??0)}
function deployedCount(b:Battle){return b.squads.filter(u=>!u.enemy&&!u.towerMax).length}
export function retreatCost(s:State){
 const b=s.battle!
 const count=b.deploying||b.practice?0:deployedCount(b)
 const gold=count*10,supplies=count*5
 const missing=[gold>s.realm.gold&&(gold-s.realm.gold)+' gold',supplies>s.stock.supplies&&(supplies-s.stock.supplies)+' supplies'].filter(Boolean)
 return {gold,supplies,shortfall:missing.length?'Short by '+missing.join(' and '):''}
}
export function withdrawUnit(b:Battle,id:number){
 const u=b.squads.find(v=>v.id===id)
 if(!u||u.enemy||b.defending||b.deploying||b.reinforcing||result(b)||(u.pos%columns!==0&&!u.perks?.includes('Rear Guard'))||deployedCount(b)<=1)return b
 return {...b,withdrawn:[...b.withdrawn??[],u],squads:b.squads.filter(v=>v!==u)}
}
export function reserveChoices(b:Battle){
 return unitGroups(b.waiting??[],b.waitingSources).map(({start,size,kind})=>{
   const honors=b.waitingHonors?.slice(start,start+size).find(Boolean)
   const xp=score(b.waitingXP?.slice(start,start+size))
   const hp=unitHP(kind,b.waitingWounds?.slice(start,start+size)??[],xp)
   return {start,size,kind,hp,xp,relief:xp>=75||honors?.perks?.includes('Relief Force'),name:(b.waitingSources?.[start]??0)<-1?'Watchtower':honors?.nickname||honors?.regiment&&regimentLabel(kind,honors.regiment)}
 })
}
function takeReserve(b:Battle,group:ReturnType<typeof reserveChoices>[number],pos:number){
 const {start,size,kind}=group
 // Keep the parallel campaign records together when changing deployment order.
 const names=b.waitingNames?.[kind]
 if(names){
   const index=unitGroups(b.waiting!.slice(0,start),b.waitingSources).filter(g=>g.kind===kind).length
   names.unshift(names.splice(index,1)[0]??'')
 }
 function promote<T>(queue?:T[]){if(queue)queue.unshift(...queue.splice(start,size))}
 promote(b.waiting);promote(b.waitingSources);promote(b.waitingXP);promote(b.waitingHonors);promote(b.waitingWounds)
 return drawUnit(b,false,pos,size)
}
export function swapReserve(b:Battle,id:number,index:number){
 const old=b.squads.find(u=>!u.enemy&&u.id===id),group=reserveChoices(b)[index]
 if(!b.deploying||!old||old.towerMax||!group)return b
 const n=structuredClone(b)
 n.squads=n.squads.filter(u=>u.id!==id)
 const incoming=takeReserve(n,group,old.pos)
 if(n.squads.some(u=>!u.enemy&&!u.towerMax&&!canPlace(n,u.pos,u)))return b
 incoming.ap=roles[group.kind].ap+(b.defending?0:1)
 const {regiment,nickname,specialty,perks,legend,secondLegend,additionalLegends,reviewedXP}=old
 n.waitingHonors??=Array(n.reserve).fill(null)
 n.waitingWounds??=Array(n.reserve).fill(0)
 n.waitingXP??=Array(n.reserve).fill(0)
 for(let i=0;i<(old.crew??squadSize);i++){
   n.waiting!.push(role(old))
   n.waitingXP.push(old.xp?.[i]??0)
   n.waitingSources?.push(old.source!)
   n.waitingHonors.push({regiment,nickname,specialty,perks,legend,secondLegend,additionalLegends,reviewedXP})
   n.waitingWounds.push(unitMax(old)-old.hp)
   n.reserve++
 }
 return n
}
export function arrivalTiles(b:Battle){
 const free=positions.filter(p=>!b.walls.includes(p)&&!b.squads.some(u=>u.pos===p))
 const rear=free.filter(p=>p%columns<2)
 return rear.length||deployedCount(b)?rear:free.sort((a,c)=>a%columns-c%columns).slice(0,1)
}
function offerReserves(b:Battle){
 b.reinforcing=!!b.reserve&&!result(b)&&deployedCount(b)<fieldLimit(b)&&arrivalTiles(b).length>0
}
export function reinforce(b:Battle,index:number,pos:number){
 const group=reserveChoices(b)[index]
 if(!b.reinforcing||!group||deployedCount(b)>=fieldLimit(b)||!arrivalTiles(b).includes(pos))return b
 const n=structuredClone(b)
 const unit=takeReserve(n,group,pos)
 unit.arrived=unit.attacked=!group.relief
 offerReserves(n)
 return n
}
export function skipReserves(b:Battle){
 return b.reinforcing&&deployedCount(b)?{...b,reinforcing:false}:b
}

export function beginBattle(s:State,target:string,company:number,terrainSeed?:number,automated=false){
 const a=s.realm.armies.find(u=>u.id===company),t=tileById(target,s),v=s.realm.villages[target]
 if(s.battle||s.incoming?.length||!t||!s.explored.includes(target)||!a||a.count<1||a.spent>=speed(s,a)||distance(tileById(a.tile,s)!,t)!==1)return s
 const contact=visibleForce(s,target)
 const city=!contact&&!!(t.rival&&t.name&&!s.realm.cities.includes(target))
 if(!contact&&!city&&v?.status!=='Neutral'&&v?.status!=='Occupied')return s
 const defense=contact?.kind==='Scout'?1:contact?.count??(city?garrison(s,target,a):v.defense)
 const fortified=city||(!contact&&v?.status==='Occupied')||!!(contact&&t.rival&&t.name&&!s.realm.cities.includes(target))
 const b:Battle={deploying:true,waitingHonors:a.honors?.slice(),waitingWounds:a.wounds?.slice(),waitingNames:structuredClone(a.squadNames),force:contact?.id,waitingXP:a.experience?.slice()??Array(a.count).fill(0),waiting:companyRoster(a).slice(),target,company,name:contact?forceLabel(contact):(city?t.name!:v.name),city,defense,serial:1,round:1,squads:[],reserve:a.count,reinforcements:defense,
   fortified,...battlefield(terrainSeed??(s.seed+Math.imul(s.battleNumber??0,0x9e3779b1)+t.q*17+t.r*31+s.turn),fortified),
   doctrines:s.research.completed.slice(),equipmentArmor:a.walker?2:a.heavy?1:0,researchAbilities:['combined-arms','ai'].filter(id=>hasTechnology(s,id)),usedResearchAbilities:[],stride:a.heavy&&!a.walker?2:3,bonus:strength(s,a,true)/a.count,log:['Your turn. Select a blue unit, then a highlighted square.']}
 mobilize(b,contact)
 if(commander(a)===2)b.stride=3
 const n=structuredClone(s)
 breakPact(n,contact?.owner??v?.patron??controller(s,target))
 n.battle=b
 n.battleNumber=(s.battleNumber??0)+1
 const attacker=n.realm.armies.find(u=>u.id===company)!
 if(!automated)takeCommand(n,attacker)
 attacker.spent++
 return n
}
function mobilize(b:Battle,contact?:Force){
 if(contact?.kind==='Automata')b.automata=true
 if(contact)b.enemyUnits=structuredClone(forceRoster(contact))
 deploy(b,false);deploy(b,true)
 b.initialEnemies=unitsLeft(b,true)
 if(contact?.kind==='Scout'){
   const scout=b.squads.find(u=>u.enemy)!
   scout.nickname='Scout'
 }
 for(const u of b.squads)if(u.enemy===!!b.defending)u.ap++
}
export function beginDefense(s:State){
 const attack=incomingAttack(s)
 if(!attack||s.battle||s.campaign.result)return s
 const {defenders,base,capital,force,fortified,pass,tile,name,emplacements}=attack
 const waiting:Role[]=[],waitingSources:number[]=[],waitingXP:number[]=[],waitingWounds:number[]=[],waitingHonors:(Honors|null)[]=[]
 const commands:NonNullable<Battle['commands']>={}
 for(const a of defenders){
   commands[a.id]={armor:a.walker?2:a.heavy?1:0,bonus:strength(s,a,true)/a.count*(pass?1.4:1),stride:a.heavy&&!a.walker&&commander(a)!==2?2:3}
   companyRoster(a).forEach((kind,i)=>{
     waiting.push(kind);waitingSources.push(a.id)
     waitingXP.push(a.experience?.[i]??0);waitingWounds.push(a.wounds?.[i]??0);waitingHonors.push(a.honors?.[i]??null)
   })
 }
 const ready=capital?reserve(s):0
 function guards(count:number,source:number){
   for(let i=0;i<count;i++){
     waiting.push('line');waitingSources.push(source)
     waitingXP.push(0);waitingWounds.push(0);waitingHonors.push(null)
   }
 }
 guards(ready,0)
 guards(base-ready,-1)
 if(!waiting.length&&!emplacements.length)return s
 const terrain=battlefield(s.seed+Math.imul(s.battleNumber??0,0x9e3779b1)+s.turn+force.id,fortified)
 // Player formation controls stay on the left, including the fortified deployment lanes.
 if(fortified)for(const key of ['cover','walls','troughs','hills'] as const)
   terrain[key]=terrain[key].map(i=>i+columns-1-2*(i%columns))
 const b:Battle={...terrain,defending:true,deploying:true,fortified,force:force.id,target:tile,company:defenders[0]?.id??0,
   name,city:false,serial:1,round:1,squads:[],commands,stride:3,bonus:1,
   waiting,waitingSources,waitingXP,waitingWounds,waitingHonors,reserve:waiting.length,
   defense:force.count,reinforcements:force.count,
   doctrines:s.research.completed.slice(),researchAbilities:['combined-arms','ai'].filter(id=>hasTechnology(s,id)),usedResearchAbilities:[],
   log:['Hold '+name+' against the '+force.kind+'.']}
 mobilize(b,force)
 b.towerIds=emplacements.map(({health,max,source,slot,pos})=>{
   const id=b.serial++
   // The high ground is real terrain. A ruined tower leaves a usable hill.
   b.walls=b.walls.filter(p=>p!==pos&&p!==pos+1)
   for(const key of ['cover','troughs'] as const)b[key]=b[key].filter(p=>p!==pos)
   if(!b.hills.includes(pos))b.hills.push(pos)
   b.squads.push({id,source,pos,enemy:false,role:'line',crew:squadSize,hp:health,towerMax:max,ap:roles.line.ap})
   return {id,source,slot}
 })
 b.initialUnits=unitsLeft(b)
 return {...s,battle:b,battleNumber:(s.battleNumber??0)+1}
}
export function fortifiedCell(b:Battle,pos:number){
 return (b.fortified??b.city)&&(b.defending?pos%columns<4:pos%columns>=columns-4)
}
// Movement follows open grid paths.
// A trough adds a whole AP (one stride) to the normal walking distance.
const canPassAllies=(u:Squad)=>u.perks?.includes('Pathfinder')||u.perks?.includes('Courier')
function paths(b:Battle,origin:number,limit:number,movement=true){
 const seen=new Map([[origin,0]]),previous=new Map<number,number>()
 const blocked=new Set(b.walls)
 const unit=b.squads.find(u=>u.pos===origin)
 const extra=movement&&unit&&!unit.perks?.includes('Pathfinder')?stride(b,unit):0
 const passAllies=movement&&unit&&canPassAllies(unit)
 if(movement)for(const u of b.squads)if(!passAllies||u.enemy!==unit?.enemy)blocked.add(u.pos)
 const freeTransit=passAllies&&!unit?.courierUsed?new Set(b.squads.filter(a=>a!==unit&&a.enemy===unit?.enemy).map(a=>a.pos)):undefined
 const discounted=new Set<number>()
 const pending=new Set([origin])
 while(pending.size){
   const p=[...pending].reduce((a,c)=>seen.get(a)!<=seen.get(c)!?a:c)
   pending.delete(p)
   for(const k of [p-1,p+1,p-columns,p+columns]){
     if(k<0||k>=cells||range(k,p)!==1||blocked.has(k))continue
     const free=freeTransit?.has(k)&&!discounted.has(p)
     const cost=seen.get(p)!+(free?0:1)+(b.troughs.includes(k)?extra:0)
     if(cost>limit||cost>=(seen.get(k)??Infinity))continue
     if(free||discounted.has(p))discounted.add(k);else discounted.delete(k)
     seen.set(k,cost);previous.set(k,p);pending.add(k)
   }
 }
 if(passAllies)for(const ally of b.squads){
   seen.delete(ally.pos) // Keep predecessor links for routes through allies.
 }
 seen.delete(origin)
 return {seen,previous}
}
export function reach(b:Battle,origin:number,limit:number,movement=true){
 return paths(b,origin,limit,movement).seen
}
export type Role='line'|'rider'|'battery'|'sapper'|'walker'|'guard'
export const roles={
 line:{power:4,name:'Laser musketeers',symbol:'M',min:1,max:4,ap:2,move:2,tip:'A volley ends your turn. Less damage at 4+ tiles.'},
 rider:{power:4,name:'Iron Couriers',symbol:'C',min:1,max:1,ap:3,move:2,tip:'Strike once, even after moving at full range. Gain 1 movement AP immediately after paying the strike cost. ×1.5 damage except against armored Sappers.'},
 sapper:{power:4,name:'Sappers',symbol:'S',min:1,max:3,ap:2,move:2,tip:'Armor absorbs 1 damage and cancels the cavalry bonus. Destroys walls in battle. Builds checkpoints on the world map.'},
 walker:{power:5,name:'Armored Walker',symbol:'W',min:1,max:3,ap:2,move:1,tip:'Armored chassis absorbs 2 damage. Slow stride. Attacking ends activation.'},
 guard:{power:4,name:'Clockwork Guard',symbol:'G',min:1,max:2,ap:2,move:3,tip:'Rapid short-range automaton. Attacking ends activation.'},
 battery:{power:6,name:'Arc artillery',symbol:'A',min:3,max:6,ap:2,move:1,tip:'Cannot attack inside its 5×5 square. Fires over ruins or destroys them directly. Strips one layer of cover after each hit. Needs 2 AP. −1 damage at 6+ tiles.'}
}
export function role(u:Squad){return u.role??'line'}
const callsigns=['Kestrel','Hearth','Falcon','Forge','Ember','Rook','Copper','Storm']
export const callsign=(id:number)=>callsigns[id-1]??('Reserve '+id)
export function squadName(u:Squad){
 if(u.towerMax)return 'Watchtower '+String.fromCharCode(65+u.pos%columns)+(1+Math.floor(u.pos/columns))
 if(u.automaton)return automata[u.automaton].name
 if(u.enemy)return u.nickname||roles[role(u)].name
 const number=u.regiment??u.id
 return isVeteran(u)?u.nickname||callsign(number):regimentLabel(role(u),number)
}
export function isVeteran(u:Squad){
 return xpOf(u)>=50
}
export const unitMax=(u:Squad)=>u.towerMax??(u.automaton?automatonHP(u.automaton):healthCap(role(u),xpOf(u)))
export function renameSquad(b:Battle,id:number,name:string):Battle{
 const nickname=name.trim().slice(0,22)
 if(!nickname||result(b)||!b.squads.some(u=>u.id===id&&!u.enemy&&isVeteran(u)))return b
 return {...b,squads:b.squads.map(u=>u.id===id?{...u,nickname:nickname||undefined}:u)}
}
export function doctrine(b:Battle,id:string){return b.doctrines?.includes(id)??false}
function ancientBonus(b:Battle,u:Squad){
 return Number(!u.enemy&&(role(u)==='walker'||role(u)==='guard')&&doctrine(b,'ancients'))
}
export function armorValue(b:Battle,u:Squad){
 const equipment=u.enemy?0:b.commands?.[u.source??0]?.armor??b.equipmentArmor??0
 const anchored=Number(!u.moved&&!!u.perks?.includes('Anchored'))
 return Math.min(3,anchored+2*Number(role(u)==='walker')+ancientBonus(b,u)+Number(role(u)==='sapper')+Number(u.specialty==='Sentinel')+equipment+Number(equipment>0&&doctrine(b,'armor-1')))
}
export function stride(b:Battle,u:Squad){return u.towerMax?0:Math.max(1,roles[role(u)].move+ancientBonus(b,u)+Number(!u.enemy&&(role(u)==='rider'&&doctrine(b,'cavalry-drill')||role(u)==='battery'&&doctrine(b,'artillery-deployment')))+Number(u.specialty==='Scout')-(u.enemy?0:3-(b.commands?.[u.source??0]?.stride??b.stride)))}
function shotPath(p:number,q:number){
 const tiles:number[]=[]
 const dx=q%columns-p%columns,dy=Math.floor(q/columns)-Math.floor(p/columns)
 const steps=Math.max(Math.abs(dx),Math.abs(dy))
 for(let i=1;i<steps;i++){
   const x=Math.round(p%columns+dx*i/steps),y=Math.round(Math.floor(p/columns)+dy*i/steps)
   tiles.push(y*columns+x)
 }
 return tiles
}
export function maxRange(b:Battle,u:Squad){
 const kind=role(u)
 const extended=kind!=='rider'&&(b.hills.includes(u.pos)||hasLegend(u,'Eagle Eye'))
 return roles[kind].max+Number(extended)
}
export function minimumRange(u:Squad){
 return u.perks?.includes('Close Support')?2:roles[role(u)].min
}
export function artilleryDeadZone(origin:number,pos:number,u?:Squad){
 const dx=Math.abs(origin%columns-pos%columns)
 const dy=Math.abs(Math.floor(origin/columns)-Math.floor(pos/columns))
 return Math.max(dx,dy)<(u?minimumRange(u):roles.battery.min)
}
export function canBreach(b:Battle,u:Squad){
 return !u.enemy&&!u.towerMax&&(role(u)==='sapper'||role(u)==='battery')&&
   !b.deploying&&!b.reinforcing&&!result(b)
}
export function inRange(b:Battle,u:Squad,pos:number){
 const kind=role(u),d=range(u.pos,pos)
 if(u.holding||u.attacked||u.ap<(kind==='battery'?2:kind==='rider'?0:1)||d<minimumRange(u)||d>maxRange(b,u))return false
 if(b.walls.includes(pos)&&!canBreach(b,u))return false
 return kind==='battery'?!artilleryDeadZone(u.pos,pos,u):!shotPath(u.pos,pos).some(tile=>b.walls.includes(tile))
}
export function canAct(b:Battle,u:Squad){
 if(u.holding)return false
 if(u.towerMax)return b.squads.some(v=>v.enemy&&inRange(b,u,v.pos))
 return movementAP(u)>0||(role(u)==='rider'&&!u.attacked&&b.squads.some(v=>v.enemy!==u.enemy&&inRange(b,u,v.pos)))
}
export function forecast(b:Battle,u:Squad,v:Squad){
 const kind=role(u),d=range(u.pos,v.pos)
 const base=Math.ceil((roles[kind].power+Number(!u.enemy&&(kind==='line'&&doctrine(b,'laser-1')||kind==='battery'&&doctrine(b,'artillery-ammunition'))))*(u.enemy?1:b.commands?.[u.source??0]?.bonus??b.bonus))
 const counter=Number(!u.enemy&&kind==='battery'&&role(v)==='battery'&&doctrine(b,'counter-battery'))*2
 const multiplier=kind==='rider'&&role(v)!=='sapper'?1.5:1
 const veteranII=xpOf(u)>=75
 const charge=Number(veteranII&&kind==='rider'&&u.ap===0)
 const drop=Number(kind!=='rider'&&d>=roles[kind].max&&!(veteranII&&d===roles[kind].max)&&!(!u.enemy&&kind==='line'&&doctrine(b,'laser-2')))
 const armor=armorValue(b,v)
 const veteran=Number(isVeteran(u))
 const standard=Number(!u.enemy&&b.squads.some(a=>hasLegend(a,'Standard Bearer')&&a.id!==u.id&&range(a.pos,u.pos)===1))
 const terrainCover=coverLevel(b,v.pos)
 const entrenched=!!(u.enemy&&!v.moved&&v.perks?.includes('Entrenched')&&!terrainCover)
 const ignoresCover=terrainCover===1&&hasLegend(u,'Sharpshooter')
 const cover=ignoresCover?0:entrenched?1:terrainCover
 const fort=Number(v.enemy!==!!b.defending&&fortifiedCell(b,v.pos))
 const condition=hasLegend(u,'Steady Nerves')?1:effectiveness(u.hp,unitMax(u))
 const crossfire=Number(hasLegend(u,'Crossfire')&&!!v.contributors?.some(id=>id!==u.id))
 const ambush=!u.firstAttackSpent&&u.perks?.includes('Ambusher')?2:0
 const hunter=v.hp*2<unitMax(v)&&u.perks?.includes('Hunter')?1:0
 const classBonus=!u.moved&&u.perks?.includes('Marksman')?'Marksman':
   (u.tilesMoved??0)>=4&&u.perks?.includes('Shock Cavalry')?'Shock Cavalry':
   u.perks?.includes('Swarm Tactics')&&b.squads.some(a=>a.enemy===u.enemy&&a.id!==u.id&&role(a)==='guard'&&range(a.pos,v.pos)===1)?'Swarm Tactics':undefined
 const power=Math.round(base*multiplier*condition)+veteran+standard+counter+charge+ambush+hunter+crossfire+Number(!!classBonus)
 // Use the sight line for both teams. A simulated move leaves the shooter's old tile empty.
 const screens=kind==='rider'?[]:shotPath(u.pos,v.pos).map(tile=>b.squads.find(a=>a.pos===tile&&a.hp>0&&a.id!==u.id))
 const guardian=screens.find(a=>a?.enemy===v.enemy&&a.perks?.includes('Guardian'))
 const screen=(guardian??screens.find(Boolean))?.pos
 const sharpshooter=screen!==undefined&&hasLegend(u,'Sharpshooter')
 const screenLoss=screen!==undefined&&!sharpshooter?power-Math.round(power*(guardian ? 0.6 : 0.75)):0
 const uncapped=Math.max(1,power-screenLoss-drop-cover-fort-armor)
 const rawLoss=Math.min(v.hp,u.chainReady?Math.ceil(uncapped/2):uncapped)
 const blocked=!v.shieldUsed&&hasLegend(v,'Juggernaut')
 const lastStand=!blocked&&rawLoss>=v.hp&&!v.standUsed&&hasLegend(v,'Last Stand')
 const loss=blocked?0:lastStand?v.hp-1:rawLoss
 const stripsCover=(kind==='battery'||hasLegend(u,'Breach'))&&terrainCover>0
 const coverChange=stripsCover?(terrainCover===2?'Full → half cover':'Half cover removed'):''
 const screenText=sharpshooter?'Sharpshooter · screen ignored':guardian?'Guardian · −40% power':'Unit in line · −25% power'
 const detail=[crossfire&&'+1 Crossfire',classBonus&&'+1 '+classBonus,u.chainReady&&'Chain Charge · half damage',ambush&&'+2 Ambusher',hunter&&'+1 Hunter',charge&&'+1 Veteran II',blocked&&'Juggernaut · hit blocked',ignoresCover&&'Sharpshooter · half cover ignored',entrenched&&'Entrenched',lastStand&&'Last Stand · survives at 1 HP',d+(d===1?' tile':' tiles'),kind==='battery'&&'Arc',base+' base',screen!==undefined&&screenText,counter&&'+2 counter-battery',multiplier>1&&'×1.5 cavalry',condition<1&&Math.round(condition*100)+'% strength',drop&&'−1 distance',maxRange(b,u)>roles[kind].max&&(hasLegend(u,'Eagle Eye')?'+1 range (Eagle Eye)':'+1 range (hill)'),veteran&&'+1 veteran',standard&&'+1 standard',armor&&'−'+armor+' armor',cover===2?'−2 full cover':cover&&'−1 half cover',fort&&'−1 city defense',coverChange].filter(Boolean).join(' · ')
 return {crossfire,classBonus,uncapped,charge,ambush,hunter,ignoresCover,terrainCover,entrenched,screenText,blocked,loss,screen,screenLoss,sharpshooter,counter,lastStand,stripsCover,coverChange,detail,condition,veteran,standard,base,multiplier,power,drop,cover,fort,armor}
}
export function damage(b:Battle,u:Squad,v:Squad){return forecast(b,u,v).loss}
export type Beat={before:Battle,actor:number,path:number[],loss:number,blocked?:boolean,lastStand?:boolean,wall?:boolean}
export const isAttackBeat=(beat:Beat)=>!!(beat.wall||beat.loss||beat.lastStand||beat.blocked)
export function route(b:Battle,from:number,to:number){
 const {previous}=paths(b,from,Infinity)
 if(!previous.has(to)||b.squads.some(u=>u.pos===to))return []
 const path=[to]
 while(path[0]!==from)path.unshift(previous.get(path[0])!)
 return path
}
function spendAttack(u:Squad,kill:boolean,overwatch=false){
 u.ap=role(u)==='rider'?Math.max(0,u.ap-1)+1:0
 if(!u.firstAttackSpent&&u.perks?.includes('Skirmisher'))u.ap++
 if(kill&&hasLegend(u,'Unstoppable'))u.ap+=2
 if(!overwatch&&!u.moved&&hasLegend(u,'Quickstep'))u.ap++
 u.firstAttackSpent=true
 u.chainReady=kill&&!u.chainUsed&&hasLegend(u,'Chain Charge')
 if(u.chainReady)u.chainUsed=true
 u.attacked=!u.chainReady
}
function attackWall(b:Battle,u:Squad,pos:number,beats?:Beat[]){
 beats?.push({before:structuredClone(b),actor:u.id,path:[u.pos,pos],loss:0,wall:true})
 spendAttack(u,false)
 if(doctrine(b,'siegecraft'))u.ap++
 b.walls=b.walls.filter(p=>p!==pos)
 b.log=[squadName(u)+' breached the wall at '+String.fromCharCode(65+pos%columns)+(1+Math.floor(pos/columns))+'.',...b.log].slice(0,8)
}
function strike(b:Battle,u:Squad,v:Squad,beats?:Beat[],mode:'normal'|'overwatch'|'splash'='normal'){
 const hit=forecast(b,u,v)
 const {screenLoss,lastStand,coverChange,power,drop,armor,fort,cover,blocked,terrainCover}=hit
 const loss=mode==='splash'?Math.min(2,v.hp):mode==='overwatch'?Math.min(v.hp,Math.ceil(hit.uncapped/2)):hit.loss
 const stripsCover=mode==='normal'&&hit.stripsCover
 beats?.push({before:structuredClone(b),actor:u.id,path:[u.pos,v.pos],loss,lastStand,blocked})
 if(mode!=='splash')spendAttack(u,loss===v.hp,mode==='overwatch')
 if(blocked)v.shieldUsed=true
 if(u.enemy&&!blocked&&!lastStand){
   const withoutArmor=Math.min(v.hp,Math.max(1,power-screenLoss-drop-cover-fort))
   const mitigated=Math.min(6-(v.gains?.Mitigation??0),withoutArmor-loss)
   for(let i=0;i<mitigated;i++)earn(v,'Mitigation')
 }
 if(!u.enemy&&loss){
   earn(u,'Hit')
   if(loss===v.hp){
     if(!u.gains?.Elimination&&hasLegend(u,'Rally')){
       for(const ally of b.squads)if(!ally.enemy&&!ally.towerMax&&range(ally.pos,u.pos)===1)ally.commandMove=true
     }
     earn(u,'Elimination')
     for(const ally of b.squads)if(!ally.enemy&&ally!==u&&v.contributors?.includes(ally.id))earn(ally,'Assist')
     if(unitsLeft(b,true)===1&&!b.force)b.captor=u.id
   }else if(!v.contributors?.includes(u.id))(v.contributors??=[]).push(u.id)
 }else if(u.enemy&&terrainCover&&!blocked&&!lastStand){
   // Credit each layer only when it changed HP loss, respecting overkill and the damage floor.
   const at=(level:number)=>Math.min(v.hp,Math.max(1,power-screenLoss-drop-armor-fort-level))
   for(let i=0;i<cover;i++){
     const builder=b.squads.find(a=>a.id===b.builders?.[v.pos]?.[i]&&!a.enemy)
     if(builder&&at(i)>at(i+1))earn(builder,'Protection')
   }
 }
 // Resolve protection and builder XP before stripping the outer layer.
 if(stripsCover){
   if(terrainCover===2)b.fullCover=b.fullCover?.filter(p=>p!==v.pos)
   else b.cover=b.cover.filter(p=>p!==v.pos)
   const layers=b.builders?.[v.pos]
   if(layers)layers.splice(terrainCover-1)
 }
 if(lastStand)v.standUsed=true
 const recover=loss>0&&v.hp>loss&&(v.hp-loss)*2<unitMax(v)&&!v.recovered&&v.perks?.includes('Resilient')
 if(recover)v.recovered=true
 const after=v.hp-loss+(recover?2:0)
 if(!v.enemy&&loss){
   const entries=b.received??=[]
   const hit=entries.find(r=>r.id===v.id)
   if(hit)hit.after=after
   else{
     const name=v.towerMax?squadName(v):(v.source??0)<-1?'Watchtower '+v.id:v.source===-1?'Militia '+v.id:v.source===0?'Reserve '+v.id:squadName(v)
     entries.push({id:v.id,name,source:v.source,before:v.hp,after})
   }
 }
 v.hp=after
 b.log=[squadName(u)+' hit '+squadName(v)+' for '+loss+(lastStand?' · Last Stand!':v.hp?'.':' · unit lost.')+(stripsCover?' '+coverChange+'.':'')+(recover?' Resilient +2 HP.':'')+(blocked?' Juggernaut.':''),...b.log].slice(0,8)
 if(!v.hp)b.squads=b.squads.filter(x=>x.id!==v.id)
}
export const movementAP=(u:Squad)=>u.towerMax?0:u.ap+Number(!!u.commandMove)
export const apAfterMove=(u:Squad,cost:number)=>u.ap-Math.max(0,cost-Number(!!u.commandMove))
export function commandTargets(b:Battle,leader:Squad){
 if(b.reinforcing||b.deploying||result(b)||leader.arrived||leader.commandUsed||leader.holding||!hasLegend(leader,'Field Commander'))return []
 return b.squads.filter(u=>!u.enemy&&!u.towerMax&&!u.holding&&!u.commandMove&&range(leader.pos,u.pos)===1)
}
export function grantMove(b:Battle,id:number,target:number):Battle{
 const leader=b.squads.find(u=>u.id===id)
 if(!leader||!commandTargets(b,leader).some(u=>u.id===target))return b
 return {...b,squads:b.squads.map(u=>u.id===id?{...u,commandUsed:true,commandRound:b.round}:u.id===target?{...u,commandMove:true}:u)}
}
export function overclock(b:Battle,id:number):Battle{
 const u=b.squads.find(x=>x.id===id)
 if(!u||u.enemy||u.hp<=2||u.attacked||u.overclockUsed||u.holding||b.deploying||b.reinforcing||result(b)||!hasLegend(u,'Overclock'))return b
 const next=structuredClone(b),guard=next.squads.find(x=>x.id===id)!
 guard.overclockUsed=true
 guard.ap+=2
 guard.hp-=2
 const entries=next.received??=[],hit=entries.find(r=>r.id===id)
 if(hit)hit.after=guard.hp
 else entries.push({id,name:squadName(u),source:u.source,before:u.hp,after:guard.hp})
 return next
}
export function claimPathfinder(b:Battle,id:number):Battle{
 const u=b.squads.find(a=>a.id===id)
 if(!u||u.enemy||u.holding||b.deploying||b.reinforcing||result(b)||!u.perks?.includes('Pathfinder')||u.pathfinderUsed||u.commandMove)return b
 return {...b,squads:b.squads.map(a=>a===u?{...u,pathfinderUsed:true,commandMove:true}:a)}
}
export function moveCosts(b:Battle,u:Squad){
 if(u.holding||u.towerMax)return new Map<number,number>()
 const step=stride(b,u)
 const costs=reach(b,u.pos,step*movementAP(u))
 for(const [pos,d] of costs)costs.set(pos,Math.ceil(d/step))
 return costs
}
function walk(b:Battle,u:Squad,p:number,beats?:Beat[],cost=1){
 const path=route(b,u.pos,p)
 if(canPassAllies(u)&&path.slice(1).some(pos=>b.squads.some(a=>a.pos===pos)))u.courierUsed=true
 u.moved=true
 u.tilesMoved=(u.tilesMoved??0)+path.length-1
 // Interrupt movement at the first tile inside an armed unit's firing arc.
 const watchers=u.enemy?b.squads.filter(a=>!a.enemy&&a.holding&&!a.attacked&&hasLegend(a,'Overwatch')):[]
 let start=0
 for(let i=1;i<path.length&&watchers.length;i++){
   for(const watcher of watchers){
     const ready={...watcher,holding:false,ap:1}
     if(watcher.attacked||inRange(b,ready,path[i-1])||!inRange(b,ready,path[i]))continue
     if(i>start)beats?.push({before:structuredClone(b),actor:u.id,path:path.slice(start,i+1),loss:0})
     u.pos=path[i];start=i
     strike(b,watcher,u,beats,'overwatch')
     if(!u.hp)return
   }
 }
 if(start<path.length-1)beats?.push({before:structuredClone(b),actor:u.id,path:path.slice(start),loss:0})
 u.pos=p
 u.ap=apAfterMove(u,cost)
 delete u.commandMove
}
export function barrageTargets(b:Battle,u:Squad,pos:number){
 if(u.barrageUsed||!hasLegend(u,'Thunderous Barrage'))return []
 return b.squads.filter(v=>v.enemy&&range(v.pos,pos)===1)
}
function fire(b:Battle,u:Squad,v:Squad,adjacent:Squad[],beats?:Beat[]){
 strike(b,u,v,beats)
 if(adjacent.length)u.barrageUsed=true
 for(const other of adjacent)strike(b,u,other,beats,'splash')
}
export function act(b:Battle,id:number,pos:number,beats?:Beat[],barrage=false){
 if(b.reinforcing||b.deploying)return b
 const n=structuredClone(b),u=n.squads.find(x=>x.id===id)
 if(!u||u.enemy||!canAct(b,u)||result(b))return b
 const v=n.squads.find(x=>x.pos===pos)
 if(n.walls.includes(pos)){
   if(v||barrage||!inRange(n,u,pos))return b
   attackWall(n,u,pos,beats)
 }else if(v?.enemy&&inRange(n,u,pos)){
   const adjacent=barrage?barrageTargets(n,u,pos):[]
   if(barrage&&!adjacent.length)return b
   fire(n,u,v,adjacent,beats)
 }
 else {
   const cost=moveCosts(n,u).get(pos)
   if(v||!cost)return b
   walk(n,u,pos,beats,cost)
 }
 return n
}
export function coverLevel(b:Battle,pos:number){
 return b.fullCover?.includes(pos)?2:b.cover.includes(pos)?1:0
}
export function canBuild(b:Battle,u:Squad,pos:number){
 return !b.reinforcing&&!b.deploying&&!u.enemy&&role(u)==='sapper'&&!u.built&&!u.attacked&&!u.holding&&u.ap>=1&&
   Number.isInteger(pos)&&pos>=0&&pos<cells&&range(u.pos,pos)<=1&&coverLevel(b,pos)<2&&
   !b.walls.includes(pos)&&!b.troughs.includes(pos)&&!b.hills.includes(pos)&&
   !b.squads.some(v=>v.enemy&&v.pos===pos)&&!result(b)
}
export function buildsFullCover(b:Battle,u:Squad){
 return doctrine(b,'fortifications')||hasLegend(u,'Fortress Engineer')
}
export function buildCover(b:Battle,id:number,pos:number):Battle{
 const u=b.squads.find(v=>v.id===id)
 if(!u||!canBuild(b,u,pos))return b
 const n=structuredClone(b),builder=n.squads.find(v=>v.id===id)!
 const upgrade=b.cover.includes(pos)
 const trained=buildsFullCover(b,builder)
 if(upgrade||trained)(n.fullCover??=[]).push(pos)
 if(!upgrade)n.cover.push(pos)
 const layers=(n.builders??={})[pos]??=[]
 const level=upgrade?1:0
 if(layers[level]===undefined){
   layers[level]=id
   if(trained&&!upgrade)layers[1]=id
   earn(builder,upgrade?'Upgrade':'Construction')
 }
 builder.ap--
 if(!upgrade&&!builder.architectUsed&&hasLegend(builder,'Field Architect')){
   builder.architectUsed=true
   for(const p of [pos-columns,pos+columns]){
     if(p<0||p>=cells||coverLevel(n,p)||n.hills.includes(p)||n.troughs.includes(p)||n.walls.includes(p)||n.squads.some(x=>x.enemy&&x.pos===p))continue
     n.cover.push(p)
     n.builders![p]=[id]
   }
 }
 builder.attacked=!builder.perks?.includes('Rapid Construction')
 builder.built=true
 n.log=[squadName(u)+(upgrade?' upgraded sandbags to full cover.':trained?' built full cover.':' built half cover.'),...n.log].slice(0,8)
 return n
}
export function toggleHold(b:Battle,id:number):Battle{
 const squad=b.squads.find(u=>u.id===id)
 if(b.reinforcing||b.deploying||result(b)||!squad||squad.enemy||(!squad.holding&&!canAct(b,squad)))return b
 return {...b,squads:b.squads.map(u=>u===squad?{...u,holding:!u.holding}:u)}
}
// The same movement, targeting and strike logic commands both sides in an
// automated battle. Keep the actual side so armor, doctrine and XP still apply.
function playSide(n:Battle,enemy:boolean,beats?:Beat[]){
 const firstArrival=n.serial
 if(enemy)deploy(n,true,true)
 for(const u of n.squads.filter(x=>x.enemy===enemy)){
   if(u.id>=firstArrival)u.attacked=true
   if(!canAct(n,u))continue
   const opponents=n.squads.filter(x=>x.enemy!==enemy)
   if(!opponents.length)break
   const options=moveCosts(n,u)
   options.set(u.pos,0)
   const battery=role(u)==='battery'
   let best= -Infinity,move=u.pos,target:Squad|undefined
   for(const [pos,cost] of options){
     // Keep the usual one-stride approach, paying the surcharge for a trough.
     if(cost>(enemy===!!n.defending&&n.round===1?2:1)&&role(u)!=='rider'&&!n.troughs.includes(pos))continue
     const probe={...u,pos,ap:apAfterMove(u,cost),moved:u.moved||cost>0,tilesMoved:(u.tilesMoved??0)+range(u.pos,pos)}
     for(const v of opponents){
       const hit=inRange(n,probe,v.pos)
       if(!hit&&cost>1&&!n.troughs.includes(pos))continue
       const dist=range(pos,v.pos)
       const retreatBonus=hit&&role(u)==='rider'?40:0
       const loss=hit?damage(n,probe,v):0
       const finish=!enemy&&hit&&loss===v.hp?60:0
       const score=retreatBonus+finish+(hit?100+loss*10:0)+(coverLevel(n,pos)*(hit?2:0.4))
         -(battery?Math.abs(roles.battery.max-1-dist):hit?-dist:dist)+(pos===u.pos?0.25:0)
       if(score>best){best=score;move=pos;target=hit?v:undefined}
     }
   }
   // Only spend a shot on terrain when it opens an otherwise blocked shot.
   if(!target&&canBreach(n,u)){
     const wall=n.walls.find(p=>{
       if(!inRange(n,u,p))return false
       const open={...n,walls:n.walls.filter(w=>w!==p)}
       return n.squads.some(ally=>!ally.enemy&&opponents.some(v=>
         !inRange(n,ally,v.pos)&&inRange(open,ally,v.pos)))
     })
     if(wall!==undefined){attackWall(n,u,wall,beats);continue}
   }
   // Don't sprint the company into an opening volley. Hold the formation
   // for two rounds if this unit cannot fire yet, then close the distance.
   if(!enemy&&!target&&n.round<=2){
     if(hasLegend(u,'Overwatch')&&!u.attacked)u.holding=true
     continue
   }
   // When a wall blocks the approach, follow the shortest route to a valid attack tile.
   if(!target&&!u.towerMax){
     const {seen,previous}=paths(n,u.pos,Infinity)
     let goal:number|undefined
     for(const [p,d] of seen){
       if(goal!==undefined&&d>=seen.get(goal)!)continue
       if(opponents.some(v=>inRange(n,{...u,pos:p},v.pos)))goal=p
     }
     if(goal!==undefined){
       while(!options.has(goal))goal=previous.get(goal)!
       move=goal
     }
   }
   if(move!==u.pos)walk(n,u,move,beats,options.get(move))
   if(!u.hp)continue
   if(!target&&hasLegend(u,'Overwatch')&&!u.attacked&&u.ap)u.holding=true
   if(target){
     fire(n,u,target,barrageTargets(n,u,target.pos),beats)
     if(role(u)==='rider'&&u.ap){
       const safe=(p:number)=>Math.min(...opponents.map(v=>range(p,v.pos)))+coverLevel(n,p)
       const back=[...reach(n,u.pos,stride(n,u)).keys()].sort((a,c)=>safe(c)-safe(a))[0]
       if(back!==undefined)walk(n,u,back,beats)
     }
   }
 }
}
export function nextRound(b:Battle,beats?:Beat[]){
 if(b.reinforcing||b.deploying||result(b))return b
 const n=structuredClone(b),before=unitsLeft(n)
 playSide(n,true,beats)
 offerReserves(n)
 n.round++
 for(const u of n.squads){
   u.ap=roles[role(u)].ap
   u.attacked=false
   if(u.commandUsed&&n.round>=(u.commandRound??1)+2)delete u.commandUsed
   delete u.tilesMoved;delete u.chainReady;delete u.moved;delete u.courierUsed;delete u.arrived;delete u.commandMove;delete u.holding;delete u.built
   if(u.hp*2<unitMax(u)&&hasLegend(u,'Second Wind'))u.commandMove=true
 }
 n.log=[(b.defending?'Attackers':'Defenders')+' acted · '+unitLabel(before-unitsLeft(n))+' lost.',...n.log].slice(0,8)
 return n
}
export const hpLost=(b:Battle)=>b.received?.reduce((sum,r)=>sum+r.before-r.after,0)??0
export function damageSummary(b:Battle){
 return (b.received??[]).map(r=>r.name+' '+r.before+'→'+r.after+' HP').join(', ')
}
export function simulateBattle(current:Battle){
 let b=startCombat(structuredClone(current))
 // A mid-round handoff keeps the damage ledger from manual play.
 b.received??=[]
 b.deploying=false
 // No damage or arrivals for a dozen rounds means neither side can
 // reach a target. Break contact without fabricating casualties.
 let idle=0
 const hp=()=>b.squads.reduce((sum,u)=>sum+u.hp,0)
 while(!result(b)&&idle<12){
   const before=hp(),serial=b.serial,wallCount=b.walls.length
   while(b.reinforcing){
     const tile=arrivalTiles(b).sort((a,c)=>Math.abs(Math.floor(a/columns)-Math.floor(columns/2))-Math.abs(Math.floor(c/columns)-Math.floor(columns/2)))[0]
     const next=reinforce(b,0,tile)
     if(next===b)break
     b=next
   }
   playSide(b,false)
   if(result(b))break
   b=nextRound(b)
   idle=b.serial===serial&&hp()===before&&wallCount===b.walls.length?idle+1:0
 }
 b.autoResolved=true
 b.reinforcing=false
 b.log=[result(b)+' · '+hpLost(b)+' HP taken',...b.log].slice(0,8)
 return b
}
// A field force can stand on a village without being its garrison.
export function capturedSettlement(s:State){
 const b=s.battle
 if(!b||b.force||b.defending||b.practice||result(b)!=='Victory')return
 if(b.city)return 'city'
 const status=s.realm.villages[b.target]?.status
 if(status==='Occupied')return 'liberation'
 if(status==='Neutral')return 'village'
}
export function resolveBattle(s:State,action?:'Retreat',decisions:Decisions={},deferPromotions=false){
 const b=s.battle
 if(!b)return s
 const outcome=result(b)
 if(!outcome&&(b.defending||action!=='Retreat'))return s
 const capture=capturedSettlement(s)
 const damage=b.received?' · '+hpLost(b)+' HP taken':''
 const breakdown=damage+(b.received?.length?' · '+damageSummary(b):'')
 const n=structuredClone(s),a=n.realm.armies.find(u=>u.id===b.company)
 if(!b.defending&&!a)return s
 if(!outcome&&!b.deploying&&!b.practice){
   const cost=retreatCost(s)
   if(cost.shortfall||!a||!deployedCount(b))return s
   n.realm.gold-=cost.gold
   n.stock.supplies-=cost.supplies
 }
 const waiting=b.waiting??(a?companyRoster(a).slice(a.count-b.reserve):[])
 const survivors=graduate(b,!!capture,decisions,deferPromotions)
 if(!survivors)return s
 const roster=survivorRoster(b)
 const members=survivors.flatMap(u=>{
   const original=roster.find(x=>x.id===u.id)!
   const honors:Honors|null=u.regiment||u.nickname||u.specialty||u.reviewedXP!==undefined?{regiment:u.regiment,nickname:u.nickname,specialty:u.specialty,perks:u.perks,legend:u.legend,secondLegend:u.secondLegend,additionalLegends:u.additionalLegends,reviewedXP:u.reviewedXP}:null
   return Array.from({length:u.crew??squadSize},()=>({source:u.source,kind:role(u),wound:unitMax(original)-u.hp,xp:xpOf(u),honors}))
 })
 members.push(...waiting.map((kind,i)=>({source:b.waitingSources?.[i],kind,wound:b.waitingWounds?.[i]??0,xp:b.waitingXP?.[i]??0,honors:b.waitingHonors?.[i]??null})))
 members.sort((x,y)=>x.kind.localeCompare(y.kind))
 function restore(army:Army,roster:typeof members){
   army.roster=roster.map(x=>x.kind)
   army.count=roster.length
   army.wounds=roster.map(x=>x.wound)
   army.experience=roster.map(x=>x.xp)
   army.honors=roster.map(x=>x.honors)
   delete army.squadNames
   numberRecruits(n,army)
   if(!army.count)n.realm.armies=n.realm.armies.filter(u=>u.id!==army.id)
 }
 let salvage=''
 if(b.force){
   const f=battleForce(n)
   if(f){
     f.count=remaining(b,true)
     f.units=b.squads.filter(u=>u.enemy).map(u=>({...(u.automaton?{automaton:u.automaton}:{}),role:role(u),hp:u.hp,crew:u.crew??squadSize})).concat(b.enemyUnits??[])
   }
   if(b.defending){
     const attack=incomingAttack(n)
     if(!f||attack?.force.id!==f.id)return s
     for(const army of n.realm.armies.filter(x=>x.tile===b.target)){
       const before=structuredClone(army)
       restore(army,members.filter(x=>x.source===army.id))
       n.troops-=before.count-army.count
       recordVeterans(n,before,army,b.target)
     }
     if(b.towerIds){
       for(const {id,source,slot} of b.towerIds){
         const tower=attack.towers.find(t=>t.source===source)
         if(!tower)continue
         const hp=tower.lot.towerHP??=tower.hp.slice()
         hp[slot]=b.squads.find(u=>u.id===id)?.hp??0
         delete tower.lot.recovery
       }
     }else for(const {lot,ready,source} of attack.towers){
       // Finish a saved battle begun before towers had individual HP.
       const remaining=members.filter(m=>m.source===source).length/squadSize
       if(remaining<ready)lot.recovery=(lot.recovery??0)+(ready-remaining)*guardTurns
     }
     if(b.target===CAPITAL)n.troops-=reserve(s)-members.filter(x=>x.source===0).length
     const news=[b.name+' · '+outcome+' · '+unitLabel((b.initialUnits??unitsLeft(b))-unitsLeft(b))+' lost'+breakdown]
     if(outcome==='Victory'){
       const recovery=defeatForce(n,f)
       if(recovery)news.push(recovery)
     }
     else if(outcome==='Defeat')breach(n,f,b.target,news)
     remember(n,{title:'Defense of '+b.name,tile:b.target,rival:f.owner,detail:news.join(' ')})
     delete n.battle
     finishDefense(n,news)
     return deferPromotions?n:safeDefenses(n)
   }
   if(outcome==='Victory'&&f&&a){
     if(f.camp){
       const bounty=campBounty(f)
       if(n.campaign.raid?.origin===f.tile)delete n.campaign.raid
       n.realm.gold+=bounty
       recordMilestones(n)
       salvage=' · Camp cleared · +'+bounty+' gold'+(f.kind==='Automata'?recoverBlueprint(n,'camp'):'')
     }else{
       salvage=patrolReward(n,f)
       const recovery=defeatForce(n,f)
       if(recovery){
         salvage+=' · '+recovery
         n.campaign.reports=['T'+n.turn+' · '+recovery,...n.campaign.reports].slice(0,24)
       }
     }
     if(f.patrol||f.camp){
       const summary=survivors.map(u=>role(u)+' '+u.hp+' HP · '+xpOf(u)+' XP').join(', ')
       n.campaign.reports=['T'+s.turn+' · Company '+a.id+' secured '+f.goal+salvage+' · '+summary,...n.campaign.reports].slice(0,24)
     }
   }
 }
 if(!a)return s
 const lost=unitLabel(companyUnits(a).length-unitsLeft(b)-(b.withdrawn?.length??0))
 const before=structuredClone(a)
 restore(a,members)
 if(!outcome&&!b.deploying&&!b.practice)a.spent=speed(n,a)
 n.troops-=before.count-a.count
 if(capture){
   if(capture==='city'){
     salvage=' · '+conquerCapital(n,b.target)
   }else if(capture==='liberation'){
     liberate(n,b.target,'Company '+a.id+' drove out the garrison. Residents returned to work.')
   }else{
     salvage=' · Claimed · '+settleVillage(n,b.target)
   }
   a.tile=b.target
 }
 discover(n)
 n.log=[b.name+' · '+(outcome||'Retreat')+' · '+lost+' lost'+damage+salvage,...n.log].slice(0,30)
 if(!b.practice){
   recordVeterans(n,before,a,b.target)
   const rival=s.campaign.forces.find(f=>f.id===b.force)?.owner||s.realm.villages[b.target]?.patron||(b.city?b.target:undefined)
   const names=survivors.filter(isVeteran).map(u=>u.nickname).filter(Boolean)
   remember(n,{title:b.name+' · '+(outcome||'Retreat'),tile:b.target,company:b.company,rival,
     detail:'Company '+b.company+' · '+lost+' lost'+breakdown+(names.length?' · Returned with '+names.join(', '):'')+salvage})
 }
 delete n.battle
 return n
}

export function exercise(s:State,ironbridge=false,terrainSeed=s.seed,demo=false){
 const target=Object.keys(s.realm.villages)[0],v=tileById(target,s)!
 const home=tileById(CAPITAL,s)!
 const hex=world(s).find(t=>distance(t,v)===1&&distance(t,home)===2)!
 const n=structuredClone(s)
 n.realm.armies=[];n.realm.serial=1
 if(demo){
   n.troops=30
   n.realm.villages[target].defense=ironbridge?40:35
 }
 n.realm.armies.push({id:n.realm.serial++,tile:hex.id,count:demo?30:20,spent:0,leader:false,heavy:false})
 discover(n)
 if(ironbridge){
   const village=n.realm.villages[target]
   village.name="Ironbridge"
   if(!demo)village.defense=20
 }
 const scenario=beginBattle(n,target,1,terrainSeed)
 const b=scenario.battle!
 // Standalone drills teach base movement without campaign initiative.
 for(const u of b.squads)u.ap=roles[role(u)].ap
 if(demo)b.practice=true
 if(!ironbridge)return scenario
 Object.assign(b,battlefield(terrainSeed,false,true))
 const starts=demo?[35,57,12,44,78,89,63,41,86,54,20,31,75,97]:[35,57,12,44,63,41,86,54]
 b.squads.forEach((u,i)=>{u.pos=starts[i]+columns})
 return scenario
}

/** A non-saving drill for the existing Automata faction's complete unit roster. */
export function automataExercise(s:State,terrainSeed=s.seed){
 const n=exercise(s,false,terrainSeed,true),b=n.battle!
 b.automata=true;b.name='Automata';b.defense=automatonKinds.length*squadSize
 b.squads=b.squads.filter(u=>!u.enemy)
 b.enemyUnits=automatonKinds.map(automaton=>({automaton,role:automata[automaton].role,hp:automatonHP(automaton),crew:squadSize}))
 b.reinforcements=b.defense
 deploy(b,true)
 b.initialEnemies=unitsLeft(b,true)
 return n
}

export const researchAbilities={
 'combined-arms':{name:'Coordinated advance',description:'Restore 1 AP to units adjacent to a different friendly type. Once per battle.'},
 ai:{name:'AI command override',description:'Restore the selected unit to full AP without refreshing attacks. Once per battle.'},
} as const
export function researchAbilityReason(b:Battle,id:keyof typeof researchAbilities,unitId?:number){
 if(b.reinforcing||b.deploying||result(b)||!b.researchAbilities?.includes(id)||b.usedResearchAbilities?.includes(id))return 'Unavailable'
 const units=b.squads.filter(u=>!u.enemy)
 const u=units.find(u=>u.id===unitId)
 if(id==='combined-arms')return units.some(u=>!u.holding&&u.ap<roles[role(u)].ap&&units.some(v=>v.id!==u.id&&role(v)!==role(u)&&range(u.pos,v.pos)===1))?'':'Requires adjacent different unit types with spent AP'
 if(!u||u.holding)return 'Select an active friendly unit'
 return u.ap>=roles[role(u)].ap?'Unit already has full AP':''
}
export function researchAbility(b:Battle,id:keyof typeof researchAbilities,unitId?:number):Battle{
 if(researchAbilityReason(b,id,unitId))return b
 const n=structuredClone(b);(n.usedResearchAbilities??=[]).push(id)
 const u=n.squads.find(u=>u.id===unitId)
 if(id==='ai')u!.ap=roles[role(u!)].ap
 else for(const unit of n.squads)if(!unit.enemy&&!unit.holding&&n.squads.some(v=>!v.enemy&&v.id!==unit.id&&role(v)!==role(unit)&&range(unit.pos,v.pos)===1))unit.ap=Math.max(unit.ap,Math.min(roles[role(unit)].ap,unit.ap+1))
 n.log=[researchAbilities[id].name+' used.',...n.log].slice(0,8);return n
}

export const practiceBudget=200
export const squadCosts:Record<Role,number>={line:25,rider:30,battery:30,sapper:30,walker:55,guard:35}
export function resourcesLeft(order:Role[]){
 return order.reduce((left,k)=>left-squadCosts[k],practiceBudget)
}

export function practiceMap(b:Battle,layout:OpenLayout,seed:number):Battle{
 if(!b.practice||!b.deploying||b.layout==='Bridge crossing')return b
 const terrain=battlefield(seed,false,false,layout)
 // A custom deployment in column C may now be on a ruin. Column B stays clear.
 const occupied=new Set(b.squads.map(u=>u.pos))
 const squads=b.squads.map(u=>{
   if(!terrain.walls.includes(u.pos))return u
   const pos=positions.find(p=>p%columns===1&&!occupied.has(p))!
   occupied.add(pos)
   return {...u,pos}
 })
 return {...b,...terrain,squads}
}

export function chooseDemoRoster(s:State,order:Role[]){
 const b=s.battle
 if(!b?.practice||!b.deploying||!order.length||
    order.some(k=>!kinds.includes(k))||resourcesLeft(order)<0)return s
 const n=structuredClone(s),battle=n.battle!
 const army=n.realm.armies.find(a=>a.id===b.company)!
 const previous=battle.squads.filter(u=>!u.enemy)
 const enemies=battle.squads.filter(u=>u.enemy)
 // Keep placement and nicknames for retained squads when reopening the picker.
 const chosen=order.map(kind=>{
   const index=b.rosterChosen?previous.findIndex(u=>role(u)===kind):0
   if(index<0||!previous.length)return undefined
   const [unit]=previous.splice(index,1)
   return {...unit,hp:healthCap(kind,xpOf(unit)),role:kind,ap:roles[kind].ap}
 })
 const occupied=new Set(chosen.map(u=>u?.pos))
 const ours=order.map((kind,i)=>{
   if(chosen[i])return chosen[i]
   const pos=positions.find(p=>p%columns===0&&!occupied.has(p))!
   occupied.add(pos)
   return {id:battle.serial++,pos,role:kind,enemy:false,hp:maxHP[kind],crew:squadSize,ap:roles[kind].ap,xp:Array(squadSize).fill(0)}
 })
 battle.squads=[...ours,...enemies]
 battle.rosterChosen=true
 army.roster=order.flatMap(kind=>Array<Role>(squadSize).fill(kind))
 n.troops=army.count=army.roster.length
 return n
}

// Continuing a drill restores HP only for the units that survived.
export function continuePractice(s:State,decisions:Decisions,seed:number){
 const old=s.battle
 if(!old?.practice||result(old)==='Defeat')return s
 const survivors=graduate(old,result(old)==='Victory',decisions)
 if(!survivors)return s
 const order=survivors.map(role)
 const next=chooseDemoRoster(old.automata?automataExercise(initialState(42),seed):exercise(initialState(42),old.name==='Ironbridge',seed,true),order)
 if(old.layout!=='Bridge crossing'&&next.battle!.layout===old.layout){
   next.battle=practiceMap(next.battle!,differentLayout(old.layout,seed),seed)
 }
 let index=0
 for(const unit of next.battle!.squads){
   if(unit.enemy)continue
   const {xp,nickname,specialty,perks,legend,secondLegend,additionalLegends,reviewedXP,regiment,id}=survivors[index++]
   Object.assign(unit,{xp,nickname,specialty,perks,legend,secondLegend,additionalLegends,reviewedXP,regiment:regiment??id})
   unit.hp=unitMax(unit)
 }
 return next
}
