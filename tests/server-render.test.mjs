import test from 'node:test';
import assert from 'node:assert/strict';
import '@angular/compiler';
import {Component} from '@angular/core';
import {bootstrapApplication,provideClientHydration} from '@angular/platform-browser';
import {provideServerRendering,renderApplication} from '@angular/platform-server';
import {JSDOM} from 'jsdom';
import {prepareMap,preparePointLayer} from '@neural-maps/core';
import {NeuralMap} from '../dist/index.js';

const polygon=(left,top)=>[[left,top],[left+6,top],[left+6,top+6],[left,top+6],[left,top]];
const unwrap=result=>{assert.equal(result.status,'ok',result.diagnostic?.message);return result.value;};
const source=unwrap(prepareMap({type:'FeatureCollection',features:[
 {type:'Feature',id:'root',properties:{name:'Original <root>'},geometry:{type:'Polygon',coordinates:[polygon(0,0)]}},
 {type:'Feature',id:'island',properties:{name:'Original island'},geometry:{type:'Polygon',coordinates:[polygon(26,0)]}},
]},{source:{title:'Synthetic SSR fixture',url:'local:',license:'Authored fixture',version:'1',attribution:'Authored synthetic geometry'}}));
const points=unwrap(preparePointLayer([{id:'zero',coordinate:[29,3],value:0}],{id:'observations',radius:5}));

test('Angular renderApplication writes two real server SVGs with scoped styles and intact inset identities',async()=>{
 assert.equal(typeof globalThis.window,'undefined');
 assert.equal(typeof globalThis.document,'undefined');
 const baseline=JSON.stringify(source);
 const mountedOwners=[];
 const options={
  title:'Original <script> literal',description:'Source <description> literal',width:640,height:360,projection:'equirectangular',
  appearance:{regions:{shadow:{blur:2,offsetX:0,offsetY:1}}},showLabels:true,showLegend:true,
  data:[{featureId:'root',value:0},{featureId:'island',value:null}],
  pointLayers:[points],insets:[{id:'detail',featureIds:['island'],viewport:{x:64,y:54,width:32,height:42}}],
 };
 class Fixture {
  source=source;
  options=options;
  mounted(owner){mountedOwners.push(owner);}
 }
 Component({
  selector:'nm-ssr-fixture',standalone:true,imports:[NeuralMap],
  template:'<neu-maps [data]="source" [options]="options" (mapReady)="mounted($event)" /><nm-map [data]="source" [options]="options" (mapReady)="mounted($event)" />',
 })(Fixture);
 const html=await renderApplication(
  context=>bootstrapApplication(Fixture,{providers:[provideServerRendering(),provideClientHydration()]},context),
  {document:'<!doctype html><html><head></head><body><nm-ssr-fixture></nm-ssr-fixture></body></html>',url:'http://localhost/',allowedHosts:['localhost']},
 );
 const dom=new JSDOM(html,{url:'http://localhost/',pretendToBeVisual:true}),doc=dom.window.document;
 try{
  const scenes=doc.querySelectorAll('svg[data-map-ssr]');
  assert.equal(scenes.length,2);
  for(const scene of scenes){
   assert.equal(scene.getAttribute('aria-label'),options.title);
   assert.equal(scene.querySelector('desc').textContent,options.description);
   assert(scene.querySelector('[data-feature="root"]'));
   assert(scene.querySelector('[data-map-ssr-view="detail"] [data-feature="island"]'));
   assert(scene.querySelector('[data-map-ssr-view="detail"] [data-point="zero"]'));
   assert.match(scene.querySelector('[data-feature="root"]').getAttribute('style'),/drop-shadow/);
  }
  const clips=[...doc.querySelectorAll('clipPath[id]')].map(node=>node.id);
  assert(clips.length>1);
  assert.equal(new Set(clips).size,clips.length);
  assert.equal(doc.querySelectorAll('.nm-map').length,0);
  assert.equal(mountedOwners.length,0);
  assert.equal(JSON.stringify(source),baseline);
  assert(!html.includes('<script> literal'));
  const bindings=['window','document','Node','Element','HTMLElement','SVGElement','DocumentFragment','MutationObserver','Event','MouseEvent','FocusEvent','KeyboardEvent','CustomEvent','ngServerMode','getComputedStyle','requestAnimationFrame','cancelAnimationFrame'];
  const prior=new Map(bindings.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  let app;
  try{
   for(const key of bindings){
    const value=key==='window'?dom.window:key==='ngServerMode'?false:dom.window[key];
    Object.defineProperty(globalThis,key,{value:typeof value==='function'&&['getComputedStyle','requestAnimationFrame','cancelAnimationFrame'].includes(key)?value.bind(dom.window):value,configurable:true,writable:true});
   }
   app=await bootstrapApplication(Fixture,{providers:[provideClientHydration()]});
   await app.whenStable();
   assert.equal(mountedOwners.length,2);
   assert.equal(doc.querySelectorAll('.nm-map').length,2);
   assert.equal(doc.querySelectorAll('svg[data-map-ssr]').length,0);
   assert(mountedOwners.every(owner=>owner.getData()===source));
   app.destroy();
   app=undefined;
   assert(mountedOwners.every(owner=>owner.isDestroyed()));
   assert.equal(doc.querySelectorAll('.nm-map').length,0);
  }finally{
   app?.destroy();
   for(const [key,descriptor] of prior)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
 }finally{dom.window.close();}
});
