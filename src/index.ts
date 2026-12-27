import {bindMapCallbacks,equivalentMapOptions,type MapCallbacks} from '@neural-maps/web/adapter';
import {deferredSsrPointCount} from './ssr-points.js';
import {afterNextRender,ChangeDetectionStrategy,Component,computed,DestroyRef,effect,ElementRef,inject,input,output,signal,viewChild} from '@angular/core';
import {createMap} from '@neural-maps/web/map';
import {renderMapSvg,planWebMap,getMapGlobe,getMapLabels,pointSymbolPath,getColorLegends,colorLegendViewport,renderColorLegendsSvg,getMapAnnotations,getBubbleLegends,bubbleLegendViewport,renderBubbleLegendsSvg,getPatternDefinitions,getFrameMapPatterns,getFramePatternFill,getFrameMapAppearance,resolveRegionStyle,mapCreditItems,isPointImageResources,getPointImageDefinitions,getPointImageGlyph,getMapItemNormalStyle,getMapItemClassNames} from '@neural-maps/web/ssr';
import type {MapItemPaintStyle} from '@neural-maps/web/ssr';
import type {MapController,MapOptions,PreparedMap,MapRegion,MapCamera,MapFrame,PlannedPoint,PlannedRoute,AreaHit,TilePoint,Position,Bounds,FitBoundsOptions,RasterTileEvent,MapInsetFrame,MapColorLegendContext,MapColorLegendPanel,MapColorClassVisibilityEvent,PlannedAnnotation,MapEvent,MapItemKind,MapItemContext,MapRegionGeometry,MapLabel,PointImageGlyphInput,MapStackEntry} from '@neural-maps/web';
interface SceneView {readonly id:string;readonly frame:MapFrame;readonly x:number;readonly y:number;readonly width:number;readonly height:number;readonly inset:MapInsetFrame|undefined;readonly clipId:string;readonly patternNamespace:string;}
let sceneInstances=0;
/** Angular owns fallback SVG nodes during SSR and hydration. One Web owner
 * mounts after hydration; the Core remains entirely framework-independent. */
