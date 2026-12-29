(function (FH) {
  'use strict';

  const { WORLD } = FH.Config;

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
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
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
      ctx.fillStyle = '#0c1c26';
      ctx.fillRect(0, 0, this.width, this.height);

      // Compute uniform cover/contain hybrid fit keeping full channel visible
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

      // 1. Water & fjord banks
      FH.WaterRenderer.draw(ctx, state, palette);
      FH.BackgroundRenderer.drawBanks(ctx, palette);
      FH.BackgroundRenderer.drawDock(ctx, palette);

      // 2. Hazards
      for (let i = 0; i < state.hazards.length; i++) {
        FH.Hazard.draw(ctx, state.hazards[i], palette, state.worldTime);
      }

      // 3. Hawser rope connecting capstan to barge bow
      const bow = FH.Barge.getBowAnchor(state.barge);
      const anchor = FH.Capstan.getRopeAnchor(state.capstan);
      FH.Capstan.drawHawser(ctx, bow, anchor, state.tension, state.isHauling, state.worldTime, palette);

      // 4. Barge & capstan winch
      FH.Barge.draw(ctx, state.barge, palette, state.worldTime);
      FH.Capstan.draw(ctx, state.capstan, palette, state.tension);

      // 5. Splash particles
      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 245, 249, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // 6. Floating status texts
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < state.floatingTexts.length; i++) {
        const ft = state.floatingTexts[i];
        const alpha = Math.max(0, ft.life / ft.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#08141c';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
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
