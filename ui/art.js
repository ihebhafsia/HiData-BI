// Draw only on resize or theme changes. Motion comes from the compositor.
export function mountArt(canvas) {
  function paint() {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if(!w || !h) return;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=w*ratio;
    canvas.height=h*ratio;
    const ctx=canvas.getContext('2d');
    ctx.scale(canvas.width/1000,canvas.height/300);
    const light=document.documentElement.classList.contains('light');
    let seed=237;
    function rand(){seed=seed*16807%2147483647;return seed/2147483647}
    const {sin,cos,exp}=Math;
    function height(x,z) {
      const t=x/1000;
      return 211+64*z-122*exp(-(((t-.43-.15*z)/.142)**2))
        -177*exp(-(((t-.875+.153*z)/.15)**2))
        +36*sin(11*t-3.9*z)+18*cos(5*t+5*z);
    }
    const gold=light?'161,94,0':'255,174,31';
    const shine=light?'191,120,9':'255,225,132';
    function glow(x,y,r,c,alpha){
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba('+c+','+alpha+')');
      g.addColorStop(1,'rgba('+c+',0)');
      ctx.fillStyle=g;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    glow(805,116,306,gold,.12);
    glow(500,131,128,gold,.08);
    ctx.globalCompositeOperation=light?'source-over':'lighter';
    for(let i=0;i<1550;i++){
      const x=rand()*1000,y=rand()*300,r=rand()**4*1.4+.24;
      ctx.fillStyle='rgba('+gold+','+rand()*.64+')';
      ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
      if(i%27===0)glow(x,y,6,gold,.2);
    }
    for(let i=0;i<114;i++){
      const z=i/114;
      ctx.beginPath();
      for(let x=0;x<=1000;x+=2)ctx.lineTo(x,height(x,z));
      ctx.lineWidth=i%10===0?.95:.63;
      ctx.strokeStyle='rgba('+(i%5===0?shine:gold)+','+(.12+.17*(1+sin(z*19)))+')';
      ctx.stroke();
      for(let x=0;x<1000;x+=4.3){
        const y=height(x,z);
        const r=.35+rand()**3*.95;
        ctx.fillStyle='rgba('+(rand()>.65?shine:gold)+','+(.16+rand()*.62)+')';
        ctx.fillRect(x,y,r,r);
        if(rand()>.992)glow(x,y,5,shine,.6);
      }
    }
  }
  new ResizeObserver(paint).observe(canvas);
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
}
