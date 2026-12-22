const test=require('node:test');const assert=require('node:assert/strict');const c=require('../services/trading/calculator');
test('pip distance handles JPY and non-JPY pairs',()=>{assert.equal(c.pipDistance('EURUSD',1.1,1.101),10);assert.equal(c.pipDistance('USDJPY',150,150.25),25);});
test('risk reward returns expected ratio',()=>{assert.equal(c.riskReward(1.1,1.095,1.11).label,'1:2.00');});
test('position size calculates risk budget and lots',()=>{const r=c.positionSize({balance:1000,riskPercent:1,pair:'EURUSD',stopPips:20,pipValuePerLot:10});assert.equal(r.riskAmount,10);assert.equal(r.lots,0.05);});
test('invalid calculator input is rejected',()=>{assert.throws(()=>c.riskReward(1,1,1));});
