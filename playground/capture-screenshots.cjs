const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
 const page = await browser.newPage({ viewport: { width: 1920, height: 1200 }, deviceScaleFactor: 1 });
 const out = process.argv[2];
 page.on('pageerror', e => console.log('Browser error:', e.message));
 page.on('console', m => { if(m.type()==='error') console.log('Console:',m.text()); });
 try {
  await page.goto('http://127.0.0.1:9400/wp-admin/themes.php?page=wpigma', { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (page.url().includes('wp-login.php')) {
   await page.locator('#user_login').fill('admin');
   await page.locator('#user_pass').fill('password');
   await page.locator('#wp-submit').click();
  }
  await page.locator('.wpigma-frame-navigator').waitFor({timeout: 60000});
  await page.waitForFunction(() => window.wp?.data?.select('wpigma/canvas')?.getCanvas(0)?.frames?.length, null, { timeout: 60000 });
  await page.evaluate(async () => {
   const { select, dispatch } = wp.data;
   const c = select('wpigma/canvas').getCanvas(0);
   const d = dispatch('wpigma/canvas');
   const posts = await wp.data.resolveSelect('core').getEntityRecords('postType','page',{context:'edit',per_page:100,status:'publish'});
   const home = posts.find(p=>p.title.raw==='Studio home') || posts.find(p=>p.title.rendered==='Studio home') || posts[0];
   const base = c.frames[0];
   const send = a => d.change(0,a);
   await send({type:'update',id:base.id,patch:{name:'Style book',x:24,y:24,width:680,height:850,heightMode:'auto'}});
   if(home) await send({type:'add',frame:{...base,id:'desktop-home',name:'Studio home · Desktop',source:'post',record:'page:'+home.id,width:1024,height:850,heightMode:'auto',x:740,y:24}});
   await send({type:'add',frame:{...base,id:'mobile-home',name:'Studio home · Mobile',source:home?'post':'style-book',record:home?'page:'+home.id:'',width:390,height:850,heightMode:'auto',x:1820,y:24}});
   await send({type:'mode',mode:'canvas'});
   await send({type:'zoom',zoom:55});
   await send({type:'select',id:base.id});
   dispatch('wpigma/selection').selectItem(0,{type:'tokens'});
  });
  await page.locator('.wpigma-token-grid .wpigma-palette-tile').first().waitFor({timeout: 30000});
  await page.waitForFunction(()=>document.querySelectorAll('.wpigma-preview-card').length===3,{},{timeout:30000});
  await page.waitForTimeout(2500);
  await page.screenshot({path:path.join(out,'wpigma-multi-frame.png')});
  // Second screenshot: focus a desktop preview and open its real token editor.
  await page.evaluate(async()=>{
   const d=wp.data.dispatch('wpigma/canvas');
   await d.change(0,{type:'select',id:'desktop-home'});
   await d.change(0,{type:'mode',mode:'focus'});
   wp.data.dispatch('wpigma/selection').selectItem(0,{type:'tokens'});
  });
  await page.waitForTimeout(1800);
  await page.locator('.wpigma-token-grid .wpigma-palette-tile').first().click();
  await page.locator('.wpigma-token-detail').waitFor({timeout: 15000});
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(out,'wpigma-colour-token.png')});
  // Third screenshot: visual gradient and typography token samples.
  await page.keyboard.press('Escape');
  const colours=page.getByRole('button',{name:'Colours',exact:true});
  if(await colours.count()) await colours.first().click();
  for(const label of ['Gradients','Font sizes','Font families']) {
   const panel=page.getByRole('button',{name:label,exact:true}).first();
   if(await panel.count() && await panel.getAttribute('aria-expanded')!=='true') await panel.click();
  }
  await page.waitForTimeout(900);
  await page.screenshot({path:path.join(out,'wpigma-typography-tokens.png')});
  console.log('Captured three actual WordPress Playground screenshots.');
 } catch(e) {
  await page.screenshot({path:path.join(out,'wpigma-diagnostic.png')}).catch(()=>{});
  console.error(e); process.exitCode=1;
 } finally {await browser.close();}
})();
