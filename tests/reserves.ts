import {initialState} from '../src/game'

// Scenarios that provide their own roster start with all 20 troops in reserve.
export function reserveStart(seed:number){
 const s=initialState(seed)
 s.realm.armies=[]
 s.realm.serial=1
 return s
}
