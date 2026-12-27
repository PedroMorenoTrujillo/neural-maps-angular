import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';

const ok=result=>{assert.equal(result.status,'ok',JSON.stringify(result.diagnostic));return result.value;};
function measurement(context,value,availability,aggregate=false){
  assert(context);assert.equal(context.value,value??null);assert.equal(context.sourceValue,aggregate?undefined:value);assert.equal(context.availability,availability);assert.equal(context.aggregate,aggregate);
  for(const key of ['value','sourceValue','availability','aggregate'])assert(Object.hasOwn(context,key),key);
  assert(Object.isFrozen(context));
}

test('Angular hover output and options formatters retain original scalar states across source updates, insets and computed clusters',async()=>{
  const dom=new JSDOM('<html><body></body></html>',{url:'https://maps.test/',pretendToBeVisual:true}),{window}=dom,doc=window.document;
  const keys=['window','document','Node','Element','HTMLElement','DocumentFragment','MutationObserver','Event','MouseEvent','KeyboardEvent','FocusEvent','CustomEvent','SVGElement','HTMLInputElement','HTMLSelectElement','HTMLTextAreaElement','HTMLButtonElement','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','ngServerMode'],prior=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const key of keys.slice(0,-4))Object.defineProperty(globalThis,key,{value:window[key],writable:true,configurable:true});
  globalThis.getComputedStyle=window.getComputedStyle.bind(window);globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
  window.matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  const warnings=[],originalWarn=console.warn;console.warn=(...args)=>{if(args.map(String).join(' ').includes('NG0953'))warnings.push(args);else originalWarn(...args);};
  let app,platform,ref,owner;
  try{
    await import('@angular/compiler');
    const {createComponent,provideZonelessChangeDetection,PLATFORM_ID}=await import('@angular/core');
    const {createApplication,platformBrowser}=await import('@angular/platform-browser');
    const {NeuralMap}=await import('../dist/index.js'),web=await import('@neural-maps/web');
    const source={title:'Authored source-context fixture',url:'local:',license:'Test fixture',version:'1',attribution:'Synthetic geometry only'},cases=[['zero',0,'value'],['null',null,'null'],['absent',undefined,'absent']];
    const region=(id,x)=>({type:'Feature',id,properties:{name:id,value:999},geometry:{type:'Polygon',coordinates:[[[x-12,-10],[x+12,-10],[x+12,10],[x-12,10],[x-12,-10]]]}});
    const data=ok(web.prepareMap({type:'FeatureCollection',features:[region('land',0),region('island',50)]},{source})),dataBefore=JSON.stringify(data);
    const rows=cases.flatMap(([id,value],index)=>[0,50].map(x=>({id:(x?'inset-':'')+id,coordinate:[x-6+index*6,0],...(value===undefined?{}:{value})}))),rowsBefore=JSON.stringify(rows),layer=ok(web.preparePointLayer(rows,{id:'observations',radius:8}));
    const outputs=[],callbacks=[],formatted=[],shared=[];
    const options={width:800,height:460,projection:'equirectangular',pointLayers:[layer],pointRenderer:'svg',showLabels:false,showLegend:false,insets:[{id:'detail',featureIds:['island'],viewport:{x:60,y:55,width:36,height:40}}],onHover:context=>callbacks.push(context),tooltip:{showDelay:250,hideDelay:200,stickOnContact:true,formatter:context=>{formatted.push(context);return context.name;}}};
    globalThis.ngServerMode=false;platform=platformBrowser([{provide:PLATFORM_ID,useValue:'browser'}]);app=await createApplication({providers:[provideZonelessChangeDetection(),{provide:PLATFORM_ID,useValue:'browser'}]},{platformRef:platform});
    const host=doc.createElement('neu-maps');doc.body.append(host);Object.defineProperty(host,'clientWidth',{value:800,configurable:true});
    ref=createComponent(NeuralMap,{hostElement:host,environmentInjector:app.injector});ref.instance.mapReady.subscribe(value=>owner=value);ref.instance.hover.subscribe(context=>outputs.push(context));ref.setInput('data',data);ref.setInput('options',options);app.attachView(ref.hostView);
    const settle=async()=>{for(let i=0;i<3;i++){ref.changeDetectorRef.detectChanges();await new Promise(resolve=>setTimeout(resolve,0));}};await settle();assert(owner);assert(host.querySelector('.nm-map'));assert.equal(owner.captureState().options.tooltip.showDelay,250);assert.equal(owner.captureState().options.tooltip.hideDelay,200);assert.equal(owner.captureState().options.tooltip.stickOnContact,true);
    function observed(value,availability,viewId,kind='point'){
      const context=formatted.at(-1);measurement(context,value,availability);assert.equal(context.viewId,viewId);assert.equal(context.kind,kind);assert.equal(outputs.at(-1),callbacks.at(-1),'Angular forwards the same immutable Web context to output and options callback.');measurement(outputs.at(-1),value,availability);assert.equal(outputs.at(-1).id,context.id);assert.equal(outputs.at(-1).viewId,context.viewId);
    }
    for(const viewId of ['main','detail'])for(const [id,value,availability]of cases){
      const fullId=(viewId==='main'?'':'inset-')+id,target=host.querySelector('[data-point="'+fullId+'"]');assert(target);target.dispatchEvent(new window.FocusEvent('focusin',{bubbles:true}));await settle();observed(value,availability,viewId);assert.equal(formatted.at(-1).id,fullId);
    }
    // An input replaces the accepted prepared model at the same source/layer ID.
    // The adapter must not retain an original zero or its earlier availability.
    const next=ok(web.preparePointLayer([{id:'zero',coordinate:[0,0]}],{id:'observations',radius:8}));ref.setInput('options',{...options,pointLayers:[next],data:[{featureId:'land',value:null}]});await settle();assert.equal(owner.captureState().options.pointLayers[0],next);
    host.querySelector('[data-point="zero"]').dispatchEvent(new window.FocusEvent('focusin',{bubbles:true}));await settle();observed(undefined,'absent','main');
    host.querySelector('[data-feature="land"]').dispatchEvent(new window.FocusEvent('focusin',{bubbles:true}));await settle();observed(null,'null','main','region');assert.equal(formatted.at(-1).feature.properties.value,999,'Arbitrary source metadata does not replace the applied measurement.');
    host.querySelector('[data-feature="island"]').dispatchEvent(new window.FocusEvent('focusin',{bubbles:true}));await settle();observed(undefined,'absent','detail','region');
    assert.equal(JSON.stringify(data),dataBefore);assert.equal(JSON.stringify(rows),rowsBefore);assert(owner.exportPointsCsv().includes('zero'),'Exports still use the accepted original row.');
    const clusterRows=[{id:'a',coordinate:[0,0],value:0},{id:'b',coordinate:[0,0],value:4},{id:'c',coordinate:[0,0]}],clusterRowsBefore=JSON.stringify(clusterRows),clusterLayer=ok(web.preparePointLayer(clusterRows,{id:'dense',cluster:{enabled:true,cellSize:64}}));
    ref.setInput('options',{...options,pointLayers:[clusterLayer]});await settle();const clusterNode=host.querySelector('[data-point]');assert(clusterNode);clusterNode.dispatchEvent(new window.FocusEvent('focusin',{bubbles:true}));await settle();const cluster=formatted.at(-1);assert.equal(cluster.kind,'cluster');measurement(cluster,cluster.point.value,cluster.point.value===null?'null':'value',true);assert.equal(outputs.at(-1),callbacks.at(-1));measurement(outputs.at(-1),cluster.point.value,cluster.availability,true);assert(cluster.point.count>1);
    ref.setInput('options',{...options,pointLayers:[clusterLayer],tooltip:{shared:{kinds:['cluster']},sharedFormatter:context=>{shared.push(context);return 'Computed cluster';}}});await settle();const point=owner.getFrame().pointLayers[0].points[0],node=host.querySelector('[data-point]');node.dispatchEvent(new window.MouseEvent('pointermove',{bubbles:true,clientX:point.x,clientY:point.y}));await settle();assert(shared.length);assert.equal(shared.at(-1).primary.aggregate,true);assert.equal(shared.at(-1).primary.sourceValue,undefined);assert.equal(shared.at(-1).primary.value,point.value);assert.equal(shared.at(-1).items.length,1,'A cluster is one displayed aggregate, without manufactured member hover rows.');assert.equal(JSON.stringify(clusterRows),clusterRowsBefore);
    const owned=owner;app.detachView(ref.hostView);ref.destroy();ref=undefined;app.destroy();app=undefined;platform.destroy();platform=undefined;assert(owned.isDestroyed());assert.equal(host.querySelectorAll('.nm-map,[role="tooltip"]').length,0);assert.deepEqual(warnings,[]);
  }finally{
    if(ref){app?.detachView(ref.hostView);ref.destroy();}app?.destroy();platform?.destroy();console.warn=originalWarn;for(const [key,descriptor]of prior)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];dom.window.close();
  }
});
