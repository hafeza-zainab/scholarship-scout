import {checkEligibility} from "./index.js";
const text="Country: Canada or Kenya";
console.log(checkEligibility({country:"Canada"},text,[
  {field:"country",rule:"allowed",values:["Canada","Kenya"],quote:text}
]));
