import { useEffect, useRef } from 'react';
import { AnimalId, RacerState, RoomPhase } from '../game/types';

interface RaceTrackCanvasProps {
  racers: RacerState[];
  localPlayerId: string | null;
  phase: RoomPhase | 'title_preview';
  countdownSeconds: number;
  className?: string;
}

interface VisualRacerState {
  progress: number;
  stridePhase: number;
  squashX: number;
  squashY: number;
  lastDustProgress: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dust' | 'spark' | 'confetti';
}

const PARTICLE_POOL_SIZE = 140;

const PREVIEW_RACERS: RacerState[] = [
  {
    id: 'prev-1',
    name: 'Si Kancil',
    animal: 'kancil',
    isBot: false,
    isHost: true,
    connected: true,
    progress: 0.14,
    wpm: 54,
    accuracy: 98,
    combo: 12,
    turbo: true,
    finishedRank: null,
    finishTimeMs: null,
  },
  {
    id: 'prev-2',
    name: 'Kilat Cheetah',
    animal: 'cheetah',
    isBot: true,
    isHost: false,
    connected: true,
    progress: 0.19,
    wpm: 62,
    accuracy: 97,
    combo: 15,
    turbo: true,
    finishedRank: null,
    finishTimeMs: null,
  },
  {
    id: 'prev-3',
    name: 'Kelinci Lincah',
    animal: 'kelinci',
    isBot: true,
    isHost: false,
    connected: true,
    progress: 0.11,
    wpm: 45,
    accuracy: 96,
    combo: 4,
    turbo: false,
    finishedRank: null,
    finishTimeMs: null,
  },
  {
    id: 'prev-4',
    name: 'Roket Kura',
    animal: 'kurakura',
    isBot: true,
    isHost: false,
    connected: true,
    progress: 0.08,
    wpm: 38,
    accuracy: 100,
    combo: 8,
    turbo: false,
    finishedRank: null,
    finishTimeMs: null,
  },
];

