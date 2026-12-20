import React, { useEffect, useRef } from 'react';
import './LoadingScreen.css';
import { useAppStore } from '../../store/useAppStore';

export const LoadingScreen: React.FC = () => {
  const layerRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!layerRef.current || !counterRef.current) return;
    const layer = layerRef.current;
    const counterEl = counterRef.current;
    
    // Clear previous if any
    layer.innerHTML = '';
    
    const styleSheet = document.createElement('style');
    document.head.appendChild(styleSheet);
    let kfCount = 0;

    const rand = (min: number, max: number) => Math.random() * (max - min) + min;
    const pick = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];

    const COIN_COUNT = 16;
    const NOTE_COUNT = 26;
    const PILE_COIN_COUNT = 9;
    const PILE_NOTE_COUNT = 13;

    const COIN_TYPES = [
      { key:'gold',   denom:'10', light:'#F5D68F', mid:'#E8C56B', dark:'#96721F', symbol:'rgba(90,60,10,0.6)',  bimetal:true,  ring:'#DCE3E6' },
      { key:'silver', denom:'5',  light:'#F2F5F7', mid:'#C7CFD4', dark:'#767E85', symbol:'rgba(50,55,60,0.6)',  bimetal:false },
      { key:'bronze', denom:'1',  light:'#E2AE7C', mid:'#B5713B', dark:'#6E3B1C', symbol:'rgba(60,30,10,0.65)', bimetal:false }
    ];

    const NOTE_TYPES = [
      { v:10,  color:'#6B3F23' },
      { v:20,  color:'#7C8A3A' },
      { v:50,  color:'#3F6592' },
      { v:100, color:'#6E5C8C' },
      { v:200, color:'#B98A28' },
      { v:500, color:'#7A7364' }
    ];

    function injectFallKeyframes(name: string, opts: any) {
      const { driftPoints, rotatePoints, endVH, scaleWobble } = opts;
      const stops = [0, 20, 42, 66, 86, 100];
      let body = '';
      stops.forEach((pct, i) => {
        const y = (endVH * (pct / 100)).toFixed(1);
        const x = driftPoints[i].toFixed(1);
        const [rx, ry, rz, ang] = rotatePoints[i];
        const scale = scaleWobble ? (1 - Math.abs(Math.sin(pct/16)) * 0.06).toFixed(3) : 1;
        body += `${pct}%{ transform: translate3d(${x}px, ${y}vh, 0) rotate3d(${rx},${ry},${rz},${ang}deg) scale(${scale}); }`;
      });
      styleSheet.sheet?.insertRule(`@keyframes ${name}{${body}}`, styleSheet.sheet.cssRules.length);
    }

    function randomDriftPoints(spread: number){
      let x = rand(-spread*0.3, spread*0.3);
      return [0,1,2,3,4,5].map(() => {
        x += rand(-spread, spread);
        return x;
      });
    }

    function randomRotatePoints(turns: number){
      let angle = 0;
      return [0,1,2,3,4,5].map(() => {
        angle += rand(turns*0.6, turns*1.4);
        return [rand(0.1,1), rand(0.1,1), rand(0.1,1), angle];
      });
    }

    for (let i = 0; i < COIN_COUNT; i++) {
      const type = pick(COIN_TYPES);
      const size = rand(16, 44);
      const isNear = size > 32;
      const left = rand(-2, 102);
      const fallDur = rand(6.5, 12) * (isNear ? 0.85 : 1.35);
      const delay = rand(-14, 0);
      const kfName = `coinfall-${kfCount++}`;

      injectFallKeyframes(kfName, {
        driftPoints: randomDriftPoints(rand(18, 55)),
        rotatePoints: randomRotatePoints(rand(140, 420)),
        endVH: 112,
        scaleWobble: false
      });

      const coin = document.createElement('div');
      coin.className = 'coin';
      coin.style.width = size + 'px';
      coin.style.height = size + 'px';
      coin.style.left = left + 'vw';
      coin.style.setProperty('--face-light', type.light);
      coin.style.setProperty('--face-mid', type.mid);
      coin.style.setProperty('--face-dark', type.dark);
      coin.style.setProperty('--symbol-color', type.symbol);
      if (type.ring) coin.style.setProperty('--ring-color', type.ring);
      coin.style.animationName = kfName;
      coin.style.animationDuration = fallDur + 's';
      coin.style.animationDelay = delay + 's';
      coin.style.filter = isNear ? 'none' : `blur(${rand(0.5,1.6).toFixed(1)}px)`;
      coin.style.opacity = (isNear ? 1 : rand(0.55, 0.8)).toString();
      coin.style.zIndex = Math.round(size).toString();

      const face = document.createElement('div');
      face.className = 'coin-face' + (type.bimetal ? ' bimetal' : '');

      const num = document.createElement('div');
      num.className = 'coin-num';
      num.textContent = type.denom;

      face.appendChild(num);
      coin.appendChild(face);
      layer.appendChild(coin);
    }

    for (let i = 0; i < NOTE_COUNT; i++) {
      const type = pick(NOTE_TYPES);
      const w = rand(46, 92);
      const h = w * 0.46;
      const isNear = w > 72;
      const left = rand(-4, 100);
      const fallDur = rand(7, 13) * (isNear ? 0.9 : 1.35);
      const delay = rand(-14, 0);
      const serial = Array.from({length:2}, () => String.fromCharCode(65+Math.floor(Math.random()*26))).join('')
                   + Math.floor(100000 + Math.random()*900000);
      const kfName = `notefall-${kfCount++}`;

      injectFallKeyframes(kfName, {
        driftPoints: randomDriftPoints(rand(24, 70)),
        rotatePoints: randomRotatePoints(rand(90, 260)),
        endVH: 115,
        scaleWobble: true
      });

      const note = document.createElement('div');
      note.className = 'note';
      note.style.width = w + 'px';
      note.style.height = h + 'px';
      note.style.left = left + 'vw';
      note.style.animationName = kfName;
      note.style.animationDuration = fallDur + 's';
      note.style.animationDelay = delay + 's';
      note.style.filter = isNear ? 'none' : `blur(${rand(0.6,1.8).toFixed(1)}px)`;
      note.style.opacity = (isNear ? 1 : rand(0.5, 0.75)).toString();
      note.style.zIndex = Math.round(w).toString();

      const body = document.createElement('div');
      body.className = 'note-body';
      body.style.setProperty('--note-bg', type.color);

      const chakra = document.createElement('div');
      chakra.className = 'note-chakra';

      const thread = document.createElement('div');
      thread.className = 'note-thread';

      const tl = document.createElement('div');
      tl.className = 'note-num tl';
      tl.textContent = type.v.toString();

      const br = document.createElement('div');
      br.className = 'note-num br';
      br.textContent = type.v.toString();

      const center = document.createElement('div');
      center.className = 'note-num center';
      center.textContent = type.v.toString();

      const rbi = document.createElement('div');
      rbi.className = 'note-rbi';
      rbi.textContent = serial;

      body.appendChild(chakra);
      body.appendChild(thread);
      body.appendChild(tl);
      body.appendChild(br);
      body.appendChild(center);
      body.appendChild(rbi);
      note.appendChild(body);
      layer.appendChild(note);
    }

    const glow = document.createElement('div');
    glow.className = 'pile-glow';
    layer.appendChild(glow);

    for (let i = 0; i < PILE_COIN_COUNT; i++) {
      const type = pick(COIN_TYPES);
      const size = rand(18, 40);
      const rot = rand(-25, 25);
      const swayDur = rand(3.5, 6);

      const coin = document.createElement('div');
      coin.className = 'coin pile-item';
      coin.style.width = size + 'px';
      coin.style.height = size + 'px';
      coin.style.left = rand(2, 96) + 'vw';
      coin.style.bottom = rand(-3, 8) + 'vh';
      coin.style.setProperty('--face-light', type.light);
      coin.style.setProperty('--face-mid', type.mid);
      coin.style.setProperty('--face-dark', type.dark);
      coin.style.setProperty('--symbol-color', type.symbol);
      if (type.ring) coin.style.setProperty('--ring-color', type.ring);
      coin.style.setProperty('--rot', rot + 'deg');
      coin.style.animationDuration = swayDur + 's';
      coin.style.animationDelay = rand(0, 3) + 's';
      coin.style.opacity = rand(0.75, 0.95).toString();
      coin.style.zIndex = Math.round(size * 0.4).toString();

      const face = document.createElement('div');
      face.className = 'coin-face' + (type.bimetal ? ' bimetal' : '');
      const num = document.createElement('div');
      num.className = 'coin-num';
      num.textContent = type.denom;
      face.appendChild(num);
      coin.appendChild(face);
      layer.appendChild(coin);
    }

    for (let i = 0; i < PILE_NOTE_COUNT; i++) {
      const type = pick(NOTE_TYPES);
      const w = rand(50, 88);
      const h = w * 0.46;
      const rot = rand(-18, 18);
      const swayDur = rand(4, 7);
      const serial = Array.from({length:2}, () => String.fromCharCode(65+Math.floor(Math.random()*26))).join('')
                   + Math.floor(100000 + Math.random()*900000);

      const note = document.createElement('div');
      note.className = 'note pile-item';
      note.style.width = w + 'px';
      note.style.height = h + 'px';
      note.style.left = rand(0, 98) + 'vw';
      note.style.bottom = rand(-4, 7) + 'vh';
      note.style.setProperty('--rot', rot + 'deg');
      note.style.animationDuration = swayDur + 's';
      note.style.animationDelay = rand(0, 3) + 's';
      note.style.opacity = rand(0.75, 0.95).toString();
      note.style.zIndex = Math.round(w * 0.4).toString();

      const body = document.createElement('div');
      body.className = 'note-body';
      body.style.setProperty('--note-bg', type.color);

      const chakra = document.createElement('div');
      chakra.className = 'note-chakra';
      const thread = document.createElement('div');
      thread.className = 'note-thread';
      const tl = document.createElement('div');
      tl.className = 'note-num tl';
      tl.textContent = type.v.toString();
      const br = document.createElement('div');
      br.className = 'note-num br';
      br.textContent = type.v.toString();
      const center = document.createElement('div');
      center.className = 'note-num center';
      center.textContent = type.v.toString();
      const rbi = document.createElement('div');
      rbi.className = 'note-rbi';
      rbi.textContent = serial;

      body.appendChild(chakra);
      body.appendChild(thread);
      body.appendChild(tl);
      body.appendChild(br);
      body.appendChild(center);
      body.appendChild(rbi);
      note.appendChild(body);
      layer.appendChild(note);
    }

    let start: number | null = null;
    const CYCLE = useAppStore.getState().loginLoadingDuration;
    let animFrame = 0;

    function tick(ts: number){
      if (start === null) start = ts;
      const elapsed = ts - start;
      const progressPhase = Math.min(elapsed / CYCLE, 1);
      const eased = 1 - Math.pow(1 - progressPhase, 2); // Ease out
      if (counterEl) counterEl.textContent = Math.round(eased * 100).toString();
      
      if (elapsed < CYCLE) {
        animFrame = requestAnimationFrame(tick);
      } else {
        if (counterEl) counterEl.textContent = "100";
      }
    }
    animFrame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animFrame);
      if (styleSheet.parentNode) {
        styleSheet.parentNode.removeChild(styleSheet);
      }
    };
  }, []);

  return (
    <div className="loading-screen-container fixed inset-0 z-[9999]">
      <div className="stage" id="stage">
        <div className="money-layer" id="moneyLayer" ref={layerRef}></div>
        <div className="vignette"></div>

        <div className="center">
          <div className="mark">
            <span className="mark-line"></span>
            <span className="mark-text">Welcome Back</span>
            <span className="mark-line"></span>
          </div>
          <h1 className="wordmark">IPO<em>preneur</em></h1>

          <p className="tagline">
            <span className="soft">IPOs aren't lotteries. </span>
            <span className="strong">They're businesses.</span>
          </p>

          <div className="subline">Crunching today's allotments</div>

          <div className="ledger">
            <span className="ledger-label">Loading</span>
            <span className="ledger-value" id="counter" ref={counterRef}>0</span>
          </div>
          <div className="track"><div className="track-fill" style={{ animationDuration: `${useAppStore.getState().loginLoadingDuration}ms` }}></div></div>
        </div>
      </div>
    </div>
  );
};
