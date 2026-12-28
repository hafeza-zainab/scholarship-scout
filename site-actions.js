import {App} from "./script.js";
const string = description => ({type:"string",description});
const object = (properties,required=Object.keys(properties)) => ({type:"object",properties,required,additionalProperties:false});
const criterion=object({
  field:{type:"string",enum:["country","course","year","other"]},
  rule:{type:"string",enum:["allowed","excluded"]},
  values:{type:"array",items:{type:"string"},maxItems:30},
  quote:string("Exact posting text for this rule.")
});
const deadline=object({date:string("ISO date from the posting."),quote:string("Exact line containing the date.")});
const document=object({name:string("Document name."),quote:string("Exact posting line naming it.")});
const criteria={type:"array",items:criterion,maxItems:100};
const defs=[
  ["get_scout_state","Read today's date, profile, posting, version and saved scholarships. Read again before changing a saved item.","read",object({}),()=>App.page.getState()],
  ["check_eligibility","Check quoted criteria against the current profile in code. Changes nothing. Read state first. Use exact quotes from the posting.","read",object({criteria}),a=>App.page.checkEligibility(a.criteria)],
  ["add_scholarship","Save the quoted posting analysis in this browser when requested. Read state for the latest postingVersion, then check criteria. Supply extracted criteria, deadline and documents. The browser asks first.","irreversible",object({
    title:string("Scholarship title from the posting."),expectedVersion:{type:"integer",minimum:0,description:"Latest postingVersion."},
    criteria,deadline,documents:{type:"array",items:document,maxItems:100}
  },["title","expectedVersion","criteria","documents"]),a=>App.page.addScholarship(a)],
  ["mark_document_ready","Change a saved document checklist item when requested. Read state for the scholarship ID and document index. The browser asks first.","irreversible",object({
    id:string("Saved scholarship ID."),index:{type:"integer",minimum:0,description:"Zero-based document index."},
    ready:{type:"boolean",description:"Whether the document is ready."}
  }),a=>App.page.markDocumentReady(a)],
  ["set_deadline","Set a saved scholarship deadline using a date and exact quote from its saved posting. Read state for its ID. The browser asks first.","irreversible",object({
    id:string("Saved scholarship ID."),date:string("ISO date."),quote:string("Exact line containing the date in the saved posting.")
  }),a=>App.page.setDeadline(a)]
];
export function registerActions(actions) {
  for(const [name,description,effect,inputSchema,execute] of defs)
    actions.register({name,description,effect,inputSchema,execute});
}
