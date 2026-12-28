import test from "node:test";
import assert from "node:assert/strict";
import {checkEligibility} from "../scout.js";
test("unsupported, partial and ambiguous rules never match",()=>{
  for(const [quote,values,rule] of [
    ["Country: Canada except Quebec",["Canada"],"allowed"],
    ["Country: not Canada",["Canada"],"allowed"],
    ["Country: Canada or above",["Canada"],"allowed"],
    ["Country: Canada and Kenya",["Canada"],"allowed"],
    ["Country: Canada, minimum GPA 3",["Canada"],"allowed"],
    ["Country: Canada or Kenya",["Canada"],"allowed"],
    ["Country: excluded Canada",["Canada"],"allowed"],
    ["Country: Canada",["Can"],"allowed"]
  ]) {
    const r=checkEligibility({country:"Canada"},quote,[{field:"country",rule,values,quote}]);
    assert.equal(r.verdicts[0].verdict,"Unknown",quote);
  }
  const quote="Country: Canada";
  assert.equal(checkEligibility({country:"Canada"},"Not accepted: Country: Canada",
    [{field:"country",rule:"allowed",values:["Canada"],quote}]).verdicts[0].verdict,"Unknown");
});
