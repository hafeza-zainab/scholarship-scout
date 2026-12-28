import {cp,mkdir,readdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const destination=path.join(root,"dist");
await mkdir(destination,{recursive:true});
if ((await readdir(destination)).length) {
  console.error("dist is not empty. Move the existing package aside before building again.");
  process.exit(1);
}
const publicFiles=[
  "index.html","styles.css","assistant.css","script.js","scout.js","site.js","site-actions.js","LICENSE",
  "agent-manifest.json","agent-mcp.json","links.json","scholarship_scout.network.json",
  ".well-known","bridge","runtime","quote-check/index.js"
];
for(const file of publicFiles) {
  await mkdir(path.dirname(path.join(destination,file)),{recursive:true});
  await cp(path.join(root,file),path.join(destination,file),{
    recursive:true,filter:source=>!source.toLowerCase().endsWith(".md")
  });
}
console.log("Packaged "+publicFiles.length+" entries into dist.");
