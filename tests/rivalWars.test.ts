import {expect,it} from 'vitest'
import {CAPITAL,deserialize,distance,endTurn,initialState,rivalOwner,serialize,tileById,visibleTiles,world,type State} from '../src/game'
import {campaign,conquerCapital,forceStrength,truce,type Force} from '../src/campaign'
import {coalition,fieldClashes,leadingEmpire,rivalEngagement,warGoal} from '../src/rivalWars'
import {controller,factions,garrison} from '../src/provinces'
import {beginBattle} from '../src/battle'
import {territory} from '../src/territory'

const reload=(s:State)=>deserialize(serialize(s))
const [red,brass,cinder]=factions.map(f=>f.home)
function legion(s:State,owner:string,tile:string,goal:string,count=25){
 const f:Force={id:s.campaign.serial++,kind:'Legion',owner,tile,goal,count}
 s.campaign.forces.push(f)
 return f
}
it('preserves both layouts in the terrain cache and when loading a three-empire save',()=>{
 const s=initialState(7),old=initialState(7)
 delete old.rivalWars
 old.campaign=campaign(false)
 old.campaign.regions=true
 const n=reload(old)
 expect(n.campaign.rivals.map(r=>r.home)).toEqual(['5,7','43,12','37,43'])
 expect(tileById('5,7',n)?.name).toBe('Redridge')
 expect(tileById(red,n)?.name).toBeUndefined()
 expect(tileById(red,s)?.name).toBe('Redridge')
 expect(tileById('5,7',s)?.name).toBeUndefined()
 expect(reload(endTurn(n)).campaign.rivals).toHaveLength(3)
})
it('brings rivals to the same villages before turn 20 without forcing an opening siege',()=>{
 let s=initialState(42)
 expect(s.campaign.rivals).toHaveLength(5)
 for(const r of s.campaign.rivals){
   const d=distance(tileById(r.home,s)!,tileById(CAPITAL,s)!)
   expect(d).toBeGreaterThanOrEqual(9)
   expect(d).toBeLessThanOrEqual(12)
 }
 let race=false
 while(s.turn<20){
   s=endTurn(s,'auto')
   const columns=s.campaign.forces.filter(f=>f.kind==='Legion')
   if(s.turn<=10)expect(columns.every(f=>f.goal!==CAPITAL)).toBe(true)
   if(columns.some(a=>columns.some(b=>a.owner!==b.owner&&a.goal===b.goal&&s.realm.villages[a.goal])))race=true
 }
 expect(race).toBe(true)
 expect(s.campaign.fort).toBe(100)
 expect(endTurn(reload(s),'auto')).toEqual(endTurn(s,'auto'))
})
it('preserves wounds, avoids double combat and keeps unseen clashes out of the map history',()=>{
 const s=initialState(3),a=legion(s,red,'18,20',CAPITAL),b=legion(s,brass,red,CAPITAL)
 const news:string[]=[]
 s.incoming=[{force:a.id,tile:CAPITAL}]
 fieldClashes(s,news)
 expect(news).toHaveLength(0)
 delete s.incoming
 fieldClashes(s,news)
 expect(news.join()).toContain('beyond sight')
 expect(s.legacy?.events).toHaveLength(0)
 expect(forceStrength(a)).toBeLessThan(25)
 expect(forceStrength(b)).toBeLessThan(25)
 expect(reload(s).campaign.forces).toEqual([a,b])
})
it('resolves a contested takeover and keeps rival frontiers separate',()=>{
 const s=initialState(12),id=Object.keys(s.realm.villages)[0]
 const v=s.realm.villages[id]
 v.patron=brass
 const tile=world(s).find(t=>distance(t,tileById(id,s)!)===1&&t.terrain==='waste')!
 const a=legion(s,red,tile.id,id)
 expect(rivalEngagement(s,a,s.campaign.rivals[0],[])).toBe(true)
 expect(v.patron).toBe(red)
 expect(a.count).toBeLessThan(25)
 expect(a.goal).not.toBe(id)
 s.realm.frontier['27,25']=red
 s.realm.frontier['28,25']=brass
 const borders=territory(s)
 expect(borders.find(x=>x.t.id==='27,25')?.edges).toContain(0)
 expect(borders.find(x=>x.t.id==='28,25')?.side).toBe(brass)
})
it('weakens a besieged garrison, transfers the defeated empire and releases its seat on liberation',()=>{
 const s=initialState(42),[victor,loser]=s.campaign.rivals
 const v=Object.values(s.realm.villages)[0]
 v.patron=brass
 s.realm.frontier['32,13']=brass
 const a=legion(s,red,'34,14',brass,45)
 legion(s,brass,'32,14',red)
 const news:string[]=[]
 rivalEngagement(s,a,victor,news)
 expect(loser.siege).toBeGreaterThan(0)
 expect(garrison(s,brass)).toBeLessThan(60)
 s.realm.armies[0].tile='33,15'
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 expect(beginBattle(s,brass,1).battle?.defense).toBe(garrison(s,brass))
 rivalEngagement(s,a,victor,news)
 expect(loser.overlord).toBe(red)
 expect(controller(s,brass)).toBe(red)
 expect(rivalOwner(s,tileById(brass,s)!)).toBe(red)
 expect(v.patron).toBe(red)
 expect(s.realm.frontier['32,13']).toBe(red)
 expect(s.campaign.forces.some(f=>f.owner===brass)).toBe(false)
 expect(truce(s,brass)).toBe(s)
 const n=reload(s)
 conquerCapital(n,red)
 expect(controller(n,brass)).toBe(brass)
 expect(n.campaign.rivals[1].overlord).toBeUndefined()
})
it('redirects allies against the leader, protects other coalition members and expires after eight turns',()=>{
 const s=initialState(12)
 s.realm.gold=200
 const a=legion(s,brass,'29,25',CAPITAL)
 legion(s,cinder,'29,26',CAPITAL)
 expect(coalition(s,brass)).toBe(s)
 for(const v of Object.values(s.realm.villages).slice(0,2))v.patron=red
 expect(leadingEmpire(s)).toBe(red)
 expect(coalition(s,red)).toBe(s)
 const n=reload(coalition(coalition(s,brass),cinder))
 expect(n.realm.gold).toBe(40)
 expect(n.campaign.forces.map(f=>f.goal)).toEqual([red,red])
 expect(warGoal(n,n.campaign.rivals[1],brass,CAPITAL)).toBe(red)
 fieldClashes(n,[])
 expect(n.campaign.forces[0].count).toBe(a.count)
 let t=n
 for(let i=0;i<8;i++)t=endTurn(t,'auto')
 expect(t.campaign.rivals[1].pact).toBe(0)
 expect(t.campaign.rivals[1].allyTarget).toBeUndefined()
})
