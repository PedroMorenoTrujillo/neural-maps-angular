# @neural-maps/angular

Independent Angular adapter for Neural Maps. The `NeuralMap` standalone component wraps `@neural-maps/web`, forwards options/events, manages lifecycle and provides Angular-owned SVG fallback nodes. It does not contain a geographic engine or another Web renderer.

Web is a peer dependency; it uses Core. Angular dependencies are peers too. Development uses the sibling Core/Web packages through their public package exports; root release metadata retains package versions, not filesystem paths.

```ts
import {NeuralMap} from '@neural-maps/angular';
// Add NeuralMap to a standalone component's imports:
// <nm-map [data]="preparedData" [options]="mapOptions"
//   (featureSelect)="onFeature($event)" />
```

The data must be a successful Core `prepareMap` result. Browser rendering delegates to Web; initial SVG fallback covers base geometry, area/cell/cartogram, point/bubble/cluster, line/flow and XYZ raster layers. Angular application hydration, physical-device and full screen-reader acceptance remain pending. Native adaptation is deferred.

The `mapReady` output exposes the mounted Web controller for optional modules such as `createDrilldown`. The component still owns controller destruction, which cancels pending drilldown loaders. An external Angular data/options input update reapplies the input source; recreate navigation when changing its root. `rasterTileEvent` forwards tile load/error events. Other outputs include feature/point/cluster/route/area/tile selection, camera and layer visibility. `setView`, `fitBounds` and `setLayerVisibility` delegate to the mounted Web controller.

## Insets, labels and optional modules

The fallback SVG renders main/inset scenes with their own projection, field and camera, sharing label planning and symbol geometry with Web. After mount, `insetCameraChange` forwards controlled proposals and the facade exposes `setInsetView`, `setInsetCamera`, `focus(id, viewId)` and `resetView(viewId)`.

Use `mapReady` to attach optional Web modules such as `createPointEditor`. Apply accepted proposals through immutable prepared point models and Angular signals. `rebindFlowLayer` can resolve the matching flow models before updating the options signal. Destroying the Web owner also destroys its editor. The showcase has a generated example compiled with strict templates. Real SSR/hydration, pointer capture, mobile and assistive-technology acceptance remain pending.

## Color legends

Angular-owned fallback SVG also renders the public Web color-legend model: linear/logarithmic gradients, reversed palettes, class swatches, formatted ticks, missing-value keys and the configured class page. It uses the same primitive positions and viewport clipping as Web, with independent clip/gradient IDs for each component. Text is bound through Angular nodes; no HTML injection or duplicate geographic rendering is used.

After mount, `setColorLegendPage(id, page)` delegates to Web and `colorLegendPageChange` emits `{context, page}` while preserving the caller's options callback. `exportColorLegendSvg()` returns the standalone legend export, including before mount. The fallback is static; live class pagination belongs to the Web owner. Real server rendering/hydration, browser layout and screen-reader acceptance remain pending.

Color classes can be filtered through `options.hiddenColorClasses`, independently for the source map (`regions`) and each scalar layer (`layers[layerId]`). Indices refer to the original class order, with inclusive first-match classification. Core filters drawing and picking while retaining the original prepared sources, values and color domains. Angular renders those canonical frames; it does not replace a missing measurement or remove original regions from the prepared map.

`colorLegend.classToggle` opts into `'automatic'` or `'controlled'` live class controls; its default is `'disabled'`. Automatic controls apply the change. Controlled controls emit a proposal without changing the accepted scene until the application supplies new options or explicitly calls `setColorClassVisibility(legendId, classIndex, visible)`. That facade method delegates an explicit application command to Web, even when native controls are controlled. The `colorClassVisibilityChange` output forwards the public event, including its complete proposed `hiddenClasses` state and `applied` flag, while preserving `options.onColorClassVisibilityChange`.

The initial SVG and standalone legend export retain all legend classes and bind their accepted dimming and line-through presentation. They expose no inactive buttons. `colorLegend.indicator: true` enables transient value/class feedback in the mounted Web legend; the server fallback and standalone export do not invent a hover value. Native class controls, keyboard handling and feedback belong to the mounted Web owner, outside geographic gestures.

## Annotation overlays

The Angular fallback renders labels/connectors, circles, rectangles, polylines and polygons from the public Web annotation model inside their resolved main/inset view clips. Geometry is already in view pixels, so the wrapper does not reapply the camera transform or create geographic features. Map annotations precede screen annotations, and shape/text nodes remain Angular-owned with accessible names.

After mount, `annotationSelect` forwards the planned annotation and preserves the caller's options callback. `exportAnnotationsJson()` returns original prepared annotation layers with the `neural-map-annotations-export/1` schema, including before mount. The fallback is static and does not attach annotation interactions; dragging, real server hydration and assistive-technology acceptance are still pending.

