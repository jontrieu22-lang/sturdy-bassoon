import {seededRandom} from './random'
export const columns=11,cells=columns*11
// Staggered elevated positions leave both deployment lanes and the center
// of every formation open. The pair on the first plot anchors both flanks.
export const towerPositions=[[2,3],[2,7],[3,1],[3,9],[2,0],[2,10],[3,4],[3,6]].map(([x,y])=>y*columns+x)
export const range=(a:number,b:number)=>Math.abs(a%columns-b%columns)+Math.abs(Math.floor(a/columns)-Math.floor(b/columns))
// Each row describes the interior between the two deployment lanes.
// # wall, + cover, ^ height, ~ trough. Leave continuous routes along both flanks.
const layouts={
 'Larkspur fields':[
  '..+...+..','..^...^..','...#.#...','.+.....+.','.........',
  '....+....','.........','.+.....+.','...#.#...','..^...^..','..+...+..'],
 'Frostwater pass':[
  '..+...+..','.^.~~~.^.','...~~~...','..+...+..','...~~~...',
  '..#~~~#..','...~~~...','..+...+..','...~~~...','.^.~~~.^.','..+...+..'],
 'Brassmarket':[
  '.+.....+.','..##.##..','..#...#..','.+..+..+.','..##.##..',
  '.+.....+.','..##.##..','.+..+..+.','..#...#..','..##.##..','.+.....+.'],
 'Cinder quarry':[
  '....+....','...^^^...','..^...^..','.^..+..^.','..#.~.#..',
  '..+.~.+..','..#.~.#..','.^..+..^.','..^...^..','...^^^...','....+....'],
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
export const openLayouts=['Larkspur fields','Frostwater pass','Brassmarket','Cinder quarry','Ash ravine','Rail junction','Copper heights'] as const
export type OpenLayout=typeof openLayouts[number]
export const terrainNotes:Record<keyof typeof layouts,string>={
 'Larkspur fields':'Open grassland. The clear middle lanes favor long cavalry runs.',
 'Frostwater pass':'Ice troughs slow movement. Cross through the two gaps or skirt the edges.',
 'Brassmarket':'Blocks of ruins break sight lines. Watch the long central street.',
 'Cinder quarry':'Ridges overlook a sunken basin. Hold the rim for extra range.',
 'Ash ravine':'Scattered troughs slow the advance. Look for a dry route.',
 'Rail junction':'Ruins interrupt the center. Use the flanks to find a clear shot.',
 'Copper heights':'Scattered hills give ranged units extra reach.',
 'Bridge crossing':'The central crossing is clear. Watch both approaches.',
 'Foundry gates':'The defenders hold the fortified deployment lanes.'
}
export function differentLayout(current:string|undefined,seed:number){
 const options=openLayouts.filter(name=>name!==current)
 return options[Math.floor(seededRandom(seed)()*options.length)]
}

function connected(walls:number[]){
 const seen=new Set([0])
 for(const p of seen){
   for(const q of [p-1,p+1,p-columns,p+columns]){
     if(q>=0&&q<cells&&Math.abs(q%columns-p%columns)<=1&&!walls.includes(q))seen.add(q)
   }
 }
 return seen.size===cells-walls.length
}
export function battlefield(seed:number,fortified:boolean,bridge=false,preferred?:OpenLayout){
 const random=seededRandom(seed)
 const layout=bridge?'Bridge crossing':fortified?(random()<.5?'Foundry gates':'Brassmarket'):
   preferred??openLayouts[Math.floor(random()*openLayouts.length)]
 // Shift whole rows together so each district keeps recognizable routes.
 const fixed=['Larkspur fields','Frostwater pass','Brassmarket','Cinder quarry'].includes(layout)
 const flip=random()<.5,mirror=!fortified&&random()<.5
 const rows=[...layouts[layout]]
 if(fixed){
   for(const [a,b] of [[2,3],[7,8]]){
     if(random()<.5)[rows[a],rows[b]]=[rows[b],rows[a]]
   }
 }
 const occupied=new Set<number>()
 const walls:number[]=[],cover:number[]=[],hills:number[]=[],troughs:number[]=[]
 for(const [symbol,group] of [['#',walls],['~',troughs],['^',hills],['+',cover]] as const){
   rows.forEach((line,y)=>[...line].forEach((c,x)=>{
     if(c!==symbol)return
     const options:number[]=[]
     const radius=fixed&&symbol!=='+'?0:1
     for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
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
export function advantage(fortified:boolean,defending=false,round=1){
 const side=defending?'Enemy attackers':'Your attackers'
 const initiative=round===1?side+' · +1 AP in round 1':'Opening bonus spent'
 return initiative+(fortified?' · Defenders take −1 damage in '+(defending?'A–D':'H–K'):'')
}
