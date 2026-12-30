/** Scoped lifecycle for the opt-in Lorenz animation. No global listeners survive
 * the component. The observer-less branch does not require a site-wide polyfill. */
export function observeLorenzVisibility(node:Element,onVisible:()=>void,onStop:()=>void,
    host:Window&typeof globalThis=window,doc:Document=document){
  const hide=()=>{if(doc.hidden)onStop()};doc.addEventListener('visibilitychange',hide);
  if(typeof host.IntersectionObserver==='undefined'){
    const id=host.requestAnimationFrame(onVisible);
    const check=()=>{const box=node.getBoundingClientRect();if(box.bottom<=0||box.top>=host.innerHeight)onStop()};
    host.addEventListener('scroll',check,{passive:true});host.addEventListener('resize',check,{passive:true});
    return()=>{host.cancelAnimationFrame(id);host.removeEventListener('scroll',check);host.removeEventListener('resize',check);doc.removeEventListener('visibilitychange',hide)};
  }
  const pre=new host.IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){onVisible();pre.disconnect()}},{rootMargin:'200px'});pre.observe(node);
  const active=new host.IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting))onStop()});active.observe(node);
  return()=>{pre.disconnect();active.disconnect();doc.removeEventListener('visibilitychange',hide)};
}
