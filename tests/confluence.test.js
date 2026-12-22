const test=require('node:test');const assert=require('node:assert/strict');const {scoreConfluence}=require('../services/ai/confluenceEngine');
test('confluence refuses insufficient evidence',()=>assert.equal(scoreConfluence({structure:true}).decision,'INSUFFICIENT_DATA'));
test('confluence scores provided evidence only',()=>{const r=scoreConfluence({htf_alignment:true,structure:true,liquidity:true});assert.equal(r.score,55);assert.equal(r.available_weight,55);assert.equal(r.percentage,100);});
