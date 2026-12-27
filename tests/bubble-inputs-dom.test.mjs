import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';

const ok=result=>{assert.equal(result.status,'ok',JSON.stringify(result.diagnostic));return result.value;};
const close=(actual,expected,message)=>assert(Math.abs(actual-expected)<1e-8,message??`${actual} != ${expected}`);

test('Angular initial SVG and mounted Web retain canonical threshold/relative bubbles, legends and rich text',async()=>{
  const dom=new JSDOM('<html><body></body></html>',{url:'https://maps.test/',pretendToBeVisual:true}),{window}=dom,doc=window.document;
  const keys=['window','document','Node','Element','HTMLElement','DocumentFragment','MutationObserver','Event','MouseEvent','KeyboardEvent','FocusEvent','CustomEvent','SVGElement','HTMLInputElement','HTMLSelectElement','HTMLTextAreaElement','HTMLButtonElement','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','ngServerMode'],prior=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const key of keys.slice(0,-4))Object.defineProperty(globalThis,key,{value:window[key],writable:true,configurable:true});
  globalThis.getComputedStyle=window.getComputedStyle.bind(window);globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
  window.matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  const destroyedOutputWarnings=[],originalWarn=console.warn;console.warn=(...args)=>{const message=args.map(String).join(' ');if(message.includes('NG0953'))destroyedOutputWarnings.push(message);else originalWarn(...args);};
  let app,platform,ref,mountedOwner;
  try{
    await import('@angular/compiler');
    const {createComponent,provideZonelessChangeDetection,PLATFORM_ID}=await import('@angular/core');
    const {createApplication,platformBrowser}=await import('@angular/platform-browser');
    const {NeuralMap}=await import('../dist/index.js'),web=await import('@neural-maps/web');
    const source={title:'Authored geometry only',url:'local:',license:'Test fixture',version:'1',attribution:'Original <img src=x>'};
    const ring=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
    const data=ok(web.prepareMap({type:'FeatureCollection',features:[{type:'Feature',id:'land',properties:{name:'Land <script>literal</script>'},geometry:{type:'Polygon',coordinates:[ring(-20,-12,40,24)]}},{type:'Feature',id:'island',properties:{name:'Island'},geometry:{type:'Polygon',coordinates:[ring(40,-8,15,16)]}}]},{source})),originalGeometry=JSON.stringify(data);
    const rows=[{id:'below',coordinate:[-12,0],value:-30},{id:'zero',coordinate:[-8,0],value:0},{id:'threshold',coordinate:[-4,0],value:10},{id:'middle',coordinate:[0,0],value:50},{id:'maximum',coordinate:[4,0],value:90},{id:'null',coordinate:[8,0],value:null},{id:'absent',coordinate:[12,0]},{id:'inset-middle',coordinate:[45,0],value:50},{id:'inset-maximum',coordinate:[50,0],value:90}],rowsBefore=JSON.stringify(rows);
    const layerOptions={id:'sizes',type:'bubble',minRadius:'1%',maxRadius:'5%',sizeThreshold:10,sizeByAbsoluteValue:true,negativePolicy:'absolute',sizeDomain:[0,80],negativeColor:'#aabbcc'};
    const layer=ok(web.preparePointLayer(rows,layerOptions));
    const content={title:{runs:[{text:'Original <img src=x>',fontWeight:'bold',color:'#123456'}]},lines:[{runs:[{text:'Value: ',fontStyle:'italic'},{text:'0',fontWeight:'bold',fontSize:14}]},'Plain <script>literal</script>']};
    const contentBefore=JSON.stringify(content);let formatterContext;
    const tooltip={formatter:context=>{formatterContext=context;return content;}};
    const events=[];const base={onEvent:event=>events.push(event.type),projection:'equirectangular',pointLayers:[layer],showLabels:false,showLegend:false,bubbleLegend:{enabled:true,layers:{sizes:{tickValues:[-30,0,10,50,90]}}},tooltip,insets:[{id:'island-view',name:'Island',featureIds:['island'],viewport:{x:68,y:55,width:28,height:40},padding:12}]};
    const settle=async()=>{for(let i=0;i<3;i++){ref.changeDetectorRef.detectChanges();await new Promise(resolve=>setTimeout(resolve,0));}};
    async function create(mode,settings){
      globalThis.ngServerMode=mode==='server';platform=platformBrowser([{provide:PLATFORM_ID,useValue:mode}]);app=await createApplication({providers:[provideZonelessChangeDetection(),{provide:PLATFORM_ID,useValue:mode}]},{platformRef:platform});
      const host=doc.createElement('neu-maps');doc.body.append(host);Object.defineProperty(host,'clientWidth',{value:settings.width,configurable:true});
      mountedOwner=undefined;ref=createComponent(NeuralMap,{hostElement:host,environmentInjector:app.injector});ref.instance.mapReady.subscribe(owner=>mountedOwner=owner);ref.setInput('data',data);ref.setInput('options',settings);app.attachView(ref.hostView);await settle();return host;
    }
    function teardown(){if(ref){app.detachView(ref.hostView);ref.destroy();ref=undefined;}app?.destroy();app=undefined;platform?.destroy();platform=undefined;doc.body.replaceChildren();}
    const first={...base,width:800,height:460},host=await create('server',first);
    assert(!host.querySelector('.nm-map'),'Server platform keeps the native Angular fallback.');
    const radii=[];
    for(const settings of [first,{...base,width:400,height:240}]){
      ref.setInput('options',settings);await settle();const frame=ok(web.planWebMap(data,settings));
      for(const [viewId,viewFrame]of [['main',frame],...frame.insets.map(inset=>[inset.id,inset.frame])]){
        const view=host.querySelector(`[data-map-ssr-view="${viewId}"]`);assert(view);
        for(const point of viewFrame.pointLayers[0].points){
          const wrapper=view.querySelector(`[data-point="${point.id}"]`);assert(wrapper);
          const circle=wrapper.querySelector('circle');
          if(point.radius){assert(circle);close(Number(circle.getAttribute('r')),point.radius);assert.equal(circle.getAttribute('fill'),point.color);assert.equal(circle.getAttribute('transform'),`translate(${point.x},${point.y})`);}
          else assert(!circle,'Missing measurements do not become invented bubble glyphs.');
        }
      }
      const main=frame.pointLayers[0].points,maximum=main.find(point=>point.id==='maximum'),below=main.find(point=>point.id==='below'),middle=main.find(point=>point.id==='middle');
      close(maximum.radius,Math.min(frame.width,frame.height)*.05,'Percent radius resolves from this view, not a browser global.');close(below.radius,middle.radius,'Equal distances either side of the threshold have equal absolute-size radii.');assert.equal(below.value,-30);assert.equal(middle.value,50);assert.equal(below.color,'#aabbcc');radii.push(maximum.radius);
      const legend=ok(web.getBubbleLegends(frame,settings));assert.equal(legend.panels.length,2,'Main and inset reference scales both remain represented.');
      for(const panel of legend.panels){
        const group=[...host.querySelectorAll('[data-bubble-legend]')].find(node=>node.getAttribute('data-bubble-legend')===panel.id);assert(group);
        const ownFrame=panel.context.viewId==='main'?frame:frame.insets.find(inset=>inset.id===panel.context.viewId).frame;
        for(const glyph of panel.glyphs){
          const node=[...group.querySelectorAll('[data-bubble-value]')].find(node=>Number(node.getAttribute('data-bubble-value'))===glyph.value);assert(node);assert.equal(node.getAttribute('d'),glyph.path,'Angular reference glyph is the canonical Web path.');
          const point=ownFrame.pointLayers[0].points.find(point=>point.value===glyph.value);if(point)close(glyph.radius,point.radius*panel.displayScale,'Legend radius equals the displayed point radius.');
        }
      }
      const exported=new window.DOMParser().parseFromString(ok(ref.instance.exportSvg()),'image/svg+xml');assert.equal(exported.querySelectorAll('parsererror').length,0);assert.equal(exported.querySelectorAll('script,img').length,0);assert.equal(JSON.stringify(data),originalGeometry);assert.equal(JSON.stringify(rows),rowsBefore);
    }
    assert(radii[1]<radii[0],'Changing the Angular options input recomputes percentage radii.');
    const hiddenLayer=ok(web.preparePointLayer(rows,{...layerOptions,negativePolicy:'hide',sizeByAbsoluteValue:false})),hiddenSettings={...first,pointLayers:[hiddenLayer],bubbleLegend:{enabled:true,layers:{sizes:{tickValues:[10,50,90]}}}};
    ref.setInput('options',hiddenSettings);await settle();for(const id of ['below','zero'])assert(!host.querySelector(`[data-point="${id}"] circle`),'Below-threshold hidden values remain source rows, not visible glyphs.');assert.equal(hiddenLayer.points.length,rows.length);assert.equal(JSON.stringify(rows),rowsBefore);
    teardown();

    // A real browser-platform Angular mount delegates the same rich formatter
    // through its Web owner. jsdom establishes DOM/lifecycle, not browser pixels.
    const mounted=await create('browser',first);assert(mountedOwner,'Angular emits its actual Web controller after mount.');
    assert(mounted.querySelector('.nm-map'),'Normal browser platform mounts the actual Web owner.');
    const circle=mounted.querySelector('[data-point="zero"] circle');assert(circle);const drawing=mounted.querySelector('.nm-map-surface');assert(drawing);
    const transform=circle.closest('[data-point]').getAttribute('transform')??circle.getAttribute('transform'),match=/translate\(([^,]+),([^\)]+)\)/.exec(transform);assert(match);
    circle.dispatchEvent(new window.MouseEvent('pointermove',{bubbles:true,clientX:Number(match[1]),clientY:Number(match[2])}));await settle();
    const shown=mounted.querySelector('[role="tooltip"]');assert(shown);assert.equal(shown.style.display,'block');assert.equal(formatterContext.id,'zero');assert.equal(formatterContext.value,0);assert(shown.textContent.includes('Original <img src=x>'));assert(shown.textContent.includes('Plain <script>literal</script>'));assert.equal(shown.querySelectorAll('img,script').length,0);assert(shown.querySelector('span[style*="italic"]'));assert(shown.querySelector('span[style*="bold"]'));
    const markup=shown.innerHTML;assert(markup.includes('&lt;img'));assert(markup.includes('&lt;script'));assert.equal(JSON.stringify(content),contentBefore,'The adapter leaves caller-owned structured content unchanged.');
    const owner=mountedOwner;teardown();assert(owner.isDestroyed(),'Destroying Angular also destroys its Web owner.');assert.equal(events.filter(type=>type==='destroy').length,1,'The original Web event callback still receives destruction.');assert.deepEqual(destroyedOutputWarnings,[],'Web destruction cannot emit into destroyed Angular outputs.');assert.equal(doc.querySelectorAll('.nm-map,[role="tooltip"]').length,0);
  }finally{
    if(ref){app?.detachView(ref.hostView);ref.destroy();}app?.destroy();platform?.destroy();
    console.warn=originalWarn;for(const [key,descriptor]of prior)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];dom.window.close();
  }
});
