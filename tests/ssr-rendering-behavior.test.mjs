import assert from 'node:assert/strict';
import test from 'node:test';
import '@angular/compiler';
import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import { JSDOM } from 'jsdom';
import { planWebMap, prepareAreaLayer, prepareMap, preparePointLayer, prepareRouteLayer } from '@neural-maps/web';
import { NeuralMap } from '../dist/index.js';

function ok(result) {
  assert.equal(result.status, 'ok', result.diagnostic?.message);
  return result.value;
}

const source = { title: 'SSR fixture', url: 'local:', version: '1', license: 'Test', attribution: 'Synthetic geometry' };
const region = (id, x) => ({
  type: 'Feature', id, properties: { name: id },
  geometry: { type: 'Polygon', coordinates: [[[x - 8, -8], [x + 8, -8], [x + 8, 8], [x - 8, 8], [x - 8, -8]]] },
});
const mapData = ok(prepareMap({
  type: 'FeatureCollection',
  features: [
    region('land', 0), region('island', 42),
    { type: 'Feature', id: 'trail', properties: { name: 'Trail' }, geometry: { type: 'LineString', coordinates: [[-7, -3], [4, 3]] } },
    { type: 'Feature', id: 'stop', properties: { name: 'Stop' }, geometry: { type: 'Point', coordinates: [3, -4] } },
  ],
}, { source }));

async function renderMaps(settings, validate, includeSvg = false) {
  class Fixtures {
    data = mapData;
    options = settings;
    exportsFor(map) {
      return JSON.stringify({
        annotations: JSON.parse(map.exportAnnotationsJson()),
        color: map.exportColorLegendSvg(),
        bubble: map.exportBubbleLegendSvg(),
        ...(includeSvg ? { svg: map.exportSvg() } : {}),
      });
    }
  }
  Component({
    selector: 'test-ssr-maps', standalone: true, imports: [NeuralMap],
    template: `@for (item of options; track $index) {
      <neu-maps #map [data]="data" [options]="item" />
      @if ($first) { <output [attr.data-exports]="exportsFor(map)"></output> }
    }`,
  })(Fixtures);
  const html = await renderApplication(
    context => bootstrapApplication(Fixtures, { providers: [provideServerRendering()] }, context),
    { document: '<!doctype html><html><body><test-ssr-maps></test-ssr-maps></body></html>', url: 'http://localhost/', allowedHosts: ['localhost'] },
  );
  const dom = new JSDOM(html);
  try {
    const { document } = dom.window;
    const outputs = JSON.parse(document.querySelector('[data-exports]').getAttribute('data-exports'));
    validate(document, outputs);
  } finally {
    dom.window.close();
  }
}

test('Angular SSR draws custom symbols, connected labels, inset clipping and the viewport border', async () => {
  const points = ok(preparePointLayer([{ id: 'diamond', coordinate: [0, 0] }], { id: 'markers', symbol: 'diamond' }));
  const areas = ok(prepareAreaLayer(mapData, {
    id: 'areas', data: ['land', 'trail', 'stop'].map((featureId, value) => ({ featureId, value })),
  }));
  const options = {
    width: 800, height: 450, projection: 'equirectangular', pointLayers: [points],
    areaLayers: [areas], selectedId: 'land', selectedArea: { layerId: 'areas', featureId: 'land' },
    appearance: { border: { width: 4, radius: 9 }, regionStyles: { island: { fill: 'none' } } },
    insets: [{
      id: 'cutout', featureIds: ['island'], viewport: { x: 60, y: 50, width: 35, height: 40 },
      field: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 55, y: 100 }],
    }],
    labels: {
      allowOverlap: true, allowOutside: true,
      resolve: item => item.id === 'land'
        ? { text: 'Connected label', offset: { x: 40, y: 32 }, connector: { stroke: '#135797' } }
        : false,
    },
  };
  await renderMaps([options], (document, result) => {
    const svg = document.querySelector('svg[data-map-ssr]');
    assert.ok(svg.querySelector('[data-point="diamond"] path'));
    assert.equal(svg.querySelector('[data-map-border]').getAttribute('rx'), '7');
    assert.ok(svg.querySelector('clipPath polygon[points]'));
    assert.equal(svg.querySelector('[data-map-label-connector]').getAttribute('stroke'), '#135797');
    assert.equal(svg.querySelector('[data-feature="land"]').getAttribute('data-region-state'), 'selected');
    assert.equal(svg.querySelector('[data-area="land"]').getAttribute('data-region-state'), 'selected');
    assert.equal(svg.querySelector('[data-feature="island"]').getAttribute('fill'), 'none');
    assert.equal(svg.querySelector('[data-area="trail"]').getAttribute('fill'), 'none');
    assert.equal(svg.querySelector('[data-area="stop"]').getAttribute('stroke'), 'none');
    assert.match(svg.textContent, /Connected label/);
    assert.deepEqual(result.annotations.layers, []);
    assert.equal(result.bubble.status, 'ok');
    assert.equal(result.color.status, 'ok');
  });
});

