const http=require('http'), fs=require('fs'), assert=require('assert');
const {chromium}=require('playwright');
const html=fs.readFileSync('src/voxcpm_realtime/static/index.html');
let requests=[];
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return;}
 if(req.url==='/api/voices'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify([{id:'first'}]));return;}
 if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ready:true,voice:'first',mode:'streaming'}));return;}
 if(req.url==='/api/stream'){
  let body='';req.on('data',x=>body+=x);req.on('end',()=>{
   requests.push(JSON.parse(body).text); res.writeHead(200,{'Content-Type':'application/x-ndjson'});
   const pcm=Buffer.alloc(96000,1).toString('base64');
   res.write(JSON.stringify({type:'audio',pcm,audio_seconds:1,generation_seconds:.1,timings:{first_raw_seconds:.05,watermark_seconds:.04}})+'\n');
   setTimeout(()=>res.end(JSON.stringify({type:'done',audio_seconds:1,generation_seconds:.3,timings:{first_raw_seconds:.05,watermark_seconds:.04}})+'\n'),200);
  });return;
 }
 res.writeHead(404);res.end();
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{}),headless:true});
 try{
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   window.scheduledStarts=[];
   window.AudioContext=class {
    constructor(){this.t=performance.now();this.state='running';this.destination={};}
    get currentTime(){return (performance.now()-this.t)/1000;}
    async resume(){} async close(){} createGain(){return {gain:{value:1},connect(){}};}
    createBuffer(ch,n,sr){return {duration:n/sr,getChannelData(){return new Float32Array(n);}};}
    createBufferSource(){let self=this;return {connect(){},start(when){window.scheduledStarts.push(when);this.timer=setTimeout(()=>this.onended?.(),Math.max(0,(when-self.currentTime)*1000)+1000);},stop(){clearTimeout(this.timer);this.onended?.();}};}
   };
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.locator('#buffer').fill('0.4'); await page.locator('#pause').fill('0.5');
  await page.fill('#text','First phrase.'); await page.waitForFunction(()=>!document.querySelector('#live').disabled);
  await page.click('#live'); await page.waitForFunction(()=>document.querySelector('#live').textContent==='Add to queue');
  await page.fill('#text','Second phrase.'); await page.click('#live');
  await page.waitForFunction(()=>document.querySelector('#live-status').textContent==='Playback complete.',null,{timeout:10000});
  assert.deepStrictEqual(requests,['First phrase.','Second phrase.']);
  assert.equal(await page.textContent('#raw'),'0.05 s');
  assert.equal(await page.textContent('#watermark'),'0.04 s');
  assert.equal(await page.textContent('#duration'),'2.00 s');
  assert.notEqual(await page.textContent('#first'),'—');
  const starts=await page.evaluate(()=>window.scheduledStarts);
  assert(starts[0]>=.4 && starts[1]-starts[0]>=1.5);
  console.log('Browser queue, progressive playback and timing checks passed');
 } finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
