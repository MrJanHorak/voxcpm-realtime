const http=require('http'), fs=require('fs'), assert=require('assert');
const {chromium}=require('playwright');
const html=fs.readFileSync('src/voxcpm_realtime/static/index.html');
let requests=[];
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return;}
 if(req.url==='/api/voices'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify([{id:'first'},{id:'unfinished',error:'Missing voxcpm-voice.json'},{id:'bad_voice',error:'Bad manifest <script>no</script>'}]));return;}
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
  await page.waitForFunction(()=>!document.querySelector('#voice-issues').hidden);
  assert((await page.textContent('#voice-issues')).includes('unfinished: Missing voxcpm-voice.json'));
  assert((await page.textContent('#voice-issues')).includes('bad_voice: Bad manifest <script>no</script>'));
  assert.equal(await page.locator('#voice-issues script').count(),0);
  assert.deepStrictEqual(await page.locator('#voice option').evaluateAll(nodes=>nodes.map(n=>n.value)),['first']);
  await page.locator('#buffer').fill('0.4'); await page.locator('#pause').fill('0.5');
  await page.fill('#text','First phrase.'); await page.click('#add-text'); await page.locator('.queue-text').nth(1).fill('Second phrase.');
  await page.waitForFunction(()=>!document.querySelector('#live').disabled);
  await page.click('#live'); await page.waitForFunction(()=>document.querySelector('#live').textContent==='Queue new text');
  await page.click('#add-text'); await page.locator('.queue-text').nth(2).fill('Third phrase.'); await page.click('#live');
  await page.waitForFunction(()=>document.querySelector('#live-status').textContent==='Playback complete.',null,{timeout:10000});
  assert.deepStrictEqual(requests,['First phrase.','Second phrase.','Third phrase.']);
  assert.equal(await page.textContent('#raw'),'0.05 s');
  assert.equal(await page.textContent('#watermark'),'0.04 s');
  assert.equal(await page.textContent('#duration'),'3.00 s');
  assert.notEqual(await page.textContent('#first'),'—');
  const starts=await page.evaluate(()=>window.scheduledStarts);
  assert(starts[0]>=.4 && starts[1]-starts[0]>=1.5);
  assert.deepStrictEqual(await page.locator('.queue-text').evaluateAll(nodes=>nodes.map(n=>n.value)),['First phrase.','Second phrase.','Third phrase.']);
  await page.fill('#notes','First run sounded clear.'); await page.locator('#buffer').fill('0.2');
  await page.click('#live');
  await page.waitForFunction(()=>document.querySelector('#live-status').textContent==='Playback complete.',null,{timeout:10000});
  await page.fill('#notes','Second run was smoother.');
  assert.equal(requests.length,6);
  assert.equal(await page.locator('#compare-a').inputValue(),'0');
  assert.equal(await page.locator('#compare-b').inputValue(),'1');
  const bufferCells=await page.locator('#compare-body tr').filter({has:page.getByRole('rowheader',{name:'Initial buffer'})}).locator('td').allTextContents();
  assert.deepStrictEqual(bufferCells,['0.40 s','0.20 s']);
  const noteCells=await page.locator('#compare-body tr').filter({has:page.getByRole('rowheader',{name:'Notes'})}).locator('td').allTextContents();
  assert.deepStrictEqual(noteCells,['First run sounded clear.','Second run was smoother.']);
  const downloadPromise=page.waitForEvent('download'); await page.click('#export'); const download=await downloadPromise;
  const saved=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(saved.runs.length,2); assert.equal(saved.runs[0].notes,'First run sounded clear.');
  assert.equal(saved.runs[1].notes,'Second run was smoother.'); assert.equal(saved.runs[0].items.length,3);
  assert.equal(saved.runs[1].settings.initial_buffer_seconds,0.2); assert.equal(saved.runs[1].status,'complete');
  await page.fill('#text','Changed');
  await page.locator('#import').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});
  await page.waitForFunction(()=>document.querySelector('#file-status').textContent.startsWith('Restored'));
  assert.equal(await page.inputValue('#text'),'First phrase.');
  assert.deepStrictEqual(await page.locator('#compare-body tr').filter({has:page.getByRole('rowheader',{name:'Notes'})}).locator('td').allTextContents(),noteCells);
  await page.locator('#import').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.waitForFunction(()=>document.querySelector('#file-status').textContent.startsWith('Could not restore'));
  assert.equal(await page.inputValue('#text'),'First phrase.');
  await page.click('#live'); await page.waitForFunction(()=>!document.querySelector('#stop').disabled); await page.click('#stop');
  await page.waitForFunction(()=>document.querySelector('#live').textContent==='Speak live');
  const stoppedDownload=page.waitForEvent('download'); await page.click('#export');
  const stopped=JSON.parse(fs.readFileSync(await (await stoppedDownload).path(),'utf8'));
  assert.equal(stopped.runs.at(-1).status,'stopped'); assert.equal(stopped.queue.length,3);
  console.log('Reusable queue, streaming, settings and JSON round trip passed');
 } finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
