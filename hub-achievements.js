(function(root){
 'use strict'
 function events(runId,round,usedUndo){
  if(typeof runId!=='string'||!runId||!Number.isInteger(round)||round<0)return []
  const occurrenceId=JSON.stringify([runId,round])
  if(occurrenceId.length>120)return []
  const out=[{type:'hub-achievement-progress',eventId:'puzzle-cleared',occurrenceId}]
  if(usedUndo===false)out.push({type:'hub-achievement-unlocked',achievementId:'perfect-plumbing'})
  return out
 }
 function completed(runId,round,usedUndo){
  if(!root.parent||root.parent===root)return
  for(const message of events(runId,round,usedUndo))try{root.parent.postMessage(message,root.location.origin)}catch(_){}
 }
 const api={events,completed}
 if(typeof module==='object'&&module.exports)module.exports=api
 else root.PipesHubAchievements=api
})(typeof window==='object'?window:globalThis)
