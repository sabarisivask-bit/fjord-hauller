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
    const chainCfg = PHYSICS.chain;
    const gear = PHYSICS.gears[state.capstanGear] || PHYSICS.gears.low;
    const scope = PHYSICS.anchor.scopes[anchor.scope] || PHYSICS.anchor.scopes.short;
    const stage = FH.Config.STAGES[state.stageIndex] || FH.Config.STAGES[0];
    const stageTensionScale = stage.tensionBuildMultiplier || 1.0;

    // Braking overrides active hauling so easing tension is instant and reliable
    state.isBraking = Boolean(input.braking);
    state.isHauling = Boolean(input.hauling && !state.isBraking);

    // 1. Timers (invulnerability + anchor drop/raise heave)
    if (barge.invulnTimer > 0) {
      barge.invulnTimer = Math.max(0, barge.invulnTimer - dt);
    }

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

    // 2. Capstan drum & paid-out chain length mechanics
    const bowBefore = FH.Barge.getBowAnchor(barge);
    const ropeAnchor = FH.Capstan.getRopeAnchor(capstan);
    const spanDx = ropeAnchor.x - bowBefore.x;
    const spanDy = ropeAnchor.y - bowBefore.y;
    const span = Math.hypot(spanDx, spanDy) || 1;
    const dirX = spanDx / span;
    const dirY = spanDy / span;

    const maxChainLength =
      (WORLD.dockX + 54 - capstan.drumRadius + 1 - (WORLD.bargeStartX + 37)) +
      chainCfg.maxExtraSlack;

    if (state.isHauling) {
      // Reel chain in on the rotating capstan drum
      const anchorSlow = isAnchored ? 0.42 : 1.0;
      const reelRate = gear.reelSpeed * anchorSlow;
      state.chainLength = Math.max(chainCfg.minLength, state.chainLength - reelRate * dt);
      capstan.spinSpeed += (gear.spinSpeed * (isAnchored ? 0.65 : 1) - capstan.spinSpeed) * Math.min(1, dt * 8);
      eventBus.emit('audio:crank', state.tension / PHYSICS.maxTension);
    } else if (state.isBraking) {
      // Release brake: pay out chain swiftly so barge & gusts drop slack
      state.chainLength = Math.min(maxChainLength, state.chainLength + chainCfg.payOutSpeed * dt);
      capstan.spinSpeed += (-2.2 - capstan.spinSpeed) * Math.min(1, dt * 7);
      if (state.tension > 4) {
        eventBus.emit('audio:brake');
      }
    } else {
      // Ratchet pawl holds the drum locked — paid-out chain length remains constant
      capstan.spinSpeed += (0 - capstan.spinSpeed) * Math.min(1, dt * 6);
    }

    capstan.angle += capstan.spinSpeed * dt;

    // 3. Catenary vs taut spring-damper hauling force along chain vector
    const stretch = span - state.chainLength;
    const slack = Math.max(0, state.chainLength - span);
    state.chainSpan = span;
    state.chainSlack = slack;
    state.chainStretch = Math.max(0, stretch);

    // Relative velocity along chain axis (negative = pulling apart / stretching)
    const closingVel = barge.vx * dirX + barge.vy * dirY;
    let chainPullAccel = 0;

    if (stretch > 0) {
      // Taut forged chain: Hooke spring + closing velocity damping
      const springTerm = stretch * chainCfg.stiffness;
      const dampTerm = Math.max(0, -closingVel) * chainCfg.damping;
      chainPullAccel = (springTerm + dampTerm) / PHYSICS.hullMass;
    } else {
      // Slack catenary: subtle underwater chain weight pull fades as slack grows
      const slackRatio = clamp(1 - slack / 48, 0, 1);
      chainPullAccel = (chainCfg.catenaryWeightPull * slackRatio) / PHYSICS.hullMass;
    }

    // Derive physically grounded hawser tension % (with slight gust & gear stress factor)
    const anchorStressMult = isAnchored && state.isHauling ? 1.55 : 1.0;
    const rawTension =
      stretch > 0
        ? ((chainPullAccel * PHYSICS.hullMass) / chainCfg.snapAccel) *
          100 *
          stageTensionScale *
          gear.tensionMult *
          anchorStressMult
        : clamp(6 - slack * 0.12, 0, 8);

    const targetTension = clamp(rawTension, 0, PHYSICS.maxTension);
    const tensionLerp = targetTension > state.tension ? 10 : state.isBraking ? 14 : 7;
    state.tension += (targetTension - state.tension) * Math.min(1, dt * tensionLerp);
    state.tension = clamp(state.tension, 0, PHYSICS.maxTension);

    if (state.tension > state.maxTensionReached) {
      state.maxTensionReached = state.tension;
    }

    // Check elastic snap grace timer
    if (state.tension >= PHYSICS.maxTension - 0.5) {
      state.overTensionTimer += dt;
      if (state.overTensionTimer >= PHYSICS.tensionSnapGrace) {
        eventBus.emit('game:over', {
          reason: isAnchored
            ? 'Hauling Chain Snapped! Raise the anchor before cranking.'
            : 'Hauling Chain Snapped! Switch to LOW gear or hold Shift to ease.',
        });
        return;
      }
    } else {
      state.overTensionTimer = Math.max(0, state.overTensionTimer - dt * 1.4);
    }

    // 4. Accumulate forces & torques on the displacement cargo barge
    let fx = 0;
    let fy = 0;
    let torque = 0;

    // Chain pull acts at the bow bollard (pulls barge AND aligns bow toward capstan!)
    fx += dirX * chainPullAccel * PHYSICS.hullMass;
    fy += dirY * chainPullAccel * PHYSICS.hullMass;

    const bowRelX = bowBefore.x - barge.x;
    const bowRelY = bowBefore.y - barge.y;
    const bowCross = bowRelX * (dirY * chainPullAccel) - bowRelY * (dirX * chainPullAccel);
    torque += bowCross * PHYSICS.bowAlignTorque;

    // Smooth rudder deflection + steering lateral thrust & rotational torque
    const targetRudder = input.steerY * 0.56;
    barge.rudderAngle += (targetRudder - barge.rudderAngle) * Math.min(1, dt * 8);

    fy += input.steerY * PHYSICS.steerForce * 0.85;
    torque += input.steerY * PHYSICS.rudderTorque * 0.55;

    // Gentle bow helm restoring moment keeps the barge controllable
    const headingTowardCapstan = Math.atan2(dirY, dirX);
    const angleDiff = headingTowardCapstan - barge.angle;
    torque += angleDiff * (state.isHauling ? 2.4 : 1.15) + (current.localTorque || 0);

    // Anchor chain seabed holding tether & strain
    if (isAnchored) {
      const adx = anchor.x - bowBefore.x;
      const ady = anchor.y - bowBefore.y;
      const anchorDist = Math.hypot(adx, ady);

      if (anchorDist > scope.radius) {
        const excess = anchorDist - scope.radius;
        const nx = adx / (anchorDist || 1);
        const ny = ady / (anchorDist || 1);
        const pull = excess * scope.springK * 6.5;
        fx += nx * pull;
        fy += ny * pull;

        const haulingMult = state.isHauling ? 1.85 : 1.0;
        anchor.strain +=
          PHYSICS.anchor.chainStrainBuild *
          scope.strainMult *
          haulingMult *
          (0.6 + current.gustFactor * 0.8) *
          dt;

        // Realistic heavy seabed drag slip if over-strained
        if (anchor.strain >= 92 && state.isHauling) {
          anchor.x -= nx * 16 * dt;
          anchor.y -= ny * 16 * dt;
        }
      } else {
        anchor.strain -= PHYSICS.anchor.chainStrainCool * dt;
      }

      if (state.isHauling) {
        anchor.strain += PHYSICS.anchor.chainStrainBuild * 0.65 * dt;
      }
      anchor.strain = clamp(anchor.strain, 0, 100);
    } else {
      anchor.strain = Math.max(0, anchor.strain - PHYSICS.anchor.chainStrainCool * 1.4 * dt);
      anchor.x = bowBefore.x;
      anchor.y = bowBefore.y;
    }

    // 5. Anisotropic hull hydrodynamics (relative to moving icy fjord current!)
    const cosA = Math.cos(barge.angle);
    const sinA = Math.sin(barge.angle);

    // Velocity relative to fjord water (including local moving current jets & eddies)
    const waterVx = current.vx + (current.localVx || 0);
    const waterVy = current.vy + (current.localVy || 0);
    const relVx = barge.vx - waterVx;
    const relVy = barge.vy - waterVy;

    // Decompose into forward (along keel) and lateral (broadside) components
    const uForward = relVx * cosA + relVy * sinA;
    const vLateral = -relVx * sinA + relVy * cosA;

    const dragLong =
      PHYSICS.waterDragX +
      (current.localDragBonus || 0) +
      (isAnchored ? PHYSICS.anchor.holdDragBonus : 0);
    const dragLat =
      PHYSICS.waterDragY +
      (current.localDragBonus || 0) * 0.75 +
      (isAnchored ? PHYSICS.anchor.holdDragBonus * 0.72 : 0);

    // Hull resistance opposing water-relative motion
    const dragU = -uForward * dragLong * PHYSICS.hullMass;
    const dragV = -vLateral * dragLat * PHYSICS.hullMass;

    fx += dragU * cosA - dragV * sinA;
    fy += dragU * sinA + dragV * cosA;

    // Integrate linear velocity & position
    barge.vx += (fx / PHYSICS.hullMass) * dt;
    barge.vy += (fy / PHYSICS.hullMass) * dt;

    barge.vx = clamp(barge.vx, -PHYSICS.maxSpeedX, PHYSICS.maxSpeedX);
    barge.vy = clamp(barge.vy, -PHYSICS.maxSpeedY, PHYSICS.maxSpeedY);

    barge.x += barge.vx * dt;
    barge.y += barge.vy * dt;

    // Integrate rotational dynamics (angular inertia + damping)
    barge.angularVel += torque * dt;
    barge.angularVel *= Math.max(0, 1 - PHYSICS.angularDrag * dt);
    barge.angle = clamp(barge.angle + barge.angularVel * dt, -0.34, 0.34);

    // Subtle visual roll/heave from cross-current gusts and turning
    const targetRoll = clamp(
      barge.angularVel * 0.14 + current.gustFactor * Math.sin(state.worldTime * 3.8) * 0.08,
      -0.16,
      0.16
    );
    barge.roll += (targetRoll - barge.roll) * Math.min(1, dt * 6);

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
      barge.vy = Math.abs(barge.vy) * 0.28;
    } else if (barge.y > maxY) {
      barge.y = maxY;
      barge.vy = -Math.abs(barge.vy) * 0.28;
    }

    // Also pull chainLength softly back down if barge bounces/overshoots forward while slack
    const bowAfter = FH.Barge.getBowAnchor(barge);
    const spanAfter = Math.hypot(ropeAnchor.x - bowAfter.x, ropeAnchor.y - bowAfter.y);
    if (!state.isBraking && spanAfter < state.chainLength - 54) {
      state.chainLength = spanAfter + 54;
    }

    // Update barge wake particles
    updateWake(barge, dt);

    // Update distance remaining
    state.distanceMeters = Math.max(
      0,
      Math.round((WORLD.bargeDockThresholdX - barge.x) * WORLD.metersPerPixel)
    );

    // 6. Hazard collisions
    checkCollisions(state, eventBus);

    // 7. Check dock arrival
    if (barge.x >= WORLD.bargeDockThresholdX) {
      eventBus.emit('stage:complete');
    }
  }

  function updateWake(barge, dt) {
    const speed = Math.hypot(barge.vx, barge.vy);
    if (Math.random() < Math.min(0.75, speed / 120) && speed > 14) {
      barge.wake.push({
        x: barge.x - Math.cos(barge.angle) * 35 + (Math.random() - 0.5) * 14,
        y: barge.y - Math.sin(barge.angle) * 35 + (Math.random() - 0.5) * 14,
        size: 3 + Math.random() * 4.2,
        life: 0.78,
        maxLife: 0.78,
      });
    }

    for (let i = barge.wake.length - 1; i >= 0; i--) {
      const p = barge.wake[i];
      p.life -= dt;
      p.size += dt * 11;
      p.x -= dt * 24;
      if (p.life <= 0) {
        barge.wake.splice(i, 1);
      }
    }
  }

  function checkCollisions(state, eventBus) {
    const barge = state.barge;
    const cosA = Math.cos(barge.angle);
    const sinA = Math.sin(barge.angle);
    // Oriented hull keel segment (stern to bow) for accurate capsule collision
    const halfKeel = 20;
    const hullRadius = 20;
    const ax = barge.x - cosA * halfKeel;
    const ay = barge.y - sinA * halfKeel;
    const bx = barge.x + cosA * halfKeel;
    const by = barge.y + sinA * halfKeel;
    const segDx = bx - ax;
    const segDy = by - ay;
    const segLenSq = segDx * segDx + segDy * segDy || 1;

    for (let i = 0; i < state.hazards.length; i++) {
      const h = state.hazards[i];
      // Closest point on barge keel segment to hazard center
      const t = clamp(((h.x - ax) * segDx + (h.y - ay) * segDy) / segLenSq, 0, 1);
      const cx = ax + segDx * t;
      const cy = ay + segDy * t;

      const dx = cx - h.x;
      const dy = cy - h.y;
      const dist = Math.hypot(dx, dy);
      const minDist = hullRadius + h.radius - 2;

      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : -1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const overlap = minDist - dist;

        barge.x += nx * (overlap + 4);
        barge.y += ny * (overlap + 4);

        // Include iceberg's own drift velocity in impact impulse
        const relVx = barge.vx - (h.vx || 0);
        const relVy = barge.vy - (h.vy || 0);
        const impactSpeed = Math.max(105, Math.hypot(relVx, relVy) * 0.65);

        barge.vx = nx * impactSpeed + (h.vx || 0) * 0.3;
        barge.vy = ny * impactSpeed + (h.vy || 0) * 0.3;
        barge.angularVel += (ny * 1.4 - nx * 0.6) * (t > 0.5 ? 1.2 : 0.8);

        // Dynamic icebergs deflect slightly on impact
        if (h.type === 'ice') {
          h.offsetX = (h.offsetX || 0) - nx * 16;
          h.offsetY = (h.offsetY || 0) - ny * 16;
          h.x -= nx * 6;
          h.y -= ny * 6;
        }

        if (barge.invulnTimer <= 0) {
          barge.invulnTimer = PHYSICS.hitInvulnDuration;
          state.hull -= 1;
          state.shakeIntensity = 12;
          if (FH.ComboSystem) {
            FH.ComboSystem.breakCombo(state, 'COMBO LOST', eventBus);
          }
          eventBus.emit('audio:bump');
          eventBus.emit('fx:splash', {
            x: h.x + nx * h.radius,
            y: h.y + ny * h.radius,
            count: h.type === 'ice' ? 18 : 14,
          });
          eventBus.emit('fx:text', {
            x: barge.x,
            y: barge.y - 38,
            text: h.type === 'ice' ? 'ICE STRIKE! -1' : '-1 HULL',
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