export function RaceTrackCanvas({
  racers,
  localPlayerId,
  phase,
  countdownSeconds,
  className = '',
}: RaceTrackCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const propsRef = useRef({ racers, localPlayerId, phase, countdownSeconds });
  propsRef.current = { racers, localPlayerId, phase, countdownSeconds };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 960;
    let height = container.clientHeight || 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let cachedSkyHeight = Math.round(height * 0.27);
    let cachedSkyGrad = ctx.createLinearGradient(0, 0, 0, cachedSkyHeight);
    let prevCanvasW = 0;
    let prevCanvasH = 0;

    const updateSize = () => {
      const nextW = Math.max(320, container.clientWidth);
      const nextH = Math.max(220, container.clientHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.round(nextW * nextDpr);
      const targetH = Math.round(nextH * nextDpr);
      if (targetW === prevCanvasW && targetH === prevCanvasH) return;
      prevCanvasW = targetW;
      prevCanvasH = targetH;
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = targetW;
      canvas.height = targetH;
      cachedSkyHeight = Math.round(height * 0.27);
      cachedSkyGrad = ctx.createLinearGradient(0, 0, 0, cachedSkyHeight);
      cachedSkyGrad.addColorStop(0, '#9DD8F2');
      cachedSkyGrad.addColorStop(1, '#E6F5EA');
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    const visualMap = new Map<string, VisualRacerState>();
    const finishedCelebrated = new Set<string>();

    // Zero-GC pre-allocated particle ring buffer
    const particles: Particle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      alpha: 1,
      life: 0,
      maxLife: 0.5,
      color: '#ffffff',
      kind: 'dust',
    }));
    let particleCursor = 0;

    const spawnParticle = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      size: number,
      maxLife: number,
      color: string,
      kind: Particle['kind'],
    ) => {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_POOL_SIZE;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.alpha = 1;
      p.life = 0;
      p.maxLife = maxLife;
      p.color = color;
      p.kind = kind;
    };

    let animId = 0;
    let delayTimer: number | null = null;
    let disposed = false;
    let lastTime = performance.now();
    let worldClock = 0;

    const scheduleNext = (renderCostMs: number) => {
      if (disposed) return;
      const delayMs = renderCostMs > 8 ? 28 : 18;
      delayTimer = window.setTimeout(() => {
        if (!disposed) animId = requestAnimationFrame(renderFrame);
      }, delayMs);
    };

    const renderFrame = (now: number) => {
      if (disposed) return;
      const frameStart = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      worldClock += dt;

      const { racers: currentRacers, localPlayerId: localId, phase: curPhase } =
        propsRef.current;

      const displayRacers =
        curPhase === 'title_preview'
          ? PREVIEW_RACERS
          : currentRacers.length > 0
            ? currentRacers
            : PREVIEW_RACERS;

      // Reset celebration set when back in lobby or countdown
      if (curPhase === 'lobby' || curPhase === 'countdown') {
        finishedCelebrated.clear();
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Sky & Stadium Backdrop (top ~27% of track canvas)
      const skyHeight = cachedSkyHeight;
      ctx.fillStyle = cachedSkyGrad;
      ctx.fillRect(0, 0, width, skyHeight);

      // Sun disc
      ctx.fillStyle = 'rgba(255, 241, 184, 0.85)';
      ctx.beginPath();
      ctx.arc(width * 0.88, skyHeight * 0.34, Math.min(26, skyHeight * 0.25), 0, Math.PI * 2);
      ctx.fill();

      // Drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      for (let i = 0; i < 4; i++) {
        const cx = ((worldClock * (10 + i * 3) + i * 280) % (width + 160)) - 80;
        const cy = skyHeight * (0.25 + (i % 2) * 0.22);
        drawCloud(ctx, cx, cy, 0.8 + (i % 2) * 0.25);
      }

      // Distant rolling hills
      ctx.fillStyle = '#4B8E63';
      ctx.beginPath();
      ctx.moveTo(0, skyHeight);
      for (let x = 0; x <= width; x += 60) {
        const y = skyHeight - 12 - Math.sin(x * 0.008 + 0.5) * 10;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, skyHeight);
      ctx.closePath();
      ctx.fill();

      // Stadium fence & fluttering pennants along top edge of turf
      const fenceY = skyHeight;
      ctx.fillStyle = '#F7F3E9';
      ctx.fillRect(0, fenceY - 6, width, 6);
      ctx.fillStyle = '#D1C7B7';
      for (let px = 16; px < width; px += 48) {
        ctx.fillRect(px, fenceY - 11, 4, 11);
      }
      // Pennant flags
      const flagColors = ['#E59A1A', '#D93829', '#FAF6EE', '#2F9E66'];
      for (let fx = 36, idx = 0; fx < width - 24; fx += 72, idx++) {
        const sway = Math.sin(worldClock * 4.2 + idx) * 2.5;
        ctx.fillStyle = flagColors[idx % flagColors.length];
        ctx.beginPath();
        ctx.moveTo(fx, fenceY - 11);
        ctx.lineTo(fx + 14, fenceY - 7 + sway);
        ctx.lineTo(fx, fenceY - 3);
        ctx.closePath();
        ctx.fill();
      }

      // 2. Turf Track & 4 Racing Lanes
      const trackTop = skyHeight;
      const trackHeight = height - trackTop;
      const laneCount = 4;
      const laneHeight = trackHeight / laneCount;

      const startX = Math.max(76, width * 0.085);
      const finishX = Math.min(width - 68, width * 0.91);
      const raceSpan = Math.max(120, finishX - startX);

      for (let i = 0; i < laneCount; i++) {
        const ly = trackTop + i * laneHeight;
        ctx.fillStyle = i % 2 === 0 ? '#1E663D' : '#247346';
        ctx.fillRect(0, ly, width, laneHeight);

        // Subtle mown grass stripes
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        for (let sx = 0; sx < width; sx += 96) {
          if ((Math.floor(sx / 96) + i) % 2 === 0) {
            ctx.fillRect(sx, ly, 48, laneHeight);
          }
        }

        // Chalk lane divider
        if (i > 0) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([12, 10]);
          ctx.beginPath();
          ctx.moveTo(0, ly);
          ctx.lineTo(width, ly);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Lane number watermark on starting pad
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.font = '700 18px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), startX - 38, ly + laneHeight / 2);
      }

      // Distance markers (25%, 50%, 75%)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      for (const mark of [0.25, 0.5, 0.75]) {
        const mx = startX + raceSpan * mark;
        ctx.beginPath();
        ctx.moveTo(mx, trackTop);
        ctx.lineTo(mx, height);
        ctx.stroke();
      }

      // Starting gate chalk line
      ctx.fillStyle = 'rgba(250, 246, 238, 0.7)';
      ctx.fillRect(startX - 3, trackTop, 4, trackHeight);

      // Checkered Finish Line
      const checkerSize = 9;
      const rows = Math.ceil(trackHeight / checkerSize);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#FAF6EE' : '#17201B';
          ctx.fillRect(
            finishX + c * checkerSize,
            trackTop + r * checkerSize,
            checkerSize,
            Math.min(checkerSize, trackTop + trackHeight - (trackTop + r * checkerSize)),
          );
        }
      }

      // Finish Post Flag
      ctx.fillStyle = '#E59A1A';
      ctx.fillRect(finishX + 6, trackTop - 22, 4, 24);
      ctx.fillStyle = '#D93829';
      ctx.beginPath();
      ctx.moveTo(finishX + 10, trackTop - 22);
      ctx.lineTo(finishX + 34, trackTop - 16);
      ctx.lineTo(finishX + 10, trackTop - 10);
      ctx.closePath();
      ctx.fill();

      // 3. Update & Draw Particles (behind/around racers)
      for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'confetti') {
          p.vy += 120 * dt;
        }
        const t = p.life / p.maxLife;
        p.alpha = 1 - t;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'confetti') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.life * 8);
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 1 + t * 0.6 : 1 - t * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Draw Each Animal Racer in its Lane
      for (let i = 0; i < Math.min(laneCount, displayRacers.length); i++) {
        const racer = displayRacers[i];
        let vis = visualMap.get(racer.id);
        if (!vis) {
          vis = {
            progress: racer.progress,
            stridePhase: i * 1.4,
            squashX: 1,
            squashY: 1,
            lastDustProgress: racer.progress,
          };
          visualMap.set(racer.id, vis);
        }

        // In title preview mode, gently loop runners along the track for live motion
        let targetProgress = racer.progress;
        if (curPhase === 'title_preview') {
          const speedFactor = 0.045 + ((3 - i) * 0.008);
          targetProgress = (0.06 + worldClock * speedFactor + i * 0.08) % 0.88;
          if (targetProgress < vis.progress - 0.3) {
            vis.progress = targetProgress;
          }
        }

        const prevProgress = vis.progress;
        vis.progress += (targetProgress - vis.progress) * Math.min(1, dt * 12);
        const deltaProgress = Math.max(0, vis.progress - prevProgress);

        // Distance-synced gait phase so legs never skate
        const isMoving = deltaProgress > 0.00015 || curPhase === 'title_preview';
        if (isMoving) {
          vis.stridePhase += deltaProgress * 95 + dt * (curPhase === 'title_preview' ? 8 : 0);
        } else if (curPhase === 'countdown' || curPhase === 'lobby') {
          // Subtle warm-up bounce in place
          vis.stridePhase += dt * 3.5;
        }

        // Squash-and-stretch on turbo or fast burst
        const targetSquashX = racer.turbo && isMoving ? 1.1 : 1;
        const targetSquashY = racer.turbo && isMoving ? 0.92 : 1;
        vis.squashX += (targetSquashX - vis.squashX) * Math.min(1, dt * 10);
        vis.squashY += (targetSquashY - vis.squashY) * Math.min(1, dt * 10);

        const laneCenterY = trackTop + i * laneHeight + laneHeight * 0.66;
        const racerX = startX + vis.progress * raceSpan;

        // Spawn dust & turbo sparks while moving
        if (
          (curPhase === 'racing' || curPhase === 'title_preview') &&
          vis.progress - vis.lastDustProgress > 0.018
        ) {
          vis.lastDustProgress = vis.progress;
          spawnParticle(
            racerX - 24,
            laneCenterY + 12,
            -45 - Math.random() * 25,
            -12 - Math.random() * 18,
            3.5 + Math.random() * 2.5,
            0.38,
            'rgba(244, 236, 218, 0.8)',
            'dust',
          );
          if (racer.turbo) {
            spawnParticle(
              racerX - 28,
              laneCenterY + 2,
              -85 - Math.random() * 35,
              (Math.random() - 0.5) * 26,
              3.5,
              0.32,
              '#FBBF24',
              'spark',
            );
          }
        }

        // Celebratory confetti burst once upon crossing finish
        if (
          curPhase !== 'title_preview' &&
          racer.finishedRank !== null &&
          !finishedCelebrated.has(racer.id)
        ) {
          finishedCelebrated.add(racer.id);
          const confettiPalette = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#FAF6EE'];
          for (let c = 0; c < 24; c++) {
            spawnParticle(
              finishX,
              laneCenterY - 10,
              (Math.random() - 0.5) * 180,
              -80 - Math.random() * 140,
              6 + Math.random() * 4,
              1.1 + Math.random() * 0.5,
              confettiPalette[c % confettiPalette.length],
              'confetti',
            );
          }
        }

        const isLocal = racer.id === localId;

        // Highlight local player's lane subtly
        if (isLocal && curPhase !== 'title_preview') {
          ctx.fillStyle = 'rgba(255, 224, 130, 0.09)';
          ctx.fillRect(0, trackTop + i * laneHeight, width, laneHeight);
        }

        // Ground shadow
        const jumpHeight = isMoving
          ? Math.abs(Math.sin(vis.stridePhase)) * (racer.animal === 'kelinci' ? 9 : 4.5)
          : 0;
        ctx.fillStyle = 'rgba(10, 32, 18, 0.32)';
        ctx.beginPath();
        ctx.ellipse(
          racerX,
          laneCenterY + 15,
          Math.max(14, 22 - jumpHeight * 0.6),
          5.5,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Speed lines when turbo active
        if (racer.turbo && isMoving) {
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(racerX - 48, laneCenterY - 8);
          ctx.lineTo(racerX - 28, laneCenterY - 8);
          ctx.moveTo(racerX - 58, laneCenterY + 2);
          ctx.lineTo(racerX - 32, laneCenterY + 2);
          ctx.stroke();
        }

        // Draw procedural animal sprite
        const scale = Math.max(0.65, Math.min(0.96, laneHeight / 68));
        ctx.save();
        ctx.translate(racerX, laneCenterY - jumpHeight);
        ctx.scale(scale * vis.squashX, scale * vis.squashY);
        drawAnimalSprite(ctx, racer.animal, vis.stridePhase, racer.turbo && isMoving);
        ctx.restore();

        // Racer Name & Live WPM Pill-free Tag (anchored cleanly in lane top margin)
        if (curPhase !== 'title_preview') {
          const tagY = trackTop + i * laneHeight + 11;
          const label = isLocal ? `${racer.name} (Anda)` : racer.name;
          const statusText =
            racer.finishedRank !== null
              ? `#${racer.finishedRank} · ${racer.wpm} KPM`
              : `${racer.wpm} KPM`;

          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          const textWidth = ctx.measureText(`${label} · ${statusText}`).width;
          const tagX = Math.min(width - textWidth - 18, Math.max(12, racerX - 28));

          ctx.fillStyle = isLocal ? 'rgba(229, 154, 26, 0.96)' : 'rgba(16, 40, 26, 0.84)';
          roundRect(ctx, tagX, tagY - 8.5, textWidth + 12, 17, 4);
          ctx.fill();

          ctx.fillStyle = isLocal ? '#17201B' : '#FAF6EE';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${label} · ${statusText}`, tagX + 6, tagY);
        }
      }

      ctx.restore();
      const renderCostMs = performance.now() - frameStart;
      scheduleNext(curPhase === 'title_preview' ? Math.max(renderCostMs, 12) : renderCostMs);
    };

    animId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      if (delayTimer !== null) window.clearTimeout(delayTimer);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="race-track-container"
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
    >
      <canvas
        ref={canvasRef}
        data-testid="race-track-canvas"
        className="absolute inset-0 block w-full h-full"
      />
    </div>
  );
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.arc(14, -4, 17, 0, Math.PI * 2);
  ctx.arc(30, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawAnimalSprite(
  ctx: CanvasRenderingContext2D,
  animal: AnimalId,
  stridePhase: number,
  turbo: boolean,
) {
  const legA = Math.sin(stridePhase) * 0.65;
  const legB = Math.sin(stridePhase + Math.PI) * 0.65;
  const bodyTilt = Math.sin(stridePhase) * 0.08;

  ctx.save();
  ctx.rotate(bodyTilt);

  if (animal === 'kancil') {
    // Hind & front articulated legs
    drawLeg(ctx, -12, 4, legA, '#8E4322', 12);
    drawLeg(ctx, -8, 4, legB, '#A85530', 12);
    drawLeg(ctx, 11, 4, legB, '#8E4322', 12);
    drawLeg(ctx, 14, 4, legA, '#A85530', 12);

    // Tail tuft
    ctx.fillStyle = '#FAF0E4';
    ctx.beginPath();
    ctx.ellipse(-20, -4, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = '#C86D44';
    ctx.strokeStyle = '#4B2210';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream belly
    ctx.fillStyle = '#F7DEC3';
    ctx.beginPath();
    ctx.ellipse(1, 5, 12, 4.5, 0, 0, Math.PI);
    ctx.fill();

    // Neck & head
    ctx.fillStyle = '#C86D44';
    ctx.beginPath();
    ctx.ellipse(17, -10, 8, 6.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    ctx.fillStyle = '#B85A33';
    ctx.beginPath();
    ctx.ellipse(13, -19, 3, 6, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red headband
    ctx.strokeStyle = '#D93829';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -14);
    ctx.lineTo(22, -13);
    ctx.stroke();

    // Eye & nose
    ctx.fillStyle = '#17201B';
    ctx.beginPath();
    ctx.arc(19.5, -11, 1.8, 0, Math.PI * 2);
    ctx.arc(24.5, -9.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (animal === 'cheetah') {
    // Long whip tail
    ctx.strokeStyle = '#E59A1A';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-19, -2);
    ctx.quadraticCurveTo(-30, -10 + Math.sin(stridePhase) * 4, -36, -3);
    ctx.stroke();

    // Legs
    drawLeg(ctx, -14, 4, legA * 1.2, '#C87D0B', 13);
    drawLeg(ctx, -9, 4, legB * 1.2, '#E59A1A', 13);
    drawLeg(ctx, 13, 4, legB * 1.2, '#C87D0B', 13);
    drawLeg(ctx, 17, 4, legA * 1.2, '#E59A1A', 13);

    // Sleek body
    ctx.fillStyle = '#F2AF29';
    ctx.strokeStyle = '#5E3803';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -1, 21, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spots
    ctx.fillStyle = '#422603';
    for (const [sx, sy] of [
      [-10, -3],
      [-3, 1],
      [4, -4],
      [10, 0],
      [-6, -6],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = '#F2AF29';
    ctx.beginPath();
    ctx.ellipse(21, -8, 8.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Racing goggles
    ctx.fillStyle = '#1C3D5A';
    ctx.fillRect(19, -11, 7, 4.5);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(19, -11, 7, 4.5);
  } else if (animal === 'kelinci') {
    // Cotton tail
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-18, -1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Springy hind legs + front paws
    drawLeg(ctx, -11, 5, legA * 1.1, '#CBD5E1', 12);
    drawLeg(ctx, 12, 5, legB, '#FFFFFF', 10);

    // Body
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 10.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(16, -8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Long ears swept back by speed
    const earFlop = Math.sin(stridePhase) * 0.14;
    ctx.save();
    ctx.translate(12, -14);
    ctx.rotate(-0.65 + earFlop);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, -8, 3.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.ellipse(0, -8, 1.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Eye & pink nose
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(19, -9, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.arc(23.5, -7, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Kura-kura with twin turbo rocket pack!
    if (turbo) {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.lineTo(-34 - Math.random() * 8, -1);
      ctx.lineTo(-22, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-22, -2.5);
      ctx.lineTo(-29 - Math.random() * 4, -1);
      ctx.lineTo(-22, 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Scurrying legs
    drawLeg(ctx, -10, 6, legA * 0.8, '#22C55E', 8);
    drawLeg(ctx, 10, 6, legB * 0.8, '#22C55E', 8);

    // Rocket booster canister
    ctx.fillStyle = '#475569';
    ctx.fillRect(-23, -6, 9, 7);

    // Domed shell
    ctx.fillStyle = '#1F7A4C';
    ctx.strokeStyle = '#104228';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 4, 17, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden racing stripe on shell
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-10, -4, 20, 4);

    // Head
    ctx.fillStyle = '#4ADE80';
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(19, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Aviator goggles
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(17, -4, 6, 4);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(17, -4, 6, 4);
  }

  ctx.restore();
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  len: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, len);
  ctx.stroke();
  ctx.restore();
}
