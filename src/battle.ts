import {distance,tileById,visibleTiles,world,CAPITAL,type State} from './game'
import {speed,strength,outcomes} from './realm'

export const columns=9, cells=72, squadSize=5
export type Squad={id:number,enemy:boolean,pos:number,hp:number,ap:number}
export type Battle={
 target:string,company:number,name:string,city:boolean,round:number,serial:number,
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
   const hp=Math.min(b[pool],squadSize)
   b.squads.push({id:b.serial++,pos,enemy,hp,ap:2})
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
 const b:Battle={target,company,name:city?t.name!:v.name,city,defense,serial:1,round:1,squads:[],reserve:a.count,reinforcements:defense,
   walls:layout(city?[12,14,22,39,41,49,58]:[13,21,32,39,58]),
   cover:layout([2,6,16,19,23,29,34,37,42,47,52,56,60,65,69]),
   stride:a.heavy?2:3,bonus:strength(s,a)/a.count,log:['Your turn. Select a blue squad, then a highlighted square.']}
 deploy(b,false);deploy(b,true)
 const n=structuredClone(s)
 n.battle=b
 n.realm.armies.find(u=>u.id===company)!.spent++
 return n
}
// Movement and attack ranges follow orthogonal, unobstructed grid paths.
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
export function damage(b:Battle,u:Squad,v:Squad){
 const base=Math.ceil(u.hp*.6*(u.enemy?1:b.bonus))
 return Math.min(v.hp,Math.max(1,base-Number(b.cover.includes(v.pos))))
}
function strike(b:Battle,u:Squad,v:Squad){
 const loss=damage(b,u,v)
 u.ap=0;v.hp-=loss
 b.log=[(u.enemy?'Defenders':'Ironhaven')+' hit squad '+v.id+' for '+loss+(v.hp?'.':' · squad lost.'),...b.log].slice(0,8)
 if(!v.hp)b.squads=b.squads.filter(x=>x.id!==v.id)
}
export function act(b:Battle,id:number,pos:number){
 const n=structuredClone(b),u=n.squads.find(x=>x.id===id)
 if(!u||u.enemy||!u.ap||result(b))return b
 const v=n.squads.find(x=>x.pos===pos)
 if(v?.enemy&&reach(n,u.pos,3,false).has(pos))strike(n,u,v)
 else if(!v&&reach(n,u.pos,n.stride).has(pos)){u.pos=pos;u.ap--}
 else return b
 return n
}
export function nextRound(b:Battle){
 if(result(b))return b
 const n=structuredClone(b),before=remaining(n)
 for(const u of n.squads.filter(x=>x.enemy)){
   const friends=n.squads.filter(x=>!x.enemy)
   if(!friends.length)break
   const paths=reach(n,u.pos,cells,false)
   const target=friends.sort((a,c)=>(paths.get(a.pos)??99)-(paths.get(c.pos)??99)||a.hp-c.hp)[0]
   if(!reach(n,u.pos,3,false).has(target.pos)){
     const costs=reach(n,target.pos,cells,false)
     const score=(p:number)=>(costs.get(p)??99)*3-Number(n.cover.includes(p))
     const move=[u.pos,...reach(n,u.pos,2).keys()].sort((x,y)=>score(x)-score(y))[0]
     u.pos=move
   }
   if(reach(n,u.pos,3,false).has(target.pos))strike(n,u,target)
 }
 deploy(n,false);deploy(n,true)
 n.round++
 for(const u of n.squads)u.ap=2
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

export function exercise(s:State){
 const target=Object.keys(s.realm.villages)[0],v=tileById(target,s)!
 const home=tileById(CAPITAL,s)!
 const hex=world(s).find(t=>distance(t,v)===1&&distance(t,home)===2)!
 const n=structuredClone(s)
 n.realm.armies.push({id:n.realm.serial++,tile:hex.id,count:20,spent:0,leader:false,heavy:false})
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 return beginBattle(n,target,1)
}
