// Sample the illustrated sheet with a small gutter around each silhouette.
const frames={
 line:[30,0,400,408],rider:[410,0,398,408],battery:[812,0,432,408],
 redline:[0,416,398,412],redrider:[416,416,397,412],redbattery:[826,416,428,412],
 boiler:[0,839,410,413],ruin:[412,839,401,413],crates:[821,839,433,413]
} as const
export function pieceStyle(name:keyof typeof frames){
 const [x,y,w,h]=frames[name]
 return {
   backgroundSize:(1254/w*100)+'% '+(1254/h*100)+'%',
   backgroundPosition:(100*x/(1254-w))+'% '+(100*y/(1254-h))+'%',
 }
}
export function Piece({name,flip=false}:{name:keyof typeof frames,flip?:boolean}){
 return <span aria-hidden="true" className="piece" style={{...pieceStyle(name),transform:flip?'scaleX(-1)':undefined}}/>
}
