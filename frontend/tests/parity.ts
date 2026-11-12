import {readFileSync} from 'node:fs';
import {analyze} from '../src/domain/analytics';
import type {Deal,Scope} from '../src/domain/contracts';
const cases=JSON.parse(readFileSync(process.argv[2]||new URL('./parity-cases.json',import.meta.url),'utf8')) as {deals:Deal[];scope:Scope;expected:object}[];
for(const [index,item] of cases.entries()){
  const actual=analyze(item.deals,item.scope,1,'73000000-0000-4000-8000-000000000001','2026-10-17T00:00:00Z');
  if(JSON.stringify(actual)!==JSON.stringify(item.expected)){
    // JSON field order differs between implementations; compare canonical objects.
    const canonical=(value:unknown):string=>value&&typeof value==='object'?Array.isArray(value)?`[${value.map(canonical).join(',')}]`:`{${Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')}}`:JSON.stringify(value);
    if(canonical(actual)!==canonical(item.expected))throw Error(`Parity failed for case ${index}:\n${JSON.stringify(actual)}\n${JSON.stringify(item.expected)}`);
  }
}
console.log(`${cases.length} Python/TypeScript parity cases passed`);
