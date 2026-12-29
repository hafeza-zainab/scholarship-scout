import {fields,sample,checkEligibility,extractPosting,validateMetadata,validDate,hasQuote} from "./scout.js";
const KEY = "scholarship-scout-v1";
const copy = value => JSON.parse(JSON.stringify(value));
const fail = reason => ({ok:false,reason});
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export class ScoutPage {
  constructor(storage = null, changed = ()=>{}) {
    this.storage=storage; this.changed=changed;
    this.profile={country:"",course:"",year:""}; this.saved=[];
    this.text=""; this.version=0; this.result=null;
    try {
      const stored=JSON.parse(storage?.getItem(KEY) || "null");
      if (stored) {
        for (const f of fields) this.profile[f]=typeof stored.profile?.[f]==="string"?stored.profile[f]:"";
        this.saved=Array.isArray(stored.saved)?stored.saved:[];
      }
    } catch {}
  }
  persist() {
    try { this.storage?.setItem(KEY,JSON.stringify({profile:this.profile,saved:this.saved})); }
    catch { this.changed("Browser storage is unavailable. Changes may be lost on reload."); }
  }
  notify() { this.changed(); }
  getState() {
    const now=new Date();
    return copy({today:[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-"),
      profile:this.profile,text:this.text,postingVersion:this.version,saved:this.saved,result:this.result});
  }
  setProfile(field,value) {
    if (!fields.includes(field) || typeof value!=="string" || value.length>100) return fail("Invalid profile value.");
    if (this.profile[field]===value) return {ok:true};
    this.profile[field]=value; this.version++; this.result=null; this.persist(); this.notify(); return {ok:true};
  }
  setText(value) {
    if (typeof value!=="string" || value.length>8000) return fail("Posting must be at most 8000 characters.");
    if (this.text!==value) {this.text=value;this.version++;this.result=null;this.notify();}
    return {ok:true};
  }
  loadSample() { return this.setText(sample); }
  checkEligibility(criteria) { return checkEligibility(this.profile,this.text,criteria); }
  analyze() {
    if (!this.text.trim()) return fail("Paste a posting or load the sample, then check again.");
    const extracted=extractPosting(this.text);
    const check=this.checkEligibility(extracted.criteria);
    if (!check.ok) return check;
    this.result={...extracted,verdicts:check.verdicts};
    this.notify(); return {ok:true,result:copy(this.result)};
  }
  checkAction(name,a={}) {
    if (!a || typeof a!=="object") return fail("Invalid action details.");
    if (name==="add_scholarship") {
      if (!Number.isInteger(a.expectedVersion) || a.expectedVersion!==this.version) return fail("The posting or profile changed. Check it again.");
      if (!this.text.trim() || typeof a.title!=="string" || !a.title.trim() || a.title.length>160) return fail("Provide a scholarship title and posting.");
      const normalize=value=>value.replace(/\s+/g," ").trim().toLocaleLowerCase();
      if (this.saved.some(item=>normalize(item.title)===normalize(a.title) && normalize(item.text)===normalize(this.text)))
        return fail("This scholarship is already saved.");
      const checked=this.checkEligibility(a.criteria);
      if (!checked.ok) return checked;
      const meta=validateMetadata(this.text,a.deadline??null,a.documents??[]);
      if (!meta.ok) return meta;
      return {ok:true,details:{Destination:"Saved in this browser",Title:a.title.trim(),
        Verdicts:checked.verdicts.map(v=>v.field+": "+v.verdict+(v.quote?" — "+v.quote:"")).join("\n"),
        Deadline:a.deadline?a.deadline.date+" — "+a.deadline.quote:"Unknown",
        Documents:(a.documents??[]).map(d=>d.name+" — "+d.quote).join("\n")||"None identified"}};
    }
    if (!["mark_document_ready","set_deadline"].includes(name)) return fail("Unknown action.");
    if (typeof a.id!=="string" || !idPattern.test(a.id)) return fail("Invalid scholarship ID.");
    const item=this.saved.find(s=>s.id===a.id);
    if (!item) return fail("Scholarship not found in this browser.");
    if (name==="mark_document_ready") {
      if (!Number.isInteger(a.index) || a.index<0 || a.index>=item.documents.length || typeof a.ready!=="boolean") return fail("Invalid document selection.");
      return {ok:true,details:{Destination:"Saved in this browser",Scholarship:item.title,Document:item.documents[a.index].name,Ready:a.ready?"Yes":"No"}};
    }
    if (!validDate(a.date) || !hasQuote(item.text,a.quote) || !a.quote.includes(a.date)) return fail("Provide a valid date quoted from the saved posting.");
    return {ok:true,details:{Destination:"Saved in this browser",Scholarship:item.title,Deadline:a.date,Quote:a.quote}};
  }
  addScholarship(a) {
    const check=this.checkAction("add_scholarship",a); if (!check.ok) return check;
    const item={id:globalThis.crypto.randomUUID(),title:a.title.trim(),text:this.text,
      verdicts:this.checkEligibility(a.criteria).verdicts,deadline:copy(a.deadline??null),
      documents:(a.documents??[]).map(d=>({...d,ready:false}))};
    this.saved.push(item);this.persist();this.notify();return {ok:true,item:copy(item)};
  }
  markDocumentReady(a) {
    const check=this.checkAction("mark_document_ready",a);if (!check.ok) return check;
    this.saved.find(s=>s.id===a.id).documents[a.index].ready=a.ready;
    this.persist();this.notify();return {ok:true};
  }
  setDeadline(a) {
    const check=this.checkAction("set_deadline",a);if (!check.ok) return check;
    this.saved.find(s=>s.id===a.id).deadline={date:a.date,quote:a.quote};
    this.persist();this.notify();return {ok:true};
  }
  clearData() {
    this.profile={country:"",course:"",year:""};this.saved=[];this.text="";this.result=null;this.version++;
    try {this.storage?.removeItem(KEY);} catch {}
    this.notify();return {ok:true};
  }
}
export const App={page:null};
if (typeof document!=="undefined") {
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const status=message=>{$("notice").textContent=message||"";};
  function verdictList(verdicts) {
    const list=el("ul",undefined,"verdict-list");
    for (const v of verdicts) {
      const row=el("li",undefined,"verdict-row");
      row.append(el("strong",v.field[0].toUpperCase()+v.field.slice(1)),
        el("span",v.verdict,"badge "+v.verdict.toLowerCase().replaceAll(" ","-")),
        el("blockquote",v.quote||"No explicit line identified."));
      list.append(row);
    }
    return list;
  }
  async function confirmDetails(title,details) {
    const dialog=el("dialog",undefined,"review-dialog");
    const heading=el("h2",title);heading.id="review-title";heading.tabIndex=-1;
    dialog.setAttribute("aria-labelledby",heading.id);dialog.append(heading);
    const dl=el("dl");
    for(const [k,v] of Object.entries(details)) dl.append(el("dt",k),el("dd",v));
    const yes=el("button","Confirm"),no=el("button","Cancel","secondary");
    yes.onclick=()=>dialog.close("yes");no.onclick=()=>dialog.close("no");
    dialog.append(dl,yes,no);document.body.append(dialog);
    return new Promise(resolve=>{dialog.addEventListener("close",()=>{const ok=dialog.returnValue==="yes";dialog.remove();resolve(ok);},{once:true});dialog.showModal();heading.focus();});
  }
  async function perform(name,args) {
    const check=App.page.checkAction(name,args);
    if (!check.ok) {status(check.reason);return;}
    if (!await confirmDetails("Confirm "+name.replaceAll("_"," ")+"?",check.details)) {status("Cancelled. Nothing changed.");return;}
    const method={add_scholarship:"addScholarship",mark_document_ready:"markDocumentReady",set_deadline:"setDeadline"}[name];
    const result=App.page[method](args);status(result.ok?"Saved in this browser.":result.reason);
  }
  function render() {
    const p=App.page;
    for(const f of fields) if($(f).value!==p.profile[f]) $(f).value=p.profile[f];
    if($("posting").value!==p.text) $("posting").value=p.text;
    const results=$("results-content");results.replaceChildren();
    if (p.result) {
      results.append(verdictList(p.result.verdicts),el("p","Read each quoted line and confirm with the provider."));
      results.append(el("h3","Deadline"),el("p",p.result.deadline?.date||"Unknown"));
      if(p.result.deadline) results.append(el("blockquote",p.result.deadline.quote));
      results.append(el("h3","Required documents"));
      const docs=el("ul");
      for(const d of p.result.documents) {
        const row=el("li",d.name);row.append(el("blockquote",d.quote));docs.append(row);
      }
      results.append(p.result.documents.length?docs:el("p","No documents identified. Confirm with the provider."));
      const save=el("button","Save scholarship");
      save.onclick=()=>perform("add_scholarship",{title:$("scholarship-title").value.trim()||p.text.split(/\r?\n/)[0].slice(0,160),
        criteria:p.result.criteria,deadline:p.result.deadline,documents:p.result.documents,expectedVersion:p.version});
      results.append(save);
    } else results.append(el("p","Check a posting to see line-by-line results."));
    const saved=$("saved-content");saved.replaceChildren();
    if (!p.saved.length) saved.append(el("p","No scholarships saved yet."));
    for(const item of p.saved) {
      const card=el("article",undefined,"saved-card");
      card.append(el("h3",item.title),verdictList(item.verdicts),el("p","Deadline: "+(item.deadline?.date||"Unknown")));
      if(item.deadline) card.append(el("blockquote",item.deadline.quote));
      const list=el("ul");
      item.documents.forEach((d,index)=>{
        const row=el("li"),label=el("label"),box=el("input");box.type="checkbox";box.checked=d.ready;
        box.onchange=()=>{box.checked=d.ready;perform("mark_document_ready",{id:item.id,index,ready:!d.ready});};
        label.append(box,document.createTextNode(" "+d.name));row.append(label,el("blockquote",d.quote));list.append(row);
      });
      card.append(el("h4","Document checklist"),list);
      const edit=el("details"),summary=el("summary","Update deadline"),form=el("form");
      const dateLabel=el("label","Date"),date=el("input");date.type="date";date.required=true;date.value=item.deadline?.date||"";
      const quoteLabel=el("label","Exact line from saved posting"),quote=el("textarea");quote.required=true;quote.value=item.deadline?.quote||"";
      dateLabel.append(date);quoteLabel.append(quote);
      const submit=el("button","Review deadline");submit.type="submit";
      form.append(dateLabel,quoteLabel,submit);
      form.onsubmit=e=>{e.preventDefault();perform("set_deadline",{id:item.id,date:date.value,quote:quote.value});};
      edit.append(summary,form);card.append(edit);saved.append(card);
    }
  }
  App.page=new ScoutPage(window.localStorage,render);
  for(const f of fields) $(f).addEventListener("input",e=>App.page.setProfile(f,e.target.value));
  $("posting").addEventListener("input",e=>App.page.setText(e.target.value));
  $("sample").onclick=()=>{App.page.loadSample();$("scholarship-title").value="";status("Fictional sample loaded.");};
  $("analyze").onclick=()=>{const r=App.page.analyze();
    const missing=fields.filter(f=>!App.page.profile[f].trim());
    status(!r.ok?r.reason:missing.length?"Posting checked. Add "+missing.join(", ")+" to compare those fields.":"Posting checked.");
  };
  $("clear").onclick=async()=>{if(await confirmDetails("Clear Scholarship Scout data?",{Destination:"This browser",Data:"Profile, posting and saved scholarships"})){
    App.page.clearData();$("scholarship-title").value="";status("Site data cleared.");
  }};
  render();
}
