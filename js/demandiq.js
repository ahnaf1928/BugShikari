(function(root){
 'use strict';
 const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
 const methods={last:h=>h.at(-1)||0,mean7:h=>mean(h.slice(-7)),mean28:h=>mean(h.slice(-28)),seasonal7:h=>h.length>=7?h.at(-7):mean(h),trend:h=>{const a=h.slice(-14),n=a.length,x=(n-1)/2,y=mean(a),den=a.reduce((s,_,i)=>s+(i-x)**2,0);return den?Math.max(0,y+(a.reduce((s,v,i)=>s+(i-x)*(v-y),0)/den)*(n-x)):y;}};
 function validate(h){if(!Array.isArray(h)||h.some(x=>!Number.isFinite(x)||x<0))throw Error('Invalid demand series');}
 function select(h){validate(h);if(!h.length)return {value:0,method:'none'};const recent=h.slice(-28),positive=recent.filter(x=>x>0).length;if(!positive)return {value:0,method:'zero'};if(positive<=recent.length/2)return {value:methods.mean28(h),method:'mean28-intermittent'};if(h.length<14)return {value:methods.mean7(h),method:'mean7'};
 // Select using only pre-origin observations; evaluation below uses nested walk-forward origins.
 const candidates=['mean7','last','seasonal7','trend','mean28'];const start=Math.max(7,h.length-21);let best='mean7',score=Infinity;
 for(const name of candidates){let loss=0;for(let i=start;i<h.length;i++)loss+=Math.abs(methods[name](h.slice(0,i))-h[i]);if(loss<score-1e-9){score=loss;best=name;}}
 return {value:Math.max(0,methods[best](h)),method:best};}
 const forecast=h=>select(h).value;
 function dailySeries(logs,pid,today,day,max=90){if(!Array.isArray(logs)||!Number.isInteger(today)||!Number.isInteger(max)||max<1||max>366)return [];const buckets=new Map(),seen=new Set();for(const x of logs){if(!x||x.pid!==pid||!Number.isFinite(x.ts)||!Number.isFinite(x.qty)||x.qty<=0)continue;const d=day(x.ts);if(!Number.isInteger(d)||d>=today||d<today-max)continue;if(x.txId){if(seen.has(x.txId))continue;seen.add(x.txId);}buckets.set(d,(buckets.get(d)||0)+x.qty);}if(!buckets.size)return [];const first=Math.min(...buckets.keys());return Array.from({length:today-first},(_,i)=>buckets.get(first+i)||0);}
 function evaluate(a){validate(a);let e=0,b=0,sum=0,n=0,bias=0;for(let i=7;i<a.length;i++){const f=forecast(a.slice(0,i));e+=Math.abs(f-a[i]);b+=Math.abs(a[i-1]-a[i]);bias+=f-a[i];sum+=a[i];n++;}return {n,mae:n?e/n:null,wape:sum?100*e/sum:null,baselineWape:sum?100*b/sum:null,bias:n?bias/n:null};}
 const api={forecast,select,dailySeries,evaluate};if(typeof module==='object')module.exports=api;else root.KarbaarDemand=api;
})(typeof globalThis==='object'?globalThis:this);
