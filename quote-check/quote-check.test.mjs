import test from "node:test";
import assert from "node:assert/strict";
import {checkEligibility,hasQuote,validDate} from "./index.js";
test("module checks complete quotes and rejects invented values",()=>{
  const text="Country: Canada";
  const rule={field:"country",rule:"allowed",values:["Canada"],quote:text};
  assert.equal(checkEligibility({country:"Canada"},text,[rule]).verdicts[0].verdict,"Matches");
  assert.equal(checkEligibility({country:"Canada"},text,[{...rule,values:["Can"]}]).verdicts[0].verdict,"Unknown");
  assert.equal(hasQuote(text,"Country:  Canada"),true);
  assert.equal(validDate("2027-02-30"),false);
});
