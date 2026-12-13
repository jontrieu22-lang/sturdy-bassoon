import {hasTechnology} from './research'
import {breakPact,removeForce,visibleForce,commander} from './campaign'
import {distance,tileById,visibleTiles,world,CAPITAL,type State} from './game'
import {speed,strength,outcomes,settleVillage} from './realm'

import {rotation,squadSize,companyRoster,recordLosses} from './roster'
export {rotation,squadSize}
import {battlefield,columns,cells} from './battleMap'
export {columns,cells}
export type Squad={xp?:number[],role?:Role,face?:Facing,attacked?:boolean,id:number,enemy:boolean,pos:number,hp:number,ap:number}
export type Battle={
 researchAbilities?:string[];usedResearchAbilities?:string[];
 deploying?:boolean,layout?:string,fortified?:boolean,force?:number,waitingXP?:number[],
 waiting?:Role[],target:string,company:number,name:string,city:boolean,round:number,serial:number,
 squads:Squad[],reserve:number,reinforcements:number,defense:number,
 hills:number[],troughs:number[],walls:number[],cover:number[],stride:number,bonus:number,log:string[]
}
export const range=(a:number,b:number)=>Math.abs(a%columns-b%columns)+Math.abs(Math.floor(a/columns)-Math.floor(b/columns))
const positions=Array.from({length:cells},(_,i)=>i)
export function remaining(b:Battle,enemy=false){
 return b.squads.reduce((sum,u)=>u.enemy===enemy?sum+u.hp:sum,enemy?b.reinforcements:b.reserve)
}
export function result(b:Battle){
 return !remaining(b)?'Defeat':!remaining(b,true)?'Victory':null
}
function deploy(b:Battle,enemy:boolean){
 const pool=enemy?'reinforcements':'reserve'
 const order=[5,6,4,7,3,8,2,9].map(row=>row*columns+(enemy?columns-1:0))
 const spaces=[...order,...positions.filter(i=>!order.includes(i)).sort((a,c)=>enemy?c%columns-a%columns:a%columns-c%columns)]
 for(const pos of spaces){
   if(!b[pool]||b.squads.filter(u=>u.enemy===enemy).length>=8)break
   if(b.walls.includes(pos)||b.squads.some(u=>u.pos===pos))continue
   const queue=enemy?undefined:b.waiting
   const next=queue?.[0]
   let hp=Math.min(b[pool],squadSize)
   if(queue&&next){
     const boundary=queue.slice(0,hp).findIndex(k=>k!==next)
     if(boundary>0)hp=boundary
     queue.splice(0,hp)
   }
   const index=b.squads.filter(u=>u.enemy===enemy).length
   const kind=next??rotation[index%rotation.length]
   b.squads.push({xp:enemy?undefined:b.waitingXP?.splice(0,hp),id:b.serial++,pos,enemy,hp,role:kind,face:enemy?'W':'E',ap:roles[kind].ap})
   b[pool]-=hp
 }
}
export function beginBattle(s:State,target:string,company:number,terrainSeed?:number){
 const a=s.realm.armies.find(u=>u.id===company),t=tileById(target,s),v=s.realm.villages[target]
 if(s.battle||!t||!s.explored.includes(target)||!a||a.count<1||a.spent>=speed(s,a)||distance(tileById(a.tile,s)!,t)!==1)return s
 const contact=visibleForce(s,target)
 const city=!contact&&!!(t.rival&&t.name&&!s.realm.cities.includes(target))
 if(!contact&&!city&&v?.status!=='Neutral')return s
 const defense=contact?.count??(city?60:v.defense)
 const fortified=city||!!(contact&&t.rival&&t.name&&!s.realm.cities.includes(target))
 const b:Battle={deploying:true,force:contact?.id,waitingXP:a.experience?.slice()??Array(a.count).fill(0),waiting:companyRoster(a).slice(),target,company,name:contact?.kind??(city?t.name!:v.name),city,defense,serial:1,round:1,squads:[],reserve:a.count,reinforcements:defense,
   fortified,...battlefield(terrainSeed??(s.seed+Math.imul(s.battleNumber??0,0x9e3779b1)+t.q*17+t.r*31+s.turn),fortified),
   researchAbilities:['combined-arms','siegecraft','ai'].filter(id=>hasTechnology(s,id)),usedResearchAbilities:[],stride:a.heavy&&!a.walker?2:3,bonus:strength(s,a)/a.count,log:['Your turn. Select a blue squad, then a highlighted square.']}
 deploy(b,false);deploy(b,true)
 if(contact&&!fortified)for(const u of b.squads)if(!u.enemy)u.ap++
 if(commander(a)===2)b.stride=3
 const n=structuredClone(s)
 breakPact(n,contact?.owner??v?.patron??target)
 if(v){n.realm.villages[target].trade=false;n.realm.villages[target].protected=false;n.realm.villages[target].trust=0}
 n.battle=b
 n.battleNumber=(s.battleNumber??0)+1
 n.realm.armies.find(u=>u.id===company)!.spent++
 return n
}
// Movement follows open grid paths.
// A trough adds a whole AP (one stride) to the normal walking distance.
function paths(b:Battle,origin:number,limit:number,movement=true){
 const seen=new Map([[origin,0]]),previous=new Map<number,number>()
 const blocked=new Set(b.walls)
 const unit=b.squads.find(u=>u.pos===origin)
 const extra=movement&&unit?stride(b,unit):0
 if(movement)for(const u of b.squads)blocked.add(u.pos)
 const pending=new Set([origin])
 while(pending.size){
   const p=[...pending].reduce((a,c)=>seen.get(a)!<=seen.get(c)!?a:c)
   pending.delete(p)
   for(const k of [p-1,p+1,p-columns,p+columns]){
     if(k<0||k>=cells||range(k,p)!==1||blocked.has(k))continue
     const cost=seen.get(p)!+1+(b.troughs.includes(k)?extra:0)
     if(cost>limit||cost>=(seen.get(k)??Infinity))continue
     seen.set(k,cost);previous.set(k,p);pending.add(k)
   }
 }
 seen.delete(origin)
 return {seen,previous}
}
export function reach(b:Battle,origin:number,limit:number,movement=true){
 return paths(b,origin,limit,movement).seen
}
export type Role='line'|'rider'|'battery'
export type Facing='N'|'E'|'S'|'W'
export const roles={
 line:{name:'Laser musketeers',symbol:'M',min:1,max:5,ap:2,move:3,tip:'A volley ends your turn. Less damage at 5 tiles. Set facing to guard your front.'},
 rider:{name:'Iron Couriers',symbol:'C',min:1,max:1,ap:3,move:4,tip:'Strike once, even after moving at full range. Costs 1 AP if available. Extra damage against musketeers from the side or rear.'},
 battery:{name:'Arc artillery',symbol:'A',min:4,max:8,ap:2,move:1,tip:'Fires over ruins. Needs 2 AP. −1 damage at 7+ tiles.'}
}
export const arrows:Record<Facing,string>={N:'↑',E:'→',S:'↓',W:'←'}
export function role(u:Squad){return u.role??'line'}
export function facing(u:Squad){return u.face??(u.enemy?'W':'E')}
export function stride(b:Battle,u:Squad){return Math.max(1,roles[role(u)].move-(u.enemy?0:3-b.stride))}
function direction(p:number,q:number):Facing{
 const x=q%columns-p%columns,y=Math.floor(q/columns)-Math.floor(p/columns)
 return Math.abs(x)>=Math.abs(y)?x>0?'E':'W':y>0?'S':'N'
}
export function aspect(u:Squad,v:Squad){
 const dx=u.pos%columns-v.pos%columns,dy=Math.floor(u.pos/columns)-Math.floor(v.pos/columns)
 const dot={N:-dy,S:dy,E:dx,W:-dx}[facing(v)]
 return Math.abs(dot)*2<=range(u.pos,v.pos)?'Flank':dot>0?'Front':'Rear'
}
function clear(b:Battle,p:number,q:number){
 const dx=q%columns-p%columns,dy=Math.floor(q/columns)-Math.floor(p/columns)
 const steps=Math.max(Math.abs(dx),Math.abs(dy))
 for(let i=1;i<steps;i++){
   const x=Math.round(p%columns+dx*i/steps),y=Math.round(Math.floor(p/columns)+dy*i/steps)
   if(b.walls.includes(y*columns+x))return false
 }
 return true
}
export function maxRange(b:Battle,u:Squad){
 return roles[role(u)].max+Number(role(u)!=='rider'&&b.hills.includes(u.pos))
}
export function inRange(b:Battle,u:Squad,pos:number){
 const kind=role(u),spec=roles[kind],d=range(u.pos,pos)
 return !u.attacked&&u.ap>=(kind==='battery'?2:kind==='rider'?0:1)&&d>=spec.min&&d<=maxRange(b,u)&&!b.walls.includes(pos)&&(kind==='battery'||clear(b,u.pos,pos))
}
export function canAct(b:Battle,u:Squad){
 return u.ap>0||(role(u)==='rider'&&!u.attacked&&b.squads.some(v=>v.enemy!==u.enemy&&inRange(b,u,v.pos)))
}
// One HP represents one surviving troop. Apply the same multiplier to positional bonuses.
export function attackPercent(hp:number){
 return hp<=0?0:20+80*Math.min(hp,squadSize)/squadSize
}
export function forecast(b:Battle,u:Squad,v:Squad){
 const kind=role(u),angle=aspect(u,v),d=range(u.pos,v.pos)
 const base=Math.ceil((kind==='battery'?3:kind==='rider'?2:3)*(u.enemy?1:b.bonus))
 const flank=kind==='battery'?0:angle==='Rear'?2:angle==='Flank'?1:0
 const charge=kind==='rider'&&role(v)==='line'&&flank?1:0
 const drop=(kind==='line'&&d>=5)||(kind==='battery'&&d>=7)?1:0
 const cover=Number(b.cover.includes(v.pos))
 const fort=Number((b.fortified??b.city)&&v.enemy&&v.pos%columns>=7)
 const percent=attackPercent(u.hp)
 const power=Math.round((base+flank+charge)*percent/100)
 const loss=percent?Math.min(v.hp,Math.max(1,power-drop-cover-fort)):0
 const detail=[d+' tiles',kind==='battery'?'Arc':angle,base+' base',flank&&'+'+flank+' angle',charge&&'+1 cavalry',percent+'% strength',drop&&'−1 distance',b.hills.includes(u.pos)&&kind!=='rider'&&'+1 range',cover&&'−1 half cover',fort&&'−1 city defense'].filter(Boolean).join(' · ')
 return {loss,detail}
}
export function damage(b:Battle,u:Squad,v:Squad){return forecast(b,u,v).loss}
export function turnTo(b:Battle,id:number,face:Facing){
 const n=structuredClone(b),u=n.squads.find(x=>x.id===id)
 if(!u||u.enemy||!u.ap||result(b))return b
 u.face=face
 return n
}
export type Beat={before:Battle,actor:number,path:number[],loss:number}
export function route(b:Battle,from:number,to:number){
 const {previous}=paths(b,from,Infinity)
 if(!previous.has(to))return []
 const path=[to]
 while(path[0]!==from)path.unshift(previous.get(path[0])!)
 return path
}
function strike(b:Battle,u:Squad,v:Squad,beats?:Beat[]){
 const loss=damage(b,u,v)
 u.face=direction(u.pos,v.pos)
 beats?.push({before:structuredClone(b),actor:u.id,path:[u.pos,v.pos],loss})
 u.ap=role(u)==='rider'?Math.max(0,u.ap-1):0
 u.attacked=true
 v.hp-=loss
 b.log=[roles[role(u)].name+' '+u.id+' hit squad '+v.id+' for '+loss+(v.hp?'.':' · squad lost.'),...b.log].slice(0,8)
 if(!v.hp)b.squads=b.squads.filter(x=>x.id!==v.id)
}
export function moveCosts(b:Battle,u:Squad){
 const step=stride(b,u)
 const costs=reach(b,u.pos,step*u.ap)
 for(const [pos,d] of costs)costs.set(pos,Math.ceil(d/step))
 return costs
}
function walk(b:Battle,u:Squad,p:number,beats?:Beat[],cost=1){
 u.face=direction(u.pos,p)
 beats?.push({before:structuredClone(b),actor:u.id,path:route(b,u.pos,p),loss:0})
 u.pos=p
 u.ap-=cost
}
export function act(b:Battle,id:number,pos:number,beats?:Beat[]){
 if(b.deploying)return b
 const n=structuredClone(b),u=n.squads.find(x=>x.id===id)
 if(!u||u.enemy||!canAct(b,u)||result(b))return b
 const v=n.squads.find(x=>x.pos===pos)
 if(v?.enemy&&inRange(n,u,pos))strike(n,u,v,beats)
 else {
   const cost=moveCosts(n,u).get(pos)
   if(v||!cost)return b
   walk(n,u,pos,beats,cost)
 }
 return n
}
export function nextRound(b:Battle,beats?:Beat[]){
 if(b.deploying||result(b))return b
 const n=structuredClone(b),before=remaining(n)
 for(const u of n.squads.filter(x=>x.enemy)){
   const friends=n.squads.filter(x=>!x.enemy)
   if(!friends.length)break
   const options=moveCosts(n,u)
   options.set(u.pos,0)
   const battery=role(u)==='battery'
   let best= -Infinity,move=u.pos,target:Squad|undefined
   for(const [pos,cost] of options){
     // Keep the usual one-stride approach, paying the surcharge for a trough.
     if(cost>1&&role(u)!=='rider'&&!n.troughs.includes(pos))continue
     const probe={...u,pos,ap:u.ap-cost}
     for(const v of friends){
       const hit=inRange(n,probe,v.pos)
       if(!hit&&cost>1&&!n.troughs.includes(pos))continue
       const dist=range(pos,v.pos)
       const retreatBonus=hit&&role(u)==='rider'&&probe.ap>1?40:0
       const score=retreatBonus+(hit?100+damage(n,probe,v)*10:0)+(n.cover.includes(pos)?(hit?2:0.4):0)
         -(battery?Math.abs(6-dist):hit?-dist:dist)+(pos===u.pos?0.25:0)
       if(score>best){best=score;move=pos;target=hit?v:undefined}
     }
   }
   // When a wall blocks the approach, follow the shortest route to a valid attack tile.
   if(!target){
     const {seen,previous}=paths(n,u.pos,Infinity)
     let goal:number|undefined
     for(const [p,d] of seen){
       if(goal!==undefined&&d>=seen.get(goal)!)continue
       if(friends.some(v=>inRange(n,{...u,pos:p},v.pos)))goal=p
     }
     if(goal!==undefined){
       while(!options.has(goal))goal=previous.get(goal)!
       move=goal
     }
   }
   if(move!==u.pos)walk(n,u,move,beats,options.get(move))
   if(target){
     strike(n,u,target,beats)
     if(role(u)==='rider'&&u.ap){
       const safe=(p:number)=>Math.min(...friends.map(v=>range(p,v.pos)))+Number(n.cover.includes(p))
       const back=[...reach(n,u.pos,stride(n,u)).keys()].sort((a,c)=>safe(c)-safe(a))[0]
       if(back!==undefined)walk(n,u,back,beats)
     }
   }
 }
 deploy(n,false);deploy(n,true)
 n.round++
 for(const u of n.squads){u.ap=roles[role(u)].ap;u.attacked=false}
 n.log=['Defenders acted · '+(before-remaining(n))+' troops lost.',...n.log].slice(0,8)
 return n
}
export function resolveBattle(s:State,choice?:keyof typeof outcomes|'Retreat'){
 const b=s.battle
 if(!b)return s
 const outcome=result(b)
 if(!outcome&&choice!=='Retreat')return s
 if(outcome==='Victory'&&!b.force&&!b.city&&(!choice||choice==='Retreat'))return s
 const n=structuredClone(s),a=n.realm.armies.find(u=>u.id===b.company)!
 const lost=a.count-remaining(b)
 const waiting=b.waiting??companyRoster(a).slice(a.count-b.reserve)
 const members=b.squads.filter(u=>!u.enemy).flatMap(u=>Array.from({length:u.hp},(_,i)=>({kind:role(u),xp:(u.xp?.[i]??0)+Number(outcome==='Victory')})))
 members.push(...waiting.map((kind,i)=>({kind,xp:b.waitingXP?.[i]??0})))
 members.sort((x,y)=>x.kind.localeCompare(y.kind))
 recordLosses(a,members.map(x=>x.kind))
 a.experience=members.map(x=>Math.min(4,x.xp))
 n.troops-=lost
 if(!a.count)n.realm.armies=n.realm.armies.filter(u=>u.id!==a.id)
 if(b.force){
   const f=n.campaign.forces.find(x=>x.id===b.force)
   if(f)f.count=remaining(b,true)
   if(outcome==='Victory')removeForce(n,b.force)
 }
 if(outcome==='Victory'){
   if(b.city){
     n.realm.cities.push(b.target)
     for(const [id,owner] of Object.entries(n.realm.frontier))if(owner===b.target)delete n.realm.frontier[id]
   }else if(!b.force&&choice&&choice!=='Retreat'){
     settleVillage(n,b.target,choice)
   }
   if(b.city||choice==='Claimed')a.tile=b.target
 }
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 n.log=[b.name+' · '+(outcome||'Retreat')+' · '+lost+' troops lost',...n.log].slice(0,30)
 delete n.battle
 return n
}

