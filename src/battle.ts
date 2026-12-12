import {distance,tileById,visibleTiles,world,CAPITAL,type State} from './game'
import {speed,strength,outcomes} from './realm'

export const columns=9, cells=72, squadSize=5
export type Squad={role?:Role,face?:Facing,attacked?:boolean,id:number,enemy:boolean,pos:number,hp:number,ap:number}
export type Battle={
 waiting?:Role[],target:string,company:number,name:string,city:boolean,round:number,serial:number,
 squads:Squad[],reserve:number,reinforcements:number,defense:number,
 walls:number[],cover:number[],stride:number,bonus:number,log:string[]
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
 const order=[3,4,2,5,1,6,0,7].map(row=>row*columns+(enemy?8:0))
 const spaces=[...order,...positions.filter(i=>!order.includes(i)).sort((a,c)=>enemy?c%9-a%9:a%9-c%9)]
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
   b.squads.push({id:b.serial++,pos,enemy,hp,role:kind,face:enemy?'W':'E',ap:roles[kind].ap})
   b[pool]-=hp
 }
}
export function beginBattle(s:State,target:string,company:number){
 const a=s.realm.armies.find(u=>u.id===company),t=tileById(target,s),v=s.realm.villages[target]
 if(s.battle||!t||!s.explored.includes(target)||!a||a.count<1||a.spent>=speed(s,a)||distance(tileById(a.tile,s)!,t)!==1)return s
 const city=!!(t.rival&&t.name&&!s.realm.cities.includes(target))
 if(!city&&v?.status!=='Neutral')return s
 const defense=city?60:v.defense
 const flip=(s.seed+t.q+t.r)%2
 const layout=(list:number[])=>list.map(i=>flip?71-i:i)
 const b:Battle={waiting:a.roster?.slice(),target,company,name:city?t.name!:v.name,city,defense,serial:1,round:1,squads:[],reserve:a.count,reinforcements:defense,
   walls:layout(city?[12,14,22,39,41,49,58]:[13,21,32,39,58]),
   cover:layout([2,6,16,19,23,29,34,37,42,47,52,56,60,65,69]),
   stride:a.heavy?2:3,bonus:strength(s,a)/a.count,log:['Your turn. Select a blue squad, then a highlighted square.']}
 deploy(b,false);deploy(b,true)
 const n=structuredClone(s)
 n.battle=b
 n.realm.armies.find(u=>u.id===company)!.spent++
 return n
}
// Movement follows open grid paths.
export function reach(b:Battle,origin:number,limit:number,movement=true){
 const seen=new Map([[origin,0]])
 const blocked=new Set(b.walls)
 if(movement)for(const u of b.squads)blocked.add(u.pos)
 for(const [p,d] of seen){
   if(d>=limit)continue
   for(const k of [p-1,p+1,p-columns,p+columns]){
     if(k<0||k>=cells||range(k,p)!==1||blocked.has(k)||seen.has(k))continue
     seen.set(k,d+1)
   }
 }
 seen.delete(origin)
 return seen
}
export type Role='line'|'rider'|'battery'
export type Facing='N'|'E'|'S'|'W'
export const roles={
 line:{name:'Laser musketeers',symbol:'M',min:1,max:5,ap:2,move:3,tip:'A volley ends your turn. Less damage at 5 tiles. Set facing to guard your front.'},
 rider:{name:'Iron Couriers',symbol:'C',min:1,max:1,ap:3,move:4,tip:'Mechanical cavalry. Strike once for 1 AP, then move again. Extra damage against musketeers from the side or rear.'},
 battery:{name:'Arc artillery',symbol:'A',min:3,max:8,ap:2,move:1,tip:'Arc over ruins from 3–8 tiles. Firing takes both AP, so moving delays fire until next round.'}
}
export const arrows:Record<Facing,string>={N:'↑',E:'→',S:'↓',W:'←'}
export const rotation:Role[]=['line','line','rider','battery']
export function role(u:Squad){return u.role??'line'}
export function facing(u:Squad){return u.face??(u.enemy?'W':'E')}
export function stride(b:Battle,u:Squad){return Math.max(1,roles[role(u)].move-(u.enemy?0:3-b.stride))}
function direction(p:number,q:number):Facing{
 const x=q%9-p%9,y=Math.floor(q/9)-Math.floor(p/9)
 return Math.abs(x)>=Math.abs(y)?x>0?'E':'W':y>0?'S':'N'
}
export function aspect(u:Squad,v:Squad){
 const dx=u.pos%9-v.pos%9,dy=Math.floor(u.pos/9)-Math.floor(v.pos/9)
 const dot={N:-dy,S:dy,E:dx,W:-dx}[facing(v)]
 return Math.abs(dot)*2<=range(u.pos,v.pos)?'Flank':dot>0?'Front':'Rear'
}
function clear(b:Battle,p:number,q:number){
 const dx=q%9-p%9,dy=Math.floor(q/9)-Math.floor(p/9)
 const steps=Math.max(Math.abs(dx),Math.abs(dy))
 for(let i=1;i<steps;i++){
   const x=Math.round(p%9+dx*i/steps),y=Math.round(Math.floor(p/9)+dy*i/steps)
   if(b.walls.includes(y*9+x))return false
 }
 return true
}
export function inRange(b:Battle,u:Squad,pos:number){
 const kind=role(u),spec=roles[kind],d=range(u.pos,pos)
 return !u.attacked&&u.ap>=(kind==='battery'?2:1)&&d>=spec.min&&d<=spec.max&&!b.walls.includes(pos)&&(kind==='battery'||clear(b,u.pos,pos))
}
// One HP represents one surviving troop. Apply the same multiplier to positional bonuses.
export function attackPercent(hp:number){
 return hp<=0?0:20+80*Math.min(hp,squadSize)/squadSize
}
export function forecast(b:Battle,u:Squad,v:Squad){
 const kind=role(u),angle=aspect(u,v),d=range(u.pos,v.pos)
 const base=Math.ceil((kind==='battery'?4:kind==='rider'?2:3)*(u.enemy?1:b.bonus))
 const flank=kind==='battery'?0:angle==='Rear'?2:angle==='Flank'?1:0
 const charge=kind==='rider'&&role(v)==='line'&&flank?1:0
 const drop=kind==='line'&&d===5?1:0
 const cover=Number(b.cover.includes(v.pos))
 const percent=attackPercent(u.hp)
 const power=Math.round((base+flank+charge)*percent/100)
 const loss=percent?Math.min(v.hp,Math.max(1,power-drop-cover)):0
 const detail=[d+' tiles',kind==='battery'?'Arc':angle,base+' base',flank&&'+'+flank+' angle',charge&&'+1 cavalry',percent+'% strength',drop&&'−1 distance',cover&&'−1 cover'].filter(Boolean).join(' · ')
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
 const costs=reach(b,from,cells)
 if(!costs.has(to))return []
 const path=[to]
 while(costs.get(path[0])!>1){
   const prev=[...costs].find(([p,c])=>range(p,path[0])===1&&c===costs.get(path[0])!-1)
   if(!prev)return []
   path.unshift(prev[0])
 }
 return [from,...path]
}
function strike(b:Battle,u:Squad,v:Squad,beats?:Beat[]){
 const loss=damage(b,u,v)
 u.face=direction(u.pos,v.pos)
 beats?.push({before:structuredClone(b),actor:u.id,path:[u.pos,v.pos],loss})
 u.ap=role(u)==='rider'?u.ap-1:0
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
 const n=structuredClone(b),u=n.squads.find(x=>x.id===id)
 if(!u||u.enemy||!u.ap||result(b))return b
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
 if(result(b))return b
 const n=structuredClone(b),before=remaining(n)
 for(const u of n.squads.filter(x=>x.enemy)){
   const friends=n.squads.filter(x=>!x.enemy)
   if(!friends.length)break
   const options=[u.pos,...reach(n,u.pos,stride(n,u)).keys()]
   const battery=role(u)==='battery'
   let best= -Infinity,move=u.pos,target:Squad|undefined
   for(const pos of options){
     const probe={...u,pos,ap:u.ap-Number(pos!==u.pos)}
     for(const v of friends){
       const hit=inRange(n,probe,v.pos)
       const dist=range(pos,v.pos)
       const score=(hit?100+damage(n,probe,v)*10:0)+(n.cover.includes(pos)?2:0)
         -(battery?Math.abs(6-dist):hit?-dist:dist)+(pos===u.pos?0.25:0)
       if(score>best){best=score;move=pos;target=hit?v:undefined}
     }
   }
   if(move!==u.pos)walk(n,u,move,beats)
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
 if(outcome==='Victory'&&!b.city&&(!choice||choice==='Retreat'))return s
 const n=structuredClone(s),a=n.realm.armies.find(u=>u.id===b.company)!
 const lost=a.count-remaining(b)
 if(b.waiting)a.roster=[...b.squads.filter(u=>!u.enemy).flatMap(u=>Array<Role>(u.hp).fill(role(u))),...b.waiting].sort()
 a.count-=lost;n.troops-=lost
 if(!a.count)n.realm.armies=n.realm.armies.filter(u=>u.id!==a.id)
 if(outcome==='Victory'){
   if(b.city){
     n.realm.cities.push(b.target)
     for(const [id,owner] of Object.entries(n.realm.frontier))if(owner===b.target)delete n.realm.frontier[id]
   }else if(choice&&choice!=='Retreat'){
     n.realm.villages[b.target].status=choice
     if(choice==='Raided')n.realm.gold+=75
   }
   if(b.city||choice==='Claimed')a.tile=b.target
 }
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 n.log=[b.name+' · '+(outcome||'Retreat')+' · '+lost+' troops lost',...n.log].slice(0,30)
 delete n.battle
 return n
}

export function exercise(s:State,ironbridge=false){
 const target=Object.keys(s.realm.villages)[0],v=tileById(target,s)!
 const home=tileById(CAPITAL,s)!
 const hex=world(s).find(t=>distance(t,v)===1&&distance(t,home)===2)!
 const n=structuredClone(s)
 n.realm.armies.push({id:n.realm.serial++,tile:hex.id,count:20,spent:0,leader:false,heavy:false})
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 if(!ironbridge)return beginBattle(n,target,1)
 const village=n.realm.villages[target]
 village.name="Ironbridge"
 village.defense=20
 const scenario=beginBattle(n,target,1)
 const b=scenario.battle!
 b.walls=[4,12,14,30,41,57,59,67]
 b.cover=[2,7,19,22,25,29,34,37,42,46,49,52,64,69]
 const starts=[29,46,10,36,42,25,61,35]
 b.squads.forEach((u,i)=>{u.pos=starts[i]})
 return scenario
}
