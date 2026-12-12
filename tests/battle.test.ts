import {it,expect} from 'vitest'
import {beginBattle,exercise,act,damage,reach,nextRound,remaining,result,resolveBattle} from '../src/battle'
import {initialState,serialize,deserialize,visibleTiles} from '../src/game'
import {reserve} from '../src/realm'
const demo=()=>exercise(initialState(42))
it('opens with four squads and spends AP only on legal moves',()=>{
 const s=demo(),b=s.battle!,u=b.squads[0]
 expect(b.squads.filter(x=>!x.enemy).map(x=>x.hp)).toEqual([5,5,5,5])
 expect(act(b,u.id,b.walls[0])).toBe(b)
 expect(act(b,u.id,b.squads[1].pos)).toBe(b)
 expect(act(b,u.id,71)).toBe(b)
 const n=act(b,u.id,u.pos+1)
 expect(n.squads[0].ap).toBe(1)
 expect(deserialize(serialize({...s,battle:n})).battle).toEqual(n)
 expect(b.squads[0].ap).toBe(2)
})
it('cover reduces damage and attacking ends an activation',()=>{
 const b=demo().battle!,u=b.squads[0],v=b.squads.find(x=>x.enemy)!
 v.pos=u.pos+2;b.cover=[]
 expect(damage(b,u,v)).toBe(3)
 b.cover=[v.pos]
 const n=act(b,u.id,v.pos)
 expect(n.squads[0].ap).toBe(0)
 expect(remaining(n,true)).toBe(13)
 expect(act(n,u.id,v.pos)).toBe(n)
})
it('can finish a complete battle, choose spoils and preserve casualties',()=>{
 const s=demo()
 let b=s.battle!
 for(let round=0;round<25&&!result(b);round++){
   for(const u of b.squads.filter(x=>!x.enemy)){
     let pos=u.pos
     const enemies=b.squads.filter(v=>v.enemy).sort((a,c)=>a.hp-c.hp)
     if(!enemies.some(v=>reach(b,pos,3,false).has(v.pos))){
       const step=[...reach(b,pos,b.stride)].find(([p])=>enemies.some(v=>reach(b,p,3,false).has(v.pos)))
       if(step){pos=step[0];b=act(b,u.id,pos)}
     }
     const enemy=enemies.find(v=>reach(b,pos,3,false).has(v.pos))
     if(enemy)b=act(b,u.id,enemy.pos)
   }
   b=nextRound(b)
 }
 expect(result(b)).toBe('Victory')
 const ended=resolveBattle({...s,battle:b},'Raided')
 expect(ended.realm.gold).toBe(195)
 expect(ended.troops).toBe(remaining(b))
 expect(ended.battle).toBeUndefined()
 expect(reserve(ended)).toBe(0)
 expect(resolveBattle(ended,'Raided')).toBe(ended)
})
it('supports defeat and retreat without claiming a village',()=>{
 const s=demo()
 let b=s.battle!
 for(let i=0;i<20&&!result(b);i++)b=nextRound(b)
 expect(result(b)).toBe('Defeat')
 const lost=resolveBattle({...s,battle:b})
 expect(lost.realm.armies).toHaveLength(0)
 expect(lost.troops).toBe(0)
 const n=resolveBattle(s,'Retreat')
 expect(n.realm.armies[0].spent).toBe(1)
 expect(n.realm.villages[b.target].status).toBe('Neutral')
})
it('stages reinforcements for a large city encounter and captures it once',()=>{
 const s=initialState(7)
 s.troops=98
 s.realm.armies.push({id:1,count:93,tile:'6,7',spent:0,heavy:false,leader:false})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const n=beginBattle(s,'5,7',1),b=n.battle!
 expect(b.reserve).toBe(53)
 expect(b.reinforcements).toBe(20)
 b.squads.shift()
 const later=nextRound(b)
 expect(later.reserve).toBe(48)
 later.squads=later.squads.filter(x=>!x.enemy);later.reinforcements=0
 const won=resolveBattle({...n,battle:later})
 expect(won.realm.cities).toContain('5,7')
 expect(reserve(won)).toBe(5)
})
