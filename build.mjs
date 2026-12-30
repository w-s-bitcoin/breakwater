// Builder-side packaging only. The OBL host reads the finished files as data.
// Use this project's own checkout and a local copy of the OBL SDK.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

if (!process.argv[2]) throw new Error("Usage: node build.mjs <OBL checkout> [output directory] [--standalone]");
const here=dirname(fileURLToPath(import.meta.url)), root=resolve(process.argv[2]);
const output=resolve(process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : resolve(here,"../breakwater-build"));
const connected=resolve(output,"ooga/connected");
const out=resolve(root,"untracked/breakwater");
mkdirSync(connected,{recursive:true});
mkdirSync(out,{recursive:true});
const sdkFile=name=>pathToFileURL(resolve(root,"experiments/player-sdk",name));
const { loadThree }=await import(sdkFile("runtime.mjs"));
const hash=(data,algorithm="sha256",encoding="base64")=>createHash(algorithm).update(data).digest(encoding);
const read=file=>readFileSync(resolve(here,file),"utf8");
const {member,script:three}=loadThree(out);
// Bundle the verified coast assets so playing Breakwater needs no network.
const assets = [], directory = resolve(out, "assets");
mkdirSync(directory, { recursive: true });
for (const [file, asset] of Object.entries(JSON.parse(read("coast-assets.json")))) {
  if (!/^[a-zA-Z0-9_][-a-zA-Z0-9_.]*\.[a-z0-9]+$/.test(file)) throw new Error("Invalid asset name");
  const dest = resolve(directory, file);
  if (!existsSync(dest)) {
    if (new URL(asset.url).origin !== "https://dl.polyhaven.org") throw new Error(asset.url);
    execFileSync("curl", ["-fsS", "--retry", "2", "--max-time", "120", "-A",
      "Breakwater-OBL-local-prototype/1.0 (https://github.com/w-s-bitcoin/breakwater)", asset.url, "-o", dest]);
  }
  const bytes = readFileSync(dest);
  if (hash(bytes, "sha256", "hex") !== asset.sha256) throw new Error("Asset checksum mismatch for " + file);
  assets.push({name:file,bytes});
}
const loader = member("examples/jsm/loaders/HDRLoader.js")
  .replace("import {", "const {").replace("} from 'three';", "} = THREE;").replace("export { HDRLoader };", "return HDRLoader;");
const water = member("examples/jsm/objects/Water.js")
  .replace("import {", "const {").replace("} from 'three';", "} = THREE;").replace("export { Water };", "return Water;");
const contents = ["/* "+member("LICENSE")+" */", read("ooga-three.js"), read("looks.js"),
  "const HDRLoader = (() => {" + loader + "})();", "const Water = (() => {" + water + "})();",
  read("coast.js"), read("ocean.js"), read("gulls.js"), read("landmarks.js"), read("grove.js"), read("breakwater.js"), read("game.js")];
const game=contents.join("\n;\n"), template=read("index.html");
const body=template.slice(template.indexOf("<body>")+6,template.indexOf("<script>/* SCRIPT */"))
  .replace("<!-- CROSSING -->","").replace("<!-- COAST -->","").replace("PLAYER_DATA","").replace("LOOKS_DATA","e30=");
const css=read("style.css").replace(/@media\s*(?:\(pointer:\s*coarse\),\s*)?/g,"@container ").replaceAll("vw","cqw");
const files={};
for (const {name,bytes} of assets) {
  files[name]=hash(bytes,"sha256","hex");
  writeFileSync(resolve(connected,name),bytes);
}
for (const [name,text] of Object.entries({
  "land.json":read("land.json"),"body.html":body,"style.css":css,"game.js":game,
  "assets.json":JSON.stringify(files,null,2)+"\n"
})) writeFileSync(resolve(connected,name),text);
console.log("Connected package",connected);

// A separate fitting room can use a local visitor. No fixture data goes to the package.
if (process.argv.includes("--standalone")) {
  const {aimStyles,aimMarkup,equipmentMarkup}=await import(sdkFile("assemble.mjs"));
  const {player,looks}=JSON.parse(readFileSync(resolve(out,"offline-visitor.json"),"utf8"));
  const sdk=readFileSync(resolve(out,"ooga-three-1.js"),"utf8");
  const runtime=three+"\n;\n"+sdk;
  const crossing=readFileSync(sdkFile("crossing.html"),"utf8").replace("Independent land","Breakwater");
  const style = read("style.css")+"\n"+aimStyles()+"\n"+readFileSync(sdkFile("crossing.css"),"utf8");
  const script = (runtime+"\n;\n"+game).replace(/<\/script/gi, "<\\/script");
  const page = template
    .replace("<!-- CROSSING -->",crossing)
    .replace("<!-- AIM -->", aimMarkup)
    .replace("<!-- EQUIPMENT -->", equipmentMarkup)
    .replace("<!-- COAST -->", () => assets.map(({name,bytes}) =>
      '<script type="application/octet-stream" id="'+name+'">'+bytes.toString("base64")+'</script>').join("\n"))
    .replace("STYLE_HASH", hash(style)).replace("SCRIPT_HASH", hash(script))
    .replace("/* STYLE */", () => style).replace("/* SCRIPT */", () => script);
  const html=page.replace("PLAYER_DATA",player)
    .replace("LOOKS_DATA",Buffer.from(JSON.stringify(looks)).toString("base64"));
  writeFileSync(resolve(output,"breakwater.html"),html);
  console.log("Standalone",resolve(output,"breakwater.html"));
}
