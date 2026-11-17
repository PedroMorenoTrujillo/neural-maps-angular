import type {MapFrame} from '@neural-maps/web';
/** The Angular-owned initial SVG never expands a dense point collection.
 * Counts describe actual planned drawing items (including aggregate clusters), not source-row estimates. */
export function deferredSsrPointCount(frame:MapFrame):number{
 let count=0;for(const layer of frame.pointLayers)count+=layer.drawCount;
 for(const inset of frame.insets)for(const layer of inset.frame.pointLayers)count+=layer.drawCount;
 return count>20_000?count:0;
}
