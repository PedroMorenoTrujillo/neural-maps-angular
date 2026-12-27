import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';

const ok=result=>{assert.equal(result.status,'ok',JSON.stringify(result.diagnostic));return result.value;};
const ids=(root,attribute)=>new Set([...root.querySelectorAll('['+attribute+']')].map(node=>node.getAttribute(attribute)));

test('Angular class visibility keeps original source data and bridges controlled proposals and explicit application',async()=>{
  const dom=new JSDOM('<html><body></body></html>',{url:'https://maps.test/',pretendToBeVisual:true}),{window}=dom,doc=window.document;
  const keys=['window','document','Node','Element','HTMLElement','DocumentFragment','MutationObserver','Event','MouseEvent','KeyboardEvent','FocusEvent','CustomEvent','SVGElement','HTMLInputElement','HTMLSelectElement','HTMLTextAreaElement','HTMLButtonElement','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','ngServerMode'],prior=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const key of keys.slice(0,-4))Object.defineProperty(globalThis,key,{value:window[key],writable:true,configurable:true});
  globalThis.getComputedStyle=window.getComputedStyle.bind(window);globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
  window.matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  const destroyedOutputWarnings=[],originalWarn=console.warn;console.warn=(...args)=>{const message=args.map(String).join(' ');if(message.includes('NG0953'))destroyedOutputWarnings.push(message);else originalWarn(...args);};
  let app,platform,ref,owner;const emitted=[],callbacks=[];
  try{
    await import('@angular/compiler');
    const {createComponent,provideZonelessChangeDetection,PLATFORM_ID}=await import('@angular/core');
    const {createApplication,platformBrowser}=await import('@angular/platform-browser');
    const {NeuralMap}=await import('../dist/index.js'),web=await import('@neural-maps/web');
    const source={title:'Authored class fixture',url:'local:',version:'1',license:'Test fixture',attribution:'Original geometry'},positions=[['low',-18],['edge',-10],['high',-2],['unmatched',6],['null',14],['absent',22],['inset',47]],values={low:0,edge:5,high:10,unmatched:17,null:null,inset:10};
    const features=positions.map(([id,x])=>({type:'Feature',id,properties:{name:id+' <script>literal</script>'},geometry:{type:'Polygon',coordinates:[[[x-3,-4],[x+3,-4],[x+3,4],[x-3,4],[x-3,-4]]]}}));
    const data=ok(web.prepareMap({type:'FeatureCollection',features},{source})),sourceBefore=JSON.stringify(data),measurements=positions.flatMap(([featureId])=>Object.hasOwn(values,featureId)?[{featureId,value:values[featureId]}]:[]),measurementsBefore=JSON.stringify(measurements);
    const colorScale={classes:[{to:5,color:'#123456',name:'Low <img src=x>'},{from:5,to:15,color:'#654321',name:'Middle original'},{from:20,color:'#369abc',name:'High original'}]};
    const pointRows=positions.map(([id,x],index)=>({id:'p-'+id,coordinate:[x,0],...(id==='low'?{className:'priority'}:{}),value:100+index,...(Object.hasOwn(values,id)?{colorValue:values[id]}:{})})),pointRowsBefore=JSON.stringify(pointRows),points=ok(web.preparePointLayer(pointRows,{id:'points',colorKey:'colorValue',colorScale,radius:4}));
    const routeRows=positions.map(([id,x])=>({id:'r-'+id,coordinates:[[x-2,-2],[x+2,-2]],...(Object.hasOwn(values,id)?{value:values[id]}:{})})),routeRowsBefore=JSON.stringify(routeRows),routes=ok(web.prepareRouteLayer(routeRows,{id:'routes',colorScale,width:2}));
    const areaRows=measurements.map(row=>({...row,value:row.featureId==='low'?10:row.featureId==='high'?0:row.value})),areaRowsBefore=JSON.stringify(areaRows),area=ok(web.prepareAreaLayer(data,{id:'area',data:areaRows,colorScale}));
    const hiddenColorClasses={regions:[0],layers:{points:[1],routes:[0],area:[1]}},hiddenBefore=JSON.stringify(hiddenColorClasses);
    const base={width:800,height:460,projection:'equirectangular',appearance:{regionClasses:{priority:{stroke:'#ca2611',strokeWidth:3}},regionClassNames:{high:'priority'}},itemAppearance:{classes:{priority:{fill:'#025ca2',radiusScale:1.5}}},data:measurements,colorScale,pointLayers:[points],routeLayers:[routes],areaLayers:[area],hiddenColorClasses,colorLegend:{enabled:true,pageSize:3,classToggle:'controlled',indicator:true},showLabels:false,showLegend:false,insets:[{id:'island-view',featureIds:['inset'],viewport:{x:68,y:55,width:28,height:40}}],onColorClassVisibilityChange:event=>callbacks.push(event)};
    const settle=async()=>{for(let i=0;i<3;i++){ref.changeDetectorRef.detectChanges();await new Promise(resolve=>setTimeout(resolve,0));}};
    async function create(mode,settings){
      globalThis.ngServerMode=mode==='server';platform=platformBrowser([{provide:PLATFORM_ID,useValue:mode}]);app=await createApplication({providers:[provideZonelessChangeDetection(),{provide:PLATFORM_ID,useValue:mode}]},{platformRef:platform});
      const host=doc.createElement('neu-maps');Object.defineProperty(host,'clientWidth',{value:settings.width,configurable:true});doc.body.append(host);
      owner=undefined;ref=createComponent(NeuralMap,{hostElement:host,environmentInjector:app.injector});ref.instance.mapReady.subscribe(value=>owner=value);ref.instance.colorClassVisibilityChange.subscribe(value=>emitted.push(value));ref.setInput('data',data);ref.setInput('options',settings);app.attachView(ref.hostView);await settle();return host;
    }
    function teardown(){if(ref){app.detachView(ref.hostView);ref.destroy();ref=undefined;}app?.destroy();app=undefined;platform?.destroy();platform=undefined;doc.body.replaceChildren();}
    function originals(){assert.equal(JSON.stringify(data),sourceBefore);assert.equal(JSON.stringify(measurements),measurementsBefore);assert.equal(JSON.stringify(pointRows),pointRowsBefore);assert.equal(JSON.stringify(routeRows),routeRowsBefore);assert.equal(JSON.stringify(areaRows),areaRowsBefore);assert.equal(JSON.stringify(hiddenColorClasses),hiddenBefore);}
    const legendId=JSON.stringify(['map',null]),host=await create('server',base),frame=ok(web.planWebMap(data,base));
    assert(!owner);assert(!host.querySelector('.nm-map'));assert.equal(ref.instance.setColorClassVisibility(legendId,0,true),undefined,'Static fallback is controlled through options, not an imperative second engine.');
    assert(!ids(host,'data-feature').has('low'));assert(!ids(host,'data-feature').has('edge'),'Inclusive boundary uses the first class.');assert(ids(host,'data-feature').has('high'));assert(ids(host,'data-feature').has('unmatched'));assert(ids(host,'data-feature').has('null'));assert(ids(host,'data-feature').has('absent'));assert(ids(host,'data-feature').has('inset'));
    const styled=host.querySelector('[data-feature="high"]');assert(styled.classList.contains('nm-style-priority'));assert.equal(styled.getAttribute('stroke'),'#ca2611');
    assert(!ids(host,'data-point').has('p-high'));assert(!ids(host,'data-point').has('p-inset'));assert(ids(host,'data-point').has('p-low'),'Point filtering uses colorValue rather than its original size/measurement value.');assert(ids(host,'data-point').has('p-unmatched'));assert(ids(host,'data-point').has('p-null'));assert(ids(host,'data-point').has('p-absent'));
    const item=host.querySelector('[data-point="p-low"] circle');assert(item.parentElement.classList.contains('nm-style-priority'));assert.equal(item.getAttribute('fill'),'#025ca2');assert.match(item.getAttribute('transform'),/scale\(1\.5\)/);
    assert(!ids(host,'data-route').has('r-low'));assert(!ids(host,'data-route').has('r-edge'));assert(ids(host,'data-route').has('r-unmatched'));assert(ids(host,'data-route').has('r-null'));assert(ids(host,'data-route').has('r-absent'));
    assert(!ids(host,'data-area').has('low'));assert(ids(host,'data-area').has('high'),'Same-ID area filtering remains independent of base-source classes.');
    const legends=ok(web.getColorLegends(frame,base));assert.equal(legends.panels.length,4);
    for(const panel of legends.panels){
      const group=[...host.querySelectorAll('[data-color-legend]')].find(node=>node.getAttribute('data-color-legend')===panel.id);assert(group);assert.equal(group.getAttribute('data-color-legend-toggle'),'controlled');assert.equal(panel.description.classes.length,3,'Hidden classes remain in the original legend/domain.');
      for(const text of panel.texts.filter(text=>text.classIndex!==undefined)){
        const node=[...group.querySelectorAll('text[data-color-class-index]')].find(node=>Number(node.getAttribute('data-color-class-index'))===text.classIndex&&node.textContent===text.text);assert(node);assert.equal(node.getAttribute('opacity'),text.opacity===undefined?null:String(text.opacity));assert.equal(node.getAttribute('text-decoration'),text.textDecoration??null);
      }
      assert.equal(group.querySelectorAll('[role="button"],button').length,0,'Initial SVG does not promise inactive class controls.');
    }
    assert.equal(host.querySelectorAll('img,script').length,0);assert.equal(host.querySelectorAll('[data-color-indicator]').length,0,'Transient hover has no fabricated server value.');
    const exported=new window.DOMParser().parseFromString(ok(ref.instance.exportSvg()),'image/svg+xml'),exportedLegend=new window.DOMParser().parseFromString(ok(ref.instance.exportColorLegendSvg()),'image/svg+xml');assert.equal(exported.querySelectorAll('parsererror').length,0);assert(!ids(exported,'data-feature').has('low'));assert(!ids(exported,'data-point').has('p-high'));assert(exportedLegend.querySelector('text[opacity="0.4"]'),'Standalone legend retains hidden class appearance.');originals();
    teardown();

    const mounted=await create('browser',base);assert(owner);const initial=owner.getFrame(),initialDomain=initial.colorDomain,initialCount=owner.getData().features.length;
    // Native controlled controls propose changes. They do not bypass the
    // Angular caller's input model by changing the accepted Web scene.
    const classButton=[...mounted.querySelectorAll('button[data-color-class]')].find(button=>button.getAttribute('data-color-legend-id')===legendId&&button.getAttribute('data-color-class')==='0');assert(classButton);classButton.click();await settle();
    assert.equal(emitted.length,1);assert.equal(callbacks.length,1);assert.equal(emitted[0],callbacks[0]);assert.equal(emitted[0].applied,false);assert.equal(emitted[0].visible,true);assert.equal(emitted[0].classIndex,0);assert.equal(emitted[0].context.kind,'map');assert.equal(owner.getFrame(),initial,'Controlled click leaves the accepted frame and hidden mask unchanged.');assert(!ids(mounted,'data-feature').has('low'));originals();
    const accepted=ok(ref.instance.setColorClassVisibility(legendId,0,true));await settle();assert.equal(accepted,owner.getFrame());assert.equal(emitted.at(-1).applied,true,'The explicit facade method is an application command, even for a controlled UI.');assert.equal(callbacks.at(-1),emitted.at(-1));assert(ids(mounted,'data-feature').has('low'));assert(ids(mounted,'data-feature').has('edge'));assert(!ids(mounted,'data-point').has('p-high'),'Applying one color axis does not change a different layer.');assert.deepEqual(owner.getFrame().colorDomain,initialDomain);assert.equal(owner.getData().features.length,initialCount);
    assert(owner.exportCsv().includes('low'),'Original measurement export retains hidden and visible rows.');assert(owner.exportPointsCsv().includes('p-high'),'Hidden point rows remain available in source export.');assert(owner.exportRoutesCsv().includes('r-low'),'Hidden route rows remain available in source export.');originals();
    const automatic={...base,colorLegend:{...base.colorLegend,classToggle:'automatic'}};ref.setInput('options',automatic);await settle();assert(!ids(mounted,'data-feature').has('low'),'A new Angular input reapplies the caller-controlled class state.');
    const automaticFrame=owner.getFrame(),automaticButton=[...mounted.querySelectorAll('button[data-color-class]')].find(button=>button.getAttribute('data-color-legend-id')===legendId&&button.getAttribute('data-color-class')==='0');assert(automaticButton);automaticButton.click();await settle();assert.notEqual(owner.getFrame(),automaticFrame);assert.equal(emitted.at(-1).applied,true);assert.equal(emitted.at(-1).visible,true);assert(ids(mounted,'data-feature').has('low'));assert.deepEqual(owner.getFrame().colorDomain,initialDomain);originals();
    const hovered=owner.getFrame().pointLayers.find(layer=>layer.id==='points').points.find(point=>point.id==='p-low'),pointNode=mounted.querySelector('[data-point="p-low"] circle');assert(hovered);assert(pointNode);pointNode.dispatchEvent(new window.MouseEvent('pointermove',{bubbles:true,clientX:hovered.x,clientY:hovered.y}));await settle();
    const indicator=mounted.querySelector('[data-color-indicator]');assert(indicator);assert.equal(indicator.getAttribute('data-color-legend-id'),JSON.stringify(['point','points']));assert.equal(indicator.getAttribute('data-color-value'),'0','Indicator follows the actual colorValue channel, not the displayed point measurement.');assert.equal(indicator.getAttribute('data-color-class'),'0');assert.equal(indicator.getAttribute('data-color-view'),'main');
    const hoveredExport=new window.DOMParser().parseFromString(ok(ref.instance.exportColorLegendSvg()),'image/svg+xml');assert.equal(hoveredExport.querySelectorAll('[data-color-indicator]').length,0,'Transient mounted hover does not leak into standalone exports.');
    const callbackCount=callbacks.length,outputCount=emitted.length,previousOwner=owner;teardown();assert(previousOwner.isDestroyed());assert.equal(previousOwner.setColorClassVisibility(legendId,0,false).status,'invalid');assert.equal(callbacks.length,callbackCount);assert.equal(emitted.length,outputCount);assert.deepEqual(destroyedOutputWarnings,[]);
  }finally{
    if(ref){app?.detachView(ref.hostView);ref.destroy();}app?.destroy();platform?.destroy();console.warn=originalWarn;
    for(const [key,descriptor]of prior)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];dom.window.close();
  }
});
