# Neural Maps Angular

Render an interactive map in an Angular standalone component. Bind prepared geometry and options as inputs, react to selection in your application, and let the component manage the map’s lifecycle. Server-rendered pages can display an initial SVG before browser interaction starts.

[Showcase](https://maps.neuralui.org) · [English guide](https://maps.neuralui.org/docs/primer-mapa?lang=en&integration=angular) · [Guía en español](https://maps.neuralui.org/docs/primer-mapa?lang=es&integration=angular) · [API reference](https://maps.neuralui.org/docs/api?lang=en&integration=angular)

## Installation

```sh
npm install @neural-maps/angular
```

Requires `@angular/core` and `@angular/common` **^22.2.3**. The component uses `@neural-maps/web` **1.0.3** as a peer. If your package manager does not install peers automatically or requires direct dependencies for imports, add `@neural-maps/web` to your application. Web brings in Core.

## Display a map and track selection

Replace `src/app/app.ts` in a standalone Angular application that bootstraps `App`. Select either fictional district to display its ID. The example uses local data so the server and browser start with the same geometry.

```ts
import { Component, signal } from '@angular/core';
import { NeuralMap, type MapOptions } from '@neural-maps/angular';
import { prepareMap } from '@neural-maps/web';

const regions = {
  type: 'FeatureCollection',
  features: ['West', 'East'].map((name, i) => ({
    type: 'Feature',
    id: name,
    properties: { name },
    geometry: {
      type: 'Polygon',
      coordinates: [[[i, 0], [i + 1, 0], [i + 1, 1], [i, 1], [i, 0]]]
    }
  }))
};

const prepared = prepareMap(regions, {
  source: {
    title: 'Two districts', version: '1', url: 'local:',
    license: 'MIT', attribution: 'Neural Maps example'
  }
});
if (prepared.status !== 'ok') throw new Error(prepared.diagnostic.message);

const districts = prepared.value;

@Component({
  selector: 'app-root',
  imports: [NeuralMap],
  template: `
    <neu-maps
      [data]="data"
      [options]="options"
      (featureSelect)="selected.set($event?.id ?? '')"
    />
    <p aria-live="polite">Selected district: {{ selected() || 'None' }}</p>
  `
})
export class App {
  readonly data = districts;
  readonly options: MapOptions = {
    title: 'District boundaries', width: 640, height: 320, projection: 'equalEarth'
  };
  readonly selected = signal('');
}
```

## Server rendering and updates

- Keep the initial data and dimensions consistent between server and browser. The component renders SVG on the server and starts the interactive Web controller in the browser.
- For remote data, load it in a service or parent component. Pass the successful result through `[data]` and update `[options]` with a new object when the configuration changes.
- Use `(featureSelect)` to update a details panel or table. A cleared selection can emit `undefined`. The component releases its controller when Angular destroys the view.

- Interactive annotations become buttons while an `annotationSelect` listener or an `options.onAnnotationSelect` callback is present.
- Omitted options release control. Compatible selections and camera state may persist. Pass `selectedId: null` to clear a selection.

## Source and license

[GitHub repository](https://github.com/PedroMorenoTrujillo/neural-maps-angular) · [Issue tracker](https://github.com/PedroMorenoTrujillo/neural-maps-angular/issues) (repository access required).

MIT © Pedro Moreno Trujillo. See the included `LICENSE` file. Third-party maps and datasets retain their own licenses and attribution requirements.
