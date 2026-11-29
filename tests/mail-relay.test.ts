import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { relayUrl, relayConfigured, signMessage, sendRelay } from '../server/mail-relay.js';

test('HTTPS relay only accepts Google deployment URLs and requires its private key', async () => {
  for (const value of ['http://script.google.com/macros/s/demo/exec', 'https://evil.test/macros/s/demo/exec', 'https://script.google.com.evil.test/macros/s/demo/exec', 'https://script.google.com/macros/s/demo/exec?token=x']) assert.equal(relayUrl(value), null);
  const oldUrl=process.env.MAIL_RELAY_URL, oldSecret=process.env.MAIL_RELAY_SECRET;
  try {
    process.env.MAIL_RELAY_URL='https://script.google.com/macros/s/test-deployment/exec';
    process.env.MAIL_RELAY_SECRET='a'.repeat(64);
    assert.equal(relayConfigured(), true);
    const message={id:'test-message',subject:'Nomad Pulse: prueba',text:'Local test only'};
    let calls=0;
    const fake=(async (_url, options) => { calls++; const payload=JSON.parse(String(options?.body)); assert.equal(payload.signature,signMessage(message,process.env.MAIL_RELAY_SECRET!,payload.timestamp).signature); return new Response(JSON.stringify({ok:true})); }) as typeof fetch;
    await sendRelay(message,fake); assert.equal(calls,1);
    await assert.rejects(sendRelay(message,(async()=>new Response('{"ok":false}')) as typeof fetch));
    await assert.rejects(sendRelay(message,(async()=>new Response('no',{status:503})) as typeof fetch));
  } finally { if(oldUrl===undefined)delete process.env.MAIL_RELAY_URL;else process.env.MAIL_RELAY_URL=oldUrl;if(oldSecret===undefined)delete process.env.MAIL_RELAY_SECRET;else process.env.MAIL_RELAY_SECRET=oldSecret; }
});

test('Google relay authenticates, fixes the recipient and deduplicates accepted messages', () => {
  const key='b'.repeat(64), properties=new Map([['PULSE_SECRET',key],['PULSE_TO','vithsnomad@gmail.com']]);
  const sent:unknown[]=[];let held=false, quota=10;
  const context={Date,Number,JSON,Object,Error,LockService:{getScriptLock:()=>({waitLock(){held=true;},hasLock:()=>held,releaseLock(){held=false;}})},PropertiesService:{getScriptProperties:()=>({getProperty:(k:string)=>properties.get(k),setProperty:(k:string,v:string)=>properties.set(k,v),getProperties:()=>Object.fromEntries(properties),deleteProperty:(k:string)=>properties.delete(k)})},Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(content:string,secret:string)=>[...createHmac('sha256',secret).update(content).digest()]},MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:(value:unknown)=>sent.push(value)},ContentService:{MimeType:{JSON:'application/json'},createTextOutput:(value:string)=>({setMimeType:()=>value})}};
  runInNewContext(readFileSync(new URL('../integrations/google-apps-script/Code.gs',import.meta.url),'utf8')+'\nthis.handler=doPost;',context);
  const handler=(context as typeof context & {handler:(event:unknown)=>string}).handler;
  const request=(payload:unknown)=>JSON.parse(handler({postData:{contents:JSON.stringify(payload)}}));
  const message={id:'test-incident-1',subject:'Nomad Pulse: local test',text:'Local sink only'};
  const payload=signMessage(message,key);
  assert.equal(request({...payload,text:'tampered'}).ok,false);
  assert.equal(request(signMessage(message,key,Date.now()-600000)).ok,false);
  assert.equal(request({...payload,signature:'x'.repeat(64)}).ok,false);
  assert.equal(sent.length,0);
  assert.equal(request({...payload,to:'attacker@example.invalid'}).ok,true);
  assert.equal(request(payload).duplicate,true);
  assert.deepEqual(JSON.parse(JSON.stringify(sent)),[{to:'vithsnomad@gmail.com',subject:message.subject,body:message.text,name:'Nomad Pulse'}]);
  quota=0;
  assert.equal(request(signMessage({...message,id:'test-incident-2'},key)).ok,false);
  assert.equal(properties.has('sent_test-incident-2'),false);
  assert.equal(held,false);
});
