'use strict';
const assert=require('node:assert/strict');
const {startServer}=require('./e2e_server');
const {launchBrowser}=require('./e2e_cdp');
(async()=>{
  const srv=await startServer();let cdp;
  try {
    cdp=await launchBrowser({headless:true});const base=srv.url||srv.baseUrl;
    await cdp.navigate(base+'/demo-user');await cdp.waitForSelector('#app-workspace',{visible:true,timeout:10000});
    for(const [w,h] of [[1440,900],[375,812]]) {
      await cdp.setViewport(w,h,w<768);
      for(const mode of ['sales','count','profit','baki']) {
        await cdp.evalFn(()=>switchTab('dashboard'));
        const state=await cdp.evalFn(()=>JSON.stringify(captureState()));
        await cdp.evalFn(mode=>document.getElementById('kpi-link-'+mode).scrollIntoView({block:'center'}),mode);
        await cdp.click('#kpi-link-'+mode);
        assert(await cdp.isVisible(mode==='baki'?'#tab-baki':'#tab-transactions'),mode+' navigation');
        if(mode!=='baki') {
          assert(await cdp.isVisible('#kpi-detail-panel'));
          assert(await cdp.evalFn(mode=>kpiDetailMode===mode,mode));
          await cdp.click('#kpi-clear-filter');
          assert(await cdp.evalFn(()=>kpiDetailMode===null));
        }
        assert.equal(await cdp.evalFn(()=>JSON.stringify(captureState())),state);
        assert(await cdp.evalFn(()=>document.documentElement.scrollWidth<=window.innerWidth),'viewport overflow');
        console.log('PASS',w,mode);
      }
    }
  } finally {if(cdp)await cdp.close().catch(()=>{});if(srv.stop)await srv.stop().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
