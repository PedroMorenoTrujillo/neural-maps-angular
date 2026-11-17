import {Component} from '@angular/core';
import {NeuralMap} from '@neural-maps/angular';
import type {MapOptions,PreparedMap,PointLayerOptions,TooltipContent,TooltipTextRun} from '@neural-maps/angular';

const bubbleOptions:PointLayerOptions={
  id:'source-bubbles',type:'bubble',minRadius:'1%',maxRadius:'5%',
  sizeThreshold:10,sizeByAbsoluteValue:true,negativePolicy:'absolute',sizeDomain:[0,80],
};
const titleRuns:readonly TooltipTextRun[]=[{text:'Original <img src=x>',fontWeight:'bold',color:'#123456'}];
const content:TooltipContent={title:{runs:titleRuns},lines:['Literal text',{runs:[{text:'Original value: ',fontStyle:'italic'},{text:'0',fontWeight:'bold',fontSize:14}]}]};

/** A consumer fixture: only public package entry points, strict Angular inputs. */
@Component({selector:'nm-contract-fixture',standalone:true,imports:[NeuralMap],template:'<nm-map [data]="data" [options]="options" />'})
export class MapInputContractFixture {
  readonly data=null! as PreparedMap;
  readonly options:MapOptions={tooltip:{formatter:()=>content,sharedFormatter:()=>content}};
  readonly bubbleOptions=bubbleOptions;
}
