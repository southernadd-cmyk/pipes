(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PipesProfileStorage=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const legacy='tideworksArcade';
 function saveKey(search,embedded,parentOrigin,parentPath,origin){
  const query=new URLSearchParams(search);
  if(!query.has('hubProfile'))return legacy;
  const id=query.get('hubProfile');
  if(!embedded||parentOrigin!==origin||!/^\/switch\/(?:index\.html)?$/.test(parentPath)||!/^[a-f0-9]{32}$/.test(id)||query.getAll('hubProfile').length!==1)return null;
  return 'switch-hub-save-v1:'+id+':pipes:run';
 }
 function browserKey(win){
  let parentOrigin='',parentPath='';
  try{parentOrigin=win.parent.location.origin;parentPath=win.parent.location.pathname}catch{}
  return saveKey(win.location.search,win.parent!==win,parentOrigin,parentPath,win.location.origin);
 }
 function read(storage,key){
  if(!key)return {};
  try{const parsed=JSON.parse(storage.getItem(key)||'{}');return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{}}catch{return {}}
 }
 function write(storage,key,value){
  if(!key)return false;
  try{storage.setItem(key,JSON.stringify(value));return true}catch{return false}
 }
 return {saveKey,browserKey,read,write};
});
