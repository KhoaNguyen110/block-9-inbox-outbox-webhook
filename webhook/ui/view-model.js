export function timelineInOrder(items = []) { return [...items].sort((a,b)=>(Date.parse(a.at)||0)-(Date.parse(b.at)||0)||(a.sequence||0)-(b.sequence||0)); }
export function stepStates(snapshot, responses = []) {
 const s=snapshot?.sender||{},r=snapshot?.receiver||{};
 const states=Object.fromEntries(['client','sender-api','outbox','relay','receiver-api','inbox','worker','projection'].map(k=>[k,{state:'idle',label:'Chưa có bằng chứng'}]));
 if(responses.length){const ok=responses.filter(x=>x.status>=200&&x.status<300).length;states.client={state:ok?'success':'error',label:`${responses.length} response · ${ok} thành công`};}
 if(s.jobs?.length)states['sender-api']={state:s.jobs.some(j=>j.status==='DONE')?'success':'idle',label:s.jobs.map(j=>`${j.job_id} ${j.status}`).join(' · ')};
 if(s.outbox?.length)states.outbox={state:s.outbox.some(e=>e.status==='DEAD')?'error':s.outbox.some(e=>e.status==='PENDING')?'warn':'success',label:s.outbox.map(e=>`${e.event_id} ${e.status}`).join(' · ')};
 const a=s.attempts?.at(-1);if(a)states.relay={state:a.outcome==='ACKNOWLEDGED'?'success':['RETRYABLE','REJECTED'].includes(a.outcome)?'error':a.outcome==='UNKNOWN'?'warn':'running',label:a.outcome+(a.http_status?` · HTTP ${a.http_status}`:'')};
 if(r.inbox?.length){states['receiver-api']={state:'success',label:'Inbox đã commit'};states.inbox={state:r.inbox.some(i=>i.status==='RECEIVED')?'warn':'success',label:r.inbox.map(i=>`${i.event_id} ${i.status}`).join(' · ')};if(r.inbox.some(i=>i.status==='PROCESSED'))states.worker={state:'success',label:'Đã commit xử lý'};}
 else {const rejected=responses.filter(x=>x.url?.includes('/webhooks/')&&x.status>=400);if(rejected.length)states['receiver-api']={state:'error',label:`Từ chối HTTP ${[...new Set(rejected.map(x=>x.status))].join(', ')}`};}
 if(r.video_summaries?.length)states.projection={state:'success',label:r.video_summaries.map(v=>`${v.video_id} v${v.version} · áp dụng ${v.applied_count}`).join(' · ')};
 return states;
}
