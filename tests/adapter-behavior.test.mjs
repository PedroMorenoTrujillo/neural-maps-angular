import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

function ok(result) {
  assert.equal(result?.status, 'ok', result?.diagnostic?.message);
  return result.value;
}

async function withMap(run) {
  const dom = new JSDOM('<body><neu-maps></neu-maps></body>', { url: 'https://maps.test/', pretendToBeVisual: true });
  const { window } = dom;
  const names = [
    'window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'MutationObserver',
    'Event', 'MouseEvent', 'FocusEvent', 'KeyboardEvent', 'SVGElement', 'HTMLInputElement',
    'HTMLButtonElement', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ngServerMode',
  ];
  const prior = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  let app, platform, ref;
  try {
    for (const name of names) {
      const value = ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'].includes(name)
        ? window[name].bind(window) : name === 'ngServerMode' ? false : window[name];
      Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    }
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    await import('@angular/compiler');
    const { createComponent, PLATFORM_ID, provideZonelessChangeDetection } = await import('@angular/core');
    const { createApplication, platformBrowser } = await import('@angular/platform-browser');
    const { NeuralMap } = await import('../dist/index.js');
    const web = await import('@neural-maps/web');
    const providers = [{ provide: PLATFORM_ID, useValue: 'browser' }];
    platform = platformBrowser(providers);
    app = await createApplication({ providers: [...providers, provideZonelessChangeDetection()] }, { platformRef: platform });
    const host = window.document.querySelector('neu-maps');
    Object.defineProperty(host, 'clientWidth', { value: 800 });
    ref = createComponent(NeuralMap, { hostElement: host, environmentInjector: app.injector });
    const settle = async () => {
      for (let frame = 0; frame < 3; frame += 1) {
        ref.changeDetectorRef.detectChanges();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      await app.whenStable();
    };
    app.attachView(ref.hostView);
    await run({ ref, web, window, host, settle });
  } finally {
    if (ref) {
      app.detachView(ref.hostView);
      ref.destroy();
    }
    app?.destroy();
    platform?.destroy();
    for (const [name, descriptor] of prior) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
    window.close();
  }
}

test('Angular forwards map actions, exports and original selection payloads to both public APIs', async () => {
  await withMap(async ({ ref, web, window, host, settle }) => {
    const source = { title: 'Two regions', url: 'local:', version: '1', license: 'Test', attribution: 'Synthetic coordinates' };
    const polygon = (id, x) => ({
      type: 'Feature', id, properties: { name: id },
      geometry: { type: 'Polygon', coordinates: [[[x - 7, -8], [x + 7, -8], [x + 7, 8], [x - 7, 8], [x - 7, -8]]] },
    });
    const data = ok(web.prepareMap({
      type: 'FeatureCollection', features: [polygon('land', 0), polygon('island', 44)],
    }, { source }));
    const points = ok(web.preparePointLayer([{ id: 'zero', coordinate: [0, 0], value: 0 }], { id: 'cities' }));
    const clusters = ok(web.preparePointLayer(
      ['a', 'b', 'c'].map((id, value) => ({ id, coordinate: [3, 3], value })),
      { id: 'grouped', cluster: { enabled: true, cellSize: 64 } },
    ));
    const routes = ok(web.prepareRouteLayer([{ id: 'road', coordinates: [[-4, 2], [4, 2]] }], { id: 'roads' }));
    const areas = ok(web.prepareAreaLayer(data, { id: 'areas', data: [{ featureId: 'land', value: 0 }] }));
    const tiles = ok(web.prepareTileLayer([{ id: 'tile', x: 0, y: 0, value: 0 }], { id: 'tiles', source }));
    const raster = ok(web.prepareRasterLayer({ id: 'base', urlTemplate: '/tiles/{z}/{x}/{y}.png', source }));
    const notes = ok(web.prepareAnnotationLayer([
      { id: 'label', kind: 'label', anchor: { type: 'region', id: 'land' }, text: 'Original label' },
    ], { id: 'notes' }));
    const output = new Map();
    const callback = new Map();
    const events = [
      'rasterTileEvent', 'cameraChange', 'insetCameraChange', 'colorLegendPageChange', 'pointSelect',
      'clusterSelect', 'routeSelect', 'areaSelect', 'tileSelect', 'annotationSelect', 'layerVisibilityChange',
      'featureSelect', 'markerSelect',
    ];
    const options = {
      width: 800, height: 420, projection: 'mercator', pointRenderer: 'svg',
      data: [{ featureId: 'land', value: 0 }, { featureId: 'island', value: 11 }],
      colorScale: { classes: [{ to: 10, color: '#135797' }, { from: 10, color: '#753596' }] },
      colorLegend: { enabled: true, pageSize: 1 },
      pointLayers: [points, clusters], routeLayers: [routes], areaLayers: [areas], tileLayers: [tiles],
      rasterLayers: [raster], annotationLayers: [notes], markers: [{ id: 'marker', coordinate: [0, 0], name: 'A marker' }],
      insets: [{ id: 'detail', featureIds: ['island'], viewport: { x: 62, y: 55, width: 34, height: 40 } }],
    };
    for (const event of events) {
      ref.instance[event].subscribe(value => output.set(event, value));
      const name = event === 'featureSelect' ? 'onSelect' : 'on' + event[0].toUpperCase() + event.slice(1);
      options[name] = (...args) => { callback.set(event, args); };
    }
    const samePayload = name => {
      assert.ok(output.has(name), name);
      assert.equal(output.get(name), callback.get(name)?.[0], name);
      return output.get(name);
    };
    let owner;
    const diagnostics = [];
    ref.instance.mapReady.subscribe(value => { owner = value; });
    ref.instance.diagnostic.subscribe(message => diagnostics.push(message));
    ref.setInput('data', data);
    const images = ok(web.createPointImageResources());
    ref.setInput('options', { ...options, pointImages: images });
    await settle();
    assert.ok(owner, diagnostics.join('\n'));
    assert.ok(host.querySelector('.nm-map'));

    for (const [reference, event] of [
      [{ kind: 'point', layerId: 'cities', id: 'zero' }, 'pointSelect'],
      [{ kind: 'route', layerId: 'roads', id: 'road' }, 'routeSelect'],
      [{ kind: 'area', layerId: 'areas', id: 'land' }, 'areaSelect'],
      [{ kind: 'tile', layerId: 'tiles', id: 'tile' }, 'tileSelect'],
      [{ kind: 'region', id: 'land' }, 'featureSelect'],
      [{ kind: 'marker', id: 'marker' }, 'markerSelect'],
    ]) {
      const item = ok(owner.activateItem(reference));
      assert.equal(item.id, reference.id);
      if (event === 'pointSelect' || event === 'tileSelect') assert.equal(item.sourceValue, 0);
      samePayload(event);
    }
    const cluster = owner.getFrame().pointLayers.find(layer => layer.id === 'grouped').points.find(point => point.count > 1);
    assert.ok(cluster);
    ok(owner.activateItem({ kind: 'cluster', layerId: 'grouped', id: cluster.id }));
    assert.equal(samePayload('clusterSelect').count, 3);

    host.querySelector('[data-annotation="label"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    assert.equal(samePayload('annotationSelect').id, 'label');
    host.querySelector('[data-raster-tile]').dispatchEvent(new window.Event('load'));
    assert.equal(samePayload('rasterTileEvent').status, 'loaded');

    const camera = { zoom: 2, panX: 0, panY: 0 };
    ref.instance.setCamera(camera);
    assert.deepEqual(samePayload('cameraChange'), camera);
    ref.instance.setInsetCamera('detail', camera);
    assert.deepEqual(output.get('insetCameraChange'), { id: 'detail', camera });
    assert.deepEqual(callback.get('insetCameraChange'), ['detail', camera]);
    ref.instance.setInsetView('detail', [44, 0], 1.5);
    assert.equal(owner.getFrame().insets[0].frame.camera.zoom, 1.5);
    ref.instance.resetView('detail');
    assert.equal(owner.getFrame().insets[0].frame.camera.zoom, 1);
    ref.instance.setView([0, 0], 1.5);
    assert.equal(owner.getFrame().camera.zoom, 1.5);
    ref.instance.fitBounds({ left: -7, top: -8, right: 7, bottom: 8 });
    assert.ok(owner.getFrame().camera.zoom > 1.5);
    ref.instance.resetView();
    assert.equal(owner.getFrame().camera.zoom, 1);

    ref.instance.focus('land');
    assert.equal(owner.captureState().selectedId, 'land');
    ref.instance.setLayerVisibility('roads', false);
    assert.ok(samePayload('layerVisibilityChange').includes('roads'));
    assert.equal(host.querySelector('[data-route="road"]'), null);
    const legendId = host.querySelector('[data-color-legend]').getAttribute('data-color-legend');
    ok(ref.instance.setColorLegendPage(legendId, 1));
    assert.equal(output.get('colorLegendPageChange').page, 1);
    assert.deepEqual(callback.get('colorLegendPageChange'), [output.get('colorLegendPageChange').context, 1]);

    assert.match(ref.instance.exportAnnotationsJson(), /Original label/);
    assert.equal(ref.instance.exportBubbleLegendSvg().value, owner.exportBubbleLegendSvg());
    const normalizeNamespace = svg => svg.replace(/\bnm-map-\d+-/g, 'nm-map-');
    assert.ok(normalizeNamespace(ok(ref.instance.exportSvg())) === normalizeNamespace(owner.exportSvg()));

    images.destroy();
    await settle();
    assert.equal(images.getState().status, 'disposed');
    assert.equal(host.querySelectorAll('.nm-map').length, 1);
    ref.setInput('options', options);
    await settle();
    assert.equal(diagnostics.length, 0);

    const acceptedFrame = owner.getFrame();
    ref.setInput('options', { ...options, width: -1 });
    await settle();
    assert.ok(diagnostics.length > 0);
    assert.equal(owner.getFrame(), acceptedFrame);
  });
});

test('Angular annotations track the first and last listener without replacing the controller',async()=>{
 await withMap(async({ref,host,web,settle})=>{
  const source={title:'Test',url:'local:',version:'1',license:'MIT',attribution:'Test'};
  const data=ok(web.prepareMap({type:'FeatureCollection',features:[]},{source}));
  const notes=ok(web.prepareAnnotationLayer([
    {id:'note',kind:'label',anchor:{type:'pixel',x:30,y:30},text:'Note',interactive:true},
  ],{id:'notes'}));
  const options={annotationLayers:[notes]};
  const ready=[];
  ref.instance.mapReady.subscribe(c=>ready.push(c));
  ref.setInput('data',data);ref.setInput('options',options);await settle();
  const role=()=>host.querySelector('[data-annotation="note"]').getAttribute('role');
  assert.equal(role(),'img');
  const a=ref.instance.annotationSelect.subscribe(()=>{});
  const b=ref.instance.annotationSelect.subscribe(()=>{});
  await settle();assert.equal(role(),'button');
  a.unsubscribe();a.unsubscribe();await settle();assert.equal(role(),'button');
  b.unsubscribe();await settle();assert.equal(role(),'img');
  ref.setInput('options',{...options,onAnnotationSelect:()=>{}});await settle();
  assert.equal(role(),'button');assert.equal(ready.length,1);
 });
});
