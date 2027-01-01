/* Assemble the exact release; hash only the complete playable runtime after stamping. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),site=path.resolve(process.argv[2]||'public');
const sha=process.argv[3]||process.env.GITHUB_SHA||cp.execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Expected 40-hex release commit');
const runtime=['hub','hub.config.json','favicon.png','index.html','three.min.js','THREE-LICENSE.txt','game.js','view.js','logic.js','hub-achievements.js','profile-storage.js'];
fs.mkdirSync(site,{recursive:false});
for(const p of [...runtime,'cover.png','offline-worker.js'])fs.cpSync(path.join(root,p),path.join(site,p),{recursive:true});
const entry=path.join(site,'index.html');
fs.writeFileSync(entry,fs.readFileSync(entry,'utf8').replace(/\.js"/g,'.js?v='+sha+'"'));
cp.execFileSync(process.execPath,[path.join(__dirname,'generate-offline-manifest.cjs'),site,'pipes',...runtime],{stdio:'inherit'});
