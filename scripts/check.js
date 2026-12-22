const fs=require('fs'),path=require('path');let failed=0,checked=0;
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory()){if(!['node_modules','.git'].includes(e.name))walk(p);}else if(e.name.endsWith('.js')){checked++;try{require('child_process').execFileSync(process.execPath,['--check',p],{stdio:'pipe'});}catch(err){failed++;console.error('SYNTAX ERROR:',p,err.stderr?.toString()||err.message);}}}}
walk('.');console.log(`Checked ${checked} JavaScript files; ${failed} syntax errors.`);process.exitCode=failed?1:0;
