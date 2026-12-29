(function (FH) {
  'use strict';

  const { WORLD } = FH.Config;

  function drawAtmosphere(ctx, state, env = {}) {
    const t = state.worldTime;
    const gust = state.current.gustFactor || 0;
    const mistRgb = env.mistColor || '218, 240, 248';
    const mistAlpha = env.mistAlpha !== undefined ? env.mistAlpha : 0.14;

    // Subtle glacier mist wisps along shoreline edges
    ctx.save();
    const mistDrift = Math.sin(t * 0.22) * 55;
    const mistNorth = ctx.createRadialGradient(
      340 + mistDrift,
      WORLD.channelTop + 18,
      20,
      340 + mistDrift,
      WORLD.channelTop + 18,
      260
    );
    mistNorth.addColorStop(0, `rgba(${mistRgb}, ${mistAlpha})`);
    mistNorth.addColorStop(1, `rgba(${mistRgb}, 0)`);
    ctx.fillStyle = mistNorth;
    ctx.fillRect(40, WORLD.channelTop - 40, 620, 160);

    const mistSouth = ctx.createRadialGradient(
      760 - mistDrift,
      WORLD.channelBottom - 16,
      20,
      760 - mistDrift,
      WORLD.channelBottom - 16,
      250
    );
    mistSouth.addColorStop(0, `rgba(${mistRgb}, ${(mistAlpha * 0.92).toFixed(3)})`);
    mistSouth.addColorStop(1, `rgba(${mistRgb}, 0)`);
    ctx.fillStyle = mistSouth;
    ctx.fillRect(460, WORLD.channelBottom - 120, 600, 160);

    // Aurora Borealis shimmer across the fjord on night/maelstrom routes
    if (env.aurora) {
      const auroraShift = Math.sin(t * 0.35) * 90;
      const aurora = ctx.createRadialGradient(
        560 + auroraShift,
        WORLD.height * 0.48,
        30,
        560 + auroraShift,
        WORLD.height * 0.48,
        380
      );
      aurora.addColorStop(0, 'rgba(78, 214, 176, 0.16)');
      aurora.addColorStop(0.55, 'rgba(86, 178, 216, 0.08)');
      aurora.addColorStop(1, 'rgba(78, 214, 176, 0)');
      ctx.fillStyle = aurora;
      ctx.fillRect(100, WORLD.channelTop, 960, WORLD.channelBottom - WORLD.channelTop);
    }

    // Light Nordic snow flurries accelerating with fjord gusts
    const flakeCount = env.snowFlakes !== undefined ? env.snowFlakes : 34;
    const windSpeedX = 28 + gust * 115;
    const fallSpeedY = 18 + gust * 14;
    ctx.fillStyle = `rgba(236, 248, 252, ${(0.28 + gust * 0.22).toFixed(3)})`;

    for (let i = 0; i < flakeCount; i++) {
      const rx = ((i * 173.1 - t * windSpeedX * (0.7 + (i % 3) * 0.2)) % WORLD.width + WORLD.width) % WORLD.width;
      const ry = ((i * 97.7 + t * fallSpeedY * (0.65 + (i % 4) * 0.15)) % WORLD.height + WORLD.height) % WORLD.height;
      const r = 1.1 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      this._boundResize = this.resize.bind(this);
      window.addEventListener('resize', this._boundResize);
      this.resize();
    }

    resize() {
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (nextDpr === this.dpr && nextW === this.width && nextH === this.height) {
        return;
      }
      this.dpr = nextDpr;
      this.width = nextW;
      this.height = nextH;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }

    render(state) {
      const ctx = this.ctx;
      const palette = FH.Palette;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = '#091822';
      ctx.fillRect(0, 0, this.width, this.height);

      // Fit full logical fjord channel cleanly inside any viewport
      const scale = Math.min(this.width / WORLD.width, this.height / WORLD.height);
      const offsetX = (this.width - WORLD.width * scale) * 0.5;
      const offsetY = (this.height - WORLD.height * scale) * 0.5;

      // Apply subtle camera shake on impacts
      const shakeX = state.shakeIntensity > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
      const shakeY = state.shakeIntensity > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;

      ctx.translate(offsetX + shakeX, offsetY + shakeY);
      ctx.scale(scale, scale);

      // Clip to logical world frame
      ctx.beginPath();
      ctx.rect(0, 0, WORLD.width, WORLD.height);
      ctx.clip();

      const stage = FH.Config.STAGES[state.stageIndex] || FH.Config.STAGES[0];
      const env = stage.environment || {};

      // 1. Icy glacial water, granite cliffs, glaciers & timber dock station
      FH.WaterRenderer.draw(ctx, state, palette, env);
      FH.BackgroundRenderer.drawBanks(ctx, palette, env);
      FH.BackgroundRenderer.drawDock(ctx, state, palette);

      // 2. Obstacles (sea stacks, pack icebergs, drift logs)
      for (let i = 0; i < state.hazards.length; i++) {
        FH.Hazard.draw(ctx, state.hazards[i], palette, state.worldTime);
      }

      // 3. Anchor chain on fjord bed & hawser rope connecting capstan rig to barge bow
      FH.Barge.drawAnchorChain(ctx, state.barge, state.anchor, palette, state.worldTime);
      const bow = FH.Barge.getBowAnchor(state.barge);
      const anchor = FH.Capstan.getRopeAnchor(state.capstan);
      FH.Capstan.drawHawser(
        ctx,
        bow,
        anchor,
        state.tension,
        state.isHauling,
        state.worldTime,
        palette,
        state.chainSlack
      );

      // 4. Cargo barge & bolted dockside capstan rig
      FH.Barge.draw(ctx, state.barge, palette, state.worldTime, state.hull);
      FH.Capstan.draw(ctx, state.capstan, palette, state.tension, {
        gear: state.capstanGear,
        isBraking: state.isBraking,
      });

      // 5. Splash particles
      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 245, 249, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // 6. Floating glacier mist, aurora & gust-reactive snow flurries
      drawAtmosphere(ctx, state, env);

      // 7. Floating status texts with smooth pop-in scale & ease-out fade
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < state.floatingTexts.length; i++) {
        const ft = state.floatingTexts[i];
        const progress = 1 - Math.max(0, ft.life / ft.maxLife);
        const alpha = progress < 0.15 ? progress / 0.15 : Math.max(0, 1 - (progress - 0.15) / 0.85);
        const popScale = progress < 0.18 ? 0.78 + (progress / 0.18) * 0.28 : 1.06 - progress * 0.06;

        ctx.save();
        ctx.translate(ft.x, ft.y);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#08141c';
        ctx.fillText(ft.text, 1.2, 1.2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    }

    destroy() {
      window.removeEventListener('resize', this._boundResize);
    }
  }

  FH.Renderer = Renderer;
})(window.FjordHauler = window.FjordHauler || {});
