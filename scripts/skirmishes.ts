import {initialState} from '../src/game'
import {type Role,practiceMap,resourcesLeft,exercise,chooseDemoRoster,inRange,damage,remaining,moveCosts,range,nextRound,act,role,canAct,coverLevel,result,roles} from '../src/battle'
import {startCombat,formation} from '../src/deployment'
import {openLayouts} from '../src/battleMap'
const line='line', rider='rider',gun='battery', sap='sapper'
const teams:Record<string,Role[]>={
 mixed:[line,rider,rider,gun,line,sap,sap],
 muskets:Array(8).fill(line),
 couriers:Array(6).fill(rider),
 artillery:[...Array(5).fill(gun),line,line],
 sappers:[...Array(5).fill(sap),line,line],
 mobile:[line,line,...Array(5).fill(rider)],
 onegun:[line,line,rider,rider,rider,rider,gun],
 twoguns:[line,line,rider,rider,sap,gun,gun]
}
export function battles(seeds=12,includeBridge=true){
const results=[]
for(let i=1;i<=seeds;i++)for(const bridge of [false,true]){
 if(bridge&&!includeBridge)continue
 const seed=Math.imul(0x9e3779b1,i)>>>0
 const world=exercise(initialState(42),bridge,seed,true)
 if(!bridge)world.battle=practiceMap(world.battle!,openLayouts[(i-1)%openLayouts.length],seed)
 for(const [team,roster] of Object.entries(teams)){
  if(resourcesLeft(roster)<0)throw new Error(team+' exceeds the practice budget')
  let b=startCombat(formation(chooseDemoRoster(world,roster).battle!,'Wedge')),plays=0,strikes=0,hitOn=0
  const hp=b.squads.filter(u=>!u.enemy).map(u=>u.hp)
  const firstShots=b.squads.filter(u=>!u.enemy&&b.squads.some(v=>v.enemy&&inRange(b,u,v.pos))).length
  while(!result(b)&&b.round<=16){
   for(const unit of b.squads.filter(u=>!u.enemy)){
    const u=b.squads.find(v=>v.id===unit.id)!
    if(!canAct(b,u)||result(b))continue
    const spec=roles[role(u)],foes=b.squads.filter(v=>v.enemy)
    let best=-1e3,where=u.pos,aim
    const opts=moveCosts(b,u)
    opts.set(u.pos,0)
    for(const [pos,cost] of opts){
     const probe={...u,pos,ap:u.ap-cost}
     for(const v of foes){
      const d=range(pos,v.pos),hit=inRange(b,probe,v.pos),loss=hit?damage(b,probe,v):0
      const score=hit?100+(loss>=v.hp?70:0)+loss*6+coverLevel(b,pos)*3+d*.5-cost*.2:-Math.abs(d-(spec.max-1))+coverLevel(b,pos)*.7-cost*.1
      if(score>best){best=score;where=pos;aim=hit?v:undefined}
     }
    }
    if(where!==u.pos){b=act(b,u.id,where);plays++}
    if(aim){b=act(b,u.id,aim.pos);strikes++;hitOn ||= b.round;plays++}
   }
   if(!result(b))b=nextRound(b)
  }
  results.push({team,seed,layout:b.layout,hp,units:roster.length,unused:resourcesLeft(roster),round:b.round,win:result(b),losses:roster.length-remaining(b)/5,plays,strikes,firstShots,hitOn})
 }
}
return results
}
