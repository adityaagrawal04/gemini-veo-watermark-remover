// Legacy single-domain bookmark compatibility. The real editor is served by this project.
const u=new URL(location.href),mode=u.searchParams.get('tool');
const next=new URL(mode==='metadata'?'/editor/metadata-editor.html': '/editor/',location.origin);
if(u.searchParams.get('ads')==='off')next.searchParams.set('ads','off');
next.hash=mode==='metadata'?'file-desk':mode==='video'?'video':'image';
location.replace(next.href);