## Local development

The root `package.json` is the library's release manifest. `development/` is a private npm project for build/test tools and local sibling packages; it is excluded from library archives. This keeps unpublished local package paths out of runtime dependencies. Its lockfile is committed only when the user authorizes versioning; dependency installation does not publish anything.

Use Node.js 24.15+ (or a version supported by Angular 22 when working on Angular).

```sh
npm run setup
npm run check
```

`setup` installs the locked development dependencies and links root `node_modules` to that private directory. `check` compiles, verifies available tests and creates an npm archive under ignored `artifacts/`; it does not publish. The generated `dist/`, dependency directories and archives are ignored by Git.

The libraries are experimental 0.0.2 snapshots, not complete Highcharts Maps parity. Local edits and commits are authorized for traceability. Remote repository creation, pushes, npm publication and showcase deployment are deferred until the user resumes them.

Place `neural-maps-core`, `neural-maps-web` and this repository next to each other. Setup and build/check them in Core → Web → Angular order. `npm run check` compiles Angular partial AOT with strict templates and verifies the package archive/peer dependency contract. No source import or TypeScript project reference points into another repository.

The private showcase remains separate. The historical monorepo is preserved only as a backup.

MIT, copyright 2026 Pedro Moreno Trujillo.

The Angular-owned fallback renders prepared vector point/bubble symbols and bubble reference glyphs with the same evenodd holes as Web/Core. Per-entity stroke, stroke width, fill opacity and regular-point radius come from the accepted scene. Custom vectors use Canvas/SVG when live WebGL is requested; image resources are outside this milestone. Bubble radius remains value-based. Types are re-exported from the public Web package.

The Angular fallback draws Core-planned route `startMarker`/`endMarker` geometry with independent fill/border/opacity, plus per-route dash/cap/join/miter appearance. Marker fill inherits route patterns unless explicitly set. Zero-width or globally transparent routes produce no fallback glyphs. Endpoint dimensions remain view pixels; inset placement and picking come from the same Core geometry. Existing `markerEnd`/`arrow` options remain available.

## Initial SVG order and dense points

The Angular-owned initial SVG iterates each authentic view’s Core `frame.stack`. Default and custom `layerOrder` values therefore preserve the same source/area/tile/route/label/marker/point ordering as the Web renderer. Raster layers retain their original slots. Each source/area/tile slot applies the committed camera once; projected routes, markers, points and labels remain in view pixels. Original source IDs, source-only polar coastlines, PNG definitions, flow-body circle clips, patterns and inset fields retain their owning view and namespace. Annotations remain a UI foreground after the data stack.

The fallback counts planned point drawing items across the main view and all insets using `drawCount` metadata. If the total exceeds 20,000, it defers **all point-layer glyphs** and renders an accessible status with the exact deferred drawing-item count; base geography and other original layers remain. A displayed cluster counts as one drawing item. Hidden/offscreen source rows do not pretend to be displayed points. Deferral does not replace the actual Core frame, source data or point layers with empty arrays, and it does not read their lazy `.points` collections. Ready image definitions and size legends remain independently bounded by their existing models.

The initial fallback uses automatic point-renderer planning when the caller requested vector-only SVG, so it can retain geography and show the deferred status for a dense scene. After hydration, mounting/updating the Web owner receives the caller’s original options. For dense vector-only input, the initial fallback shows an explicit accessible alert with the count and 20,000-glyph limit; it recommends auto/Canvas/WebGL instead of suggesting that those points will eventually appear. A caller that forces `pointRenderer: 'svg'` above its vector budget receives the existing Web diagnostic; choose Canvas/auto/WebGL to mount dense points. The component’s explicit `exportSvg()` remains vector-only and retains that export budget.

Strict Angular compilation and automated package/DOM tests establish metadata and node-order behavior. They do not establish server hydration in a production browser, physical GPU pixels/performance, image decoding across browsers or assistive-technology acceptance.

## Point and cluster presentation

Initial Angular SVG applies each planned point’s optional `className` to its original point wrapper, including regular points, noise and aggregate clusters. Explicit Core styles remain the renderer-independent source of radius, fill, stroke, rotation and opacity; a CSS class is a presentation hook.

Built-in aggregate counts honor `PlannedPoint.clusterLabel`: `false` hides the count, while `color`, `fontSize` and two-component pixel `offset` style its unrotated text. An undefined label keeps the existing theme contrast color, size 11 and centered position. Core already resolves base/zone inheritance and inset display scaling; Angular binds the metadata without applying a second scale. Count text is a sibling of the glyph, including rotated PNG glyphs and placeholders, so rotating a symbol never rotates the count. General map labels remain independent. Size legends continue to represent the source bubble scale, not aggregate count labels or arbitrary per-row CSS. Deferred dense scenes retain the established metadata-only budget and never access point glyph arrays to apply classes or labels.

