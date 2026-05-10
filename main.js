import * as THREE from "three";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { FontLoader } from "three/addons/loaders/FontLoader.js";

// ---------------------------------------------------------------------------
// 1. SCENE
// ---------------------------------------------------------------------------
// A scene is the "world" that holds everything Three.js can draw.
// Right now our world only contains one object: a morphing cloud of points.
const scene = new THREE.Scene();

// Give the scene an explicit black background.
// This matches the CSS background, but setting it here makes the 3D world
// responsible for its own color too.
scene.background = new THREE.Color(0x000000);

// ---------------------------------------------------------------------------
// 2. CAMERA
// ---------------------------------------------------------------------------
// PerspectiveCamera behaves like a normal human eye or phone camera:
// nearby things look bigger, faraway things look smaller.
//
// Arguments:
// 75 = field of view in degrees. Higher numbers feel wider/more dramatic.
// aspect = screen width divided by screen height, so the image is not stretched.
// 0.1 = nearest distance the camera can see.
// 1000 = farthest distance the camera can see.
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);

// Move the camera backward and slightly upward so the particle object is in
// front of us and the floor below it is visible.
//
// In Three.js:
// x = left/right
// y = up/down
// z = forward/backward
camera.position.set(0, 0.55, 5.4);
camera.lookAt(0, 0, 0);

// The camera can also be a parent.
// We add it to the scene so camera-attached children can render. Later, the
// fracture shards will be attached to the camera to feel like screen glass,
// not objects floating in the world.
scene.add(camera);

// ---------------------------------------------------------------------------
// 3. RENDERER
// ---------------------------------------------------------------------------
// The renderer turns the scene + camera into pixels on a canvas element.
const renderer = new THREE.WebGLRenderer({
  // Antialiasing smooths jagged edges. It costs a little performance, but this
  // scene is light enough that the extra polish is worth it.
  antialias: true,
});

// Match the canvas drawing size to the browser window.
renderer.setSize(window.innerWidth, window.innerHeight);

// Limit pixel ratio so very high-density screens do not overwork the GPU.
// This keeps the scene crisp without asking the browser to draw too many pixels.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Put the renderer's canvas into the page so we can actually see it.
document.body.appendChild(renderer.domElement);

// Mobile lesson:
// browsers normally treat touch dragging as page scrolling/zooming. Since this
// canvas is the whole experience, we ask the browser to leave touches to us.
renderer.domElement.style.touchAction = "none";

// ---------------------------------------------------------------------------
// 4. LIGHTING FOR 3D TEXT
// ---------------------------------------------------------------------------
// The particle material glows without needing light, but 3D text has real
// faces and depth. Lights help those faces read as actual geometry.
const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
scene.add(ambientLight);

const titleLight = new THREE.DirectionalLight(0xffffff, 1.75);
titleLight.position.set(2.5, 4, 3);
scene.add(titleLight);

// ---------------------------------------------------------------------------
// 5. PARTICLE SHAPE SETTINGS
// ---------------------------------------------------------------------------
// These constants are the friendly knobs for the particle object.
// Try changing them one at a time while your live server is running.
const particleCount = 1800;
const sphereRadius = 1.6;
const cubeHalfSize = 1.25;
const particleSize = 0.035;

// Each shape has its own color cycle.
//
// Important idea:
// the sphere colors keep changing over time,
// and the cube colors keep changing over time,
// even when only one shape is currently visible.
//
// Then the visible material blends between "current sphere color" and
// "current cube color" using the same morphProgress value as the shape.
const sphereColorPalette = [
  new THREE.Color(0x00e5ff), // electric cyan
  new THREE.Color(0xff4fd8), // hot pink
  new THREE.Color(0xffff66), // bright yellow
];

const cubeColorPalette = [
  new THREE.Color(0xff3b30), // vivid red
  new THREE.Color(0x7cff4f), // acid green
  new THREE.Color(0x9b5cff), // violet
];

// These speeds are deliberately different.
// That means the sphere and cube color cycles drift past each other instead of
// always changing in sync.
const sphereColorCycleSpeed = 0.08;
const cubeColorCycleSpeed = 0.12;

// Reusable color objects.
// Reusing them avoids creating new Color objects every animation frame.
const currentSphereColor = new THREE.Color();
const currentCubeColor = new THREE.Color();

// This controls how quickly the object changes shape after hover starts/stops.
// Higher numbers snap faster. Lower numbers feel more floaty.
const morphSpeed = 4.5;

// This controls how far each particle is allowed to drift away from its
// original sphere position. A small number keeps the object sphere-like.
const particleMotionStrength = 0.16;

// This is the base speed for the individual particle movement.
// Each particle will get its own slight speed variation below.
const particleMotionSpeed = 0.9;

// These control the slow whole-shape breathing.
//
// This is different from particleMotionStrength above:
// particleMotionStrength makes individual points shimmer;
// these breath values make the entire sphere or cube grow and shrink.
const sphereBreathStrength = 0.13;
const cubeBreathStrength = 0.09;

// The sphere and cube breathe at different speeds.
// Because both clocks keep running all the time, the inactive shape is also
// changing size in the background before you morph to it.
const sphereBreathSpeed = 0.22;
const cubeBreathSpeed = 0.14;

// The normal visible opacity for the particle material.
// Keeping this in a named constant makes it easy to fade away and fade back.
const particleBaseOpacity = 0.9;

// How far particles travel away from the object during the click explosion.
const explosionDistance = 3.7;

// How quickly the explosion moves from calm to fully burst.
const explosionSpeed = 2.8;

// How quickly the particles pull themselves back together after the burst.
const reassembleSpeed = 1.45;

// ---------------------------------------------------------------------------
// 6. WIREFRAME FLOOR SETTINGS
// ---------------------------------------------------------------------------
// Change this value to try different floor styles:
// "grid" = a clean square perspective grid
// "radial" = rings and spokes, like a radar or portal floor
// "mesh" = a real plane geometry shown in wireframe mode
const floorType = "grid";

// The floor sits below the particle object.
// More negative y values move it lower.
const floorY = -2.05;

// How wide/deep the floor is.
const floorSize = 9;

// Higher divisions create smaller cells or more detailed rings.
const floorDivisions = 28;

// ---------------------------------------------------------------------------
// 7. 3D TITLE TEXT SETTINGS
// ---------------------------------------------------------------------------
// The title word is built from separate letter meshes.
// One parent group holds the whole word, then each letter child can animate on
// its own while still following the parent.
const titleText = "EMPYREAN";
const titleFontUrl =
  "https://unpkg.com/three@latest/examples/fonts/helvetiker_regular.typeface.json";

// Text size and depth control the actual 3D geometry.
const titleLetterSize = 0.38;
const titleLetterDepth = 0.08;

// Extra spacing between letters.
// This is added after each letter's measured width.
const titleLetterGap = 0.06;

// Where the parent word group lives in the scene.
const titleBaseY = 2.25;
const titleBaseZ = -0.15;

// How the child letters wave.
// Strength is vertical travel distance; speed is how fast the wave moves.
const titleWaveStrength = 0.16;
const titleWaveSpeed = 1.15;
const titleWavePhaseGap = 0.48;

// PORTFOLIO is different from EMPYREAN and JustCos.
// It is a screen/HUD title, so it stays at the top while the scene layers below
// it switch, shrink, and crossfade.
const portfolioTitleText = "PORTFOLIO";
const portfolioTitleDistance = 2.35;
const portfolioTitleTopMargin = 0.26;
const portfolioLetterSize = 0.18;
const portfolioLetterDepth = 0.035;
const portfolioLetterGap = 0.025;
const portfolioDropDistance = 0.95;
const portfolioDropStartDelay = 0.35;
const portfolioLetterStagger = 0.12;
const portfolioLetterDropDuration = 0.82;

// Ambient cursor-exclusion spheres.
// These live outside the main scene animation and stay in screen space.
// They teach "exclusion": the cursor creates a soft circular area that the
// spheres try not to enter.
const ambientOrbCount = 44;
const ambientOrbDistance = 2.65;
const ambientOrbRadius = 0.026;
const ambientOrbGlowScale = 4.8;
const ambientOrbReturnSpeed = 3.2;
const ambientOrbRepelRadius = 0.52;
const ambientOrbRepelStrength = 0.38;
const ambientOrbDriftStrength = 0.018;

// ---------------------------------------------------------------------------
// 8. INTRO SCENE SETTINGS
// ---------------------------------------------------------------------------
// The intro is a temporary opening scene.
// It lasts for a few seconds, then fractures downward while the main particle
// scene fades in behind it.
const introMessageText = "genius takes time...";
const introHoldDuration = 5;
const introFractureDuration = 1.75;

// Starfield settings.
const introStarCount = 900;
const introStarSpread = 10;
const introStarDepth = 10;
const introStarSpeed = 1.25;

// Blue comet settings.
const introCometOrbitRadius = 0.78;
const introCometOrbitSpeed = 2.2;
const introCometSize = 0.18;
const introTrailPointCount = 42;

// Shattered-piece settings.
// These shards are attached to the camera, so their x/y positions behave like
// screen space. That is the trick that makes the user's screen appear to break.
//
// These are intentionally simple placeholder shards so you can dress them up
// later with textures, bevels, better shapes, or custom colors.
const introShardColumns = 9;
const introShardRows = 5;
const introShardCount = introShardColumns * introShardRows;
const introShardAreaWidth = 6;
const introShardAreaHeight = 3.45;
const introShardScreenZ = -2.35;

// These values are updated every frame.
// mainSceneOpacity controls the existing particle/title/floor scene.
// introSceneOpacity controls the opening starfield/comet scene.
let mainSceneOpacity = 0;
let introSceneOpacity = 1;

// ---------------------------------------------------------------------------
// 9. POST-INTRO SCENE SWITCH SETTINGS
// ---------------------------------------------------------------------------
// After the intro, the page can move between two scene layers:
// 0 = EMPYREAN particle sphere/cube scene
// 1 = JustCos line-sphere scene
//
// Moving the pointer near the right edge asks for JustCos.
// Moving the pointer near the left edge asks for EMPYREAN again.
const sceneSwitchEdgeSize = 0.14;
const sceneSwitchSpeed = 3.25;
const sidePreviewScale = 0.36;
const sidePreviewOpacity = 0.34;
const sidePreviewX = 3.55;
const sidePreviewY = -0.12;

// Touch gesture settings.
// These are pixel distances/times because touch input starts as screen input,
// not 3D world input.
const touchSwipeMinDistance = 70;
const touchSwipeDirectionBias = 1.25;
const touchTapMaxDistance = 18;
const touchHoldDelay = 430;

let sceneSwitchTarget = 0;
let sceneSwitchProgress = 0;
let empyreanSceneOpacity = 0;
let justCosSceneOpacity = 0;

