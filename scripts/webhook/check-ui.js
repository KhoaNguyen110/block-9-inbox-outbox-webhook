// HTTP/DB acceptance checks, isolated demo services and an isolated summary stack only.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import express from 'express';
import pg from 'pg';
import { mountAppApi } from '../../webhook/app-api.js';
const base=process.env.UI_CHECK_URL||'http://127.0.0.1:3100';
const source=process.env.UI_CHECK_SOURCE_URL;
const result={at:new Date().toISOString(),manual:[],scenarios:[],library:null};
async function req(route,body,target=base){const r=await fetch(target+route,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(45000)});return {status:r.status,body:await r.json()};}
async function ok(route,body,target=base){const r=await req(route,body,target);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r));return r.body;}
async function wait(fn){const until=Date.now()+60000;for(;;){const value=await fn();if(value)return value;if(Date.now()>until)throw Error('Timed out');await new Promise(r=>setTimeout(r,150));}}
async function snap(label){const d=await ok('/admin/demo/manual');result.manual.push({label,...d});return d.snapshot;}
async function control(role,action){await ok(`/admin/demo/manual/services/${role}/${action}`,{});}
try{
 await ok('/admin/demo/manual/prepare',{reset:true});
 await control('relay','kill');await control('receiver-worker','kill');
 await ok('/admin/demo/manual/complete/J42',{});
 let s=await snap('Relay and worker stopped after complete');assert.equal(s.sender.outbox[0].status,'PENDING');assert.equal(s.receiver.inbox.length,0);
 await control('sender-api','kill');assert.equal((await req('/admin/demo/manual/complete/J43',{})).status,503);
 s=await snap('Sender killed; committed outbox survives');assert.equal(s.sender.outbox[0].status,'PENDING');
 await control('sender-api','start');await control('relay','start');
 await wait(async()=>{const d=await ok('/admin/demo/manual');return d.snapshot.sender.outbox[0].status==='DELIVERED';});
 s=await snap('Delivered while worker is stopped');assert.equal(s.receiver.inbox[0].status,'RECEIVED');assert.equal(s.receiver.video_summaries.length,0);
 await control('receiver-worker','start');await wait(async()=>(await ok('/admin/demo/manual')).snapshot.receiver.inbox[0]?.status==='PROCESSED');
 s=await snap('Worker restarted');assert.equal(s.receiver.video_summaries[0].applied_count,1);
 await control('receiver-api','kill');await ok('/admin/demo/manual/complete/J43',{});
 await wait(async()=>(await ok('/admin/demo/manual')).snapshot.sender.attempts.some(a=>a.event_id==='E43'&&a.outcome==='RETRYABLE'));
 await snap('Receiver killed; relay retries');await control('receiver-api','start');
 await wait(async()=>(await ok('/admin/demo/manual')).snapshot.receiver.video_summaries[0]?.version===2);
 s=await snap('Receiver recovered');assert.equal(s.receiver.video_summaries[0].applied_count,2);
 assert.equal((await req('/admin/demo/manual/services/api/kill',{})).status,400);
 console.log('Manual: Start/Kill all 4 roles; durable pending, received, processed, network retry: PASS');
 if(source){
  const pool=new pg.Pool({connectionString:'postgres://webhook_demo_sender:local-lab-webhook-demo-sender@127.0.0.1:55433/webhook_demo_sender'});
  const app=express();app.use(express.json());mountAppApi(app,{senderDb:pool,summaryBase:source,receiverBase:'http://127.0.0.1:3210',completeJob:async id=>{const r=await req('/jobs/'+encodeURIComponent(id)+'/complete',{},'http://127.0.0.1:3110');return {status:r.status,body:r.body};}});
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const target=`http://127.0.0.1:${server.address().port}`;
  try{
   const video=(await ok('/app/videos',{source_url:'https://example.com/ui-acceptance-'+Date.now(),title:'UI acceptance',transcript:'Nội dung kiểm tra thư viện và lịch sử version trong DB riêng.'},target)).video;
   const jobs=[];
   for(let n=1;n<=2;n++){const job=await ok('/app/summaries',{video_id:video.id,options:{mode:'mock'}},target);await wait(async()=>(await ok(`/app/summaries/${job.job_id}`,undefined,target)).status==='DONE');jobs.push(await ok(`/app/summaries/${job.job_id}`,undefined,target));}
   let history=await ok(`/app/videos/${video.id}/versions`,undefined,target);assert.equal(history.versions.length,2);assert.deepEqual(history.versions.map(v=>v.version),[2,1]);
   for(const job of jobs)await ok(`/app/summaries/${job.job_id}/deliver`,{},target);
   await wait(async()=>(await ok('/admin/demo/manual')).snapshot.receiver.video_summaries.some(v=>v.video_id===video.id&&v.version===2));
   await ok(`/app/summaries/${jobs[1].job_id}/deliver`,{},target);
   history=await ok(`/app/videos/${video.id}/versions`,undefined,target);assert.ok(history.versions.every(v=>v.delivery.status==='DELIVERED'));
   const state=await ok('/admin/demo/manual');const projection=state.snapshot.receiver.video_summaries.find(v=>v.video_id===video.id);assert.equal(projection.summary,jobs[1].summary);assert.equal(projection.applied_count,2);
   const failed=await req('/app/summaries',{video_id:video.id,options:{mode:'real'}},target);assert.equal(failed.status,503);assert.equal((await ok(`/app/videos/${video.id}/versions`,undefined,target)).versions.length,2);
   result.library={passed:true,video_id:video.id,jobs,versions:history.versions,real_without_key:failed};console.log('Library: mock, 2 DB versions, explicit delivery, idempotence, real key guard: PASS');
  } finally{server.closeAllConnections();await new Promise(r=>server.close(r));await pool.end();}
 }
 for(const id of ['H0','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10']){
  const started=await ok('/admin/demo/runs',{scenario_id:id});
  assert.equal((await req('/admin/demo/runs',{scenario_id:id})).status,409);
  assert.equal((await req('/admin/demo/manual/services/relay/kill',{})).status,409);
  const run=await wait(async()=>{const r=await ok(`/admin/demo/runs/${started.run_id}`);return r.status!=='RUNNING'?r:false;});
  result.scenarios.push(run);console.log(id,run.status,run.checks?.length,run.error||'');assert.equal(run.status,'PASS',run.error||id);assert.ok(run.checks.length&&run.checks.every(c=>c.ok));
  if(id==='F3'){assert.ok(run.timeline.some(e=>e.type==='process_kill'&&e.status==='ERROR'));assert.ok(run.timeline.some(e=>e.type==='inbox_committed'&&e.duplicate===true));assert.equal(run.snapshots.at(-1).receiver.video_summaries[0].applied_count,1);}
  await wait(async()=>{const next=await req('/admin/demo/manual/services/relay/kill',{});return next.status===200;});
 }
 result.passed=true;
}catch(error){result.passed=false;result.error=error.stack;console.error(error);process.exitCode=1;}
finally{await mkdir('evidence/ui',{recursive:true});await writeFile('evidence/ui/acceptance.json',JSON.stringify(result,null,2)+'\n');}
