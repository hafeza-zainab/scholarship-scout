import {fields,postingUnits,validDate} from "./quote-check/index.js";
export {fields,postingUnits,validDate,hasQuote,checkEligibility,validateMetadata} from "./quote-check/index.js";
export const sample = `Harborlight Study Award (fictional)
Country: Canada or Kenya
Course: Nursing or Public Health
Year: 2 or 3
Additional requirement: Demonstrate community leadership
Deadline: 2027-04-30
Documents: Transcript; Personal statement; Reference letter`;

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
