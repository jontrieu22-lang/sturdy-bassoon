import {assemble} from '../src/assembly'
import {train} from '../src/mobilization'
import {initialState} from '../src/game'

// Scenarios that provide their own roster start with all 20 troops in reserve.
export function reserveStart(seed:number){
 const s=initialState(seed)
 s.realm.armies=[]
 s.realm.serial=1
 return s
}

// Finish training in isolation for fixtures that need an army ready on a specific turn.
export function deployed(...args:Parameters<typeof assemble>){
 const s=assemble(...args)
 if(s===args[0])throw Error('Invalid fixture order')
 for(let i=0;i<30&&s.mobilization.queue.length;i++)train(s,[])
 if(s.mobilization.queue.length)throw Error('Training stalled')
 return s
}
