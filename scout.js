export const fields = ["country", "course", "year"];
export const sample = `Harborlight Study Award (fictional)
Country: Canada or Kenya
Course: Nursing or Public Health
Year: 2 or 3
Additional requirement: Demonstrate community leadership
Deadline: 2027-04-30
Documents: Transcript; Personal statement; Reference letter`;

const normalized = s => String(s ?? "").trim().replace(/\s+/g, " ");
const fold = s => normalized(s).toLowerCase();
const fail = reason => ({ok:false, reason});
function postingUnits(text) {
  return String(text).split(/\r?\n/).flatMap(line=>line.trim().split(/(?<=[.!?])\s+/)).filter(Boolean);
}
export function hasQuote(text, quote) {
  return typeof quote === "string" && !!normalized(quote) && normalized(text).includes(normalized(quote));
}
export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0,10) === value;
}
// Accept a deliberately small grammar. Everything else needs a human review.
// Parsing the full line also prevents a model from quoting only a positive fragment.
function parseRule(line) {
  const patterns = [
    [/^(country|course|year)\s*:\s*(?:(allowed|excluded)\s+)?(.+?)\.?$/i, m=>[m[1],m[2]||"allowed",m[3]]],
    [/^(?:Applicants must be citizens of|Open to citizens of) (.+?)\.?$/i, m=>["country","allowed",m[1]]],
    [/^Applicants from (.+?) are excluded\.?$/i, m=>["country","excluded",m[1]]],
    [/^(?:Applicants must study|Students must be studying) (.+?)\.?$/i, m=>["course","allowed",m[1]]],
    [/^(?:Applicants must be in|Students must be in) year (\d+(?:\s+or\s+\d+)*)\.?$/i, m=>["year","allowed",m[1]]]
  ];
  for (const [pattern,unpack] of patterns) {
    const match=pattern.exec(normalized(line));
    if (!match) continue;
    const [field,rule,body]=unpack(match).map(fold);
    if (/\b(?:no|not|never|without|with|except|exception|unless|only|above|below|higher|lower|least|most|minimum|maximum|more|less|than|between|through|to|and|if|when|may|might|prefer|preferred|normally|either|both|including|excluding|eligible|must|requires|requirement|gpa|unless|approximately)\b|[;&:!?/()–—]|\d\s*-\s*\d/i.test(body)) return null;
    const values=body.split(/\s+or\s+|\s*,\s*/);
    if (!values.length || values.some(v=>!(/^[\p{L}\p{N}][\p{L}\p{N} '\-]*$/u.test(v))) ||
        (field==="year" && values.some(v=>!/^\d+$/.test(v))) ||
        (field!=="year" && /\d/.test(body))) return null;
    return {field,rule,values};
  }
  return null;
}
export function checkEligibility(profile, text, criteria = []) {
  if (!Array.isArray(criteria) || criteria.length > 100) return fail("Provide a list of criteria.");
  const verdicts = [];
  for (const c of criteria) {
    if (!c || ![...fields,"other"].includes(c.field) || !["allowed","excluded"].includes(c.rule) ||
        !Array.isArray(c.values) || c.values.some(v => typeof v !== "string" || !v.trim()) ||
        !hasQuote(text,c.quote)) return fail("A rule or quote could not be verified. Copy the complete line from the posting and try again.");
    const value = fold(profile?.[c.field]);
    const values = c.values.map(fold);
    const fullLine=postingUnits(text).some(line=>normalized(line)===normalized(c.quote));
    const parsed=fullLine?parseRule(c.quote):null;
    const grounded=parsed && parsed.field===c.field && parsed.rule===c.rule &&
      values.length===parsed.values.length && values.every(v=>parsed.values.includes(v)) &&
      new Set(values).size===values.length;
    const sameField=criteria.filter(other=>other?.field===c.field).length;
    const clear = c.field !== "other" && value && grounded && sameField===1;
    const match = values.includes(value);
    const verdict = !clear ? "Unknown" :
      (c.rule === "allowed" ? match : !match) ? "Matches" : "Does not match";
    verdicts.push({...c, values:[...c.values], verdict});
  }
  for (const field of fields) {
    if (!verdicts.some(v => v.field === field)) verdicts.push({
      field, rule:"allowed", values:[], quote:"", verdict:"Unknown"
    });
  }
  return {ok:true, verdicts};
}

// Conservative line-based extraction for the offline page. Unrecognized text needs review.
export function extractPosting(text) {
  const criteria = [], documents = [];
  let deadline = null;
  for (const line of postingUnits(text)) {
    const m = /^(country|course|year|additional requirement|other)\s*:\s*(.+)$/i.exec(line);
    if (m) {
      const field = fields.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : "other";
      const excluded = /^excluded\s+/i.test(m[2]);
      const body = m[2].replace(/^(allowed|excluded)\s+/i,"");
      criteria.push({field,rule:excluded?"excluded":"allowed",
        values:body.split(/\s+or\s+|\s*,\s*/i).map(s=>s.trim()).filter(Boolean),quote:line});
    }
    if (!m) {
      // Recognize a few explicit prose forms. Leave ambiguous wording for review.
      const patterns = [
        ["country","allowed",/^(?:Applicants must be citizens of|Open to citizens of) (.+?)\.?$/i],
        ["country","excluded",/^Applicants from (.+?) are excluded\.?$/i],
        ["course","allowed",/^(?:Applicants must study|Students must be studying) (.+?)\.?$/i],
        ["year","allowed",/^(?:Applicants must be in|Students must be in) year (\d+(?:\s+or\s+\d+)*)\.?$/i]
      ];
      for (const [field,rule,pattern] of patterns) {
        const match=pattern.exec(line);
        if (match && !/[;:!?]/.test(match[1])) {
          criteria.push({field,rule,values:match[1].split(/\s+or\s+|\s*,\s*/i).map(s=>s.trim()).filter(Boolean),quote:line});
          break;
        }
      }
    }
    const d = /^(?:(?:application )?deadline\s*:\s*|Applications close on )(\d{4}-\d{2}-\d{2})\.?$/i.exec(line);
    if (d && validDate(d[1])) deadline = {date:d[1],quote:line};
    const docs = /^(?:(?:required )?documents\s*:\s*|The required documents are )(.+?)\.?$/i.exec(line);
    if (docs) for (const name of docs[1].split(/;|,\s*|\s+and\s+/i).map(s=>s.trim()).filter(Boolean))
      documents.push({name,quote:line});
  }
  return {criteria,deadline,documents};
}
export function validateMetadata(text, deadline, documents) {
  if (deadline && (!validDate(deadline.date) || !hasQuote(text,deadline.quote) ||
      !deadline.quote.includes(deadline.date))) return fail("Deadline needs a valid ISO date and its posting quote.");
  if (!Array.isArray(documents) || documents.length > 100) return fail("Invalid document list.");
  const names = new Set();
  for (const d of documents) {
    if (!d || typeof d.name !== "string" || !d.name.trim() || !hasQuote(text,d.quote) ||
        !fold(d.quote).includes(fold(d.name)) || names.has(fold(d.name))) return fail("Each distinct document needs its posting quote.");
    names.add(fold(d.name));
  }
  return {ok:true};
}