@Component({
  selector:'neu-maps, nm-map',standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,
  styles:':host{display:block;min-width:0}:host>svg{width:100%;height:auto;display:block}',
  template:`<div #surface></div>
  @if (!mounted()) {
    @if (fallback(); as frame) {
      @let appearance = sceneAppearance(frame);
      @let deferredPointCount = sceneDeferredPointCount(frame);
      <svg data-map-ssr="" [style.height.px]="options().width === undefined ? frame.height : null" [attr.font-family]="appearance.fontFamily" xmlns="http://www.w3.org/2000/svg" [attr.viewBox]="'0 0 '+frame.width+' '+frame.height" role="img" [attr.aria-label]="options().title ?? 'Mapa'">
        <title>{{options().title ?? 'Neural Maps'}}</title><desc>{{options().description ?? frame.source.attribution}}{{deferredPointCount ? '. '+pointDeferralMessage(deferredPointCount) : ''}}</desc>
        <defs>@for (image of sceneImageDefinitions(frame); track image.id) { <image [attr.id]="image.id" [attr.href]="image.href" width="1" height="1" preserveAspectRatio="none"/> }<clipPath [attr.id]="frameClipId"><rect [attr.width]="frame.width" [attr.height]="frame.height" [attr.rx]="appearance.borderRadius"/></clipPath></defs>
        <g [attr.clip-path]="'url(#'+frameClipId+')'">
        <rect data-map-background="" width="100%" height="100%" [attr.fill]="appearance.background"/>
        @for (view of sceneViews(frame); track view.id) {
          @let scene = view.frame;
          <svg [attr.data-map-ssr-view]="view.id" [attr.x]="view.x" [attr.y]="view.y" [attr.width]="view.width" [attr.height]="view.height" [style.width.px]="view.width" [style.height.px]="view.height" [attr.viewBox]="'0 0 '+scene.width+' '+scene.height" overflow="hidden" role="group" [attr.aria-label]="view.inset?.name ?? 'Mapa principal'">
            <defs><clipPath [attr.id]="view.clipId" clipPathUnits="userSpaceOnUse" clip-rule="evenodd">
              @if (view.inset?.shape === 'ellipse') { <ellipse [attr.cx]="scene.width/2" [attr.cy]="scene.height/2" [attr.rx]="scene.width/2" [attr.ry]="scene.height/2"/> }
              @else if (view.inset?.shape === 'polygon') { <polygon [attr.points]="fieldPoints(view.inset)"/> }
              @else { <rect [attr.width]="scene.width" [attr.height]="scene.height"/> }
            </clipPath>
              @for (pattern of scenePatterns(view); track pattern.id) {
                <pattern [attr.id]="pattern.id" patternUnits="userSpaceOnUse" [attr.width]="pattern.size" [attr.height]="pattern.size" [attr.patternTransform]="'rotate('+pattern.rotation+')'" overflow="hidden">
                  @for (primitive of pattern.primitives; track $index) {
                    @switch (primitive.kind) {
                      @case ('rect') { <rect [attr.x]="primitive.x" [attr.y]="primitive.y" [attr.width]="primitive.width" [attr.height]="primitive.height" [attr.fill]="primitive.fill"/> }
                      @case ('circle') { <circle [attr.cx]="primitive.x" [attr.cy]="primitive.y" [attr.r]="primitive.radius" [attr.fill]="primitive.fill"/> }
                      @case ('line') { <line [attr.x1]="primitive.x1" [attr.y1]="primitive.y1" [attr.x2]="primitive.x2" [attr.y2]="primitive.y2" [attr.stroke]="primitive.stroke" [attr.stroke-width]="primitive.strokeWidth" stroke-linecap="butt"/> }
                    }
                  }
                </pattern>
              }
            </defs>
            <g [attr.clip-path]="'url(#'+view.clipId+')'">
              <rect [attr.width]="scene.width" [attr.height]="scene.height" [attr.fill]="view.inset?.background ?? appearance.background"/>
        @for (entry of scene.stack; track entry.order) {
          <g [attr.data-map-slot-kind]="entry.target.kind" [attr.data-map-slot-layer]="slotLayerId(entry)">
          @switch (entry.target.kind) {
            @case ('raster') {
              @if (scene.rasterLayers[entry.index]; as layer) {
              <g [attr.opacity]="layer.opacity">
              @for (tile of layer.tiles; track tile.key) { <image [attr.href]="tile.url" crossorigin="anonymous" [attr.x]="tile.x" [attr.y]="tile.y" [attr.width]="tile.size" [attr.height]="tile.size" preserveAspectRatio="none"/> }
              </g>
              }
            }
            @case ('source') {
              <g [attr.transform]="sceneTransform(scene)">
              @if (sceneGlobe(scene); as globe) {
                <circle data-map-globe="" [attr.cx]="globe.cx" [attr.cy]="globe.cy" [attr.r]="globe.radius" [attr.fill]="globe.fill" [attr.stroke]="globe.stroke" [attr.stroke-width]="globe.strokeWidth" vector-effect="non-scaling-stroke" pointer-events="none" aria-hidden="true"/>
              }
              @for (feature of scene.baseFeatures; track feature.id) {
              @if (feature.path) { @let style = sceneRegionStyle(view,feature,'area'); <path [attr.data-feature]="feature.id" [attr.class]="'nm-region nm-region-area' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="area" [attr.data-region-state]="style.state" [attr.d]="feature.path" [attr.data-region-fill]="feature.boundaryPath !== undefined ? '' : null" [attr.fill]="style.fill" fill-rule="evenodd" [attr.stroke]="feature.boundaryPath !== undefined ? 'none' : style.stroke" [attr.stroke-width]="style.strokeWidth" [style.filter]="style.shadowFilter" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null" vector-effect="non-scaling-stroke"><title>{{feature.name}}</title></path> }
              @if (feature.boundaryPath) { @let style = sceneRegionStyle(view,feature,'area'); <path [attr.data-feature]="feature.id" [attr.class]="'nm-region nm-region-area' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="area" data-region-boundary="" [attr.data-region-state]="style.state" [attr.d]="feature.boundaryPath" fill="none" [attr.stroke]="style.stroke" [attr.stroke-width]="style.strokeWidth" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null" vector-effect="non-scaling-stroke" pointer-events="none" aria-hidden="true"/> }
              @if (feature.linePath) { @let style = sceneRegionStyle(view,feature,'line'); <path [attr.data-feature]="feature.id" [attr.class]="'nm-region nm-region-line' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="line" [attr.data-region-state]="style.state" [attr.d]="feature.linePath" fill="none" [attr.stroke]="style.stroke" [attr.stroke-width]="style.strokeWidth" [style.filter]="style.shadowFilter" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null" vector-effect="non-scaling-stroke"><title>{{feature.name}}</title></path> }
              @for (point of feature.points; track $index) { @let style = sceneRegionStyle(view,feature,'point'); <circle [attr.data-feature]="feature.id" [attr.class]="'nm-region nm-region-point' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="point" [attr.data-region-state]="style.state" [attr.cx]="point.x" [attr.cy]="point.y" r="3" [attr.fill]="style.fill" [attr.stroke]="style.stroke" [attr.stroke-width]="style.strokeWidth" [style.filter]="style.shadowFilter" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null"><title>{{feature.name}}</title></circle> }
              }
              </g>
            }
            @case ('area') {
              <g [attr.transform]="sceneTransform(scene)">
              @if (scene.areaLayers[entry.index]; as layer) {
              <g [attr.opacity]="layer.style.opacity">
              @for (feature of layer.features; track feature.id) {
                @if (feature.path) { @let style = sceneRegionStyle(view,feature,'area',layer); <path [attr.data-area]="feature.id" [attr.data-area-layer]="layer.id" [attr.class]="'nm-region nm-region-area' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="area" [attr.data-region-state]="style.state" [attr.d]="feature.path" [attr.data-region-fill]="feature.boundaryPath !== undefined ? '' : null" [attr.fill]="style.fill" fill-rule="evenodd" [attr.stroke]="feature.boundaryPath !== undefined ? 'none' : style.stroke" [attr.stroke-width]="style.strokeWidth" [style.filter]="style.shadowFilter" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null" vector-effect="non-scaling-stroke"><title>{{feature.name}}</title></path> }
                @if (feature.boundaryPath) { @let style = sceneRegionStyle(view,feature,'area',layer); <path [attr.data-area]="feature.id" [attr.data-area-layer]="layer.id" [attr.class]="'nm-region nm-region-area' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="area" data-region-boundary="" [attr.data-region-state]="style.state" [attr.d]="feature.boundaryPath" fill="none" [attr.stroke]="style.stroke" [attr.stroke-width]="style.strokeWidth" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null" vector-effect="non-scaling-stroke" pointer-events="none" aria-hidden="true"/> }
                @if (feature.linePath) { @let style = sceneRegionStyle(view,feature,'line',layer); <path [attr.data-area]="feature.id" [attr.data-area-layer]="layer.id" [attr.class]="'nm-region nm-region-line' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="line" [attr.data-region-state]="style.state" [attr.d]="feature.linePath" fill="none" [attr.stroke]="style.stroke" [attr.stroke-width]="style.strokeWidth" [style.filter]="style.shadowFilter" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null" vector-effect="non-scaling-stroke"><title>{{feature.name}}</title></path> }
                @for (point of feature.points; track $index) { @let style = sceneRegionStyle(view,feature,'point',layer); <circle [attr.data-area]="feature.id" [attr.data-area-layer]="layer.id" [attr.class]="'nm-region nm-region-point' + (style.className ? ' ' + style.className : '')" [attr.data-region-style]="style.className ?? null" data-region-geometry="point" [attr.data-region-state]="style.state" [attr.cx]="point.x" [attr.cy]="point.y" r="3" [attr.fill]="style.fill" [attr.stroke]="style.stroke" [attr.stroke-width]="style.strokeWidth" [style.filter]="style.shadowFilter" [attr.opacity]="style.opacity" [attr.stroke-dasharray]="style.dash.length ? style.dash.join(' ') : null"><title>{{feature.name}}</title></circle> }
              }
              </g>
              }
              </g>
            }
            @case ('tile') {
              <g [attr.transform]="sceneTransform(scene)">
              @if (scene.tileLayers[entry.index]; as layer) {
              <g [attr.stroke]="layer.style.stroke" [attr.stroke-width]="layer.style.strokeWidth" [attr.opacity]="layer.style.opacity">
              @for (point of layer.points; track point.id) {
                @let paint = itemNormalStyle(scene,'tile',layer.id,point.id);
                <path [attr.data-tile]="point.id" [attr.data-tile-layer]="layer.id" [attr.class]="itemClassNames(scene,'tile',layer.id,point.id) ?? null" [attr.d]="point.path" [attr.fill]="paint?.fill ?? scenePatternFill(view,'tile',point.id,point.name,point.value,point.color,layer.id)" [attr.fill-opacity]="paint?.fillOpacity ?? null" [attr.opacity]="paint?.opacity ?? null" [attr.stroke]="paint?.stroke ?? null" [attr.stroke-width]="paint?.strokeWidth ?? null" vector-effect="non-scaling-stroke"><title>{{point.name}}</title></path>
              }
              </g>
              }
              </g>
            }
            @case ('route') {
              @if (scene.routeLayers[entry.index]; as layer) { @let layerIndex = entry.index;
              @for (route of layer.routes; track route.id; let routeIndex = $index) {
              @let paint = itemNormalStyle(scene,'route',layer.id,route.id);
              <g [attr.data-route]="route.id" [attr.data-route-layer]="layer.id" [attr.class]="itemClassNames(scene,'route',layer.id,route.id) ?? null" [attr.opacity]="paint?.opacity ?? null">
              @if (route.width > 0 && route.opacity > 0 && (!route.body || route.body.bounds || route.startMarker?.bounds || route.endMarker?.bounds)) {
              @if (route.body; as body) {
                @if (body.bounds) {
                  @if (body.clip; as clip) { <defs><clipPath [attr.id]="view.patternNamespace+'-ribbon-'+layerIndex+'-'+routeIndex" clipPathUnits="userSpaceOnUse"><circle [attr.cx]="clip.center.x" [attr.cy]="clip.center.y" [attr.r]="clip.radius"/></clipPath></defs> }
                  <g data-flow-body="ribbon" [attr.data-flow-growing]="body.growTowards" [attr.clip-path]="body.clip ? 'url(#'+view.patternNamespace+'-ribbon-'+layerIndex+'-'+routeIndex+')' : null"><title>{{route.name}}</title>
                    @for (part of body.parts; track $index) {
                      @if (part.bounds) {
                        <g [attr.data-flow-body-part]="$index" [attr.data-flow-source-range]="part.sourceRange[0]+' '+part.sourceRange[1]" [attr.data-flow-start-cut]="part.startCut" [attr.data-flow-end-cut]="part.endCut">
                          @if (body.fill !== 'none' && body.fillOpacity > 0) { <path data-flow-fill="" [attr.d]="part.fillPath" [attr.fill]="paint?.fill ?? (body.inheritFill ? scenePatternFill(view,'route',route.id,route.name,route.value,route.color,layer.id) : body.fill)" fill-rule="evenodd" [attr.opacity]="route.opacity * (paint?.fillOpacity ?? body.fillOpacity)"/> }
                          @if (body.stroke !== 'none' && body.strokeWidth > 0 && part.strokePath) { <path data-flow-stroke="" [attr.d]="part.strokePath" fill="none" [attr.stroke]="paint?.stroke ?? body.stroke" [attr.stroke-width]="paint?.strokeWidth ?? body.strokeWidth" [attr.opacity]="route.opacity" stroke-linecap="butt" stroke-linejoin="round" [attr.stroke-dasharray]="route.dash.length ? route.dash.join(' ') : null" [attr.stroke-dashoffset]="route.dashOffset || null"/> }
                        </g>
                      }
                    }
                  </g>
                }
              } @else { <path [attr.d]="route.path" fill="none" [attr.stroke]="paint?.stroke ?? paint?.fill ?? scenePatternFill(view,'route',route.id,route.name,route.value,route.color,layer.id)" [attr.stroke-width]="paint?.strokeWidth ?? route.width" [attr.stroke-opacity]="paint?.fillOpacity ?? null" [attr.opacity]="route.opacity" [attr.stroke-linecap]="route.lineCap" [attr.stroke-linejoin]="route.lineJoin" [attr.stroke-miterlimit]="route.miterLimit" [attr.stroke-dasharray]="route.dash.length ? route.dash.join(' ') : null" [attr.stroke-dashoffset]="route.dashOffset || null"><title>{{route.name}}</title></path> }
              @if (route.startMarker; as marker) {
                @if (marker.bounds) { <path data-route-marker="start" [attr.d]="marker.path" [attr.fill]="marker.inheritFill ? (paint?.fill ?? scenePatternFill(view,'route',route.id,route.name,route.value,route.color,layer.id)) : marker.fill" [attr.stroke]="paint?.stroke ?? marker.stroke" [attr.stroke-width]="paint?.strokeWidth ?? marker.strokeWidth" [attr.opacity]="route.opacity * marker.opacity" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"/> }
              }
              @if (route.endMarker; as marker) {
                @if (marker.bounds) { <path data-route-marker="end" [attr.d]="marker.path" [attr.fill]="marker.inheritFill ? (paint?.fill ?? scenePatternFill(view,'route',route.id,route.name,route.value,route.color,layer.id)) : marker.fill" [attr.stroke]="paint?.stroke ?? marker.stroke" [attr.stroke-width]="paint?.strokeWidth ?? marker.strokeWidth" [attr.opacity]="route.opacity * marker.opacity" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"/> }
              }
            }
          </g>
          }
        }
            }
            @case ('labels') {
              @for (label of sceneLabels(scene,view.id); track label.id) {
              @if (label.connectorLine && label.connectorStyle) { <path [attr.data-map-label-connector]="label.id" [attr.d]="labelConnectorPath(label)" fill="none" [attr.stroke]="label.connectorStyle.stroke" [attr.stroke-width]="label.connectorStyle.strokeWidth" [attr.stroke-dasharray]="label.connectorStyle.dash.length ? label.connectorStyle.dash.join(' ') : null" pointer-events="none" aria-hidden="true"/> }
              <text [attr.data-map-label]="label.id" [attr.x]="label.x" [attr.y]="label.y" text-anchor="middle" dominant-baseline="middle" [attr.fill]="label.color" [attr.stroke]="label.haloColor" [attr.stroke-width]="label.haloWidth" [attr.font-family]="label.fontFamily" [attr.font-size]="label.fontSize" [attr.font-weight]="label.fontWeight ?? null" [attr.font-style]="label.fontStyle ?? null" [attr.transform]="label.rotation ? 'rotate('+label.rotation+' '+label.x+' '+label.y+')' : null" paint-order="stroke" pointer-events="none">
              @if (label.renderedLines) { @for (line of label.renderedLines; track $index) { @for (run of line.runs; track $index) { <tspan [attr.x]="run.x" [attr.y]="run.y" text-anchor="start" [attr.font-size]="run.fontSize" [attr.font-family]="run.fontFamily ?? null" [attr.font-weight]="run.fontWeight ?? null" [attr.font-style]="run.fontStyle ?? null" [attr.fill]="run.color ?? null">{{run.text}}</tspan> } } }
              @else { @for (line of label.lines; track $index) { <tspan [attr.x]="label.x" [attr.y]="label.y+($index-(label.lines.length-1)/2)*label.lineHeight">{{line}}</tspan> } }
              </text>
              }
            }
            @case ('markers') {
              @for (marker of scene.markers; track marker.id) {
              @let paint = itemNormalStyle(scene,'marker','',marker.id);
              @let fill = paint?.fill ?? scenePatternFill(view,'marker',marker.id,marker.name,marker.value ?? null,'#007aff');
              <g [attr.data-marker]="marker.id" [attr.class]="itemClassNames(scene,'marker',undefined,marker.id) ?? null" [attr.transform]="pointPaintTransform(marker,paint)" [attr.opacity]="paint?.opacity ?? null">
                <circle r="7" [attr.fill]="fill" [attr.fill-opacity]="paint?.fillOpacity ?? 0.16"/>
                <circle r="3.5" [attr.fill]="fill" [attr.fill-opacity]="paint?.fillOpacity ?? null" [attr.stroke]="paint?.stroke ?? 'white'" [attr.stroke-width]="paint?.strokeWidth ?? 1.5"/>
                <title>{{marker.name}}</title>
              </g>
              }
            }
            @case ('point') {
              @if (!deferredPointCount) {
              @if (scene.pointLayers[entry.index]; as layer) {
              @for (point of layer.points; track point.id) {
              @let kind = point.count > 1 ? 'cluster' : layer.type;
              @let paint = itemNormalStyle(scene,kind,layer.id,point.id,point.className);
              @let transform = pointPaintTransform(point,paint);
              <g [attr.opacity]="paint?.opacity ?? null" [attr.data-point]="point.id" [attr.data-layer]="layer.id" [attr.class]="itemClassNames(scene,kind,layer.id,point.id,point.className) ?? null">
              @if (point.radius) {
              @if (pointImageGlyph(point,paint); as image) { <g [attr.transform]="transform+' rotate('+image.rotation+')'" [attr.data-point-image-state]="image.status"><title>{{image.title}}</title>
                @if (image.status === 'ready') { <use [attr.href]="'#'+image.definitionId" [attr.transform]="'translate('+image.left+' '+image.top+') scale('+image.width+' '+image.height+')'" [attr.opacity]="image.opacity"/> @if (image.strokeWidth) { <rect [attr.x]="image.left" [attr.y]="image.top" [attr.width]="image.width" [attr.height]="image.height" fill="none" [attr.stroke]="image.stroke" [attr.stroke-width]="image.strokeWidth" stroke-linejoin="round"/> } }
                @else { <rect [attr.x]="image.left" [attr.y]="image.top" [attr.width]="image.width" [attr.height]="image.height" fill="none" [attr.stroke]="image.placeholderStroke" [attr.stroke-width]="image.strokeWidth > 1 ? image.strokeWidth : 1" stroke-dasharray="4 3" [attr.opacity]="image.opacity"/> }
              </g> }
              @else if (point.symbol === 'circle') { <circle cx="0" cy="0" [attr.transform]="transform" [attr.r]="point.radius" [attr.fill]="paint?.fill ?? scenePatternFill(view,kind,point.id,point.name,point.value,point.color,layer.id)" [attr.fill-opacity]="paint?.fillOpacity ?? point.opacity" [attr.stroke]="paint?.stroke ?? point.stroke" [attr.stroke-width]="paint?.strokeWidth ?? point.strokeWidth"><title>{{point.name}}</title></circle> }
              @else { <path fill-rule="evenodd" stroke-linejoin="round" [attr.d]="symbolPath(point)" [attr.transform]="transform" [attr.fill]="paint?.fill ?? scenePatternFill(view,kind,point.id,point.name,point.value,point.color,layer.id)" [attr.fill-opacity]="paint?.fillOpacity ?? point.opacity" [attr.stroke]="paint?.stroke ?? point.stroke" [attr.stroke-width]="paint?.strokeWidth ?? point.strokeWidth"><title>{{point.name}}</title></path> }
            }
            @if (point.count > 1 && point.clusterLabel !== false) { <text data-cluster-label="" [attr.x]="point.x+(point.clusterLabel?.offset?.[0] ?? 0)" [attr.y]="point.y+(point.clusterLabel?.offset?.[1] ?? 0)" text-anchor="middle" dominant-baseline="middle" [attr.fill]="paint?.labelColor ?? point.clusterLabel?.color ?? appearance.contrastText" [attr.font-family]="appearance.fontFamily" [attr.font-size]="point.clusterLabel?.fontSize ?? 11" pointer-events="none">{{point.count}}</text> }
            </g>
          }
        }
}
            }
          }
          </g>
        }
        @for (annotation of viewAnnotations(frame,view.id); track annotationKey(annotation)) {
          <g [attr.data-annotation]="annotation.id" [attr.data-annotation-layer]="annotation.layerId" [attr.data-annotation-view]="annotation.viewId" [attr.opacity]="annotation.source.style.opacity" [attr.aria-label]="annotation.name" role="img" pointer-events="none">
            <title>{{annotation.name}}</title>
            @if (annotation.path) {
              <path [attr.d]="annotation.path" [attr.fill]="annotation.source.style.fill" [attr.fill-opacity]="annotation.source.kind === 'label' || annotation.source.kind === 'polyline' ? 0 : null" [attr.stroke]="annotation.source.style.stroke" [attr.stroke-width]="annotation.source.style.strokeWidth" stroke-linejoin="round" [attr.stroke-dasharray]="annotation.source.style.dash.length ? annotation.source.style.dash.join(' ') : null"/>
            }
            @if (annotation.rectangle; as rectangle) {
              <rect [attr.x]="rectangle.x" [attr.y]="rectangle.y" [attr.width]="rectangle.width" [attr.height]="rectangle.height" [attr.rx]="rectangle.radius" [attr.fill]="annotation.source.style.fill" [attr.stroke]="annotation.source.style.stroke" [attr.stroke-width]="annotation.source.style.strokeWidth" stroke-linejoin="round" [attr.stroke-dasharray]="annotation.source.style.dash.length ? annotation.source.style.dash.join(' ') : null"/>
            }
            @if (annotation.ellipse; as ellipse) {
              <ellipse [attr.cx]="ellipse.cx" [attr.cy]="ellipse.cy" [attr.rx]="ellipse.rx" [attr.ry]="ellipse.ry" [attr.fill]="annotation.source.style.fill" [attr.stroke]="annotation.source.style.stroke" [attr.stroke-width]="annotation.source.style.strokeWidth" stroke-linejoin="round" [attr.stroke-dasharray]="annotation.source.style.dash.length ? annotation.source.style.dash.join(' ') : null"/>
            }
            @for (text of annotation.texts; track $index) {
              <text [attr.x]="text.x" [attr.y]="text.y" [attr.fill]="annotation.source.color" [attr.font-family]="annotation.source.fontFamily" [attr.font-size]="annotation.source.fontSize">{{text.text}}</text>
            }
          </g>
        }

            </g>
            @if (view.inset; as inset) {
              <g fill="none" [attr.stroke]="inset.borderColor" [attr.stroke-width]="inset.borderWidth" pointer-events="none">
                @if (inset.shape === 'ellipse') { <ellipse [attr.cx]="scene.width/2" [attr.cy]="scene.height/2" [attr.rx]="scene.width/2" [attr.ry]="scene.height/2" vector-effect="non-scaling-stroke"/> }
                @else if (inset.shape === 'polygon') { <polygon [attr.points]="fieldPoints(inset)" vector-effect="non-scaling-stroke"/> }
                @else { <rect [attr.width]="scene.width" [attr.height]="scene.height" vector-effect="non-scaling-stroke"/> }
              </g>
            }
          </svg>
        }
        @if (sceneColorLegends(frame); as legend) {
          <g data-map-color-legends="" [attr.transform]="'translate('+legend.viewport.x+','+legend.viewport.y+')'">
            <defs><clipPath [attr.id]="colorLegendClipId"><rect [attr.width]="legend.viewport.width" [attr.height]="legend.viewport.height"/></clipPath></defs>
            <g [attr.clip-path]="'url(#'+colorLegendClipId+')'">
              @for (panel of legend.scene.panels; track panel.id; let index = $index) {
                <g [attr.transform]="'translate(0,'+panel.y+')'" [attr.data-color-legend]="panel.id" [attr.data-color-kind]="panel.context.kind" [attr.data-color-layer]="panel.context.layerId" [attr.data-color-legend-toggle]="panel.classToggle" [attr.data-color-hidden-classes]="panel.hiddenClasses.length ? panel.hiddenClasses.join(' ') : null" role="group" [attr.aria-label]="panel.title">
                  <title>{{panel.title}}</title><desc>{{colorLegendDescription(panel)}}</desc>
                  @for (rect of panel.rects; track $index) {
                    <rect [attr.data-color-class-index]="rect.classIndex" [attr.opacity]="rect.opacity" [attr.x]="rect.x" [attr.y]="rect.y" [attr.width]="rect.width" [attr.height]="rect.height" [attr.fill]="rect.fill" [attr.stroke]="rect.stroke"/>
                  }
                  @if (panel.gradient; as gradient) {
                    <defs><linearGradient [attr.id]="colorGradientId(index)" x1="0%" [attr.y1]="gradient.orientation === 'vertical' ? '100%' : '0%'" [attr.x2]="gradient.orientation === 'vertical' ? '0%' : '100%'" y2="0%">
                      @for (stop of panel.description.stops; track $index) { <stop [attr.offset]="stop.offset*100+'%'" [attr.stop-color]="stop.color"/> }
                    </linearGradient></defs>
                    <rect data-color-gradient="" [attr.x]="gradient.x" [attr.y]="gradient.y" [attr.width]="gradient.width" [attr.height]="gradient.height" [attr.fill]="'url(#'+colorGradientId(index)+')'"/>
                  }
                  @for (line of panel.lines; track $index) {
                    <line [attr.x1]="line.x1" [attr.y1]="line.y1" [attr.x2]="line.x2" [attr.y2]="line.y2" [attr.stroke]="legend.scene.textColor"/>
                  }
                  @for (text of panel.texts; track $index) {
                    <text [attr.data-color-class-index]="text.classIndex" [attr.opacity]="text.opacity" [attr.text-decoration]="text.textDecoration" [attr.x]="text.x" [attr.y]="text.y" [attr.text-anchor]="text.anchor" [attr.font-family]="legend.scene.fontFamily" [attr.font-size]="legend.scene.fontSize" [attr.font-weight]="text.bold ? 600 : 400" [attr.fill]="legend.scene.textColor">{{text.text}}</text>
                  }
                </g>
              }
              @if (legend.scene.hiddenCount) {
                <text x="10" [attr.y]="legend.scene.height+16" [attr.font-family]="legend.scene.fontFamily" [attr.font-size]="legend.scene.fontSize" [attr.fill]="legend.scene.textColor">+{{legend.scene.hiddenCount}} escalas</text>
              }
            </g>
          </g>
        }
        @if (sceneBubbleLegends(frame); as legend) {
          <g data-map-bubble-legends="" [attr.transform]="'translate('+legend.viewport.x+','+legend.viewport.y+')'">
            <defs><clipPath [attr.id]="bubbleLegendClipId"><rect [attr.width]="legend.viewport.width" [attr.height]="legend.viewport.height"/></clipPath></defs>
            <g [attr.clip-path]="'url(#'+bubbleLegendClipId+')'">
              @for (panel of legend.scene.panels; track panel.id) {
                <g [attr.transform]="'translate('+panel.x+','+panel.y+')'" [attr.data-bubble-legend]="panel.id" [attr.data-bubble-layer]="panel.context.layerId" [attr.data-bubble-view]="panel.context.viewId" role="group" [attr.aria-label]="panel.title">
                  <title>{{panel.title}}</title><desc>Escala por {{panel.description.sizeBy === 'area' ? 'área' : 'radio'}}. Valores originales; radios en píxeles.{{panel.clustered ? ' Los grupos usan otra escala.' : ''}}</desc>
                  <rect x="0" y="0" [attr.width]="panel.width" [attr.height]="panel.height" [attr.fill]="legend.scene.background" [attr.stroke]="legend.scene.borderColor"/>
                  @for (glyph of panel.glyphs; track $index) {
                    @if (pointImageGlyph({symbol:panel.description.symbol,radius:glyph.radius,rotation:panel.description.rotation,opacity:glyph.opacity,stroke:glyph.stroke,strokeWidth:glyph.strokeWidth}); as image) {
                      <g [attr.data-bubble-value]="glyph.value" [attr.data-point-image-state]="image.status" [attr.transform]="'translate('+glyph.x+','+glyph.y+') rotate('+image.rotation+')'"><title>{{image.title}}</title>
                        @if (image.status === 'ready') { <use [attr.href]="'#'+image.definitionId" [attr.transform]="'translate('+image.left+' '+image.top+') scale('+image.width+' '+image.height+')'" [attr.opacity]="image.opacity"/> @if (image.strokeWidth) { <rect [attr.x]="image.left" [attr.y]="image.top" [attr.width]="image.width" [attr.height]="image.height" fill="none" [attr.stroke]="image.stroke" [attr.stroke-width]="image.strokeWidth" stroke-linejoin="round"/> } }
                        @else { <rect [attr.x]="image.left" [attr.y]="image.top" [attr.width]="image.width" [attr.height]="image.height" fill="none" [attr.stroke]="image.placeholderStroke" [attr.stroke-width]="image.strokeWidth > 1 ? image.strokeWidth : 1" stroke-dasharray="4 3" [attr.opacity]="image.opacity"/> }
                      </g>
                    } @else { <path fill-rule="evenodd" stroke-linejoin="round" [attr.data-bubble-value]="glyph.value" [attr.d]="glyph.path" [attr.transform]="'translate('+glyph.x+','+glyph.y+')'" [attr.fill]="glyph.color" [attr.fill-opacity]="glyph.opacity" [attr.stroke]="glyph.stroke" [attr.stroke-width]="glyph.strokeWidth"><title>{{glyph.label}}</title></path> }
                  }
                  @for (text of panel.texts; track $index) {
                    <text [attr.x]="text.x" [attr.y]="text.y" [attr.text-anchor]="text.anchor" [attr.font-family]="legend.scene.fontFamily" [attr.font-size]="legend.scene.fontSize" [attr.font-weight]="text.bold ? 600 : 400" [attr.fill]="legend.scene.textColor">{{text.text}}</text>
                  }
                </g>
              }
              @if (legend.scene.hiddenCount) {
                <text x="10" [attr.y]="legend.scene.height+16" [attr.font-family]="legend.scene.fontFamily" [attr.font-size]="legend.scene.fontSize" [attr.fill]="legend.scene.textColor">+{{legend.scene.hiddenCount}} escalas de tamaño</text>
              }
            </g>
          </g>
        }
        @if (sceneCredits(frame).length) {
          <rect x="0" [attr.y]="frame.height-appearance.credits.fontSize-10" [attr.width]="frame.width" [attr.height]="appearance.credits.fontSize+10" [attr.fill]="appearance.surface" fill-opacity="0.9"/>
          <text x="8" [attr.y]="frame.height-6" [attr.font-family]="appearance.fontFamily" [attr.font-size]="appearance.credits.fontSize" [attr.fill]="appearance.mutedTextColor" [attr.textLength]="rasterCreditLength(frame)" lengthAdjust="spacingAndGlyphs">@for (credit of sceneCredits(frame); track $index) {@if ($index) { · }@if (credit.href) {<a [attr.href]="credit.href" target="_blank" rel="noopener noreferrer">{{credit.text}}</a>}@else {{{credit.text}}}}</text>
        }
        @if (appearance.borderWidth) { <rect data-map-border="" [attr.x]="appearance.borderWidth/2" [attr.y]="appearance.borderWidth/2" [attr.width]="frame.width-appearance.borderWidth" [attr.height]="frame.height-appearance.borderWidth" [attr.rx]="frameBorderRadius(appearance.borderRadius,appearance.borderWidth)" fill="none" [attr.stroke]="appearance.borderColor" [attr.stroke-width]="appearance.borderWidth" pointer-events="none"/> }
        </g>
      </svg>
      @if (deferredPointCount) { <p [attr.role]="options().pointRenderer === 'svg' ? 'alert' : 'status'" [attr.data-map-ssr-deferred-points]="deferredPointCount">{{pointDeferralMessage(deferredPointCount)}}</p> }
    }
  }`
})
export class NeuralMap {
  readonly data=input.required<PreparedMap>();
  readonly options=input<MapOptions>({});
  readonly rasterTileEvent=output<RasterTileEvent>();
  readonly mapReady=output<MapController>();
  readonly mapEvent=output<MapEvent>();
  readonly featureSelect=output<MapRegion|undefined>();
  readonly hover=output<MapItemContext|undefined>();
  readonly insetCameraChange=output<Readonly<{id:string;camera:MapCamera}>>();
  readonly cameraChange=output<MapCamera>();
  readonly colorLegendPageChange=output<Readonly<{context:MapColorLegendContext;page:number}>>();
  readonly colorClassVisibilityChange=output<MapColorClassVisibilityEvent>();
  readonly markerSelect=output<string>();
  readonly pointSelect=output<PlannedPoint>();
  readonly clusterSelect=output<PlannedPoint>();
  readonly routeSelect=output<PlannedRoute>();
  readonly areaSelect=output<AreaHit|undefined>();
  readonly tileSelect=output<TilePoint>();
  readonly annotationSelect=output<PlannedAnnotation>();
  readonly layerVisibilityChange=output<readonly string[]>();
  readonly diagnostic=output<string>();
  readonly mounted=signal(false);
  protected readonly surface=viewChild.required<ElementRef<HTMLElement>>('surface');
  protected readonly fallback=computed(()=>{if(this.mounted())return undefined;const options=this.options(),result=planWebMap(this.data(),options.pointRenderer==='svg'?{...options,pointRenderer:'auto'}:options);return result.status==='ok'?result.value:undefined;});
  private readonly imageRevision=signal(0);
  protected pointDeferralMessage(count:number){return this.options().pointRenderer==='svg'?count+' puntos superan el límite SVG de 20000. Selecciona auto, Canvas o WebGL para dibujarlos. La geografía y los datos originales se conservan.':count+' puntos diferidos hasta montar el renderer web. La geografía y los datos originales se conservan.';}
  protected slotLayerId(entry:MapStackEntry){return 'layerId'in entry.target?entry.target.layerId:null;}
  protected sceneDeferredPointCount(frame:MapFrame){return deferredSsrPointCount(frame);}
  protected sceneImageDefinitions(frame:MapFrame){this.imageRevision();return getPointImageDefinitions(frame,this.options().pointImages,this.sceneNamespace,this.options());}
  protected pointImageGlyph(point:PointImageGlyphInput,paint?:MapItemPaintStyle){
    this.imageRevision();
    const glyph=paint?{...point,opacity:paint.fillOpacity??point.opacity,stroke:paint.stroke??point.stroke,strokeWidth:paint.strokeWidth??point.strokeWidth}:point;
    return getPointImageGlyph(glyph,this.options().pointImages,this.sceneNamespace);
  }
  protected readonly itemNormalStyle=getMapItemNormalStyle;
  protected readonly itemClassNames=getMapItemClassNames;
  protected pointPaintTransform(point:Pick<PlannedPoint,'x'|'y'>,paint?:MapItemPaintStyle){
    const translation='translate('+point.x+','+point.y+')';
    return paint?.radiusScale===undefined?translation:translation+' scale('+paint.radiusScale+')';
  }
  private readonly sceneNamespace='nm-angular-'+(++sceneInstances);
  protected readonly frameClipId=this.sceneNamespace+'-frame-clip';
  protected readonly colorLegendClipId=this.sceneNamespace+'-color-clip';
  protected readonly bubbleLegendClipId=this.sceneNamespace+'-bubble-clip';
  protected sceneViews(frame:MapFrame):readonly SceneView[]{return [{id:'main',frame,x:0,y:0,width:frame.width,height:frame.height,inset:undefined,clipId:this.sceneNamespace+'-main',patternNamespace:this.sceneNamespace+'-view-0'},...frame.insets.map((inset,i)=>({id:inset.id,frame:inset.frame,x:inset.bounds.left,y:inset.bounds.top,width:inset.bounds.right-inset.bounds.left,height:inset.bounds.bottom-inset.bounds.top,inset,clipId:this.sceneNamespace+'-'+i,patternNamespace:this.sceneNamespace+'-view-'+(i+1)}))];}
  protected sceneAppearance(frame:MapFrame){return getFrameMapAppearance(frame,this.options());}
  protected sceneGlobe(frame:MapFrame){return getMapGlobe(frame,this.options());}
  protected frameBorderRadius(radius:number,width:number){return Math.max(0,radius-width/2);}
  protected sceneCredits(frame:MapFrame){return mapCreditItems(frame,this.sceneAppearance(frame));}
  protected sceneRegionStyle(view:SceneView,feature:MapRegion,geometry:MapRegionGeometry,layer?:MapFrame['areaLayers'][number]){const selected=layer?this.options().selectedArea?.layerId===layer.id&&this.options().selectedArea?.featureId===feature.id:this.options().selectedId===feature.id,appearance=this.sceneAppearance(view.frame),style=resolveRegionStyle(feature,appearance,selected?'selected':'normal',geometry,layer?{stroke:geometry==='line'?feature.color:geometry==='point'?'none':layer.style.stroke,strokeWidth:geometry==='point'?0:layer.style.strokeWidth,dash:layer.style.dash}:undefined,layer?.id),fill=style.fill==='none'?'none':this.scenePatternFill(view,layer?'area':'region',feature.id,feature.name,feature.value,style.fill,layer?.id),stroke=geometry==='line'&&style.stroke!=='none'?this.scenePatternFill(view,layer?'area':'region',feature.id,feature.name,feature.value,style.stroke,layer?.id):style.stroke;return {...style,fill,stroke};}
  protected scenePatterns(view:SceneView){const result=getPatternDefinitions(getFrameMapPatterns(view.frame),view.patternNamespace);if(result.status==='invalid')throw Error(result.diagnostic.message);return result.value;}
  protected scenePatternFill(view:SceneView,kind:MapItemKind,id:string,name:string,value:number|null,color:string,layerId?:string){const result=getFramePatternFill(view.frame,{kind,id,name,value,layerId,viewId:view.id},view.patternNamespace,color);if(result.status==='invalid')throw Error(result.diagnostic.message);return result.value;}
  protected sceneColorLegends(frame:MapFrame){const result=getColorLegends(frame,this.options());return result.status==='ok'&&result.value.panels.length?{scene:result.value,viewport:colorLegendViewport(frame,this.options(),result.value)}:undefined;}
  protected sceneBubbleLegends(frame:MapFrame){const result=getBubbleLegends(frame,this.options());return result.status==='ok'&&result.value.panels.length?{scene:result.value,viewport:bubbleLegendViewport(frame,this.options(),result.value)}:undefined;}
  protected colorGradientId(index:number){return this.sceneNamespace+'-color-gradient-'+index;}
  protected colorLegendDescription(panel:MapColorLegendPanel){return (panel.description.kind==='classes'?'Clases inclusivas; se aplica la primera coincidencia.':'Escala '+panel.description.type+'.')+(panel.pageCount>1?' Página '+(panel.page+1)+' de '+panel.pageCount+'.':'');}
  protected annotationKey(annotation:PlannedAnnotation){return JSON.stringify([annotation.layerId,annotation.id]);}
  protected viewAnnotations(frame:MapFrame,viewId:string){const result=getMapAnnotations(frame,this.options());if(result.status==='invalid')return [];const items=result.value.items.filter(item=>item.viewId===viewId);return [...items.filter(item=>item.space==='map'),...items.filter(item=>item.space==='screen')];}
  protected symbolPath(point:PlannedPoint){return pointSymbolPath(point.symbol,point.radius,point.rotation);}
  protected sceneLabels(frame:MapFrame,viewId:string){const result=getMapLabels(frame,undefined,viewId);if(result.status==='invalid')throw Error(result.diagnostic.message);return result.value.labels;}
  protected labelConnectorPath(label:MapLabel){return label.connectorLine?'M'+label.connectorLine.map(p=>p.x+','+p.y).join('L'):'';}
  protected fieldPoints(inset:MapInsetFrame|undefined){return inset?.field.map(p=>p.x+','+p.y).join(' ')??'';}
  protected rasterCreditText(frame:MapFrame){return this.sceneCredits(frame).map(item=>item.text).join(' · ');}
  protected rasterCreditLength(frame:MapFrame){return Math.min(frame.width-16,Array.from(this.rasterCreditText(frame)).length*this.sceneAppearance(frame).credits.fontSize*.56);}
  protected sceneTransform(frame:MapFrame){const t=frame.viewTransform;return `matrix(${t.scale} 0 0 ${t.scale} ${t.offsetX} ${t.offsetY})`;}
  private readonly destroyRef=inject(DestroyRef);
  private browserReady=false;
  private controller:MapController|undefined;
  private readonly observesAnnotations=signal(false);
  private last?:{data:PreparedMap;options:MapOptions;annotation:boolean;refresh:(options:MapOptions)=>void};
  private readonly callbacks:MapCallbacks={
    onMapEvent:event=>{if(!this.destroyRef.destroyed)this.mapEvent.emit(event);},
    onHover:value=>this.hover.emit(value),
    onAnnotationSelect:value=>this.annotationSelect.emit(value),
    onColorLegendPageChange:value=>this.colorLegendPageChange.emit(value),
    onColorClassVisibilityChange:value=>this.colorClassVisibilityChange.emit(value),
    onInsetCameraChange:value=>this.insetCameraChange.emit(value),
    onRasterTileEvent:value=>this.rasterTileEvent.emit(value),
    onPointSelect:value=>this.pointSelect.emit(value),
    onClusterSelect:value=>this.clusterSelect.emit(value),
    onRouteSelect:value=>this.routeSelect.emit(value),
    onAreaSelect:value=>this.areaSelect.emit(value),
    onTileSelect:value=>this.tileSelect.emit(value),
    onLayerVisibilityChange:value=>this.layerVisibilityChange.emit(value),
    onFeatureSelect:value=>this.featureSelect.emit(value),
    onMarkerSelect:value=>this.markerSelect.emit(value),
    onCameraChange:value=>this.cameraChange.emit(value),
  };
  constructor(){
    // OutputEmitterRef has no public observed flag. Count live subscriptions
    // through its public API, including bindings added by Angular templates.
    const subscribe=this.annotationSelect.subscribe.bind(this.annotationSelect);
    let listeners=0;
    this.annotationSelect.subscribe=listener=>{
      const subscription=subscribe(listener);
      if(++listeners===1)this.observesAnnotations.set(true);
      let live=true;
      return {unsubscribe:()=>{
        if(!live)return;
        live=false;
        subscription.unsubscribe();
        if(--listeners===0&&!this.destroyRef.destroyed)this.observesAnnotations.set(false);
      }};
    };
    effect(onCleanup=>{
      const resources=this.options().pointImages;
      if(isPointImageResources(resources))onCleanup(resources.subscribe(()=>this.imageRevision.update(value=>value+1)));
    });
    afterNextRender(()=>{this.browserReady=true;this.apply();});
    effect(()=>{
      this.data();this.options();this.observesAnnotations();
      if(this.browserReady)this.apply();
    });
    this.destroyRef.onDestroy(()=>{this.controller?.destroy();this.controller=undefined;this.last=undefined;});
  }
  private apply(){
    if(this.destroyRef.destroyed)return;
    const options=this.options(),data=this.data();
    const annotation=this.observesAnnotations()||!!options.onAnnotationSelect;
    if(this.last&&this.last.data===data&&this.last.annotation===annotation&&equivalentMapOptions(this.last.options,options)){
      this.last.refresh(options);
      this.last.options=options;
      return;
    }
    const {bound,refresh}=bindMapCallbacks(options,()=>this.callbacks,annotation);
    const surface=this.surface().nativeElement;
    const result=this.controller?this.controller.update(data,bound):createMap(surface,data,bound);
    if(result.status==='invalid'){this.diagnostic.emit(result.diagnostic.message);return;}
    this.last={data,options,annotation,refresh};
    if(!this.controller){
      this.controller=result.value as MapController;
      const fallback=surface.nextElementSibling;
      if(fallback?.hasAttribute('data-map-ssr'))fallback.setAttribute('style','display:none');
      this.mounted.set(true);
      this.mapReady.emit(this.controller);
    }
  }
  exportSvg(){return this.controller?{status:'ok' as const,value:this.controller.exportSvg()}:renderMapSvg(this.data(),this.options());}
  exportAnnotationsJson(){return this.controller?this.controller.exportAnnotationsJson():JSON.stringify({schema:'neural-map-annotations-export/1',layers:this.options().annotationLayers??[]},null,2);}
  exportColorLegendSvg(){if(this.controller)return {status:'ok' as const,value:this.controller.exportColorLegendSvg()};const result=planWebMap(this.data(),this.options());return result.status==='invalid'?result:renderColorLegendsSvg(result.value,this.options());}
  exportBubbleLegendSvg(){if(this.controller)return {status:'ok' as const,value:this.controller.exportBubbleLegendSvg()};const result=planWebMap(this.data(),this.options());return result.status==='invalid'?result:renderBubbleLegendsSvg(result.value,this.options());}
  setColorLegendPage(id:string,page:number){return this.controller?.setColorLegendPage(id,page);}
  setColorClassVisibility(legendId:string,classIndex:number,visible:boolean){return this.controller?.setColorClassVisibility(legendId,classIndex,visible);}
  resetView(viewId?:string){this.controller?.resetView(viewId);}
  setInsetView(id:string,center:Position,zoom?:number){return this.controller?.setInsetView(id,center,zoom);}
  setCamera(camera:MapCamera){return this.controller?.setCamera(camera);}
  setInsetCamera(id:string,camera:MapCamera){return this.controller?.setInsetCamera(id,camera);}
  setView(center:Position,zoom?:number){return this.controller?.setView(center,zoom);}
  fitBounds(bounds:Bounds,options?:FitBoundsOptions){return this.controller?.fitBounds(bounds,options);}
  setLayerVisibility(id:string,visible:boolean){return this.controller?.setLayerVisibility(id,visible);}
  focus(id:string,viewId?:string){this.controller?.focus(id,viewId);}
}
export type * from '@neural-maps/web';
