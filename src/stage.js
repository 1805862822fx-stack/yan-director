/* Procedural blocking diagrams. All geometry and paint stay in the SVG.
   No user strings are interpolated into attributes, markup or urls. */
globalThis.YanStage = (() => {
  'use strict';
  let serial = 0;
  const many = (n, fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const num = x => +x.toFixed(3);
  const g = (tr, body, op=1) => '<g transform="'+tr+'" opacity="'+op+'">'+body+'</g>';
  const at = (x,y,z=1,v=z) => 'translate('+num(x)+' '+num(y)+') scale('+num(z)+' '+num(v)+')';
  const rot = (a,x=0,y=0) => 'rotate('+num(a)+' '+x+' '+y+')';
  const rect = (x,y,w,h,c,o=1) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" opacity="'+o+'"/>';
  const dot = (x,y,r,c,o=1,ry=r) => '<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+ry+'" fill="'+c+'" opacity="'+o+'"/>';
  const p = (d,c,o=1) => '<path d="'+d+'" fill="'+c+'" opacity="'+o+'"/>';
  const line = (d,c,w=1,o=1) => '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+o+'" stroke-linejoin="round" stroke-linecap="round"/>';
  const black = '#0b171b';
  return function draw(shot={},mode='chorus',t=0,ratio='16:9',small=false) {
    shot = shot || {};
    const W = ratio==='9:16'?405:ratio==='4:3'?960:1280;
    const vertical = W===405;
    const n = shot.demo===false?0:+(String(shot.id||'').match(/\d{1,5}/)||[1])[0] || 1;
    const progress = Math.min(1,Math.max(0,+t||0));
    const a = progress*progress*(3-2*progress);
    const uid = 'yanStage'+(++serial)+'_';
    let defs='';
    const def = (key,body) => (defs+='<g id="'+uid+key+'">'+body+'</g>',key);
    const use = (k,x,y,s=1,v=s,o=1) => '<use href="#'+uid+k+'" transform="'+at(x,y,s,v)+'" opacity="'+o+'"/>';
    function gradient(key,colors,kind='y') {
      const tag=kind==='r'?'radialGradient':'linearGradient';
      defs+='<'+tag+' id="'+uid+key+'" '+(kind==='y'?'x2="0%" y2="100%"':'')+'>'+
        colors.map((c,i)=>'<stop offset="'+num(i/(colors.length-1))+'" stop-color="'+c[0]+'" stop-opacity="'+(c[1]??1)+'"/>').join('')+'</'+tag+'>';
      return 'url(#'+uid+key+')';
    }
    const vignette=gradient('shade',[['#020e15',0],['#020e15',0],['#020e15',.05],['#020e15',.52]],'r');
    const baseZoom = ({'远景':1,'全景':1.08,'中景':1.55,'近景':2.14,'特写':3.35})[shot.size];
    let z=typeof baseZoom==='number'?baseZoom:1, x=640, y=360;
    let art='',back=black;
    // Side view, feet at the origin. Civilian silhouettes vary in coat, baggage and hairstyle.
    function person(k) {
      const hair=k%3===1, long=k%3===2, bag=k%2;
      const cloth=['#15252b','#22343b','#19282d','#101d23'][k%4];
      const edge='#a4bab7';
      return p('M-21 -132 L22 -138 L13 -76 L17 -68 L14 -17 L17 -9 L9 -6 L-2 -9 L-7 -67 L-20 -108Z',black)+
        p('M2 -101 L-6 -61 L-15 -12 L-15 -6 L-31 -7 L-28 -66 L-24 -124 Z','#081216')+
        p('M-32 -12 L-17 -11 L-9 -5 Q2 -3 0 0 H-34 Z M-1 -12 L13 -13 L19 -8 L30 -5 L31 0 H-2Z','#050e12')+
        p('M-13 -230 L-11 -211 L-28 -199 L-3 -168 L15 -186 L9 -218Z','#212f32')+
        p('M-19 -211 Q-36 -203 -36 -184 L-31 -148 L-39 -'+(long?74:105)+' L27 -'+(long?75:110)+' L21 -142 L25 -175 L15 -202 L9 -209 Z',cloth)+
        p('M-24 -204 Q-31 -199 -34 -184 L-31 -148 L-39 -'+(long?74:105)+' L-15 -'+(long?76:106)+' L-13 -151 L-3 -185 Z',black,.78)+
        p('M-8 -208 L13 -204 L19 -175 L-7 -201Z','#7a8e8c')+
        p('M-11 -211 L1 -211 L20 -173 L9 -181 L13 -183 L-8 -198Z','#34484c')+
        line('M13 -203 L24 -177 L21 -142 L25 -119',edge,1.7,.72)+
        (bag?line('M-12 -119 v-6 q0 -5 6 -5 h15 q5 0 5 6 v5',black,3)+rect(-26,-120,54,36,'#091519')+line('M-25 -119 H27 V-93','#425256',1.3):'')+
        p('M-28 -193 Q-19 -210 -9 -196 L-6 -176 L-5 -161 L4 -129 L-10 -126 L-23 -156Z','#142227')+
        line('M-9 -193 L-6 -168 L3 -132','#566970',1,.7)+p('M-10 -129 L3 -131 L6 -121 L3 -116 L-6 -117Z','#343f40')+
        g(rot(k===3?8:k===1?4:-2,2,-223),
          p('M-18 -238 Q-18 -258 3 -258 Q19 -257 18 -242 L17 -238 L22 -230 L18 -229 L18 -225 L16 -224 L17 -221 Q16 -216 14 -216 L5 -217 L4 -207 L-11 -210 L-10 -223 Z','#283b40')+
          line('M17 -245 L17 -238 L22 -230 L18 -229 L16 -219 L14 -216 H7',edge,1.4,.9)+
          p(hair?'M17 -243 Q8 -234 4 -218 L-4 -200 L-35 -198 Q-26 -211 -26 -235 Q-26 -264 0 -264 Q19 -264 20 -247 Z':'M17 -244 L7 -245 L5 -236 L1 -237 Q-6 -244 -6 -236 L-2 -227 L-12 -220 Q-25 -231 -22 -249 Q-21 -261 -3 -261 Q14 -266 22 -249 L18 -244 Z','#0b171c')+
          line(hair?'M-19 -256 Q3 -277 19 -252':'M-14 -258 Q1 -266 15 -257',edge,2.2,.85)+line('M11 -237 L16 -236',black,1.8));
    }

    function hall() {
      const glass=gradient('glass',[['#57828d'],['#b7d1d1'],['#f9f7dc']]);
      const ground=gradient('ground',[['#bacbc8'],['#89a3a7'],['#48666f'],['#243e48']]);
      const glow=gradient('glow',[['#fff9de',.78],['#ffeac8',0]],'r');
      const beam=gradient('beam',[['#e1f9f0',0],['#fff9db',.33],['#fff9db',0]]);
      const enamel=gradient('red',[['#fb5841'],['#e92720'],['#ac080f']]);
      const steel='#263f49';
      const chair=def('chair',
        line('M-43 -5 L-36 -115 M37 -5 L29 -113 M-26 3 L-20 -60 M56 2 L47 -57','#7d1113',7)+
        line('M-45 -6 L-38 -114 M36 -6 L28 -111 M-27 2 L-21 -58 M54 1 L45 -52','#e0291d',2)+
        p('M-49 -142 Q-47 -150 -30 -151 L24 -151 Q38 -151 38 -137 L36 -110 Q34 -104 24 -104 H-37 Q-47 -104 -47 -113Z','#850f14')+
        p('M-44 -145 Q-41 -150 -29 -151 H24 Q37 -152 38 -138 L36 -112 Q36 -107 26 -107 H-35 Q-44 -108 -44 -115Z',enamel)+
        line('M-41 -146 Q-29 -153 26 -151','#ff9261',2.2)+
        p('M-45 -68 L30 -69 L58 -58 L57 -49 L-25 -48 L-46 -59Z','#93070a')+
        p('M-47 -68 Q-45 -71 -35 -72 L29 -72 L58 -58 L-25 -56Z','#fa3925')+
        line('M-44 -68 L-25 -56 L56 -58','#ff7853',2.5)+
        p('M-25 -55 H58 L57 -49 L-24 -48Z','#d91d13'));
      const cast=[0,1,2,3].map(k=>def('fig'+k,person(k)));
      const far=!!small;
      let s=rect(-600,-360,2480,1000,'#1b343f')+rect(157,-200,966,616,glass);
      s+=many(22,i=>rect(155+i*44,-170,3,590,'#43636d',.7))+
        many(7,i=>rect(156,-7+i*62,968,3,'#32545f',.65))+
        many(12,i=>rect(151+i*88,-170,9,590,steel,.81));
      if(!far) s+=many(100,i=>rect(159+44*(i*37%22),-4+62*(Math.floor(i/22)*3+i%13)%372,41,58,i%3?'#f3f7e8':'#65adc1',i%4*.052));
      s+=rect(155,385,970,40,'#4c6c70')+rect(155,392,970,2,'#95aba7');
      for (const m of [1,-1]) {
        s+=g(at(640,0,m,1),p('M480 -130 H1100 V520 L480 420Z','#192d36')+
          many(4,i=>g(at(482+i*76,-10,1,1),rect(0,0,40,427+i*15,'#547884')+rect(3,0,34,427+i*15,'#2a4650')+rect(5,0,13,427+i*15,'#66888c')))+
          many(8,i=>line('M481 '+(i*54)+' L802 '+(i*132-232),black,8,.69))+
          many(2,i=>g(at(254+207*i,-100,1,1),rect(-19,0,38,520,steel)+rect(-14,0,12,520,'#365560')+
            rect(-25,473,50,48,steel)+rect(-21,474,12,46,'#3d5c63')+rect(-19,0,3,472,'#6f8d91'))));
      }
      s+=rect(-500,420,2200,630,ground)+dot(675,468,600,glow,.84,258)+
        many(23,i=>line('M'+num(640+(i-11)*230*65/685)+' 420 L'+(-1890+i*230)+' 1040','#1f3a40',1.9,.42))+
        [428,439,456,482,523,590,696,857].map(v=>rect(-500,v,2200,2,'#213a41',.3)).join('')+
        p('M465 420 H975 L812 780 H-100Z','#fff6d2',.16)+
        many(7,i=>p('M'+(471+i*82)+' 420 h8 l-'+(500-i*56)+' 400 h-18Z',steel,.23))+
        rect(-300,416,1930,6,steel)+dot(640,363,508,glow,.9,383);
      // Suspended station clock, without lettering.
      s+=g(at(640,162),rect(-9,-450,18,390,steel)+rect(-28,-90,56,25,black)+
        dot(0,0,89,black)+dot(0,0,83,'#50646a')+dot(0,0,79,black)+dot(0,0,72,'#edecd9')+
        dot(0,0,70,glow)+many(far?12:60,i=>g(rot(i*(far?30:6)),rect(-1.5,-68,i%5&&!far?1:3.6,i%5&&!far?5:11,steel)))+
        line('M-33 -17 L0 0 L48 -31',black,6)+g(rot(n===1?-15+a*7:n===2?-8+10*a:2),line('M0 12 V-62','#a53928',1.8))+
        dot(0,0,6,black)+dot(0,0,2.6,'#d7a57a'));
      s+=p('M830 -40 H1000 L456 602 H92Z M1030 -40 H1070 L708 568 H560Z',beam,.96);
      if(!far) s+=many(80,i=>dot(291+i*47%755,24+i*89%450,.7+i%3*.52,'#fff9dd',.43,.85));
      const step=n===3?(-46*a):0, retreat=n>=6?28+24*(n===6?a:1):0;
      const chairX=640+(n===4?12*a:n===5?12+80*a:n===6||n===7?92:n===8?92*(1-a):0);
      const chairY=586, chairS=n===8?1-.55*a:1;
      const chairs=()=>{
        s+='<g data-seat="">'+g(at(chairX,chairY,chairS,1),
          p('M-45 -4 L56 1 L-84 147 L-225 135Z','#254048',.44)+
          dot(0,0,73,black,.46,7)+use(chair,0,1,1,-.8,.17)+use(chair,0,0))+'</g>';
      };
      const crowd=[[139,464,.48],[195,485,.6],[248,517,.76],[339,563,.91],[449,628,1.2],[585,723,1.56],[757,842,2.04]];
      for(let i=0;i<crowd.length;i++){
        if(i===4) chairs();
        for(let m of [-1,1]){
          let [dx,yy,scale]=crowd[i];
          if(vertical) dx=dx*.53+5;
          if(n===8&&m===1&&i===3) dx=215-38*a;
          let xx=640+m*(dx+retreat)+step, sy=scale*(m===1?1.04:.98);
          if(m===1&&n===8&&i===3) xx=chairX+103;
          if(vertical&&n===8&&i===3&&m===1)xx=chairX+94;
          if(n===7&&i===4&&m===-1){x=xx+9;y=yy-sy*209;}
          const k=(i+(m===1?2:1))%4;
          const body=use(cast[k],xx,yy,(n&&n<=7?m:-m)*scale,sy,Math.min(1,.83+i*.06));
          s+=g(at(xx,yy,-m*scale,sy),p('M-29 -8 H18 L-218 252 L-320 248Z',black,.47)+dot(-3,0,50,black,.62,6))+
            (!far?use(cast[k],xx,yy,-m*scale,-sy*.91,.12):'');
          if(n===7&&i===4&&m===-1&&a>.5) s+=use(cast[k],xx,yy,scale,sy);
          else s+=body;
          if(n===8&&m===1&&i===3) s+=line('M'+xx+' '+(yy-sy*177)+' q-19 52 '+(34*chairS-103)+' 63','#1b2b33',17);
        }
      }
      if(n===9){
        for (const m of [-1,1]) s+=g(at(640+m*(vertical?126:194),626,-m*.84,.84),
          dot(-1,9,93,black,.46,7)+p('M-43 1 Q-48 -33 -25 -99 L-12 -108 L10 -108 L25 -88 L22 -45 L38 -61 Q53 -72 61 -47 L78 -10 L99 -2 L97 5 H-28Z',black)+
          p('M-17 -106 L-19 -130 Q-18 -150 1 -149 Q17 -147 16 -132 L20 -125 L14 -118 L8 -117 L8 -102Z',black)+
          line('M-7 -86 Q0 -43 16 -45 L46 -63','#20363b',17)+line('M-15 -141 Q0 -158 13 -141','#a7bbb0',1.4));
      }
      if(n===0 && z>1.1) {y=465;} else if(n===2) {x=640;y=162;z=vertical?1.92:3.25;}
      else if(n===3) {x=vertical?525:412;y=403;z=1.66;}
      else if(n===4) {x=640;y=539;z=vertical?2.6:3.47;}
      else if(n===5) {x=vertical?681:640;y=459;z=1.39;}
      else if(n===7) {z=vertical?2.36:3.48;}
      else if(n===8||n===9) {x=654;y=429;z=1.21;}
      return s;
    }

    function drama(){
      back='#171617';
      const wall=gradient('wall',[['#db9855'],['#77472f'],['#231b1a'],['#121518']],'r');
      const cone=gradient('cone',[['#fff6c0',.48],['#ffc475',.14],['#f7a949',.02]]);
      const light=gradient('heat',[['#fffce0'],['#ffe39d',.49],['#fc8f42',0]],'r');
      const wood=gradient('wood',[['#5b3826'],['#a27042'],['#653821']]);
      let s=rect(-500,-500,2280,1600,back)+dot(640,405,777,wall,1,646)+
        many(17,i=>rect(-60+i*88,-100,5,800,'#15151b',.24))+
        rect(0,588,1280,140,'#191317')+rect(0,558,1280,8,'#0c1014')+
        line('M640 -120 V120','#080d11',6)+rect(625,103,30,38,'#281d1a')+
        p('M612 126 H668 L741 185 H539Z','#462720')+dot(640,185,102,'#ffd488',1,14)+
        dot(640,184,192,light,.8,129)+p('M544 184 H736 L930 525 H350Z',cone)+
        dot(640,188,50,'#fff9d9',1,10);
      if(!small)s+=many(66,i=>dot(507+i*47%259,192+i*71%280,i%3*.76,'#ffdfa6',.5));
      for(const m of [-1,1]){
        const who=vertical?139:308;
        s+=g(at(640+m*who,487,-m,1),
          rect(-119,-91,26,306,'#0a1215')+rect(-121,47,157,27,black)+
          p('M-122 19 L-92 -100 Q-73 -153 -21 -168 L18 -176 L50 -130 L84 -15 L90 55 L116 71 L152 235 H77 L24 83 L-83 81Z','#0d1316')+
          g(rot(m===1?6-a*9:-5+7*a,5,-170),
          p('M-37 -152 L-33 -189 Q-77 -243 -31 -270 Q0 -295 36 -263 L41 -237 L49 -221 L41 -218 L39 -204 L34 -198 L17 -200 L17 -174 L31 -161Z','#35201b')+
          line('M35 -264 L40 -234 L49 -221 L41 -218 L38 -204 L34 -198 L17 -200 L17 -174','#f2af64',4)+
          p('M-46 -173 Q-45 -194 -62 -231 Q-55 -282 -17 -287 Q30 -298 47 -265 L30 -251 L15 -247 L9 -226 L-3 -235 Q-16 -233 -8 -217 L-4 -212 L-20 -193 L-16 -175Z','#101315')+
          (m===1?dot(-55,-235,27,'#111419'):'')+
          line('M-33 -283 Q20 -309 46 -266','#d98c4f',3.7))+
          p('M-15 -173 L19 -180 L55 -117Z','#b88e64')+
          line('M21 -168 L59 -122 L88 -55','#d18a52',3));
      }
      s+=rect(426,496,42,248,black)+rect(825,496,42,248,black)+
        p('M397 411 H883 L984 523 H296Z',wood)+rect(296,523,688,29,'#271819')+
        dot(640,457,315,light,.72,68)+line('M302 523 H978','#d99d59',3);
      for (const m of [-1,1]){
        const who=vertical?139:308;
        const len=vertical?46:166;
        s+=g(at(640+m*who,472,-m,1),line('M-23 -102 L-3 0 L'+(len-22)+' -4','#161718',46)+line('M-5 -94 L9 -26 L'+(len-2)+' -26','#a2653e',3)+
          g(at(len-19,0,vertical?.63:1,1),rect(-8,-23,21,35,'#dfad75')+p('M11 -24 L38 -29 L69 -17 L75 -6 L49 -2 L13 3Z','#865138')+line('M12 -23 L39 -28 L68 -16','#f9c481',4)));
      }
      const pos=640+(n===1?a-1:n===4?-a:n>4?-1:0)*(vertical?24:56);
      s+=g(at(pos,471,vertical?.72:1,1),g(rot(-7),rect(-74,-16,156,44,'#4f251a',.66)+rect(-78,-23,156,44,'#fff4d7')+
        p('M-78 -23 L0 9 L78 -23Z','#eabe84')+line('M-78 -23 L0 9 L78 -23','#aa754e',1.7)+
        (n>=5?rect(-78-(n===5?a:1)*43,-16,64,30,'#fffcf2'):'')+
        (n===6?line('M-97 4 L'+num(10+93*a)+' 4',black,7):'')));
      if(z>2.6){x=pos;y=470;} else if(z>1.2) {x=640+(vertical?76:199)*(n%2?-1:1);y=333;}
      return s;
    }
    function machine(){
      const ink='#161818', red='#c63622', paper='#eee2c9';
      back=paper;
      const gear=def('gear',many(20,i=>g(rot(i*18),rect(-14,-164,28,47,ink)))+dot(0,0,145,ink)+dot(0,0,105,paper)+
        many(7,i=>g(rot(i*360/7),rect(-12,-110,24,114,ink)))+dot(0,0,47,red)+dot(0,0,23,ink));
      let s=rect(-760,-550,2800,1870,paper)+dot(824,253,332,red)+
        p('M-380 303 L1401 -120 L1410 -74 L-380 360Z',ink)+
        g(at(925,238),g(rot(155*a),use(gear,0,0,1.51)))+
        g(at(125,508),g(rot(-241*a),use(gear,0,0,2.1)))+
        rect(432,-40,32,597,ink)+rect(796,-40,32,597,ink)+
        many(7,i=>rect(1069,90+i*31,389,13,ink))+
        rect(-100,481,1600,165,ink)+rect(-100,466,1600,10,red);
      s+=many(12,i=>g(at(i*134-60,562),dot(0,0,49,paper)+g(rot(260*a),rect(-43,-5,86,10,ink)+dot(0,0,18,red))));
      const press=.05+.05*Math.sin(a*Math.PI);
      const dy=152*press;
      s+=g(at(640,dy),rect(-51,-330,102,574,ink)+many(10,i=>rect(-47,-60+28*i,94,8,paper))+
        rect(-149,217,298,62,ink)+rect(-133,279,266,24,red)+many(8,i=>dot(-120+35*i,245,6,paper)))+
        many(11,i=>{
          const shift=n===5&&i===5?137*a:0;
          const dx=640+187*(i-5+(n===6?a-.5:0));
          const dy=395-(n===1?172*(1-a):0)+shift;
          if(n===6&&i===5) return '';
          return g(at(dx,dy),dot(0,0,72,ink)+dot(0,0,65,paper)+
            rect(-72,-8,n===1?0:n===2&&i===5?144*a:144,14,red)+dot(-24,-28,9,'#fffcdf'));
        });
      if(!small)s+=many(85,i=>rect(i*197%1280,i*91%718,1+i%5,2,ink,.33));
      y=371+(n===5?a*80:0);
      return g(rot(-7,640,360),s);
    }
    art=mode==='drama'?drama():mode==='machine'?machine():hall();
    const factor=shot.move==='推近'?1+a*.19:shot.move==='拉远'?1+.19*(1-a):1;
    const pan=shot.move==='横移'?84:shot.move==='跟随'?48:shot.move==='环绕'?62:0;
    x+=(a-.5)*pan/z;
    const magnify=num(z*factor);
    const out=g('translate('+(W/2)+' 360) scale('+magnify+') translate('+num(-x)+' '+num(-y)+')',art);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' 720" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style="display:block;overflow:hidden"><defs>'+defs+'</defs>'+rect(0,0,W,720,back)+out+rect(0,0,W,720,vignette)+'</svg>';
  };
})();