test('Angular SSR exposes rejected options in its public export results', async () => {
  await renderMaps([{ width: -1 }], (document, result) => {
    assert.equal(document.querySelector('svg[data-map-ssr]'), null);
    assert.equal(result.bubble.status, 'invalid');
    assert.equal(result.color.status, 'invalid');
    assert.deepEqual(result.annotations.layers, []);
  });
});

test('Angular SSR and standalone export draw the orthographic horizon beneath map content', async () => {
  const routes = ok(prepareRouteLayer([
    { id: 'foreground', coordinates: [[-18, -9], [18, -9]] },
  ], { id: 'routes' }));
  const light = {
    width: 800, height: 450, showLabels: true, routeLayers: [routes], projection: 'orthographic',
    insets: [{ id: 'island', featureIds: ['island'], viewport: { x: 72, y: 65, width: 24, height: 30 }, projection: 'orthographic' }],
  };
  const dark = {
    ...light, theme: 'dark', appearance: { background: '#ffffff' },
    projection: { name: 'orthographic', rotation: [15, -8, 17] }, camera: { zoom: 1.35, panX: 6, panY: -4 },
  };
  const assertGlobe = (root, options, fill, stroke) => {
    const globe = root.querySelector('circle[data-map-globe]');
    assert(globe);
    assert.equal(globe.getAttribute('fill'), fill);
    assert.equal(globe.getAttribute('stroke'), stroke);
    assert.equal(globe.getAttribute('vector-effect'), 'non-scaling-stroke');
    assert.equal(globe.closest('[data-map-slot-kind]').getAttribute('data-map-slot-kind'), 'source');
    const { transform } = ok(planWebMap(mapData, options));
    const [a, b, c, d, e, f] = globe.closest('[transform]').getAttribute('transform').slice(7, -1).split(/[ ,]+/).map(Number);
    const [cx, cy, radius] = ['cx', 'cy', 'r'].map(name => Number(globe.getAttribute(name)));
    assert(radius > 1, 'The horizon is expressed in the source slot’s pixel coordinates');
    assert(Math.abs(a * cx + c * cy + e - transform.offsetX) < 1e-7);
    assert(Math.abs(b * cx + d * cy + f - transform.offsetY) < 1e-7);
    assert(Math.abs(a * radius - transform.scale) < 1e-7);
    for (const selector of ['[data-map-label]', '[data-route="foreground"]']) {
      const foreground = root.querySelector(selector);
      assert(foreground);
      assert(globe.compareDocumentPosition(foreground) & foreground.DOCUMENT_POSITION_FOLLOWING);
    }
  };
  await renderMaps([dark, light], (document, result) => {
    const [darkScene, lightScene] = document.querySelectorAll('svg[data-map-ssr]');
    const darkExport = new document.defaultView.DOMParser().parseFromString(ok(result.svg), 'image/svg+xml');
    for (const rendered of [darkScene, darkExport]) {
      assert.equal(rendered.querySelector('[data-map-background]').getAttribute('fill'), '#ffffff');
      assert.equal(rendered.querySelectorAll('[data-map-globe]').length, 2);
    }
    assertGlobe(darkScene.querySelector('[data-map-ssr-view="main"]'), dark, '#111c2f', '#94a3b8');
    assertGlobe(darkExport, dark, '#111c2f', '#94a3b8');
    assertGlobe(lightScene.querySelector('[data-map-ssr-view="main"]'), light, '#ffffff', '#475569');
  }, true);
});

test('Angular SSR defers a dense layer and informs users according to the configured renderer', async () => {
  const points = ok(preparePointLayer(
    Array.from({ length: 20_001 }, (_, index) => ({
      id: 'point-' + index, coordinate: [index % 100 / 20, Math.floor(index / 100) / 48],
    })),
    { id: 'dense' },
  ));
  const options = { width: 800, height: 450, pointLayers: [points] };
  await renderMaps([{ ...options, pointRenderer: 'svg' }, { ...options, pointRenderer: 'auto' }], document => {
    const warnings = [...document.querySelectorAll('[data-map-ssr-deferred-points]')];
    assert.deepEqual(warnings.map(node => node.getAttribute('role')), ['alert', 'status']);
    assert(warnings.every(node => node.getAttribute('data-map-ssr-deferred-points') === '20001'));
    assert.match(warnings[0].textContent, /límite SVG/);
    assert.match(warnings[1].textContent, /hasta montar el renderer web/);
    assert.equal(document.querySelectorAll('[data-point]').length, 0);
    assert.equal(document.querySelectorAll('[data-feature="land"]').length, 2);
  });
});
