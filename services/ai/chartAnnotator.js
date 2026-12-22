// Annotation positions must be normalized 0..1 coordinates mapped from chart data.
function buildAnnotationManifest(annotations=[]){return annotations.filter(a=>a&&Number.isFinite(Number(a.x))&&Number.isFinite(Number(a.y))&&Number(a.x)>=0&&Number(a.x)<=1&&Number(a.y)>=0&&Number(a.y)<=1).map(a=>({x:Number(a.x),y:Number(a.y),label:String(a.label||a.type||'Level').slice(0,60),type:String(a.type||'level')}));}
module.exports={buildAnnotationManifest};
