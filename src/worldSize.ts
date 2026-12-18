// Both maps use the same axial coordinates for Ironhaven and the opening
// rings. The smaller map has its own dense tile array and layout.
export const formats={
 quick:{name:'Quick conquest',size:21,min:15,max:35,villages:12,camps:4},
 grand:{name:'Grand world',size:50,min:0,max:49,villages:28,camps:8}
}
export type WorldFormat=keyof typeof formats
export const bounds=(s:{compact?:boolean})=>s.compact?formats.quick:formats.grand
export function onMap(s:{compact?:boolean},q:number,r:number){
 const {min,max}=bounds(s)
 return q>=min&&q<=max&&r>=min&&r<=max
}
