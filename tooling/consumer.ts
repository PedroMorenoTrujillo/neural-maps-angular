import '@angular/compiler';
import { Component } from '@angular/core';
import { NeuralMap, type MapOptions } from '@neural-maps/angular';
import { prepareMap, type PreparedMap } from '@neural-maps/web';

const result = prepareMap({
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'district',
    properties: { name: 'District' },
    geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] }
  }]
}, { source: { title: 'District', version: '1', url: 'local:', license: 'MIT', attribution: 'Synthetic' } });

if (result.status !== 'ok') throw new Error(result.diagnostic.message);
const data: PreparedMap = result.value;

@Component({
  selector: 'test-map',
  standalone: true,
  imports: [NeuralMap],
  template: '<neu-maps [data]="data" [options]="options" (featureSelect)="selected = $event?.id" />'
})
export class Consumer {
  readonly data = data;
  readonly options: MapOptions = { title: 'District', width: 640, height: 320 };
  selected: string | undefined;
}
