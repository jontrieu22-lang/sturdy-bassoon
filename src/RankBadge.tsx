import {ranks,type rank} from './experience'

type RankName=ReturnType<typeof rank>['name']
const star='M12 1 15 8 23 9 17 14 19 22 12 18 5 22 7 14 1 9 9 8Z'
const chevron='M2 12 12 5 22 12V19L12 12 2 19Z'

// Use silhouettes as well as metal colors. The smallest map badge is 13px.
const insignia={
 Seasoned:<path fill="#f5ac71" d="M4 9H20V15H4Z"/>,
 Veteran:<path fill="#e6f3ff" d={chevron}/>,
 'Veteran II':<path fill="#e6f3ff" d="M2 8 12 1 22 8V14L12 7 2 14ZM2 17 12 10 22 17V23L12 16 2 23Z"/>,
 Elite:<path fill="#ffda68" fillRule="evenodd" d="M12 1 22 12 12 23 2 12ZM12 8 8 12 12 16 16 12Z"/>,
 'Elite II':<path fill="#ffda68" d="M12 0 20 5 12 10 4 5ZM12 13 20 18 12 23 4 18Z"/>,
 Legendary:<path fill="#ffe483" d={star}/>,
 'Legendary II':<g fill="#ffe483"><path d={star} transform="translate(2.4 0) scale(.8)"/><path d="M4 19H20V23H4Z"/></g>,
 'Legendary III':<g fill="#ffe483"><path d={star} transform="translate(4 -1) scale(.67)"/><path d="M3 14H21V17H3ZM3 20H21V23H3Z"/></g>,
 Immortal:<path fill="#85ffef" d="M1 5 7 10 12 1 17 10 23 5 20 16H4ZM4 19H20V23H4Z"/>
} satisfies Record<Exclude<RankName,'Recruit'>,React.ReactNode>

export function RankBadge({name}:{name:RankName}){
 if(name==='Recruit')return null
 return <svg className="rank-badge" data-rank={name} viewBox="-2 -2 28 28" aria-hidden="true">
   <title>{name}</title>
   <rect x="-2" y="-2" width="28" height="28" rx="5" fill="#101b20"/>
   {insignia[name]}
 </svg>
}

export function RankKey(){
 return <details className="rank-key">
   <summary>Rank insignia and XP</summary>
   <ol>{ranks.map(({name,xp,reward})=><li key={name}>
     <RankBadge name={name}/><b>{name}</b><span>{xp} XP</span>
     <small>{reward||'Starts without insignia'}</small>
   </li>)}</ol>
 </details>
}
