// Local session preference only; no network calls or identifying data.
const button=document.querySelector('.appearance-toggle');
if(button){
 const render=value=>{document.body.classList.toggle('dark-theme',value);button.setAttribute('aria-pressed',String(value));button.querySelector('.appearance-label').textContent=value?'Light':'Dark';};
 let dark=false;try{dark=sessionStorage.getItem('clearlayer-appearance')==='dark';}catch{}
 render(dark);
 button.addEventListener('click',()=>{dark=!dark;render(dark);try{sessionStorage.setItem('clearlayer-appearance',dark?'dark':'light');}catch{}});
}
