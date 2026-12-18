import type {State} from './game'
import type {Research} from './research'

// A specialization keeps its next project available alongside the random hand.
// The projects are existing breakthroughs in prerequisite order.
export const paths={
 cavalry:{name:'Cavalry',route:['cavalry','terrain'],signature:'cavalry',
   effect:'Light companies of up to eight units with a Courier gain 1 march AP.'},
 industry:{name:'Industry',route:['metallurgy','steam','mass-production'],signature:'steam',
   effect:'Each training center with a Workshop gains 1 training point per turn.'},
 artillery:{name:'Artillery',route:['militia','metallurgy','artillery','siegecraft'],signature:'artillery',
   effect:'Bring Arc artillery to a capital assault to remove two defending units.'}
}
export type Path=keyof typeof paths
export const pathKeys=Object.keys(paths) as Path[]
export const pathBonus=8
export function nextProject(r:Research){
 return r.path&&paths[r.path].route.find(id=>!r.completed.includes(id))
}
export function specialized(s:State,path:Path){
 return s.research?.path===path&&s.research.completed.includes(paths[path].signature)
}
export function choosePath(s:State,path:Path):State{
 if(s.battle||s.incoming?.length||s.campaign.result||!pathKeys.includes(path)||!s.research.completed.length||s.research.path)return s
 return {...s,research:{...s.research,path}}
}
