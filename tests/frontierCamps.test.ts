import {expect,it} from 'vitest'
import {autoAttack} from '../src/autoAttack'
import {beginBattle,resolveBattle,result} from '../src/battle'
import {campaignTurn,forceAt,forceRoster,visibleForce} from '../src/campaign'
import {expansionTargets} from '../src/frontierVillages'
import {blocked,CAPITAL,deserialize,distance,endTurn,initialState,serialize,tileById,visibleTiles,world,type State} from '../src/game'
import {markers} from '../src/markers'
import {armyRoutes,destinations,moveUnit} from '../src/movement'
import {raidFromCamp} from '../src/raids'

const reload=(s:State)=>deserialize(serialize(s))
function encounter(index=0){
 const s=initialState(42),camp=Object.values(s.campaign.camps)[index],id=camp.tile
 const tile=tileById(id,s)!
 const from=world(s).find(t=>distance(t,tile)===1&&t.terrain==='waste')!.id
 s.realm.armies[0].tile=from
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return {s,id,camp,from}
}
it('disperses extra villages and hidden camps without displacing landmarks or the opening',()=>{
 for(const seed of [1,2,7,42,101,240,391,1962]){
   const s=initialState(seed),villages=Object.keys(s.realm.villages),camps=Object.keys(s.campaign.camps)
   expect(villages).toHaveLength(28)
   expect(camps).toHaveLength(8)
   const home=tileById(CAPITAL,s)!
   expect(villages.filter(id=>distance(tileById(id,s)!,home)<=10).length).toBeGreaterThan(4)
   for(const id of [...villages.slice(18),...camps]){
     expect(s.explored).not.toContain(id)
     expect(s.campaign.sites[id]).toBeUndefined()
     expect(s.legacy?.sites[id]).toBeUndefined()
     expect(visibleForce(s,id)).toBeUndefined()
   }
   for(const id of camps)expect(villages).not.toContain(id)
   const {found,hint}=expansionTargets(s)
   expect(hint).toBeDefined()
   expect(hint).not.toHaveProperty('id')
   expect(found.every(v=>s.explored.includes(v.id))).toBe(true)
   s.explored.push(villages[18])
   expect(expansionTargets(s).found.some(v=>v.id===villages[18])).toBe(true)
 }
})
it('adds sites to old worlds just once and only outside explored territory',()=>{
 const s=initialState(13),newSites=Object.keys(s.realm.villages).slice(18)
 s.explored.push(...newSites,...Object.keys(s.campaign.camps))
 for(const id of newSites)delete s.realm.villages[id]
 delete s.frontierSettled
 Reflect.deleteProperty(s.campaign,'camps')
 const n=reload(s)
 expect(n.explored).toEqual(s.explored)
 expect(Object.keys(n.realm.villages)).toHaveLength(28)
 for(const id of [...Object.keys(n.realm.villages).slice(18),...Object.keys(n.campaign.camps)])expect(s.explored).not.toContain(id)
 expect(reload(n)).toEqual(n)
})
it('telegraphs the source when a wave leaves camp and keeps the guards stationary',()=>{
 const s=initialState(42),camp=Object.values(s.campaign.camps)[0],id=camp.tile
 s.turn=2
 campaignTurn(s,[])
 expect(s.campaign.forces.some(f=>f.origin)).toBe(false)
 s.turn=3
 campaignTurn(s,[])
 expect(s.campaign.raid).toMatchObject({origin:id,departure:6,goal:CAPITAL})
 expect(s.campaign.forces.some(f=>f.origin)).toBe(false)
 const target=s.campaign.raid!.goal
 s.turn=6
 campaignTurn(s,[])
 const party=s.campaign.forces.find(f=>f.origin===id)!
 expect(party).toMatchObject({kind:'Raiders',goal:target})
 expect(distance(tileById(party.tile,s)!,tileById(id,s)!)).toBe(1)
 expect(visibleForce(s,id)).toBe(camp)
 expect(s.campaign.reports.join(' ')).toContain('Rogue camp at '+id)
 s.turn++
 campaignTurn(s,[])
 expect(forceAt(s,id)).toBe(camp)
 expect(reload(s).campaign.camps).toEqual(s.campaign.camps)
})
it('ramps both camp types by departure turn up to four units, even across saves',()=>{
 for(const [turn,units] of [[6,1],[18,2],[30,3],[42,4],[54,4]]){
   const s=initialState(42),news:string[]=[]
   s.turn=turn-3
   raidFromCamp(s,news)
   expect(news[0]).toContain('send '+units+' unit')
   const n=reload(s)
   n.turn=turn
   raidFromCamp(n,news)
   const party=n.campaign.forces.find(f=>f.origin)!
   expect(forceRoster(party)).toHaveLength(units)
   expect(news[0]).toContain('sent '+units+' unit')
 }
})
it('lets the starting company intercept the lone raider for XP without clearing the camp',()=>{
 let s=initialState(42)
 for(let i=1;i<8;i++)s=endTurn(s)
 const party=s.campaign.forces.find(f=>f.origin)!
 expect(visibleForce(s,party.tile)).toBe(party)
 const a=s.realm.armies[0]
 const [from]=[...armyRoutes(s,a.id)].sort((a,b)=>a[1].cost-b[1].cost)
   .find(([id])=>distance(tileById(id,s)!,tileById(party.tile,s)!)===1)!
 const fight=beginBattle(moveUnit(s,a.id,from),party.tile,a.id)
 expect(fight.battle!.squads.filter(u=>u.enemy)).toHaveLength(1)
 const report=autoAttack(fight)
 expect(result(report.battle!)).toBe('Victory')
 const won=reload(resolveBattle(report,undefined,{},true))
 expect(won.realm.armies[0].count).toBe(a.count)
 expect(won.realm.armies[0].experience?.some(x=>x>0)).toBe(true)
 expect(won.campaign.forces.some(f=>f.origin)).toBe(false)
 expect(won.campaign.camps[party.origin!].count).toBeGreaterThan(0)
})
it('pays once for an auto-resolved raid and permanently prevents settlement and new spawns',()=>{
 const {s,id,from}=encounter()
 expect(destinations(s,1).get(id)).toBe('Encounter')
 const paused=reload(beginBattle(s,id,1))
 const report=reload(autoAttack(paused))
 expect(result(report.battle!)).toBe('Victory')
 expect(report.realm.gold).toBe(s.realm.gold)
 const names=Object.fromEntries(report.battle!.squads.filter(u=>!u.enemy).map(u=>[u.id,{nickname:'Guard '+u.id,picks:{25:'keep',50:'keep',75:'keep'} as const}]))
 const n=reload(resolveBattle(report,'Claimed',names))
 expect(n.realm.gold).toBe(s.realm.gold+75)
 expect(n.realm.armies[0].tile).toBe(from)
 expect(n.realm.villages[id]).toBeUndefined()
 expect(forceAt(n,id)).toBeUndefined()
 expect(markers(n,tileById(id,n)!).base).toContain('Camp ruins')
 expect(beginBattle(n,id,1)).toBe(n)
 expect(blocked(n,'outpost',id)).toContain('cannot be settled')
 n.turn=3
 campaignTurn(n,[])
 expect(n.campaign.forces.some(f=>f.origin===id)).toBe(false)
 expect(n.campaign.raid).toBeUndefined()
 n.turn=15
 campaignTurn(n,[])
 n.turn=18
 campaignTurn(n,[])
 expect(n.campaign.forces.some(f=>f.kind==='Automata'&&f.origin)).toBe(true)
})
it('retains camp damage on withdrawal, pays only on victory and leaves deployed parties in play',()=>{
 const {s,id}=encounter(1)
 s.campaign.forces.push({id:s.campaign.serial++,tile:'27,25',goal:CAPITAL,owner:'',kind:'Automata',origin:id,count:10})
 const fight=beginBattle(s,id,1)
 fight.battle!.deploying=false
 fight.battle!.squads.find(u=>u.enemy)!.hp=1
 const n=reload(resolveBattle(fight,'Retreat'))
 expect(n.realm.gold).toBe(s.realm.gold-30)
 expect(forceAt(n,id)?.units?.[0].hp).toBe(1)
 n.realm.armies[0].spent=0
 const again=beginBattle(n,id,1)
 again.battle!.deploying=false
 again.battle!.squads=again.battle!.squads.filter(u=>!u.enemy)
 const win=reload(resolveBattle(again))
 expect(n.research.blueprints).toBeUndefined()
 expect(win.research.blueprints).toEqual(['automata'])
 expect(win.realm.gold).toBe(n.realm.gold+100)
 expect(forceAt(win,id)).toBeUndefined()
 expect(win.campaign.forces.some(f=>f.origin===id)).toBe(true)
})
