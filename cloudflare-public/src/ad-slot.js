// This classic script runs in a sandboxed without-same-origin iframe. It receives no media data.
(()=>{
  const parentWindow=window.parent;
  const token=location.hash.slice(1);
  const expected=new URL(location.href).origin;
  if(parentWindow===window||!/^([a-f0-9]{32})$/.test(token)||new URL(location.href).searchParams.get('ads')==='off')return;
  let started=false;
  function report(state){parentWindow.postMessage({type:'clearlayer-ad-panel-status',token,state},expected);}
  window.addEventListener('message',event=>{
    if(started||event.source!==parentWindow||event.origin!==expected||event.data?.type!=='clearlayer-ad-panel-start'||event.data?.token!==token)return;
    started=true;
    const tag=document.createElement('script');
    tag.dataset.zone='328755';
    tag.dataset.cfasync='false';
    tag.src='https://quge5.com/88/tag.min.js';
    tag.async=true;
    tag.id='cl-ad-tag';
    tag.addEventListener('load',()=>{
      const p=document.getElementById('cl-panel-message');if(p)p.textContent='Sponsored content appears when available.';
      report('loaded');
    },{once:true});
    tag.addEventListener('error',()=>report('error'),{once:true});
    const anchor=document.head.querySelector('meta[name="clearlayer-ad-zone"]');
    document.head.insertBefore(tag,anchor?.nextSibling??null);
  });
})();