export function exercise(s:State,ironbridge=false,terrainSeed=s.seed,demo=false){
 const target=Object.keys(s.realm.villages)[0],v=tileById(target,s)!
 const home=tileById(CAPITAL,s)!
 const hex=world(s).find(t=>distance(t,v)===1&&distance(t,home)===2)!
 const n=structuredClone(s)
 if(demo){
   n.troops=30
   n.realm.villages[target].defense=ironbridge?40:35
 }
 n.realm.armies.push({id:n.realm.serial++,tile:hex.id,count:demo?30:20,spent:0,leader:false,heavy:false})
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 if(!ironbridge)return beginBattle(n,target,1,terrainSeed)
 const village=n.realm.villages[target]
 village.name="Ironbridge"
 if(!demo)village.defense=20
 const scenario=beginBattle(n,target,1,terrainSeed)
 const b=scenario.battle!
 Object.assign(b,battlefield(terrainSeed,false,true))
 const starts=demo?[35,57,12,44,78,89,63,41,86,54,20,31,75,97]:[35,57,12,44,63,41,86,54]
 b.squads.forEach((u,i)=>{u.pos=starts[i]+columns})
 return scenario
}

export const researchAbilities={
 'combined-arms':{name:'Rally formations',description:'Restore 1 AP to each friendly squad (up to normal capacity).'},
 siegecraft:{name:'Breach fortifications',description:'Remove the first remaining wall. One breach per battle.'},
 ai:{name:'AI command override',description:'Restore every friendly squad to full AP. Does not reset attacks.'},
} as const
export function researchAbility(b:Battle,id:keyof typeof researchAbilities):Battle{
 if(b.deploying||result(b)||!b.researchAbilities?.includes(id)||b.usedResearchAbilities?.includes(id)||(id==='siegecraft'&&!b.walls.length))return b
 const n=structuredClone(b);(n.usedResearchAbilities??=[]).push(id)
 if(id==='siegecraft')n.walls.shift()
 else for(const u of n.squads)if(!u.enemy)u.ap=Math.max(u.ap,Math.min(roles[role(u)].ap,id==='ai'?roles[role(u)].ap:u.ap+1))
 n.log=[researchAbilities[id].name+' used.',...n.log].slice(0,8);return n
}

export function chooseDemoRoster(s:State,order:Role[]){
 const b=s.battle
 if(!b?.deploying||order.some(k=>!rotation.includes(k)))return s
 const ours=b.squads.filter(u=>!u.enemy)
 if(order.length!==ours.length)return s
 const n=structuredClone(s)
 const army=n.realm.armies.find(a=>a.id===b.company)!
 army.roster=[]
 n.battle!.squads.filter(u=>!u.enemy).forEach((u,i)=>{
   u.role=order[i]
   u.ap=roles[order[i]].ap
   army.roster!.push(...Array(u.hp).fill(order[i]))
 })
 return n
}
