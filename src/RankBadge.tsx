import type {rank} from './experience'

const stripes={Recruit:0,Seasoned:0,Veteran:1,'Veteran II':1,Elite:2,'Elite II':2,Legendary:3,'Legendary II':3,'Legendary III':3,Immortal:4}

export function RankBadge({name}:{name:ReturnType<typeof rank>['name']}){
 const count=stripes[name]
 if(!count)return null
 const height=8+count*6
 return <svg className="rank-badge" viewBox={`0 0 20 ${height}`} aria-hidden="true">
   <path fill="#161c21" d={`M0 5 10 0 20 5V${height}L10 ${height-4} 0 ${height}Z`}/>
   {Array.from({length:count},(_,i)=>
     <path key={i} fill={name==='Immortal'?'#85ffef':'#ffda68'} transform={`translate(0 ${6*i})`} d="M2 6 10 2 18 6V10L10 6 2 10Z"/>)}
 </svg>
}
