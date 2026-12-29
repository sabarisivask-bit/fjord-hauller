(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) {
      throw new Error('Fjord Hauler: missing #game-canvas element.');
    }

    const game = new window.FjordHauler.Game(canvas);
    window.__fjordHauler = game;
    game.start();
  });
})();
