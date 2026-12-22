// Optional local English question-answering model. Only model files cross origins.
let reader;
self.onmessage=async ({data:{question,contexts}})=>{
 try{
  if(!reader){
   const {env,pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
   env.allowLocalModels=false;
   env.backends.onnx.wasm.numThreads=1;
   reader=await pipeline('question-answering','Xenova/distilbert-base-cased-distilled-squad',{
    revision:'bdbb0a5e9c617c3c7ea9f3cbaf2be3ad871bcd7d',dtype:'q8',device:'wasm',
    progress_callback:x=>{if(x.status==='progress'&&x.file.endsWith('.onnx'))postMessage({progress:Math.round(x.progress)})}
   });
  }
  let best={score:0};
  for(const [index,context] of contexts.entries()){
   const a=await reader(question,context,{max_answer_len:45});
   if(a.score>best.score&&a.answer&&context.toLowerCase().includes(a.answer.toLowerCase()))best={...a,index};
  }
  postMessage({best})
 }catch(err){postMessage({error:String(err)})}
}
