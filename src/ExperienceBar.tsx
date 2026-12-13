import type {companyHealth} from './armyStatus'

type UnitStatus=ReturnType<typeof companyHealth>['units'][number]
type Props={unit:UnitStatus;summary?:false}|{unit:UnitStatus|undefined;summary:true}

export function ExperienceBar({unit,summary}:Props){
 if(!unit)return <span className="unit-xp">All units at max rank</span>
 const {code,xp,promotion}=unit
 const target=promotion?.target??xp
 const detail=promotion?promotion.remaining+' to '+promotion.name:'Max rank'
 return <span className="unit-xp">
   <progress aria-label={code+' experience'} aria-valuetext={xp+' XP · '+detail} value={xp} max={target}/>
   <span className="xp-caption">
     <strong>{summary&&code+' · '}{xp}{promotion&&'/'+target} XP</strong>
     <span>{detail}</span>
   </span>
 </span>
}
