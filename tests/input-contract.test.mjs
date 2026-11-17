import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {formatDiagnostics,performCompilation,readConfiguration} from '@angular/compiler-cli';

test('strict Angular AOT consumer accepts bubble, rich tooltip and color class input/output contracts',async()=>{
  const output=await mkdtemp(join(tmpdir(),'neural-angular-input-contract-'));
  try{
    const root=fileURLToPath(new URL('../',import.meta.url)),fixture=fileURLToPath(new URL('./fixtures/input-contract.ts',import.meta.url));
    const config=readConfiguration(join(root,'tsconfig.json'),{rootDir:join(root,'tests/fixtures'),outDir:output,composite:false,incremental:false,declaration:false,declarationMap:false});
    assert.deepEqual(config.errors,[]);
    const result=performCompilation({rootNames:[fixture],options:config.options});
    const errors=result.diagnostics.filter(diagnostic=>diagnostic.category===1);
    assert.equal(errors.length,0,formatDiagnostics(errors));
    const compiled=await readFile(join(output,'input-contract.js'),'utf8');
    assert(compiled.includes('ɵɵngDeclareComponent'),'Consumer emits real Angular partial AOT metadata.');
    assert(compiled.includes('nm-contract-fixture'));
    assert(!compiled.includes('/workspace/'),'Consumer runtime imports stay at public package entry points.');
  }finally{await rm(output,{recursive:true,force:true});}
});
