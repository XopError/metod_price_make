import type {DealCreate,Scope} from './contracts';
export function invalid(message:string,path=''):never {
  throw {error:{code:'VALIDATION_ERROR',message,fields:path?[{path,code:'VALIDATION_ERROR',message}]:[],requestId:crypto.randomUUID()}};
}
export function moneyInput(text:string):number {
  const value=text.trim().replace(',','.');
  if(!/^\d+(\.\d{1,2})?$/.test(value))invalid('Укажите цену в рублях, не более двух знаков после запятой','priceMinor');
  const [whole,fraction='']=value.split('.'),minor=Number(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')));
  if(!Number.isSafeInteger(minor)||minor<1||minor>1e12)invalid('Цена должна быть больше нуля и не больше 10 млрд рублей','priceMinor');
  return minor;
}
export function businessDate(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function validDate(text:string){return /^\d{4}-\d{2}-\d{2}$/.test(text)&&!Number.isNaN(Date.parse(text))&&new Date(text).toISOString().slice(0,10)===text;}
export function validateScope(scope:Scope){
  if(!scope.productKey||scope.currency!=='RUB'||!Number.isInteger(scope.termMonths)||scope.termMonths<1||scope.termMonths>120)invalid('Выберите пакет и срок от 1 до 120 месяцев');
  if((scope.dateFrom&&!validDate(scope.dateFrom))||(scope.dateTo&&!validDate(scope.dateTo))||(scope.dateFrom&&scope.dateTo&&scope.dateFrom>scope.dateTo))invalid('Проверьте период анализа');
}
export function validateDeal(input:DealCreate){
  validateScope(input);
  if(!Number.isSafeInteger(input.priceMinor)||input.priceMinor<1||input.priceMinor>1e12)invalid('Некорректная цена','priceMinor');
  if(!['purchase','refusal'].includes(input.outcome))invalid('Выберите результат','outcome');
  if(!validDate(input.occurredOn)||input.occurredOn>businessDate())invalid('Укажите корректную дату не позже сегодняшней','occurredOn');
  if((input.comment?.trim().length||0)>1000)invalid('Комментарий — до 1000 символов','comment');
}
export function message(error:unknown):string {return typeof error==='string'?error:(error as {error?:{message?:string}})?.error?.message||(error instanceof Error?error.message:'Не удалось выполнить запрос. Попробуйте ещё раз.');}