Region appearance can distinguish base-source regions from area-layer features that share the same original ID. `appearance.source.regions` / `regionStyles` apply to the base map only; `appearance.areaLayers[layerId].regions` / `regionStyles` apply to that area layer. Existing global `regions` / `regionStyles` remain the compatibility fallback. Angular passes the original area-layer identity to the shared Web style resolver, without copying or changing feature geometry.

## Bubble thresholds, relative dimensions and tooltip text

Prepared bubble layers support `sizeThreshold`, `sizeByAbsoluteValue` and percentage `minRadius` / `maxRadius` values. For example, `'5%'` means a radius equal to five percent of the smaller dimension of the owning view. It does not mean a diameter or a percentage of the browser window. Core resolves these radii separately for the main map and each inset. Angular binds the accepted numeric point radii and public Web legend paths directly; changing the options input with new viewport dimensions replans both together. Original source values and IDs remain available even when the configured threshold policy hides their glyphs.

`MapOptions.tooltip.formatter` and `sharedFormatter` accept the Web `TooltipContent` contract, including a title or line shaped as `{runs: [{text, color?, fontSize?, fontWeight?, fontStyle?}]}`. Existing string titles and lines remain valid. Angular forwards this options contract to its mounted Web owner. Runs render as text nodes with bounded presentation fields; strings containing markup remain literal text. The initial Angular fallback has no live tooltips or formatter interactions.

Destroying the Angular component also destroys its mounted Web owner. The caller's `options.onEvent` callback still receives the Web `destroy` event; the component does not emit that final event through an Angular output whose lifetime has ended.

The package's `check` includes a strict Angular consumer AOT fixture using only public package entry points, and Angular 22 DOM checks under server and browser platform IDs. These verify native fallback bubble/legend agreement across resize and main/inset views, threshold behavior, original rows, mounted rich text escaping and destruction of the Web owner. The DOM checks use jsdom; they do not certify browser pixels, production server hydration, physical mobile input or assistive-technology behavior. Test-only Angular platform-browser and jsdom dependencies remain confined to `development/` and are excluded from the library archive.

## Original measurements in hover and tooltip contexts

The mounted `hover` output, `options.onHover` callback and single tooltip formatter receive Web's immutable `MapItemContext`. `value` keeps its compatible `number | null` shape. Use `availability` to distinguish a measured zero (`'value'`), explicit null (`'null'`) and an omitted measurement (`'absent'`). `sourceValue` retains `0`, `null` or `undefined` respectively. An arbitrary `feature.properties.value` does not override the applied region measurement. Updating Angular's prepared layer input at an existing layer/item ID refreshes these fields together.

Clusters have `aggregate: true`: their `value` is computed and `sourceValue` is `undefined`, because no original scalar row represents the aggregate. Other SDK-created contexts have `aggregate: false`. Shared Web tooltip contexts use the same aggregate distinction without expanding members into invented measurement rows. The extra fields remain optional in the public type for existing user-created contexts. They are re-exported from Web; Angular does not add another measurement model.

The strict AOT fixture consumes these fields through public Angular imports and its typed `(hover)` binding. The browser-platform Angular DOM check verifies output/callback identity, zero/null/absence in main and inset views, source replacement at the same ID, applied measurements independent of metadata, and single/shared aggregate semantics. This is adapter and DOM evidence; physical mobile and production hydration acceptance remain open.

Optional `options.tooltip.showDelay`, `hideDelay` and `stickOnContact` pass through to the Web owner. Their defaults keep immediate conventional tooltips. Focus and taps remain immediate even when initial pointer hover is delayed; input updates and component destruction cancel pending content. The strict input fixture and mounted consumer verify the public options and source-aware focus contexts. Table transformation types are also available through the public type exports; executable acquisition/transformation functions belong to the Web/Core packages.

The Angular runtime imports the interactive map from `@neural-maps/web/map` and the initial SVG primitives from `@neural-maps/web/ssr`. Its root Web imports are type-only and disappear during compilation. This preserves the existing component/facade and initial rendering while avoiding evaluation of unrelated optional Web owners. Optional owners remain explicit application imports; the shared Core and the base map renderers remain dependencies. This import boundary does not certify SSR hydration or physical-device performance.

The server renders the initial SVG through Angular's server platform. It preserves the requested title and description, original feature IDs, inset geometry and scope of SVG resources. The same test hydrates two maps into mounted browser owners with the original prepared source and tears both down. `npm run check` runs this against Angular's server renderer and browser platform with jsdom.