// ---------------------------------------------------------------------------
// 10. JUSTCOS LINE-SPHERE SETTINGS
// ---------------------------------------------------------------------------
// The JustCos scene is a sphere made from moving blue line trails.
// These points are not limited to the surface. They move throughout the whole
// volume of the sphere, then bounce back when they reach the edge.
const justCosTitleText = "JustCos";
const justCosMoverCount = 190;
const justCosSphereRadius = 1.45;
const justCosTrailLength = 0.22;
const justCosMotionSpeed = 0.95;
const justCosErraticStrength = 0.42;
const justCosHoverPulseStrength = 0.35;
const justCosClickKickStrength = 1.6;

// ---------------------------------------------------------------------------
// 11. GEOMETRY: WHERE EACH POINT LIVES
// ---------------------------------------------------------------------------
// A normal Mesh has triangles that form a solid surface.
// A Points object is different: it draws one little dot for every vertex.
//
// So to make a shape from particles, we only need to create lots of vertex
// positions that sit on the surface of an invisible form.
const particleGeometry = new THREE.BufferGeometry();

// Three.js wants raw position data in one long numeric list:
// [x1, y1, z1, x2, y2, z2, x3, y3, z3, ...]
//
// Float32Array is a fast typed array that WebGL can send to the graphics card.
const positions = new Float32Array(particleCount * 3);

// These arrays store personality for each particle.
// phase = where that particle starts in its own wave cycle.
// speed = how quickly that particle moves through its wave cycle.
//
// We keep this data separate from positions because these values are not sent
// directly to Three.js. They are just animation notes for our JavaScript.
const particlePhases = new Float32Array(particleCount);
const particleSpeeds = new Float32Array(particleCount);

// These arrays control the click explosion.
// direction = which way a particle flies.
// distance = how far that individual particle flies.
//
// The direction uses 3 numbers per particle, just like positions:
// [x1, y1, z1, x2, y2, z2, ...]
const explosionDirections = new Float32Array(particleCount * 3);
const explosionDistances = new Float32Array(particleCount);

// The golden angle helps spread points evenly around a sphere.
// This method is often called a Fibonacci sphere.
// It avoids obvious rows or clumps, which makes the particles feel natural.
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

for (let i = 0; i < particleCount; i += 1) {
  // y moves from 1 at the top of the sphere to -1 at the bottom.
  // Dividing by particleCount - 1 includes both poles.
  const y = 1 - (i / (particleCount - 1)) * 2;

  // At each y height, the available horizontal circle gets smaller near the
  // poles and larger near the equator.
  const horizontalRadius = Math.sqrt(1 - y * y);

  // Rotating by the golden angle each step distributes points around the sphere
  // without lining them up in vertical slices.
  const angle = i * goldenAngle;

  // Convert the circular angle into x and z coordinates.
  const x = Math.cos(angle) * horizontalRadius;
  const z = Math.sin(angle) * horizontalRadius;

  // Scale the unit sphere coordinates by our chosen sphere radius.
  const arrayIndex = i * 3;
  positions[arrayIndex] = x * sphereRadius;
  positions[arrayIndex + 1] = y * sphereRadius;
  positions[arrayIndex + 2] = z * sphereRadius;

  // Give each particle a different starting point in its wave.
  // Without this, every particle would move in and out at the same time,
  // which would look like one mechanical pulse.
  particlePhases[i] = Math.random() * Math.PI * 2;

  // Give each particle a slightly different speed.
  // The sphere still feels unified, but the points no longer move in lockstep.
  particleSpeeds[i] = 0.65 + Math.random() * 0.7;

  // Build a mostly-outward explosion direction.
  // x/y/z are already unit sphere coordinates, so they naturally point away
  // from the center. A little randomness makes the burst feel less perfect.
  const randomPushX = (Math.random() - 0.5) * 0.7;
  const randomPushY = (Math.random() - 0.5) * 0.7;
  const randomPushZ = (Math.random() - 0.5) * 0.7;

  const burstX = x + randomPushX;
  const burstY = y + randomPushY;
  const burstZ = z + randomPushZ;
  const burstLength = Math.sqrt(
    burstX * burstX + burstY * burstY + burstZ * burstZ,
  );
  const safeBurstLength = burstLength || 1;

  explosionDirections[arrayIndex] = burstX / safeBurstLength;
  explosionDirections[arrayIndex + 1] = burstY / safeBurstLength;
  explosionDirections[arrayIndex + 2] = burstZ / safeBurstLength;

  // Slightly different travel distances add depth to the burst.
  explosionDistances[i] = explosionDistance * (0.75 + Math.random() * 0.7);
}

// Attach the position list to the geometry.
// "position" is a special attribute name Three.js understands automatically.
// The 3 means each vertex uses 3 numbers: x, y, and z.
particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

// Save a copy of the original sphere positions.
// During animation, we will temporarily move particles away from these points,
// but this copy lets every particle remember where "home" is.
const sphereBasePositions = new Float32Array(positions);

// A morph needs at least two sets of home positions.
// The sphere positions above are shape A.
// These cube positions are shape B.
const cubeBasePositions = createCubePositions(particleCount, cubeHalfSize);

// Build a second position array where the same number of particles sit on the
// six faces of a cube.
function createCubePositions(count, halfSize) {
  const cubePositions = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    // We cycle through six faces:
    // +X, -X, +Y, -Y, +Z, -Z.
    // That keeps the particle count balanced across the cube.
    const face = i % 6;

    // facePointIndex counts how many points have already been placed on this
    // face. We use it to choose a stable position across the face.
    const facePointIndex = Math.floor(i / 6);

    // These two fractional multipliers create a low-clump distribution from
    // -1 to 1. Think of them as a simple way to scatter points across a square
    // without using pure randomness.
    const u = (((facePointIndex * 0.61803398875) % 1) * 2 - 1) * halfSize;
    const v = (((facePointIndex * 0.41421356237) % 1) * 2 - 1) * halfSize;

    let x = 0;
    let y = 0;
    let z = 0;

    if (face === 0) {
      x = halfSize;
      y = u;
      z = v;
    } else if (face === 1) {
      x = -halfSize;
      y = u;
      z = v;
    } else if (face === 2) {
      x = u;
      y = halfSize;
      z = v;
    } else if (face === 3) {
      x = u;
      y = -halfSize;
      z = v;
    } else if (face === 4) {
      x = u;
      y = v;
      z = halfSize;
    } else {
      x = u;
      y = v;
      z = -halfSize;
    }

    const arrayIndex = i * 3;
    cubePositions[arrayIndex] = x;
    cubePositions[arrayIndex + 1] = y;
    cubePositions[arrayIndex + 2] = z;
  }

  return cubePositions;
}

// ---------------------------------------------------------------------------
// 12. PARTICLE TEXTURE: A TINY GLOW DRAWN IN CODE
// ---------------------------------------------------------------------------
// By default, PointsMaterial draws each point as a small square.
// To make each particle feel like a point of light, we create a tiny canvas
// texture with a bright center that fades out toward transparent edges.
function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;

  const context = canvas.getContext("2d");
  const center = canvas.width / 2;

  // A radial gradient is perfect for a glow:
  // fully bright in the middle, then softer, then transparent at the edge.
  const gradient = context.createRadialGradient(
    center,
    center,
    0,
    center,
    center,
    center,
  );

  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.85)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");

  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  // CanvasTexture turns that 2D canvas into something Three.js can use on the
  // graphics card as a material map.
  return new THREE.CanvasTexture(canvas);
}

const glowTexture = createGlowTexture();

// ---------------------------------------------------------------------------
// 13. AMBIENT CURSOR-EXCLUSION SPHERES
// ---------------------------------------------------------------------------
// These are separate from EMPYREAN, JustCos, and the intro.
// They are attached to the camera, so they behave like small glowing objects
// floating around the page rather than belonging to one scene.
const ambientOrbGroup = new THREE.Group();
ambientOrbGroup.position.z = -ambientOrbDistance;
camera.add(ambientOrbGroup);

