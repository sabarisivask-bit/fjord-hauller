(function (FH) {
  'use strict';

  /**
   * Shared canvas palette harmonized with the glacial Nordic fjord theme.
   */
  FH.Palette = {
    // Icy Glacial Water
    waterAbyss: '#0a2130',
    waterDeep: '#0f3044',
    waterMid: '#184b63',
    waterGlacial: '#256b82',
    waterCaustic: 'rgba(154, 224, 240, 0.14)',
    foam: 'rgba(226, 246, 250, 0.28)',
    brashIce: 'rgba(216, 242, 249, 0.42)',
    brashIceEdge: 'rgba(116, 182, 204, 0.34)',

    // Cliffs, Glaciers & Snow
    cliffDark: '#132028',
    cliffMid: '#21333f',
    cliffLight: '#364d5b',
    snow: '#e6f2f6',
    snowShade: '#b2ceda',
    glacierDeep: '#3a7a94',
    glacierMid: '#68adc4',
    glacierBright: '#bde6f2',
    glacierHighlight: '#eff9fc',
    pineDark: '#122926',
    pineMid: '#1b3d37',

    // Timber, Iron & Cargo
    ironDark: '#262f35',
    ironMid: '#435059',
    ironLight: '#70808a',
    timberDark: '#4a2c17',
    timberMid: '#724626',
    timberLight: '#a36e40',
    deckWood: '#8e5d34',
    hullDark: '#3d2413',
    hullRim: '#754b2b',
    crateA: '#c69e67',
    crateB: '#ab804d',
    tarp: '#3a5d66',
    tarpEdge: '#27424a',

    // Brass, Rope & Lanterns
    brass: '#d9a458',
    brassBright: '#f4cf89',
    rope: '#d4b483',
    ropeDark: '#6b5130',
    lanternGlow: 'rgba(248, 202, 112, 0.24)',
    lanternCore: '#ffe6ad',

    // Hazards
    rockBase: '#33434d',
    rockEdge: '#1d2930',
    rockHighlight: '#7c949f',
    iceKeel: '#2f6d84',
    iceEdge: '#80bed2',
    iceTop: '#e7f6fa',

    warn: '#e9a944',
    danger: '#df5846',
  };
})(window.FjordHauler = window.FjordHauler || {});
