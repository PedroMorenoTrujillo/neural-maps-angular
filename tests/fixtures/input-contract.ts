import {Component} from '@angular/core';
import {NeuralMap} from '@neural-maps/angular';
import type {HiddenColorClasses,MapColorClassVisibilityEvent,MapItemContext,MapOptions,PreparedMap,PointLayerOptions,MapTableTransformOptions,TooltipContent,TooltipTextRun} from '@neural-maps/angular';

const bubbleOptions:PointLayerOptions={
  id:'source-bubbles',type:'bubble',minRadius:'1%',maxRadius:'5%',
  sizeThreshold:10,sizeByAbsoluteValue:true,negativePolicy:'absolute',sizeDomain:[0,80],
};
const titleRuns:readonly TooltipTextRun[]=[{text:'Original <img src=x>',fontWeight:'bold',color:'#123456'}];
const content:TooltipContent={title:{runs:titleRuns},lines:['Literal text',{runs:[{text:'Original value: ',fontStyle:'italic'},{text:'0',fontWeight:'bold',fontSize:14}]}]};
const hiddenColorClasses:HiddenColorClasses={regions:[0],layers:{'source-bubbles':[1]}};

/** A consumer fixture: only public package entry points, strict Angular inputs. */
@Component({selector:'nm-contract-fixture',standalone:true,imports:[NeuralMap],template:`<neu-maps #map [data]="data" [options]="options" (colorClassVisibilityChange)="onClassVisibility($event)" (hover)="onHover($event)" /><button (click)="map.setColorClassVisibility(legendId, 0, false)">Hide class</button>`})
export class MapInputContractFixture {
  readonly data=null! as PreparedMap;
  readonly legendId=JSON.stringify(['map',null]);
  readonly options:MapOptions={hiddenColorClasses,colorLegend:{classToggle:'controlled',indicator:true},onColorClassVisibilityChange:event=>this.onClassVisibility(event),onHover:context=>this.onHover(context),tooltip:{showDelay:120,hideDelay:180,stickOnContact:true,formatter:context=>context.aggregate?{title:'Computed aggregate',lines:[String(context.value)]}:context.availability==='absent'?'No measurement':context.sourceValue===null?'Explicit null':content,sharedFormatter:context=>({title:'Original items',lines:context.items.map(item=>item.aggregate?'Computed aggregate':item.availability==='absent'?'No measurement':String(item.sourceValue))})}};
  readonly bubbleOptions=bubbleOptions;
  readonly importRange:MapTableTransformOptions={startColumn:0,endColumn:3,transpose:true};
  lastClassVisibility:MapColorClassVisibilityEvent|undefined;
  lastHover:MapItemContext|undefined;
  onHover(context:MapItemContext|undefined){this.lastHover=context;}
  onClassVisibility(event:MapColorClassVisibilityEvent){this.lastClassVisibility=event;}
}