const ambientOrbs = [];
const ambientOrbGeometry = new THREE.SphereGeometry(ambientOrbRadius, 12, 8);
const ambientOrbMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.92,
});
const ambientOrbGlowMaterial = new THREE.SpriteMaterial({
  map: glowTexture,
  color: 0xffffff,
  transparent: true,
  opacity: 0.42,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

// The cursor position is stored in the same camera-local coordinate system as
// the orbs. That makes the exclusion math direct: compare x/y to x/y.
const ambientCursorPosition = new THREE.Vector2();
let ambientCursorIsActive = false;

for (let i = 0; i < ambientOrbCount; i += 1) {
  const orb = new THREE.Group();
  const sphere = new THREE.Mesh(ambientOrbGeometry, ambientOrbMaterial);
  const glow = new THREE.Sprite(ambientOrbGlowMaterial);

  glow.scale.setScalar(ambientOrbRadius * ambientOrbGlowScale);

  orb.add(sphere);
  orb.add(glow);
  orb.userData.home = new THREE.Vector3();
  orb.userData.phase = Math.random() * Math.PI * 2;
  orb.userData.driftSpeed = 0.55 + Math.random() * 0.9;

  ambientOrbGroup.add(orb);
  ambientOrbs.push(orb);
}

layoutAmbientOrbs();

function layoutAmbientOrbs() {
  const viewSize = getCameraPlaneSize(ambientOrbDistance);

  for (let i = 0; i < ambientOrbs.length; i += 1) {
    const orb = ambientOrbs[i];
    const side = i % 4;
    const marginX = viewSize.width * 0.08;
    const marginY = viewSize.height * 0.12;

    let x = 0;
    let y = 0;

    // Place the orbs mostly around the outer bands of the screen, which keeps
    // them outside the central animation area.
    if (side === 0) {
      x = -viewSize.width / 2 + marginX + Math.random() * viewSize.width * 0.16;
      y = (Math.random() - 0.5) * viewSize.height * 0.8;
    } else if (side === 1) {
      x = viewSize.width / 2 - marginX - Math.random() * viewSize.width * 0.16;
      y = (Math.random() - 0.5) * viewSize.height * 0.8;
    } else if (side === 2) {
      x = (Math.random() - 0.5) * viewSize.width * 0.85;
      y = viewSize.height / 2 - marginY - Math.random() * viewSize.height * 0.18;
    } else {
      x = (Math.random() - 0.5) * viewSize.width * 0.85;
      y =
        -viewSize.height / 2 +
        marginY +
        Math.random() * viewSize.height * 0.18;
    }

    orb.userData.home.set(x, y, 0);
    orb.position.copy(orb.userData.home);
  }
}

function updateAmbientCursorPosition(clientX, clientY) {
  const viewSize = getCameraPlaneSize(ambientOrbDistance);

  ambientCursorPosition.x = (clientX / window.innerWidth - 0.5) * viewSize.width;
  ambientCursorPosition.y =
    -(clientY / window.innerHeight - 0.5) * viewSize.height;
  ambientCursorIsActive = true;
}

function animateAmbientOrbs(elapsedTime, deltaTime) {
  for (const orb of ambientOrbs) {
    const home = orb.userData.home;
    const drift = Math.sin(
      elapsedTime * orb.userData.driftSpeed + orb.userData.phase,
    );
    let targetX = home.x + drift * ambientOrbDriftStrength;
    let targetY =
      home.y + Math.cos(drift + orb.userData.phase) * ambientOrbDriftStrength;

    if (ambientCursorIsActive) {
      const awayX = targetX - ambientCursorPosition.x;
      const awayY = targetY - ambientCursorPosition.y;
      const distance = Math.sqrt(awayX * awayX + awayY * awayY) || 1;

      if (distance < ambientOrbRepelRadius) {
        const exclusionAmount = 1 - distance / ambientOrbRepelRadius;
        const push = exclusionAmount * ambientOrbRepelStrength;

        targetX += (awayX / distance) * push;
        targetY += (awayY / distance) * push;
      }
    }

    // Damp creates a soft return instead of an instant snap.
    orb.position.x = THREE.MathUtils.damp(
      orb.position.x,
      targetX,
      ambientOrbReturnSpeed,
      deltaTime,
    );
    orb.position.y = THREE.MathUtils.damp(
      orb.position.y,
      targetY,
      ambientOrbReturnSpeed,
      deltaTime,
    );
  }
}

function getCameraPlaneSize(distance) {
  const height =
    2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;

  return {
    width: height * camera.aspect,
    height,
  };
}

// ---------------------------------------------------------------------------
// 14. INTRO OPENING SCENE
// ---------------------------------------------------------------------------
// The intro is its own parent group.
// Fading this group down hides the entire opening without touching the main
// particle scene.
const introGroup = new THREE.Group();
scene.add(introGroup);

// This second group holds the "broken pieces."
// It is separate from introGroup so the intro can fade away while the shards
// remain visible for a moment as they fall.
//
// Important: this group is parented to the camera, not the scene.
// That makes its children move with the camera, which creates the illusion that
// the screen plane itself is fracturing.
const introShardGroup = new THREE.Group();
introShardGroup.visible = false;
camera.add(introShardGroup);

const introShards = [];

for (let i = 0; i < introShardCount; i += 1) {
  const shard = createIntroShard(i);
  introShardGroup.add(shard);
  introShards.push(shard);
}

function createIntroShard(index) {
  const column = index % introShardColumns;
  const row = Math.floor(index / introShardColumns);
  const cellWidth = introShardAreaWidth / introShardColumns;
  const cellHeight = introShardAreaHeight / introShardRows;
  const width = cellWidth * (0.82 + Math.random() * 0.46);
  const height = cellHeight * (0.78 + Math.random() * 0.5);

  // Randomly choose a triangle or four-sided shard.
  // Both are flat for now, which makes them easy to replace later with richer
  // fractured geometry.
  const useTriangle = Math.random() > 0.38;
  const geometry = useTriangle
    ? createTriangleShardGeometry(width, height)
    : createQuadShardGeometry(width, height);

  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setHSL(0.53 + Math.random() * 0.12, 1, 0.58),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const shard = new THREE.Mesh(geometry, material);

  // Save each shard's starting position and movement notes in userData.
  // userData is useful for custom per-object animation settings.
  //
  // The x/y positions below are camera-local, which means they cover the
  // viewport like a pane of glass in front of the user.
  const cellCenterX =
    -introShardAreaWidth / 2 + column * cellWidth + cellWidth / 2;
  const cellCenterY =
    introShardAreaHeight / 2 - row * cellHeight - cellHeight / 2;

  shard.userData.startX =
    cellCenterX + (Math.random() - 0.5) * cellWidth * 0.28;
  shard.userData.startY =
    cellCenterY + (Math.random() - 0.5) * cellHeight * 0.28;
  shard.userData.startZ = introShardScreenZ - Math.random() * 0.08;
  shard.userData.driftX = (Math.random() - 0.5) * 1.35;
  shard.userData.fallDistance = 2.8 + Math.random() * 2.3;
  shard.userData.spinX = (Math.random() - 0.5) * 7;
  shard.userData.spinY = (Math.random() - 0.5) * 7;
  shard.userData.spinZ = (Math.random() - 0.5) * 9;

  // A little row-based delay makes the break cascade down the screen.
  shard.userData.delay =
    (row / introShardRows) * 0.12 + Math.random() * 0.12;

  shard.position.set(
    shard.userData.startX,
    shard.userData.startY,
    shard.userData.startZ,
  );

  return shard;
}

function createTriangleShardGeometry(width, height) {
  const geometry = new THREE.BufferGeometry();

  // A triangle needs three vertices.
  // The random tip makes each triangle feel a little less perfect.
  const tipOffset = (Math.random() - 0.5) * width * 0.55;
  const positions = new Float32Array([
    -width * 0.5,
    -height * 0.5,
    0,
    width * 0.5,
    -height * 0.5,
    0,
    tipOffset,
    height * 0.5,
    0,
  ]);

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();

  return geometry;
}

function createQuadShardGeometry(width, height) {
  const geometry = new THREE.BufferGeometry();

  // A quad is built from two triangles: indices 0-1-2 and 2-1-3.
  // The corner offsets make it feel more like broken glass than a perfect card.
  const skewA = (Math.random() - 0.5) * width * 0.35;
  const skewB = (Math.random() - 0.5) * width * 0.35;
  const positions = new Float32Array([
    -width * 0.5 + skewA,
    -height * 0.5,
    0,
    width * 0.5,
    -height * 0.45,
    0,
    -width * 0.45,
    height * 0.5,
    0,
    width * 0.5 + skewB,
    height * 0.45,
    0,
  ]);

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.computeVertexNormals();

  return geometry;
}

// --- Starfield ---
// These stars are points, just like our particle object, but their positions
// are used differently: they drift toward the camera to create forward motion.
const introStarGeometry = new THREE.BufferGeometry();
const introStarPositions = new Float32Array(introStarCount * 3);
const introStarSpeeds = new Float32Array(introStarCount);

for (let i = 0; i < introStarCount; i += 1) {
  resetIntroStar(i, true);
}

introStarGeometry.setAttribute(
  "position",
  new THREE.BufferAttribute(introStarPositions, 3),
);

const introStarMaterial = new THREE.PointsMaterial({
  color: 0xdffcff,
  size: 0.026,
  map: glowTexture,
  transparent: true,
  opacity: 0.82,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const introStars = new THREE.Points(introStarGeometry, introStarMaterial);
introGroup.add(introStars);

function resetIntroStar(index, randomizeDepth) {
  const arrayIndex = index * 3;

  introStarPositions[arrayIndex] =
    (Math.random() - 0.5) * introStarSpread;
  introStarPositions[arrayIndex + 1] =
    (Math.random() - 0.5) * introStarSpread;

  // If randomizeDepth is true, scatter the stars throughout the tunnel.
  // If false, recycle a star back to the far end.
  introStarPositions[arrayIndex + 2] = randomizeDepth
    ? camera.position.z - Math.random() * introStarDepth
    : camera.position.z - introStarDepth;

  introStarSpeeds[index] = introStarSpeed * (0.45 + Math.random() * 1.35);
}

// --- Blue comet particle ---
// A Sprite is a camera-facing plane, which is perfect for a glowing particle:
// it always faces us and can use the same glow texture as the point particles.
const introCometMaterial = new THREE.SpriteMaterial({
  map: glowTexture,
  color: 0x20c8ff,
  transparent: true,
  opacity: 1,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const introComet = new THREE.Sprite(introCometMaterial);
introComet.scale.set(introCometSize, introCometSize, introCometSize);
introGroup.add(introComet);

// --- Comet trail ---
// The trail is a row of glowing points placed behind the comet on its orbit.
// The first point follows closest to the comet; later points lag farther back.
const introTrailGeometry = new THREE.BufferGeometry();
const introTrailPositions = new Float32Array(introTrailPointCount * 3);
const introTrailColors = new Float32Array(introTrailPointCount * 3);

for (let i = 0; i < introTrailPointCount; i += 1) {
  const fade = 1 - i / introTrailPointCount;
  const arrayIndex = i * 3;

  introTrailColors[arrayIndex] = 0.06 * fade;
  introTrailColors[arrayIndex + 1] = 0.62 * fade;
  introTrailColors[arrayIndex + 2] = 1 * fade;
}

introTrailGeometry.setAttribute(
  "position",
  new THREE.BufferAttribute(introTrailPositions, 3),
);
introTrailGeometry.setAttribute(
  "color",
  new THREE.BufferAttribute(introTrailColors, 3),
);

const introTrailMaterial = new THREE.PointsMaterial({
  size: 0.07,
  map: glowTexture,
  vertexColors: true,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const introTrail = new THREE.Points(introTrailGeometry, introTrailMaterial);
introGroup.add(introTrail);

// --- Intro text ---
// This material is used after the font loads.
const introTextMaterial = new THREE.MeshStandardMaterial({
  color: 0xbfefff,
  emissive: 0x0a5f9f,
  emissiveIntensity: 0.9,
  metalness: 0.05,
  roughness: 0.28,
  transparent: true,
  opacity: 1,
  depthWrite: false,
});

let introTextMesh = null;

function createIntroMessage(font) {
  const geometry = new TextGeometry(introMessageText, {
    font,
    size: 0.24,
    depth: 0.045,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 1,
  });

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const textWidth = box.max.x - box.min.x;

  // Center the geometry around its local origin so positioning the mesh is easy.
  geometry.translate(-box.min.x - textWidth / 2, -box.min.y, -box.min.z);

  introTextMesh = new THREE.Mesh(geometry, introTextMaterial);
  introTextMesh.position.set(0, 1.25, 0.15);
  introGroup.add(introTextMesh);
}

function updateIntroScene(elapsedTime, deltaTime) {
  // Stars drift toward the camera. Once a star passes the camera, it is recycled
  // to the far end of the field.
  for (let i = 0; i < introStarCount; i += 1) {
    const arrayIndex = i * 3;

    introStarPositions[arrayIndex + 2] += introStarSpeeds[i] * deltaTime;

    if (introStarPositions[arrayIndex + 2] > camera.position.z - 0.35) {
      resetIntroStar(i, false);
    }
  }

  introStarGeometry.attributes.position.needsUpdate = true;

  // The comet orbits in a slightly squashed circle so it reads well from the
  // current camera angle.
  const cometAngle = elapsedTime * introCometOrbitSpeed;
  introComet.position.set(
    Math.cos(cometAngle) * introCometOrbitRadius,
    Math.sin(cometAngle) * introCometOrbitRadius * 0.62,
    0.35,
  );

  // Place each trail point a little farther behind the comet.
  for (let i = 0; i < introTrailPointCount; i += 1) {
    const arrayIndex = i * 3;
    const delayedAngle = cometAngle - i * 0.105;
    const trailFade = 1 - i / introTrailPointCount;

    introTrailPositions[arrayIndex] =
      Math.cos(delayedAngle) * introCometOrbitRadius;
    introTrailPositions[arrayIndex + 1] =
      Math.sin(delayedAngle) * introCometOrbitRadius * 0.62;
    introTrailPositions[arrayIndex + 2] = 0.35 - (1 - trailFade) * 0.08;
  }

  introTrailGeometry.attributes.position.needsUpdate = true;

  // The intro text gets a very subtle float so it does not feel pasted on.
  if (introTextMesh) {
    introTextMesh.position.y = 1.25 + Math.sin(elapsedTime * 1.4) * 0.035;
  }
}

function updateIntroFracture(fractureProgress) {
  if (fractureProgress <= 0) {
    introShardGroup.visible = false;
    return;
  }

  introShardGroup.visible = fractureProgress < 1;

  for (const shard of introShards) {
    // Each shard starts a little later than the previous one.
    // This turns one flat transition into a cascading break.
    const localProgress = THREE.MathUtils.clamp(
      (fractureProgress - shard.userData.delay) / (1 - shard.userData.delay),
      0,
      1,
    );

    const easedProgress = easeOutCubic(localProgress);

    shard.position.x =
      shard.userData.startX + shard.userData.driftX * easedProgress;
    shard.position.y =
      shard.userData.startY - shard.userData.fallDistance * easedProgress;
    shard.position.z =
      shard.userData.startZ + Math.sin(easedProgress * Math.PI) * 0.35;

    shard.rotation.x = shard.userData.spinX * easedProgress;
    shard.rotation.y = shard.userData.spinY * easedProgress;
    shard.rotation.z = shard.userData.spinZ * easedProgress;

    // The pieces appear quickly, stay visible during the fall, then fade near
    // the end so they do not cover the main scene forever.
    const appear = THREE.MathUtils.smoothstep(localProgress, 0, 0.18);
    const disappear = 1 - THREE.MathUtils.smoothstep(localProgress, 0.62, 1);
    shard.material.opacity = 0.76 * appear * disappear;
  }
}

function setIntroSceneOpacity(opacity) {
  introSceneOpacity = opacity;
  introGroup.visible = opacity > 0.01;

  introStarMaterial.opacity = 0.82 * opacity;
  introCometMaterial.opacity = opacity;
  introTrailMaterial.opacity = 0.9 * opacity;
  introTextMaterial.opacity = opacity;
}

function getIntroFractureProgress(elapsedTime) {
  if (elapsedTime <= introHoldDuration) {
    return 0;
  }

  const fractureTime = elapsedTime - introHoldDuration;

  return THREE.MathUtils.clamp(
    fractureTime / introFractureDuration,
    0,
    1,
  );
}

function getIntroSceneOpacity(fractureProgress) {
  // The original intro dims away early in the fracture. The shards take over
  // the visual handoff from there.
  return 1 - THREE.MathUtils.smoothstep(fractureProgress, 0, 0.42);
}

function getMainSceneRevealOpacity(fractureProgress) {
  // The main scene begins appearing slightly after the break starts, so it feels
  // revealed behind the falling pieces.
  return THREE.MathUtils.smoothstep(fractureProgress, 0.12, 1);
}

// ---------------------------------------------------------------------------
// 14. MATERIAL: HOW EACH POINT LOOKS
// ---------------------------------------------------------------------------
// PointsMaterial tells Three.js to draw each vertex as a small square/circle-like
// screen-facing particle instead of connecting vertices into triangles.
const particleMaterial = new THREE.PointsMaterial({
  color: sphereColorPalette[0],
  size: particleSize,
  map: glowTexture,

  // sizeAttenuation means particles get smaller as they move farther away,
  // which makes the particle shape feel more three-dimensional.
  sizeAttenuation: true,

  // Transparency and additive blending make overlapping particles brighten each
  // other slightly, giving the sphere a soft "points of light" look.
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,

  // Turning off depth writing lets rear particles remain visible through the
  // shape. That helps the object read as a cloud of light instead of a shell
  // with a hard hidden backside.
  depthWrite: false,
});

// ---------------------------------------------------------------------------
// 15. OBJECT: GEOMETRY + MATERIAL
// ---------------------------------------------------------------------------
// This parent group holds the whole EMPYREAN scene.
// Grouping it lets us move/scale the entire scene into a side preview without
// rewriting the particle, floor, title, and hover objects one by one.
const empyreanGroup = new THREE.Group();
scene.add(empyreanGroup);

// This is the particle version of a mesh.
// Mesh = geometry drawn as triangles.
// Points = geometry drawn as dots.
const particleObject = new THREE.Points(particleGeometry, particleMaterial);
empyreanGroup.add(particleObject);

// ---------------------------------------------------------------------------
// 16. WIREFRAME FLOOR
// ---------------------------------------------------------------------------
// A floor is not required for the particle object, but it gives the scene a
// sense of scale and space.
//
// The floor functions below all return a different kind of line-based object.
// Only one is used at a time, controlled by floorType above.
const floor = createWireframeFloor(floorType);
floor.position.y = floorY;
prepareObjectForFade(floor);
empyreanGroup.add(floor);

function createWireframeFloor(type) {
  if (type === "radial") {
    return createRadialFloor();
  }

  if (type === "mesh") {
    return createMeshWireframeFloor();
  }

  // The default is the simple square grid.
  return createGridFloor();
}

function createGridFloor() {
  // GridHelper is the easiest built-in Three.js floor.
  // It creates a flat set of lines in the X/Z plane.
  const grid = new THREE.GridHelper(
    floorSize,
    floorDivisions,
    0x56f7ff,
    0x1d4f5c,
  );

  // GridHelper uses one material with vertex colors.
  // Transparent opacity makes the floor present but not louder than the object.
  grid.material.transparent = true;
  grid.material.opacity = 0.42;
  grid.material.depthWrite = false;

  return grid;
}

function createRadialFloor() {
  // This option builds custom line geometry: rings plus spokes.
  // It is still a floor, but it feels more circular and sci-fi than a grid.
  const positions = [];
  const ringCount = Math.floor(floorDivisions / 2);
  const segmentCount = 96;
  const radius = floorSize / 2;

  for (let ring = 1; ring <= ringCount; ring += 1) {
    const ringRadius = (ring / ringCount) * radius;

    for (let segment = 0; segment < segmentCount; segment += 1) {
      const angleA = (segment / segmentCount) * Math.PI * 2;
      const angleB = ((segment + 1) / segmentCount) * Math.PI * 2;

      positions.push(
        Math.cos(angleA) * ringRadius,
        0,
        Math.sin(angleA) * ringRadius,
        Math.cos(angleB) * ringRadius,
        0,
        Math.sin(angleB) * ringRadius,
      );
    }
  }

  const spokeCount = 16;

  for (let spoke = 0; spoke < spokeCount; spoke += 1) {
    const angle = (spoke / spokeCount) * Math.PI * 2;

    positions.push(
      0,
      0,
      0,
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );

  const material = new THREE.LineBasicMaterial({
    color: 0x7cff4f,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  return new THREE.LineSegments(geometry, material);
}

function createMeshWireframeFloor() {
  // This option creates an actual flat plane, then tells the material to draw
  // only its triangle edges. It is useful when you want the floor to come from
  // a normal geometry instead of a helper or hand-built lines.
  const geometry = new THREE.PlaneGeometry(
    floorSize,
    floorSize,
    floorDivisions,
    floorDivisions,
  );
  geometry.rotateX(-Math.PI / 2);

  const material = new THREE.MeshBasicMaterial({
    color: 0xff4fd8,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  return new THREE.Mesh(geometry, material);
}

function prepareObjectForFade(object) {
  // Save every material's current opacity as its "full strength" opacity, then
  // start it hidden. Later we multiply that saved value by mainSceneOpacity.
  object.traverse((child) => {
    const materials = getMaterials(child);

    for (const material of materials) {
      material.userData.baseOpacity = material.opacity;
      material.transparent = true;
      material.opacity = 0;
    }
  });
}

function setObjectFadeOpacity(object, opacity) {
  object.visible = opacity > 0.01;

  object.traverse((child) => {
    const materials = getMaterials(child);

    for (const material of materials) {
      const baseOpacity = material.userData.baseOpacity ?? 1;
      material.opacity = baseOpacity * opacity;
    }
  });
}

function getMaterials(object) {
  if (!object.material) {
    return [];
  }

  return Array.isArray(object.material) ? object.material : [object.material];
}

// ---------------------------------------------------------------------------
// 17. 3D TITLE TEXT
// ---------------------------------------------------------------------------
// PORTFOLIO is a HUD title.
// HUD means "heads-up display": something attached to the user's view rather
// than placed inside one particular scene.
const portfolioTitleGroup = new THREE.Group();
portfolioTitleGroup.position.z = -portfolioTitleDistance;
camera.add(portfolioTitleGroup);

const portfolioLetterMeshes = [];

const portfolioTitleMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x1a88ff,
  emissiveIntensity: 0.55,
  metalness: 0.12,
  roughness: 0.3,
  transparent: true,
  opacity: 0.95,
});

// This is the parent in the parent/child relationship.
// Moving, rotating, or scaling this group affects the entire word.
const titleGroup = new THREE.Group();
titleGroup.position.set(0, titleBaseY, titleBaseZ);
empyreanGroup.add(titleGroup);

// These are the children.
// Each letter mesh will be pushed into this array after the font loads.
const titleLetterMeshes = [];

const titleMaterial = new THREE.MeshStandardMaterial({
  color: 0xdffcff,
  emissive: 0x154d66,
  emissiveIntensity: 0.65,
  metalness: 0.15,
  roughness: 0.32,
  transparent: true,
  opacity: 0,
});
titleMaterial.userData.baseOpacity = 1;

const fontLoader = new FontLoader();

fontLoader.load(
  titleFontUrl,
  (font) => {
    createPortfolioTitle(font);
    createTitleText(font);
    createJustCosTitle(font);
    createIntroMessage(font);
  },
  undefined,
  (error) => {
    console.warn("The EMPYREAN font could not be loaded.", error);
  },
);

function createPortfolioTitle(font) {
  // This title is built one letter at a time, just like EMPYREAN.
  // The difference is that its parent is attached to the camera, so it stays
  // pinned to the screen while the world scenes change below it.
  portfolioTitleGroup.clear();
  portfolioLetterMeshes.length = 0;

  let cursorX = 0;

  for (let i = 0; i < portfolioTitleText.length; i += 1) {
    const letter = portfolioTitleText[i];
    const geometry = new TextGeometry(letter, {
      font,
      size: portfolioLetterSize,
      depth: portfolioLetterDepth,
      curveSegments: 12,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.003,
      bevelSegments: 1,
    });

    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const letterWidth = box.max.x - box.min.x;

    // Move the letter geometry so the mesh origin is easy to animate.
    geometry.translate(-box.min.x, -box.min.y, -box.min.z);

    const letterMesh = new THREE.Mesh(geometry, portfolioTitleMaterial);
    letterMesh.position.x = cursorX;
    letterMesh.position.y = portfolioDropDistance;

    // Each child stores its own animation timing.
    // Staggering those timings creates the one-after-another drop.
    letterMesh.userData.homeY = 0;
    letterMesh.userData.dropDelay =
      portfolioDropStartDelay + i * portfolioLetterStagger;

    portfolioTitleGroup.add(letterMesh);
    portfolioLetterMeshes.push(letterMesh);

    cursorX += letterWidth + portfolioLetterGap;
  }

  const totalWordWidth = cursorX - portfolioLetterGap;

  // Center the letters around the HUD group's local origin.
  for (const letterMesh of portfolioLetterMeshes) {
    letterMesh.position.x -= totalWordWidth / 2;
  }

  positionPortfolioTitle();
}

function positionPortfolioTitle() {
  // Camera-attached objects use camera-local coordinates.
  // At z = -portfolioTitleDistance, the visible height depends on camera FOV.
  // This calculation finds the top edge of that camera-local view.
  const viewSize = getCameraPlaneSize(portfolioTitleDistance);
  const topY = viewSize.height / 2;

  portfolioTitleGroup.position.set(
    0,
    topY - portfolioTitleTopMargin,
    -portfolioTitleDistance,
  );
}

function animatePortfolioTitle(elapsedTime) {
  for (const letterMesh of portfolioLetterMeshes) {
    const localTime = elapsedTime - letterMesh.userData.dropDelay;

    if (localTime <= 0) {
      // Before this letter's turn, keep it above the visible area.
      letterMesh.position.y = portfolioDropDistance;
      letterMesh.scale.set(1, 1, 1);
      continue;
    }

    const progress = THREE.MathUtils.clamp(
      localTime / portfolioLetterDropDuration,
      0,
      1,
    );

    if (progress >= 1) {
      letterMesh.position.y = letterMesh.userData.homeY;
      letterMesh.scale.set(1, 1, 1);
      continue;
    }

    // The drop is mostly an ease-out: fast at first, then slowing near home.
    const dropEase = easeOutCubic(progress);

    // This damped bounce wiggles around the target less and less over time.
    // It gives the impression that the letter hit an invisible baseline.
    const bounce =
      Math.sin(progress * Math.PI * 4) *
      Math.pow(1 - progress, 2) *
      0.16;

    letterMesh.position.y =
      portfolioDropDistance * (1 - dropEase) + bounce;

    // Deformation lesson:
    // scaling x and y in opposite directions creates squash/stretch.
    // Tall/narrow reads like falling fast; short/wide reads like impact.
    const deform =
      Math.sin(progress * Math.PI * 4) * Math.pow(1 - progress, 1.25);
    const scaleY = THREE.MathUtils.clamp(1 + deform * 0.34, 0.72, 1.34);
    const scaleX = THREE.MathUtils.clamp(1 - deform * 0.18, 0.82, 1.2);

    letterMesh.scale.set(scaleX, scaleY, 1);
  }
}

function createTitleText(font) {
  // If the live server reloads this module, the group starts empty.
  // This cleanup keeps the function safe if we ever call it again later.
  titleGroup.clear();
  titleLetterMeshes.length = 0;

  let cursorX = 0;

  for (let i = 0; i < titleText.length; i += 1) {
    const letter = titleText[i];

    const geometry = new TextGeometry(letter, {
      font,
      size: titleLetterSize,
      depth: titleLetterDepth,
      curveSegments: 12,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.006,
      bevelSegments: 2,
    });

    // Bounding boxes tell us how much space each letter occupies.
    // That lets us place letters one after another instead of guessing widths.
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const letterWidth = box.max.x - box.min.x;

    // Move this letter's geometry so its own local origin starts at its left
    // edge and baseline. Then the mesh position can be simple and readable.
    geometry.translate(-box.min.x, -box.min.y, -box.min.z);

    const letterMesh = new THREE.Mesh(geometry, titleMaterial);

    // This is the child placement inside the parent titleGroup.
    // The group controls the word's overall location; each child controls one
    // letter's local offset.
    letterMesh.position.x = cursorX;
    letterMesh.position.y = 0;

    // Store wave data on the mesh itself.
    // userData is a convenient Three.js place for custom notes.
    letterMesh.userData.homeY = 0;
    letterMesh.userData.wavePhase = i * titleWavePhaseGap;

    titleGroup.add(letterMesh);
    titleLetterMeshes.push(letterMesh);

    cursorX += letterWidth + titleLetterGap;
  }

  // Center the whole word by shifting the parent group left by half the total
  // measured width. Notice this is parent movement, not child movement.
  //
  // cursorX includes one extra gap after the final letter, so we remove it
  // before calculating the center.
  const totalWordWidth = cursorX - titleLetterGap;
  titleGroup.position.x = -totalWordWidth / 2;
}

function animateTitleLetters(elapsedTime) {
  // A tiny parent drift makes the word feel suspended above the scene.
  // Because this happens on the parent, the whole word moves together.
  titleGroup.position.y =
    titleBaseY + Math.sin(elapsedTime * 0.65) * titleWaveStrength * 0.35;

  for (let i = 0; i < titleLetterMeshes.length; i += 1) {
    const letterMesh = titleLetterMeshes[i];
    const wave = Math.sin(
      elapsedTime * titleWaveSpeed + letterMesh.userData.wavePhase,
    );

    // This is child movement.
    // Each letter gets a different phase, so the wave travels across the word.
    letterMesh.position.y = letterMesh.userData.homeY + wave * titleWaveStrength;

    // A small rotation makes the independent motion easier to see.
    letterMesh.rotation.z = wave * 0.045;
  }
}

function setMainSceneOpacity(opacity) {
  mainSceneOpacity = opacity;
}

function updatePostIntroSceneOpacities() {
  // sceneSwitchProgress blends between the two post-intro scene layouts.
  //
  // 0 = EMPYREAN centered, JustCos preview on the right
  // 1 = JustCos centered, EMPYREAN preview on the left
  const empyreanPreviewAmount = sceneSwitchProgress;
  const justCosPreviewAmount = 1 - sceneSwitchProgress;

  empyreanSceneOpacity =
    mainSceneOpacity *
    THREE.MathUtils.lerp(1, sidePreviewOpacity, empyreanPreviewAmount);
  justCosSceneOpacity =
    mainSceneOpacity *
    THREE.MathUtils.lerp(sidePreviewOpacity, 1, sceneSwitchProgress);

  updateSceneLayout(
    empyreanGroup,
    empyreanPreviewAmount,
    -sidePreviewX,
  );
  updateSceneLayout(
    justCosGroup,
    justCosPreviewAmount,
    sidePreviewX,
  );

  empyreanGroup.visible = empyreanSceneOpacity > 0.01;

  // The floor has its own helper because its exact material depends on the
  // selected floorType.
  setObjectFadeOpacity(floor, empyreanSceneOpacity);

  // The title uses one shared material for every letter, so fading the material
  // fades the entire word.
  titleGroup.visible = empyreanSceneOpacity > 0.01;
  titleMaterial.opacity = empyreanSceneOpacity;

  setJustCosSceneOpacity(justCosSceneOpacity);
}

function updateSceneLayout(group, previewAmount, previewX) {
  // previewAmount is the layout dial:
  // 0 = full-size, centered scene
  // 1 = small side preview
  //
  // This is the same pattern we used for shape morphing: pick two states and
  // interpolate between them every frame.
  const scale = THREE.MathUtils.lerp(1, sidePreviewScale, previewAmount);

  group.position.x = THREE.MathUtils.lerp(0, previewX, previewAmount);
  group.position.y = THREE.MathUtils.lerp(0, sidePreviewY, previewAmount);
  group.scale.setScalar(scale);
}

// ---------------------------------------------------------------------------
// 18. JUSTCOS LINE-SPHERE SCENE
// ---------------------------------------------------------------------------
// This group is the parent for the second post-intro scene.
// The whole group fades in/out when sceneSwitchProgress changes.
const justCosGroup = new THREE.Group();
justCosGroup.visible = false;
scene.add(justCosGroup);

// These arrays are the private simulation state for the moving line trails.
// Positions and velocities are regular JavaScript-side animation data.
const justCosMoverPositions = new Float32Array(justCosMoverCount * 3);
const justCosMoverVelocities = new Float32Array(justCosMoverCount * 3);
const justCosMoverPhases = new Float32Array(justCosMoverCount);

// This geometry is what Three.js actually draws.
// Each mover uses two vertices: a bright head and a dim tail.
const justCosLinePositions = new Float32Array(justCosMoverCount * 2 * 3);
const justCosLineColors = new Float32Array(justCosMoverCount * 2 * 3);
const justCosLineGeometry = new THREE.BufferGeometry();

for (let i = 0; i < justCosMoverCount; i += 1) {
  resetJustCosMover(i);

  const headColorIndex = i * 6;
  const tailColorIndex = headColorIndex + 3;

  // Head: bright electric blue.
  justCosLineColors[headColorIndex] = 0.08;
  justCosLineColors[headColorIndex + 1] = 0.75;
  justCosLineColors[headColorIndex + 2] = 1;

  // Tail: darker blue, so each line reads like a short trail.
  justCosLineColors[tailColorIndex] = 0.01;
  justCosLineColors[tailColorIndex + 1] = 0.16;
  justCosLineColors[tailColorIndex + 2] = 0.45;
}

justCosLineGeometry.setAttribute(
  "position",
  new THREE.BufferAttribute(justCosLinePositions, 3),
);
justCosLineGeometry.setAttribute(
  "color",
  new THREE.BufferAttribute(justCosLineColors, 3),
);

const justCosLineMaterial = new THREE.LineBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
justCosLineMaterial.userData.baseOpacity = 0.95;

const justCosLines = new THREE.LineSegments(
  justCosLineGeometry,
  justCosLineMaterial,
);
justCosGroup.add(justCosLines);

// A faint boundary sphere helps your eye read the volume that the lines are
// moving through. The actual movers still travel throughout the inside.
const justCosBoundaryMaterial = new THREE.MeshBasicMaterial({
  color: 0x118cff,
  wireframe: true,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
justCosBoundaryMaterial.userData.baseOpacity = 0.18;

const justCosBoundary = new THREE.Mesh(
  new THREE.SphereGeometry(justCosSphereRadius, 18, 12),
  justCosBoundaryMaterial,
);
justCosGroup.add(justCosBoundary);

// Invisible hit area for the JustCos hover/click interactions.
const justCosHoverArea = new THREE.Mesh(
  new THREE.SphereGeometry(justCosSphereRadius * 1.2, 24, 16),
  new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }),
);
justCosGroup.add(justCosHoverArea);

const justCosTitleGroup = new THREE.Group();
justCosTitleGroup.position.set(0, titleBaseY, titleBaseZ);
justCosGroup.add(justCosTitleGroup);

const justCosTitleLetterMeshes = [];
const justCosTitleMaterial = new THREE.MeshStandardMaterial({
  color: 0xbfefff,
  emissive: 0x075f9f,
  emissiveIntensity: 0.95,
  metalness: 0.12,
  roughness: 0.32,
  transparent: true,
  opacity: 0,
});
justCosTitleMaterial.userData.baseOpacity = 1;

let justCosHoverTarget = 0;
let justCosHoverProgress = 0;

function resetJustCosMover(index) {
  const positionIndex = index * 3;
  const position = getRandomPointInsideSphere(justCosSphereRadius);
  const velocity = getRandomPointInsideSphere(1);
  const velocityLength =
    Math.sqrt(
      velocity.x * velocity.x +
        velocity.y * velocity.y +
        velocity.z * velocity.z,
    ) || 1;

  justCosMoverPositions[positionIndex] = position.x;
  justCosMoverPositions[positionIndex + 1] = position.y;
  justCosMoverPositions[positionIndex + 2] = position.z;

  justCosMoverVelocities[positionIndex] = velocity.x / velocityLength;
  justCosMoverVelocities[positionIndex + 1] = velocity.y / velocityLength;
  justCosMoverVelocities[positionIndex + 2] = velocity.z / velocityLength;

  justCosMoverPhases[index] = Math.random() * Math.PI * 2;
}

function getRandomPointInsideSphere(radius) {
  // Rejection sampling: pick random points in a cube until one lands inside the
  // sphere. It is simple and very readable for tutorial code.
  let x = 0;
  let y = 0;
  let z = 0;
  let lengthSquared = 2;

  while (lengthSquared > 1) {
    x = Math.random() * 2 - 1;
    y = Math.random() * 2 - 1;
    z = Math.random() * 2 - 1;
    lengthSquared = x * x + y * y + z * z;
  }

  return {
    x: x * radius,
    y: y * radius,
    z: z * radius,
  };
}

function createJustCosTitle(font) {
  justCosTitleGroup.clear();
  justCosTitleLetterMeshes.length = 0;

  let cursorX = 0;

  for (let i = 0; i < justCosTitleText.length; i += 1) {
    const letter = justCosTitleText[i];
    const geometry = new TextGeometry(letter, {
      font,
      size: titleLetterSize,
      depth: titleLetterDepth,
      curveSegments: 12,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.006,
      bevelSegments: 2,
    });

    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const letterWidth = box.max.x - box.min.x;
    geometry.translate(-box.min.x, -box.min.y, -box.min.z);

    const letterMesh = new THREE.Mesh(geometry, justCosTitleMaterial);
    letterMesh.position.x = cursorX;
    letterMesh.userData.homeY = 0;
    letterMesh.userData.wavePhase = i * titleWavePhaseGap;

    justCosTitleGroup.add(letterMesh);
    justCosTitleLetterMeshes.push(letterMesh);

    cursorX += letterWidth + titleLetterGap;
  }

  const totalWordWidth = cursorX - titleLetterGap;
  justCosTitleGroup.position.x = -totalWordWidth / 2;
}

function animateJustCosTitle(elapsedTime) {
  justCosTitleGroup.position.y =
    titleBaseY + Math.sin(elapsedTime * 0.78) * titleWaveStrength * 0.35;

  for (let i = 0; i < justCosTitleLetterMeshes.length; i += 1) {
    const letterMesh = justCosTitleLetterMeshes[i];
    const wave = Math.sin(
      elapsedTime * titleWaveSpeed * 1.08 + letterMesh.userData.wavePhase,
    );

    letterMesh.position.y = letterMesh.userData.homeY + wave * titleWaveStrength;
    letterMesh.rotation.z = wave * 0.045;
  }
}

function updateJustCosScene(elapsedTime, deltaTime) {
  justCosHoverProgress = THREE.MathUtils.damp(
    justCosHoverProgress,
    justCosHoverTarget,
    5,
    deltaTime,
  );

  const trailLength =
    justCosTrailLength * (1 + justCosHoverProgress * justCosHoverPulseStrength);
  const speedMultiplier = justCosMotionSpeed * (1 + justCosHoverProgress * 0.65);

  for (let i = 0; i < justCosMoverCount; i += 1) {
    const positionIndex = i * 3;
    const lineIndex = i * 6;

    let x = justCosMoverPositions[positionIndex];
    let y = justCosMoverPositions[positionIndex + 1];
    let z = justCosMoverPositions[positionIndex + 2];
    let vx = justCosMoverVelocities[positionIndex];
    let vy = justCosMoverVelocities[positionIndex + 1];
    let vz = justCosMoverVelocities[positionIndex + 2];

    // Erratic motion lesson:
    // velocity is not fixed. We keep nudging it with sine/cosine "forces," so
    // the line heads look alive without becoming totally random static.
    const phase = justCosMoverPhases[i];
    vx +=
      Math.sin(elapsedTime * 2.7 + phase) *
      justCosErraticStrength *
      deltaTime;
    vy +=
      Math.cos(elapsedTime * 2.1 + phase * 1.3) *
      justCosErraticStrength *
      deltaTime;
    vz +=
      Math.sin(elapsedTime * 2.35 + phase * 0.7) *
      justCosErraticStrength *
      deltaTime;

    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    const maxSpeed = 1.5 + justCosHoverProgress * 0.9;
    const speedClamp = Math.min(speed, maxSpeed) / speed;
    vx *= speedClamp;
    vy *= speedClamp;
    vz *= speedClamp;

    x += vx * deltaTime * speedMultiplier;
    y += vy * deltaTime * speedMultiplier;
    z += vz * deltaTime * speedMultiplier;

    const distance = Math.sqrt(x * x + y * y + z * z) || 1;

    if (distance > justCosSphereRadius) {
      // Bounce off the invisible sphere wall.
      // Reflection is a useful vector idea: subtract twice the velocity's
      // outward component so the mover turns back inward.
      const normalX = x / distance;
      const normalY = y / distance;
      const normalZ = z / distance;
      const dot = vx * normalX + vy * normalY + vz * normalZ;

      vx -= 2 * dot * normalX;
      vy -= 2 * dot * normalY;
      vz -= 2 * dot * normalZ;

      x = normalX * justCosSphereRadius * 0.98;
      y = normalY * justCosSphereRadius * 0.98;
      z = normalZ * justCosSphereRadius * 0.98;
    }

    justCosMoverPositions[positionIndex] = x;
    justCosMoverPositions[positionIndex + 1] = y;
    justCosMoverPositions[positionIndex + 2] = z;
    justCosMoverVelocities[positionIndex] = vx;
    justCosMoverVelocities[positionIndex + 1] = vy;
    justCosMoverVelocities[positionIndex + 2] = vz;

    const velocityLength = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    const tailX = x - (vx / velocityLength) * trailLength;
    const tailY = y - (vy / velocityLength) * trailLength;
    const tailZ = z - (vz / velocityLength) * trailLength;

    justCosLinePositions[lineIndex] = x;
    justCosLinePositions[lineIndex + 1] = y;
    justCosLinePositions[lineIndex + 2] = z;
    justCosLinePositions[lineIndex + 3] = tailX;
    justCosLinePositions[lineIndex + 4] = tailY;
    justCosLinePositions[lineIndex + 5] = tailZ;
  }

  justCosLineGeometry.attributes.position.needsUpdate = true;
  justCosLines.rotation.y += deltaTime * 0.18;
  justCosLines.rotation.x = Math.sin(elapsedTime * 0.35) * 0.08;
  justCosBoundary.rotation.y -= deltaTime * 0.16;
  justCosBoundary.rotation.x = justCosLines.rotation.x;

  animateJustCosTitle(elapsedTime);
}

function setJustCosSceneOpacity(opacity) {
  justCosGroup.visible = opacity > 0.01;
  justCosLineMaterial.opacity = justCosLineMaterial.userData.baseOpacity * opacity;
  justCosBoundaryMaterial.opacity =
    justCosBoundaryMaterial.userData.baseOpacity * opacity;
  justCosTitleMaterial.opacity = opacity;
}

function kickJustCosLines() {
  // Click interaction lesson:
  // instead of changing positions directly, we inject velocity.
  // The simulation then carries that energy forward naturally.
  for (let i = 0; i < justCosMoverCount; i += 1) {
    const positionIndex = i * 3;
    const x = justCosMoverPositions[positionIndex];
    const y = justCosMoverPositions[positionIndex + 1];
    const z = justCosMoverPositions[positionIndex + 2];
    const distance = Math.sqrt(x * x + y * y + z * z) || 1;

    justCosMoverVelocities[positionIndex] +=
      (x / distance) * justCosClickKickStrength;
    justCosMoverVelocities[positionIndex + 1] +=
      (y / distance) * justCosClickKickStrength;
    justCosMoverVelocities[positionIndex + 2] +=
      (z / distance) * justCosClickKickStrength;
  }
}

function isPointerOverJustCosObject(event) {
  return isPointerOverJustCosAt(event.clientX, event.clientY);
}

function isPointerOverJustCosAt(clientX, clientY) {
  setPointerFromScreenPosition(clientX, clientY);

  return raycaster.intersectObject(justCosHoverArea).length > 0;
}

// ---------------------------------------------------------------------------
// 19. HOVER DETECTION
// ---------------------------------------------------------------------------
// We need a way to ask: "Is the mouse currently over the 3D object?"
// The usual Three.js answer is a Raycaster.
//
// A raycaster shoots an invisible line from the camera through the mouse
// position into the 3D scene. If that line hits our hover area, we morph.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

// This invisible sphere is only for mouse detection.
// The visible object is still the particle object above.
//
// We make the hit area a little larger than the visible shape so the hover does
// not flicker while the particles are moving and morphing.
const hoverArea = new THREE.Mesh(
  new THREE.SphereGeometry(sphereRadius * 1.45, 32, 32),
  new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }),
);
empyreanGroup.add(hoverArea);

// morphTarget is where the shape wants to go:
// 0 = sphere
// 1 = cube
//
// morphProgress is where the shape currently is.
// Keeping these separate gives us smooth easing instead of an instant swap.
let morphTarget = 0;
let morphProgress = 0;

// Touch screens do not have hover.
// So we create touch equivalents:
// swipe = scene switching
// tap = click action
// press-and-hold = hover action
const touchGesture = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  currentX: 0,
  currentY: 0,
  startTime: 0,
  holdTriggered: false,
  movedTooFarForTap: false,
};

function updateHoverState(event) {
  updateSceneSwitchTarget(event);

  if (mainSceneOpacity < 0.95) {
    morphTarget = 0;
    justCosHoverTarget = 0;
    document.body.style.cursor = "default";
    return;
  }

  if (sceneSwitchProgress > 0.55) {
    justCosHoverTarget = isPointerOverJustCosObject(event) ? 1 : 0;
  } else {
    justCosHoverTarget = 0;
  }

  if (sceneSwitchProgress > 0.45) {
    morphTarget = 0;
    document.body.style.cursor =
      justCosHoverTarget === 1 ? "crosshair" : "default";
    return;
  }

  // If that ray hits the invisible hover area, ask the particles to become a
  // cube. Otherwise, ask them to return to the sphere.
  const isHovering = isPointerOverObject(event);
  morphTarget = isHovering ? 1 : 0;

  // This is just a small browser-level cue that the object is interactive.
  document.body.style.cursor = morphTarget === 1 ? "pointer" : "default";
}

function beginTouchGesture(event) {
  event.preventDefault();
  updateAmbientCursorPosition(event.clientX, event.clientY);

  touchGesture.active = true;
  touchGesture.pointerId = event.pointerId;
  touchGesture.startX = event.clientX;
  touchGesture.startY = event.clientY;
  touchGesture.currentX = event.clientX;
  touchGesture.currentY = event.clientY;
  updateAmbientCursorPosition(event.clientX, event.clientY);
  touchGesture.startTime = performance.now();
  touchGesture.holdTriggered = false;
  touchGesture.movedTooFarForTap = false;

  // Capturing the pointer means the canvas keeps receiving move/up events even
  // if the user's finger drifts outside the canvas while swiping.
  renderer.domElement.setPointerCapture(event.pointerId);
}

function updateTouchGesture(event) {
  if (!touchGesture.active || event.pointerId !== touchGesture.pointerId) {
    return;
  }

  event.preventDefault();

  touchGesture.currentX = event.clientX;
  touchGesture.currentY = event.clientY;

  const moveX = touchGesture.currentX - touchGesture.startX;
  const moveY = touchGesture.currentY - touchGesture.startY;
  const moveDistance = Math.sqrt(moveX * moveX + moveY * moveY);

  if (moveDistance > touchTapMaxDistance) {
    touchGesture.movedTooFarForTap = true;
    morphTarget = 0;
    justCosHoverTarget = 0;
  }
}

function finishTouchGesture(event) {
  if (!touchGesture.active || event.pointerId !== touchGesture.pointerId) {
    return;
  }

  event.preventDefault();

  const moveX = event.clientX - touchGesture.startX;
  const moveY = event.clientY - touchGesture.startY;
  const absMoveX = Math.abs(moveX);
  const absMoveY = Math.abs(moveY);
  const isHorizontalSwipe =
    absMoveX > touchSwipeMinDistance &&
    absMoveX > absMoveY * touchSwipeDirectionBias;

  if (mainSceneOpacity < 0.95) {
    endTouchGesture();
    return;
  }

  if (isHorizontalSwipe) {
    // Swipe left moves toward the scene preview on the right.
    // Swipe right moves back toward the scene preview on the left.
    sceneSwitchTarget = moveX < 0 ? 1 : 0;
  } else if (!touchGesture.movedTooFarForTap && !touchGesture.holdTriggered) {
    handleTouchTap(event.clientX, event.clientY);
  }

  endTouchGesture();
}

function cancelTouchGesture(event) {
  if (!touchGesture.active || event.pointerId !== touchGesture.pointerId) {
    return;
  }

  endTouchGesture();
}

function endTouchGesture() {
  if (
    touchGesture.pointerId !== null &&
    renderer.domElement.hasPointerCapture(touchGesture.pointerId)
  ) {
    renderer.domElement.releasePointerCapture(touchGesture.pointerId);
  }

  touchGesture.active = false;
  touchGesture.pointerId = null;
  touchGesture.holdTriggered = false;
  touchGesture.movedTooFarForTap = false;
  ambientCursorIsActive = false;
  morphTarget = 0;
  justCosHoverTarget = 0;
}

function updateTouchHold() {
  if (!touchGesture.active || touchGesture.movedTooFarForTap) {
    return;
  }

  const heldLongEnough =
    performance.now() - touchGesture.startTime >= touchHoldDelay;

  if (!heldLongEnough) {
    return;
  }

  touchGesture.holdTriggered = true;

  if (sceneSwitchProgress > 0.55) {
    justCosHoverTarget = isPointerOverJustCosAt(
      touchGesture.currentX,
      touchGesture.currentY,
    )
      ? 1
      : 0;
  } else if (mainSceneOpacity > 0.95) {
    morphTarget = isPointerOverEmpyreanAt(
      touchGesture.currentX,
      touchGesture.currentY,
    )
      ? 1
      : 0;
  }
}

function handleTouchTap(clientX, clientY) {
  // Tapping the side previews is a deliberate mobile target.
  // It mirrors the desktop edge-hover behavior without requiring hover.
  const tapPercentX = clientX / window.innerWidth;

  if (tapPercentX >= 1 - sceneSwitchEdgeSize) {
    sceneSwitchTarget = 1;
    return;
  }

  if (tapPercentX <= sceneSwitchEdgeSize) {
    sceneSwitchTarget = 0;
    return;
  }

  if (sceneSwitchProgress > 0.55 && isPointerOverJustCosAt(clientX, clientY)) {
    kickJustCosLines();
    return;
  }

  if (sceneSwitchProgress < 0.2 && isPointerOverEmpyreanAt(clientX, clientY)) {
    explosionProgress = 0;
    explosionState = "exploding";
  }
}

function handlePointerMove(event) {
  updateAmbientCursorPosition(event.clientX, event.clientY);

  if (event.pointerType === "touch") {
    updateTouchGesture(event);
    return;
  }

  updateHoverState(event);
}

function handlePointerUp(event) {
  if (event.pointerType === "touch") {
    finishTouchGesture(event);
  }
}

function updateSceneSwitchTarget(event) {
  const pointerPercentX = event.clientX / window.innerWidth;

  if (pointerPercentX >= 1 - sceneSwitchEdgeSize) {
    sceneSwitchTarget = 1;
  } else if (pointerPercentX <= sceneSwitchEdgeSize) {
    sceneSwitchTarget = 0;
  }
}

function isPointerOverObject(event) {
  return isPointerOverEmpyreanAt(event.clientX, event.clientY);
}

function isPointerOverEmpyreanAt(clientX, clientY) {
  setPointerFromScreenPosition(clientX, clientY);

  // Return true if that invisible ray hits the invisible hover area.
  return raycaster.intersectObject(hoverArea).length > 0;
}

function setPointerFromScreenPosition(clientX, clientY) {
  // Convert screen pixel coordinates into normalized device coordinates, which
  // run from -1 to 1 across the screen.
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;

  // Aim the raycaster from the camera through that point.
  raycaster.setFromCamera(pointer, camera);
}

window.addEventListener("pointermove", handlePointerMove);
window.addEventListener("pointerup", handlePointerUp);
window.addEventListener("pointercancel", cancelTouchGesture);
window.addEventListener("pointerleave", () => {
  ambientCursorIsActive = false;
  morphTarget = 0;
  justCosHoverTarget = 0;
  document.body.style.cursor = "default";
});

// ---------------------------------------------------------------------------
// 20. CLICK EXPLOSION
// ---------------------------------------------------------------------------
// The explosion is another animation layer.
//
// explosionProgress:
// 0 = calm, no explosion offset
// 1 = fully exploded and mostly faded out
//
// explosionState lets us move forward to 1, then back down to 0.
let explosionProgress = 0;
let explosionState = "idle";

function triggerExplosion(event) {
  if (sceneSwitchProgress > 0.2 || mainSceneOpacity < 0.95) {
    return;
  }

  // Only explode when the user actually clicks the object area.
  // This keeps random page clicks from firing the effect.
  if (!isPointerOverObject(event)) {
    return;
  }

  // Restarting from 0 makes repeated clicks feel crisp and intentional.
  explosionProgress = 0;
  explosionState = "exploding";
}

function handlePointerDown(event) {
  if (event.pointerType === "touch") {
    beginTouchGesture(event);
    return;
  }

  if (sceneSwitchProgress > 0.55 && isPointerOverJustCosObject(event)) {
    kickJustCosLines();
    return;
  }

  triggerExplosion(event);
}

function updateExplosion(deltaTime) {
  if (explosionState === "exploding") {
    // Move from 0 toward 1.
    explosionProgress += deltaTime * explosionSpeed;

    if (explosionProgress >= 1) {
      explosionProgress = 1;
      explosionState = "reassembling";
    }
  } else if (explosionState === "reassembling") {
    // Move from 1 back toward 0.
    explosionProgress -= deltaTime * reassembleSpeed;

    if (explosionProgress <= 0) {
      explosionProgress = 0;
      explosionState = "idle";
    }
  }

  // Fade the whole material as the particles fly outward.
  // At full explosion they are almost invisible, then they brighten again as
  // they reassemble. Multiplying by empyreanSceneOpacity lets the whole scene
  // fade in after the intro and fade out when JustCos becomes active.
  particleObject.visible = empyreanSceneOpacity > 0.01;
  particleMaterial.opacity = THREE.MathUtils.lerp(
    particleBaseOpacity,
    0.04,
    explosionProgress,
  ) * empyreanSceneOpacity;
}

window.addEventListener("pointerdown", handlePointerDown);

// ---------------------------------------------------------------------------
// 21. COLOR MORPH
// ---------------------------------------------------------------------------
// Color can be animated just like position.
//
// Instead of blending between two x/y/z positions, we blend between two RGB
// colors. Three.js stores colors as red/green/blue values from 0 to 1 under the
// hood, so it can smoothly interpolate between them.
function updateParticleColor(elapsedTime, shapeMix) {
  // Each shape samples its own palette using elapsed time.
  // These calculations happen every frame, even when the shape is inactive.
  const sphereCyclePosition = elapsedTime * sphereColorCycleSpeed;
  const cubeCyclePosition = elapsedTime * cubeColorCycleSpeed + 1.35;

  sampleColorPalette(
    sphereColorPalette,
    sphereCyclePosition,
    currentSphereColor,
  );
  sampleColorPalette(cubeColorPalette, cubeCyclePosition, currentCubeColor);

  // shapeMix still decides which shape color is currently visible:
  // 0 = current sphere color
  // 1 = current cube color
  // 0.5 = halfway between both live color cycles
  particleMaterial.color.lerpColors(
    currentSphereColor,
    currentCubeColor,
    shapeMix,
  );
}

function sampleColorPalette(palette, cyclePosition, targetColor) {
  // cyclePosition is a moving number like 0.0, 0.1, 0.2, ...
  // The modulo operation wraps it around the palette length so the cycle loops.
  const wrappedPosition = THREE.MathUtils.euclideanModulo(
    cyclePosition,
    palette.length,
  );

  // Example with a 3-color palette:
  // 0.25 means 25% of the way from color 0 to color 1.
  // 1.50 means 50% of the way from color 1 to color 2.
  // 2.80 means 80% of the way from color 2 back to color 0.
  const startColorIndex = Math.floor(wrappedPosition);
  const endColorIndex = (startColorIndex + 1) % palette.length;
  const localMix = wrappedPosition - startColorIndex;

  // Smoothstep eases the blend so the color does not feel mechanically linear.
  const smoothMix = THREE.MathUtils.smoothstep(localMix, 0, 1);

  // Store the sampled color in targetColor.
  // This avoids creating a new Color object every frame.
  targetColor.lerpColors(
    palette[startColorIndex],
    palette[endColorIndex],
    smoothMix,
  );
}

// ---------------------------------------------------------------------------
// 22. SHAPE BREATHING
// ---------------------------------------------------------------------------
// This function returns a scale number that moves gently above and below 1.
//
// Example:
// 1.00 = normal size
// 1.10 = 10% larger
// 0.90 = 10% smaller
//
// Because it uses a sine wave, the movement eases naturally at the biggest and
// smallest points instead of snapping direction suddenly.
function getBreathScale(elapsedTime, breathSpeed, breathStrength, phaseOffset) {
  const wave = Math.sin(
    elapsedTime * breathSpeed * Math.PI * 2 + phaseOffset,
  );

  return 1 + wave * breathStrength;
}

// ---------------------------------------------------------------------------
// 23. INDIVIDUAL PARTICLE MOVEMENT
// ---------------------------------------------------------------------------
// This is the important new idea:
// rotating particleObject moves the whole object,
// but editing the "position" attribute moves the individual particles.
function animateParticlePositions(elapsedTime, shapeMix, explosionMix) {
  // Grab the position attribute we attached earlier.
  // This contains the live x/y/z numbers Three.js uses for drawing.
  const positionAttribute = particleGeometry.getAttribute("position");
  const currentPositions = positionAttribute.array;

  // shapeMix is the morph dial:
  // 0 means "use the sphere positions"
  // 1 means "use the cube positions"
  // values in between create the in-flight transformation.
  const sphereAmount = 1 - shapeMix;

  // Both shapes breathe all the time.
  // The visible shape uses the current scale directly.
  // The inactive shape still updates in the background, so when you morph to it,
  // you catch it wherever it is in its own breathing cycle.
  const sphereBreathScale = getBreathScale(
    elapsedTime,
    sphereBreathSpeed,
    sphereBreathStrength,
    0,
  );
  const cubeBreathScale = getBreathScale(
    elapsedTime,
    cubeBreathSpeed,
    cubeBreathStrength,
    Math.PI * 0.65,
  );

  // Ease the explosion so it starts fast and finishes softly.
  // Linear motion can feel stiff; easing gives the burst a more natural snap.
  const easedExplosion = easeOutCubic(explosionMix);

  for (let i = 0; i < particleCount; i += 1) {
    const arrayIndex = i * 3;

    // Read this particle's sphere home and cube home.
    const sphereX = sphereBasePositions[arrayIndex] * sphereBreathScale;
    const sphereY = sphereBasePositions[arrayIndex + 1] * sphereBreathScale;
    const sphereZ = sphereBasePositions[arrayIndex + 2] * sphereBreathScale;

    const cubeX = cubeBasePositions[arrayIndex] * cubeBreathScale;
    const cubeY = cubeBasePositions[arrayIndex + 1] * cubeBreathScale;
    const cubeZ = cubeBasePositions[arrayIndex + 2] * cubeBreathScale;

    // Blend between the sphere position and cube position.
    // When shapeMix is 0, this becomes pure sphere.
    // When shapeMix is 1, this becomes pure cube.
    const baseX = sphereX * sphereAmount + cubeX * shapeMix;
    const baseY = sphereY * sphereAmount + cubeY * shapeMix;
    const baseZ = sphereZ * sphereAmount + cubeZ * shapeMix;

    // Build an outward direction from the center through the blended point.
    // This lets the breathing shimmer work on both the sphere and the cube.
    const distanceFromCenter = Math.sqrt(
      baseX * baseX + baseY * baseY + baseZ * baseZ,
    );
    const safeDistance = distanceFromCenter || 1;
    const normalX = baseX / safeDistance;
    const normalY = baseY / safeDistance;
    const normalZ = baseZ / safeDistance;

    // A sine wave smoothly moves from -1 to 1 and back again.
    // elapsedTime keeps the motion continuous.
    // phase prevents all particles from moving together.
    // speed gives each particle a small individual timing difference.
    const wave = Math.sin(
      elapsedTime * particleMotionSpeed * particleSpeeds[i] + particlePhases[i],
    );

    // Convert the wave into a real distance.
    // Positive values move outward; negative values move inward.
    const offset = wave * particleMotionStrength;

    // Read this particle's personal explosion direction and distance.
    const explosionDirectionX = explosionDirections[arrayIndex];
    const explosionDirectionY = explosionDirections[arrayIndex + 1];
    const explosionDirectionZ = explosionDirections[arrayIndex + 2];
    const explosionOffset = explosionDistances[i] * easedExplosion;

    // Write the new animated position back into the live position array.
    // The final position combines three ideas:
    // 1. baseX/baseY/baseZ = sphere-to-cube morph position
    // 2. normal * offset = breathing shimmer
    // 3. explosionDirection * explosionOffset = click burst
    currentPositions[arrayIndex] =
      baseX + normalX * offset + explosionDirectionX * explosionOffset;
    currentPositions[arrayIndex + 1] =
      baseY + normalY * offset + explosionDirectionY * explosionOffset;
    currentPositions[arrayIndex + 2] =
      baseZ + normalZ * offset + explosionDirectionZ * explosionOffset;
  }

  // Tell Three.js the numbers inside the position buffer changed.
  // Without this line, the JavaScript array would update, but the GPU would
  // keep drawing the old positions.
  positionAttribute.needsUpdate = true;
}

function easeOutCubic(value) {
  // Clamp keeps the input inside the expected 0-to-1 range.
  const clampedValue = THREE.MathUtils.clamp(value, 0, 1);

  // This curve moves quickly at first, then slows near the end.
  // It is a nice fit for bursts, throws, and other energetic motion.
  return 1 - Math.pow(1 - clampedValue, 3);
}

// ---------------------------------------------------------------------------
// 24. ANIMATION LOOP
// ---------------------------------------------------------------------------
// requestAnimationFrame asks the browser to run animate() before the next screen
// repaint. Calling it again inside animate creates a smooth loop.
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  // deltaTime is the time since the previous frame.
  // elapsedTime is the total time since the animation started.
  //
  // Using real time keeps motion more consistent across fast and slow screens.
  const deltaTime = clock.getDelta();
  const elapsedTime = clock.elapsedTime;

  // Intro transition:
  // first the intro owns the screen,
  // then it fractures into falling pieces while the main scene appears behind it.
  const fractureProgress = getIntroFractureProgress(elapsedTime);
  const nextIntroOpacity = getIntroSceneOpacity(fractureProgress);
  setIntroSceneOpacity(nextIntroOpacity);
  setMainSceneOpacity(getMainSceneRevealOpacity(fractureProgress));
  updateIntroFracture(fractureProgress);

  // Smoothly crossfade between the two post-intro scenes.
  // The edge pointer events only change sceneSwitchTarget; this line eases the
  // visible scene toward that target.
  sceneSwitchProgress = THREE.MathUtils.damp(
    sceneSwitchProgress,
    sceneSwitchTarget,
    sceneSwitchSpeed,
    deltaTime,
  );
  updatePostIntroSceneOpacities();

  if (introSceneOpacity > 0.01) {
    updateIntroScene(elapsedTime, deltaTime);
  }

  if (justCosSceneOpacity > 0.01) {
    updateJustCosScene(elapsedTime, deltaTime);
  }

  // Touch hold is a hover substitute.
  // It is checked every frame because a user can hold still without producing
  // new pointermove events.
  updateTouchHold();

  // Cursor-exclusion orbs live outside the main scene switch.
  // They always animate around the page and shy away from the latest pointer.
  animateAmbientOrbs(elapsedTime, deltaTime);

  // The portfolio title is camera-attached, so it stays at the top while the
  // scene groups below it switch.
  animatePortfolioTitle(elapsedTime);

  if (mainSceneOpacity < 0.95 || sceneSwitchProgress > 0.45) {
    morphTarget = 0;
  }

  // Smoothly chase the target shape.
  // If the mouse is hovering, morphTarget is 1 and we ease toward the cube.
  // If the mouse leaves, morphTarget is 0 and we ease back to the sphere.
  morphProgress = THREE.MathUtils.damp(
    morphProgress,
    morphTarget,
    morphSpeed,
    deltaTime,
  );

  // Update both shape color cycles, then use morphProgress to decide which
  // live color should be visible right now.
  updateParticleColor(elapsedTime, morphProgress);

  // Advance the click explosion state.
  // This changes explosionProgress and fades the material.
  updateExplosion(deltaTime);

  // Move the particles themselves before we rotate the whole object.
  animateParticlePositions(elapsedTime, morphProgress, explosionProgress);

  // Animate the title after the font has loaded.
  // If the font is still loading, titleLetterMeshes is empty and the loop does
  // nothing, which is exactly what we want.
  animateTitleLetters(elapsedTime);

  // Rotate on two axes so the particle object has a slow orbital shimmer.
  // Small numbers are important here; tiny changes every frame become motion.
  particleObject.rotation.y += 0.004;
  particleObject.rotation.x += 0.0015;

  // Draw the current scene from the camera's point of view.
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// 25. RESIZE HANDLING
// ---------------------------------------------------------------------------
// When the browser size changes, both the camera and renderer need updating:
// camera.aspect keeps the perspective from stretching,
// renderer.setSize keeps the canvas matched to the window.
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  positionPortfolioTitle();
  layoutAmbientOrbs();

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// Start the loop.
animate();
