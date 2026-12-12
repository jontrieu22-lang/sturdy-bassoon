import type {Role} from './battle'
export const prices={line:15,rider:25,battery:35}
export const kinds=Object.keys(prices) as Role[]
export const materialCosts:Record<Role,number>={line:0,rider:30,battery:50}
