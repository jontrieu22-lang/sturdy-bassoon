export const columns=11,cells=columns*11
// Each row describes the interior between the two deployment lanes.
// # wall, + cover, ^ height, ~ trough. Leave continuous routes along both flanks.
const layouts={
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
export function battlefield(seed:number,fortified:boolean){
 const open=['Ash ravine','Rail junction','Copper heights'] as const
 const layout=fortified?'Foundry gates':open[seed%3]
 const tiles=(symbol:string)=>layouts[layout].flatMap((line,y)=>[...line].flatMap((c,x)=>{
   const row=seed%2?10-y:y
   const col=!fortified&&seed%4>=2?9-x:x+1
   return c===symbol?[row*columns+col]:[]
 }))
 return {layout,walls:tiles('#'),cover:tiles('+'),hills:tiles('^'),troughs:tiles('~')}
}
export function advantage(fortified:boolean,field:boolean,round=1){
 if(fortified)return 'City defense · −1 damage to defenders in columns H–K'
 if(field)return round===1?'Field initiative · +1 AP per attacking squad this round':'Field initiative spent'
 return 'Village skirmish · No side bonus'
}
