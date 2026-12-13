import {seededRandom} from './random'
export const columns=11,cells=columns*11
// Each row describes the interior between the two deployment lanes.
// # wall, + cover, ^ height, ~ trough. Leave continuous routes along both flanks.
const layouts={
 'Bridge crossing':[
  '..+...+..','.^..#..^.','..+.~.+..','...#.#...','.+..~..+.',
  '..+...+..','.+..~..+.','...#.#...','..+.~.+..','.^..#..^.','..+...+..'],
 'Foundry gates':[
  '..+...^..','.^..+..#.','...~~.#.+','..#..+..+','.+..#..#.',
  '...+...+.','..~...#..','.+.#..+.^','.^..~..#.','..+..^..+','...~..+..'],
 'Ash ravine':[
  '.^..+....','..+#..~+.','....~~..^','.+~..#.+.','.^..~..#.',
  '...+~+...','..#..~.^.','.+..#.~+.','.^.~~....','..~..#+..','...+...^.'],
 'Rail junction':[
  '..+...^..','.^..#..+.','..+.#.~..','...~..#.+','.+.##..^.',
  '...+...+.','.^..##.+.','.+#..~...','..~.#.+..','.+..#..^.','..^...+..'],
 'Copper heights':[
  '...+...^.','.^..~.+..','..^+#..^.','.+..~..+.','..#..+...',
  '..+.^.^..','...+..#..','.+..~..+.','.^..#+^..','..+.~..^.','.^...+...']
}
// Use each district as a guide, then vary individual features around their anchors.
function connected(walls:number[]){
 const seen=new Set([0])
 for(const p of seen){
   for(const q of [p-1,p+1,p-columns,p+columns]){
     if(q>=0&&q<cells&&Math.abs(q%columns-p%columns)<=1&&!walls.includes(q))seen.add(q)
   }
 }
 return seen.size===cells-walls.length
}
export function battlefield(seed:number,fortified:boolean,bridge=false){
 const random=seededRandom(seed)
 const open=['Ash ravine','Rail junction','Copper heights'] as const
 const layout=bridge?'Bridge crossing':fortified?'Foundry gates':open[Math.floor(random()*open.length)]
 const flip=random()<.5,mirror=!fortified&&random()<.5
 const occupied=new Set<number>()
 const walls:number[]=[],cover:number[]=[],hills:number[]=[],troughs:number[]=[]
 for(const [symbol,group] of [['#',walls],['~',troughs],['^',hills],['+',cover]] as const){
   layouts[layout].forEach((line,y)=>[...line].forEach((c,x)=>{
     if(c!==symbol)return
     const options:number[]=[]
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
       const row=(flip?10-y:y)+dy,col=(mirror?9-x:x+1)+dx
       const p=row*columns+col
       if(row<0||row>10||col<1||col>9||occupied.has(p))continue
       if((symbol==='#'||symbol==='~')&&(col===1||col===9||row===0||row===10))continue
       if(bridge&&(symbol==='#'||symbol==='~')&&(row===5||col<3||col>7))continue
       options.push(p)
     }
     while(options.length){
       const p=options.splice(Math.floor(random()*options.length),1)[0]
       if(symbol==='#'&&!connected([...walls,p]))continue
       occupied.add(p)
       group.push(p)
       break
     }
   }))
 }
 return {layout,walls,cover,hills,troughs}
}
export function advantage(fortified:boolean,field:boolean,round=1){
 if(fortified)return 'City defense · −1 damage to defenders in columns H–K'
 if(field)return round===1?'Field initiative · +1 AP per attacking squad this round':'Field initiative spent'
 return 'Village skirmish · No side bonus'
}
