export const money=(value:number|null)=>value===null?'Нет данных':new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2}).format(value/100);
export const percent=(value:number|null)=>value===null?'Нет данных':new Intl.NumberFormat('ru-RU',{style:'percent',maximumFractionDigits:1}).format(value);
