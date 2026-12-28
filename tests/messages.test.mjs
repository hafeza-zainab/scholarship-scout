import test from "node:test";
import assert from "node:assert/strict";
import {ScoutPage} from "../script.js";
import {checkEligibility,sample} from "../scout.js";
import {AssistantMount} from "../site.js";
import {ProviderHttpError} from "../runtime/provider-http-error.js";
test("empty and unverifiable inputs provide a next step",()=>{
  const p=new ScoutPage();
  assert.match(p.analyze().reason,/paste|load/i);
  p.setText(sample);
  assert.ok(p.analyze().result.verdicts.every(v=>v.verdict==="Unknown"));
  const r=checkEligibility({},sample,[{field:"country",rule:"allowed",values:["France"],quote:"Country: France"}]);
  assert.equal(r.ok,false);assert.match(r.reason,/copy|try again/i);
});
test("missing key and provider failures have an available next step",()=>{
  assert.equal(AssistantMount.needsKey({byokKey:""}),true);
  const limited=ProviderHttpError.fromReply(429,"","https://example.test");
  const unavailable=ProviderHttpError.fromReply(503,"","https://example.test");
  assert.match(limited.message,/wait|provider/i);
  assert.match(unavailable.message,/try again/i);
});
