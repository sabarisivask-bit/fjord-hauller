(function (FH) {
  'use strict';

  const { WORLD, PHYSICS } = FH.Config;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function step(state, input, dt, eventBus) {
    const barge = state.barge;
    const capstan = state.capstan;
    const current = state.current;
    const anchor = state.anchor;
    const gear = PHYSICS.gears[state.capstanGear] || PHYSICS.gears.low;
    const scope = PHYSICS.anchor.scopes[anchor.scope] || PHYSICS.anchor.scopes.short;

    // Braking overrides active hauling so easing tension is instant and reliable
    state.isBraking = Boolean(input.braking);
    state.isHauling = Boolean(input.hauling && !state.isBraking);

    // 1. Update barge wake and invulnerability timer
    if (barge.invulnTimer > 0) {
      barge.invulnTimer = Math.max(0, barge.invulnTimer - dt);
    }

    // 1b. Advance anchor drop / raise transition
    if (anchor.status === 'dropping') {
      anchor.progress += dt / PHYSICS.anchor.dropDuration;
      if (anchor.progress >= 1) {
        anchor.progress = 1;
        anchor.status = 'set';
        eventBus.emit('fx:splash', { x: anchor.x, y: anchor.y, count: 10 });
        eventBus.emit('fx:text', {
          x: barge.x,
          y: barge.y - 42,
          text: 'ANCHOR SET',
          color: '#8fd2f4',
        });
      }
    } else if (anchor.status === 'raising') {
      anchor.progress -= dt / PHYSICS.anchor.raiseDuration;
      if (anchor.progress <= 0) {
        anchor.progress = 0;
        anchor.status = 'stowed';
        eventBus.emit('fx:text', {
          x: barge.x,
          y: barge.y - 42,
          text: 'ANCHOR UP',
          color: '#e8f1f2',
        });
      }
    }

    const isAnchored = anchor.status === 'set' || anchor.status === 'dropping';

    // 2. Capstan tension dynamics (scaled by route tier, gear & anchor state)
    const stage = FH.Config.STAGES[state.stageIndex] || FH.Config.STAGES[0];
    const tensionMult = stage.tensionBuildMultiplier || 1.0;

    if (state.isHauling) {
      const gustExtra = current.gustFactor * PHYSICS.tensionBuildRate * PHYSICS.tensionGustMultiplier;
      const anchorExtra = isAnchored ? PHYSICS.anchor.chainHaulTensionMult : 1.0;
      state.tension +=
        (PHYSICS.tensionBuildRate * tensionMult * gear.tensionMult + gustExtra) *
        anchorExtra *
        dt;
      capstan.spinSpeed += (gear.spinSpeed - capstan.spinSpeed) * Math.min(1, dt * 8);
      eventBus.emit('audio:crank', state.tension / PHYSICS.maxTension);
    } else if (state.isBraking) {
      state.tension -= PHYSICS.brakeCoolRate * dt;
      capstan.spinSpeed += (-1.8 - capstan.spinSpeed) * Math.min(1, dt * 7);
      if (state.tension > 4) {
        eventBus.emit('audio:brake');
      }
    } else {
      state.tension -= PHYSICS.tensionCoolRate * dt;
      capstan.spinSpeed += (0 - capstan.spinSpeed) * Math.min(1, dt * 5);
    }

    state.tension = clamp(state.tension, 0, PHYSICS.maxTension);
    if (state.tension > state.maxTensionReached) {
      state.maxTensionReached = state.tension;
    }

    // Rotate capstan drum
    capstan.angle += capstan.spinSpeed * dt;

    // Check hawser snap grace timer
    if (state.tension >= PHYSICS.maxTension) {
      state.overTensionTimer += dt;
      if (state.overTensionTimer >= PHYSICS.tensionSnapGrace) {
        eventBus.emit('game:over', {
          reason: isAnchored
            ? 'Hawser Snapped! Raise the anchor before hauling.'
            : 'Hawser Snapped! Ease off or hold Shift to release tension.',
        });
        return;
      }
    } else {
      state.overTensionTimer = Math.max(0, state.overTensionTimer - dt * 1.5);
    }

    // 3. Apply forces to barge (hauling pulls along rope vector toward capstan)
    const bow = FH.Barge.getBowAnchor(barge);
    const ropeAnchor = FH.Capstan.getRopeAnchor(capstan);
    const dx = ropeAnchor.x - bow.x;
    const dy = ropeAnchor.y - bow.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;

    let ax = current.vx;
    let ay = current.vy + input.steerY * PHYSICS.steerForce;

    if (state.isHauling) {
      const tensionScale = 0.85 + 0.35 * (state.tension / PHYSICS.maxTension);
      const anchorResist = isAnchored ? 0.22 : 1.0;
      ax += dirX * PHYSICS.haulForce * gear.haulMult * tensionScale * anchorResist;
      ay += dirY * PHYSICS.haulForce * gear.haulMult * tensionScale * 0.45 * anchorResist;
    } else if (state.isBraking) {
      ax += current.vx * PHYSICS.brakeDriftFactor;
    } else {
      ax += current.vx * PHYSICS.slackDriftFactor;
    }

    // Anchor chain seabed holding tether & strain
    if (isAnchored) {
      const adx = anchor.x - bow.x;
      const ady = anchor.y - bow.y;
      const anchorDist = Math.hypot(adx, ady);

      if (anchorDist > scope.radius) {
        const excess = anchorDist - scope.radius;
        const nx = adx / (anchorDist || 1);
        const ny = ady / (anchorDist || 1);
        const pull = excess * scope.springK * 6.5;
        ax += nx * pull;
        ay += ny * pull;

        const haulingMult = state.isHauling ? 1.85 : 1.0;
        anchor.strain +=
          PHYSICS.anchor.chainStrainBuild *
          scope.strainMult *
          haulingMult *
          (0.6 + current.gustFactor * 0.8) *
          dt;
      } else {
        anchor.strain -= PHYSICS.anchor.chainStrainCool * dt;
      }

      if (state.isHauling) {
        anchor.strain += PHYSICS.anchor.chainStrainBuild * 0.7 * dt;
      }
      anchor.strain = clamp(anchor.strain, 0, 100);
    } else {
      anchor.strain = Math.max(0, anchor.strain - PHYSICS.anchor.chainStrainCool * 1.4 * dt);
      anchor.x = bow.x;
      anchor.y = bow.y;
    }

    // Integrate velocity & apply water drag (plus heavy seabed holding drag if anchored)
    const dragX = PHYSICS.waterDragX + (isAnchored ? PHYSICS.anchor.holdDragBonus : 0);
    const dragY = PHYSICS.waterDragY + (isAnchored ? PHYSICS.anchor.holdDragBonus * 0.75 : 0);

    barge.vx += ax * dt;
    barge.vy += ay * dt;
    barge.vx *= Math.max(0, 1 - dragX * dt);
    barge.vy *= Math.max(0, 1 - dragY * dt);

    barge.vx = clamp(barge.vx, -PHYSICS.maxSpeedX, PHYSICS.maxSpeedX);
    barge.vy = clamp(barge.vy, -PHYSICS.maxSpeedY, PHYSICS.maxSpeedY);

    barge.x += barge.vx * dt;
    barge.y += barge.vy * dt;

    // Gentle bow heading angle toward steer/motion
    const targetAngle = clamp(barge.vy * 0.0022 + dirY * 0.14, -0.28, 0.28);
    barge.angle += (targetAngle - barge.angle) * Math.min(1, dt * 6);

    // Keep barge inside fjord channel banks
    const minX = 76;
    const minY = WORLD.channelTop + barge.radius + 8;
    const maxY = WORLD.channelBottom - barge.radius - 8;

    if (barge.x < minX) {
      barge.x = minX;
      barge.vx = Math.max(0, barge.vx);
    }
    if (barge.y < minY) {
      barge.y = minY;
      barge.vy = Math.abs(barge.vy) * 0.3;
    } else if (barge.y > maxY) {
      barge.y = maxY;
      barge.vy = -Math.abs(barge.vy) * 0.3;
    }

    // Update barge wake particles
    updateWake(barge, dt);

    // Update distance remaining
    state.distanceMeters = Math.max(
      0,
      Math.round((WORLD.bargeDockThresholdX - barge.x) * WORLD.metersPerPixel)
    );

    // 4. Hazard collisions
    checkCollisions(state, eventBus);

    // 5. Check dock arrival
    if (barge.x >= WORLD.bargeDockThresholdX) {
      eventBus.emit('stage:complete');
    }
  }

  function updateWake(barge, dt) {
    if (Math.random() < 0.45 && Math.hypot(barge.vx, barge.vy) > 18) {
      barge.wake.push({
        x: barge.x - Math.cos(barge.angle) * 34 + (Math.random() - 0.5) * 14,
        y: barge.y - Math.sin(barge.angle) * 34 + (Math.random() - 0.5) * 14,
        size: 3 + Math.random() * 4,
        life: 0.7,
        maxLife: 0.7,
      });
    }

    for (let i = barge.wake.length - 1; i >= 0; i--) {
      const p = barge.wake[i];
      p.life -= dt;
      p.size += dt * 10;
      p.x -= dt * 22;
      if (p.life <= 0) {
        barge.wake.splice(i, 1);
      }
    }
  }

  function checkCollisions(state, eventBus) {
    const barge = state.barge;
    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      const dx = barge.x - h.x;
      const dy = barge.y - h.y;
      const dist = Math.hypot(dx, dy);
      const minDist = barge.radius + h.radius - 4;

      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : -1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const overlap = minDist - dist;

        // Push barge cleanly outside obstacle
        barge.x += nx * (overlap + 4);
        barge.y += ny * (overlap + 4);
        barge.vx = nx * 120;
        barge.vy = ny * 120;

        if (barge.invulnTimer <= 0) {
          barge.invulnTimer = PHYSICS.hitInvulnDuration;
          state.hull -= 1;
          state.tension = Math.max(0, state.tension - 18);
          state.shakeIntensity = 12;
          eventBus.emit('audio:bump');
          eventBus.emit('fx:splash', { x: h.x + nx * h.radius, y: h.y + ny * h.radius, count: 14 });
          eventBus.emit('fx:text', {
            x: barge.x,
            y: barge.y - 38,
            text: '-1 HULL',
            color: '#df5846',
          });

          if (state.hull <= 0) {
            eventBus.emit('game:over', {
              reason: 'Hull Breached! The cargo barge took too many hits.',
            });
            return;
          }
        }
      }
    }
  }

  FH.PhysicsSystem = {
    step,
  };
})(window.FjordHauler = window.FjordHauler || {});
