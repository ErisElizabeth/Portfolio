# Three.js Portfolio Notes

This is a working tutorial project, not just a finished scene. The goal is to
make the code readable enough that you can learn by changing one knob at a time.

Current experience:

- Intro starfield with a blue orbiting comet and trail.
- "genius takes time..." intro text.
- Screen-space fracture reveal.
- Persistent `PORTFOLIO` HUD title.
- EMPYREAN particle sphere/cube scene.
- JustCos erratic line-sphere scene.
- Side previews for scene switching.
- Mouse, touch, swipe, tap, press-and-hold interactions.
- Ambient glowing white spheres that shy away from the cursor.

## Project Files

| File | Job |
| --- | --- |
| `index.html` | Loads Three.js and `main.js`. Also defines the import map for Three addons. |
| `main.js` | The whole 3D experience. Scene setup, geometry, animation, input, and effects. |
| `styles.css` | Basic full-screen canvas styling. |
| `README.md` | This shop manual. |

## The Big Three.js Pattern

Most Three.js objects follow this shape:

```js
const geometry = new THREE.SphereGeometry(...);
const material = new THREE.MeshBasicMaterial(...);
const object = new THREE.Mesh(geometry, material);
scene.add(object);
```

Think of it like a machine setup:

| Part | Shop analogy | Three.js meaning |
| --- | --- | --- |
| Geometry | Raw stock / toolpath | The shape or vertex data. |
| Material | Finish / coating | How the surface or points look. |
| Object | Assembled part | Geometry plus material with position, rotation, scale. |
| Scene | Work envelope | The world that contains objects. |
| Camera | Inspector viewpoint | What part of the world the user sees. |
| Renderer | CNC controller / output | Turns scene plus camera into pixels. |

## Scene Graph Lingo

Three.js uses a parent-child tree called a scene graph.

Important rules:

- Moving a parent moves all children.
- Rotating a parent rotates all children.
- Scaling a parent scales all children.
- A child can still have its own local position, rotation, and scale.

Examples in this project:

| Parent | Children | Why |
| --- | --- | --- |
| `empyreanGroup` | EMPYREAN particles, floor, title, hover area | Lets the whole scene shrink into a side preview. |
| `justCosGroup` | JustCos line sphere, boundary, title, hover area | Lets the whole scene fade and move together. |
| `titleGroup` | Individual EMPYREAN letters | The word moves as one, letters wave individually. |
| `portfolioTitleGroup` | Individual PORTFOLIO letters | Camera-attached HUD that stays at the top. |
| `introShardGroup` | Fracture pieces | Camera-attached shards make the screen appear to break. |

Tribal knowledge:

If an object should live in the 3D world, add it to `scene` or a world group.
If an object should feel pinned to the user's screen, add it to `camera`.

## Coordinate System

Three.js uses x, y, z:

| Axis | Direction |
| --- | --- |
| `x` | Left and right |
| `y` | Up and down |
| `z` | Forward and backward |

In this project:

- The camera is around `z = 5.4`.
- Most main scene objects live near the origin: `(0, 0, 0)`.
- The floor is below the object with `floorY = -2.05`.
- Camera-attached HUD objects use negative z values because they sit in front of the camera.

## Object Types Used Here

| Type | Used for | Notes |
| --- | --- | --- |
| `THREE.Mesh` | 3D text, floor mesh, invisible hit areas, small ambient spheres | Solid geometry with a material. |
| `THREE.Points` | Particle sphere, starfield, comet trail points | Draws each vertex as a dot. |
| `THREE.LineSegments` | JustCos moving line trails, radial floor | Every pair of vertices makes one line. |
| `THREE.Sprite` | Intro comet glow, ambient orb glow | Always faces the camera. Good for glow billboards. |
| `THREE.Group` | Scene layers and parent objects | No geometry. Just organizes children. |

## Materials Used Here

| Material | What it does | Where it appears |
| --- | --- | --- |
| `MeshBasicMaterial` | Draws color without needing lights | Floor mesh, hit areas, ambient spheres. |
| `MeshStandardMaterial` | Reacts to lights, looks more 3D | 3D text. |
| `PointsMaterial` | Draws vertices as particles | Particle sphere, stars, trails. |
| `LineBasicMaterial` | Draws simple lines | JustCos line sphere. |
| `SpriteMaterial` | Draws camera-facing image planes | Comet glow and orb glow. |

Common material parameters:

| Parameter | Meaning |
| --- | --- |
| `color` | Base color. Usually hex, like `0xffffff`. |
| `transparent` | Allows opacity below 1. |
| `opacity` | Visibility from `0` invisible to `1` full. |
| `blending` | How colors combine. `AdditiveBlending` makes glows add light. |
| `depthWrite` | Whether the material writes to the depth buffer. Often `false` for glows. |
| `wireframe` | Draws triangle edges instead of filled faces. |
| `emissive` | Self-lit color for Standard materials. |
| `roughness` | How matte or shiny a Standard material feels. |
| `metalness` | How metallic a Standard material feels. |

Tribal knowledge:

If a glow looks like it is cutting holes in other transparent things, try
`depthWrite: false`.

## Geometry Terms

| Term | Meaning |
| --- | --- |
| Vertex | A point in 3D space. |
| Position attribute | The big list of vertex x/y/z numbers. |
| BufferGeometry | Fast geometry format built from typed arrays. |
| Float32Array | Numeric array WebGL can send efficiently to the GPU. |
| Normal | Direction pointing outward from a surface or center. |
| Bounding box | Measured min/max extents of geometry. Used for centering text. |
| Index | Optional list telling geometry how vertices connect into triangles. |

Particle sphere idea:

```js
const positions = new Float32Array(particleCount * 3);
geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
```

Why `* 3`?

Each point needs three numbers: `x`, `y`, and `z`.

Why the final `3`?

It tells Three.js, "read this array three numbers at a time."

## Animation Terms

| Term | Meaning |
| --- | --- |
| `requestAnimationFrame` | Browser-friendly render loop. |
| `deltaTime` | Seconds since last frame. Good for frame-rate independent motion. |
| `elapsedTime` | Total time since animation started. Good for waves and cycles. |
| `lerp` | Linear interpolation. Blend from A to B. |
| `damp` | Smoothly chase a target over time. Great for UI feel. |
| `smoothstep` | Eased 0-to-1 transition. Soft start and stop. |
| `phase` | Offset in a repeating wave so things do not all move together. |
| `stagger` | Delay between similar animations, like letters dropping one after another. |

The recurring pattern:

```js
value = THREE.MathUtils.damp(value, target, speed, deltaTime);
```

Use this when you want something to feel smooth instead of snapping.

## Interaction Terms

| Term | Meaning |
| --- | --- |
| Pointer event | One event system for mouse, pen, and touch. |
| `pointerType` | Tells whether input is `mouse`, `touch`, or `pen`. |
| Raycaster | Invisible line from camera through pointer into the 3D world. |
| Hit area | Usually invisible mesh used only for interaction. |
| Hover substitute | On touch, press-and-hold replaces hover. |
| Swipe threshold | Minimum distance before a touch counts as a swipe. |
| Pointer capture | Keeps receiving touch events even if the finger drifts. |

Tribal knowledge:

Do not make users rely on hover for mobile. Phones do not have a resting cursor.
Use tap, swipe, long press, or visible touch targets.

## Current Scene Layers

### Intro Layer

Objects:

- `introGroup`
- `introStars`
- `introComet`
- `introTrail`
- `introTextMesh`

Effect:

- Starfield moves toward the camera.
- Blue comet orbits.
- Trail follows behind.
- Text reads `genius takes time...`.
- After the hold time, the intro fractures away.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `introHoldDuration` | Seconds before fracture starts. |
| `introFractureDuration` | Length of fracture transition. |
| `introStarCount` | Number of star particles. |
| `introStarSpread` | Width/height of starfield. |
| `introStarDepth` | Depth of star tunnel. |
| `introCometOrbitRadius` | Size of comet orbit. |
| `introCometOrbitSpeed` | Comet orbit speed. |
| `introTrailPointCount` | Number of points in comet tail. |

### Screen Fracture

Objects:

- `introShardGroup`
- individual shard meshes

Key concept:

The shard group is attached to the camera, not the world.

That makes the pieces feel like the user's screen cracked, because they stay in
screen space.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `introShardColumns` | Number of screen shard columns. |
| `introShardRows` | Number of screen shard rows. |
| `introShardAreaWidth` | Width of screen shard field. |
| `introShardAreaHeight` | Height of screen shard field. |
| `introShardScreenZ` | Camera-local distance in front of camera. |

### PORTFOLIO HUD Title

Objects:

- `portfolioTitleGroup`
- individual letter meshes

Key concept:

This title is camera-attached, so it stays at the top while scenes switch below.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `portfolioTitleText` | The text. |
| `portfolioTitleDistance` | Camera-local distance in front of camera. |
| `portfolioTitleTopMargin` | Space from top edge. |
| `portfolioLetterSize` | Letter size. |
| `portfolioLetterDepth` | 3D extrusion depth. |
| `portfolioLetterStagger` | Delay between letters. |
| `portfolioLetterDropDuration` | Drop/bounce duration per letter. |
| `portfolioDropDistance` | How far above final position letters start. |

Animation lesson:

- Parent stays pinned to the camera.
- Each letter is a child.
- Each child has its own delay.
- Squash/stretch is just scale:
  - `scaleY` taller or shorter.
  - `scaleX` wider or narrower.

### EMPYREAN Scene

Objects:

- `empyreanGroup`
- `particleObject`
- `floor`
- `titleGroup`
- `hoverArea`

Main effects:

- Particle sphere made from points.
- Hover morphs sphere into cube.
- Colors cycle over time.
- Sphere and cube breathe at different rates.
- Click explosion pushes particles outward and fades them.
- Scene becomes a left preview when JustCos is active.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `particleCount` | Number of particles. |
| `sphereRadius` | Sphere size. |
| `cubeHalfSize` | Half-width of cube target. |
| `particleSize` | Dot size. |
| `morphSpeed` | Hover morph speed. |
| `particleMotionStrength` | Individual particle shimmer amount. |
| `particleMotionSpeed` | Individual shimmer speed. |
| `sphereBreathStrength` | Whole sphere breathing amount. |
| `cubeBreathStrength` | Whole cube breathing amount. |
| `sphereBreathSpeed` | Sphere breathing speed. |
| `cubeBreathSpeed` | Cube breathing speed. |
| `explosionDistance` | How far particles burst outward. |
| `explosionSpeed` | How fast explosion reaches full burst. |
| `reassembleSpeed` | How fast particles return. |

### Wireframe Floor

Floor options:

```js
const floorType = "grid";
```

Available values:

| Value | Look |
| --- | --- |
| `"grid"` | Square perspective grid. |
| `"radial"` | Rings and spokes. |
| `"mesh"` | Plane geometry drawn as wireframe triangles. |

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `floorY` | Vertical placement. |
| `floorSize` | Width/depth. |
| `floorDivisions` | Grid density. |

### JustCos Scene

Objects:

- `justCosGroup`
- `justCosLines`
- `justCosBoundary`
- `justCosTitleGroup`
- `justCosHoverArea`

Main effects:

- Moving blue line segments inside a sphere volume.
- Points move through the whole sphere, not just the surface.
- Lines bounce when they reach the invisible spherical boundary.
- Hover/hold makes trails more energetic.
- Click/tap injects velocity into the movers.
- Scene becomes a right preview when EMPYREAN is active.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `justCosMoverCount` | Number of moving line heads. |
| `justCosSphereRadius` | Invisible movement boundary. |
| `justCosTrailLength` | Length of each short trail. |
| `justCosMotionSpeed` | Base motion speed. |
| `justCosErraticStrength` | How strongly paths wobble. |
| `justCosHoverPulseStrength` | Extra energy on hover/hold. |
| `justCosClickKickStrength` | Velocity added on click/tap. |

Tribal knowledge:

If motion looks dead, animate velocity, not just position. A little velocity
change each frame feels alive because the movement has memory.

### Side Scene Previews

Key concept:

Scenes do not disappear completely. The inactive scene becomes a smaller preview
on the side where the user can go.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `sceneSwitchEdgeSize` | Edge zone size for desktop pointer switching. |
| `sceneSwitchSpeed` | Crossfade/layout speed. |
| `sidePreviewScale` | Size of inactive preview. |
| `sidePreviewOpacity` | Opacity of inactive preview. |
| `sidePreviewX` | How far to the side the preview sits. |
| `sidePreviewY` | Vertical offset of preview. |

### Mobile / Touch

Gestures:

| Gesture | Action |
| --- | --- |
| Swipe left | Switch to JustCos. |
| Swipe right | Switch to EMPYREAN. |
| Tap active object | Run that scene's click action. |
| Press and hold | Touch version of hover. |
| Tap side edge | Switch scenes. |

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `touchSwipeMinDistance` | Minimum swipe distance in pixels. |
| `touchSwipeDirectionBias` | How horizontal a swipe must be. |
| `touchTapMaxDistance` | Max movement before tap is canceled. |
| `touchHoldDelay` | Milliseconds before hold counts as hover. |

Tribal knowledge:

Touch code is about deciding intent:

- small movement means tap
- big horizontal movement means swipe
- long still press means hold

### Ambient Cursor-Exclusion Orbs

Objects:

- `ambientOrbGroup`
- small white sphere meshes
- glow sprites

Key concept:

Each orb has a home position. The cursor creates an exclusion radius. When an
orb gets too close to the cursor, it is pushed away. When the cursor leaves, it
eases home.

Important parameters:

| Parameter | Meaning |
| --- | --- |
| `ambientOrbCount` | Number of small orbs. |
| `ambientOrbDistance` | Camera-local distance. |
| `ambientOrbRadius` | Physical sphere size. |
| `ambientOrbGlowScale` | Sprite glow size multiplier. |
| `ambientOrbReturnSpeed` | How fast orbs go home. |
| `ambientOrbRepelRadius` | Size of cursor no-go zone. |
| `ambientOrbRepelStrength` | How hard cursor pushes. |
| `ambientOrbDriftStrength` | Idle floating amount. |

Exclusion formula in plain English:

1. Find distance from orb target to cursor.
2. If distance is less than repel radius, calculate how deep inside the zone it is.
3. Push the orb away from the cursor.
4. Smoothly damp the orb toward that pushed target.

## Three.js Cheat Sheet

### Creating Things

```js
new THREE.Scene()
new THREE.PerspectiveCamera(fov, aspect, near, far)
new THREE.WebGLRenderer({ antialias: true })
new THREE.Group()
new THREE.Mesh(geometry, material)
new THREE.Points(geometry, material)
new THREE.LineSegments(geometry, material)
new THREE.Sprite(material)
```

### Common Geometry

```js
new THREE.SphereGeometry(radius, widthSegments, heightSegments)
new THREE.BoxGeometry(width, height, depth)
new THREE.PlaneGeometry(width, height, widthSegments, heightSegments)
new THREE.TorusGeometry(radius, tubeRadius, radialSegments, tubularSegments)
new THREE.BufferGeometry()
new TextGeometry(text, options)
```

### Common Materials

```js
new THREE.MeshBasicMaterial({ color })
new THREE.MeshStandardMaterial({ color, roughness, metalness })
new THREE.PointsMaterial({ color, size })
new THREE.LineBasicMaterial({ color })
new THREE.SpriteMaterial({ map, color })
```

### Transforms

```js
object.position.set(x, y, z)
object.rotation.x += speed
object.scale.set(x, y, z)
object.scale.setScalar(size)
group.add(child)
scene.add(object)
camera.add(hudObject)
```

### Math Helpers

```js
THREE.MathUtils.lerp(a, b, t)
THREE.MathUtils.damp(current, target, speed, deltaTime)
THREE.MathUtils.clamp(value, min, max)
THREE.MathUtils.smoothstep(value, min, max)
THREE.MathUtils.degToRad(degrees)
THREE.MathUtils.euclideanModulo(value, length)
```

### Colors

```js
new THREE.Color(0xffffff)
new THREE.Color().setHSL(hue, saturation, lightness)
material.color.lerpColors(colorA, colorB, mix)
```

Hex color notes:

| Hex | Color |
| --- | --- |
| `0xffffff` | white |
| `0x000000` | black |
| `0x00e5ff` | cyan |
| `0xff4fd8` | pink |
| `0x7cff4f` | green |
| `0x9b5cff` | violet |

## Common Parameters Explained

| Parameter type | Usual range | Meaning |
| --- | --- | --- |
| Opacity | `0` to `1` | Invisible to full visibility. |
| Mix/progress | `0` to `1` | Blend between two states. |
| Speed | Any positive number | How fast something changes. |
| Strength | Usually small | How much an effect pushes or moves. |
| Radius | Positive number | Distance from center. |
| Size | Positive number | Visual scale of object or particle. |
| Phase | `0` to `Math.PI * 2` | Offset in a repeating wave. |
| Stagger | Seconds | Delay between repeated animations. |

## Patterns Worth Remembering

### 1. Home plus offset

Used for particles, breathing, orbs, and letters.

```js
finalPosition = homePosition + animatedOffset;
```

This keeps animation controllable because every moving thing knows where it
belongs.

### 2. Target plus damp

Used for scene switching, hover progress, and orb return.

```js
value = THREE.MathUtils.damp(value, target, speed, deltaTime);
```

This is the "make it feel nice" tool.

### 3. Progress value drives many things

One number can control:

- position
- scale
- opacity
- color
- interaction state

Example:

```js
sceneSwitchProgress = 0; // EMPYREAN
sceneSwitchProgress = 1; // JustCos
```

Everything else reads that value.

### 4. Invisible hit areas are normal

You do not need to click the exact visible pixels. Use a simple invisible mesh
for interaction, like a sphere around the object.

### 5. Camera-attached objects are HUD objects

If it should stay on screen, attach it to the camera:

```js
camera.add(portfolioTitleGroup);
```

If it should live in the world, attach it to the scene or a scene group:

```js
scene.add(empyreanGroup);
```

## Gotchas

### Nothing appears

Check:

- Is the object added to the scene or camera?
- Is the camera looking at it?
- Is the object behind the camera?
- Is opacity accidentally `0`?
- Did the font or external asset fail to load?

### Transparent things look weird

Try:

```js
transparent: true
depthWrite: false
```

Also remember: transparent rendering order can be tricky.

### Particles update in code but not on screen

After changing a BufferGeometry attribute:

```js
geometry.attributes.position.needsUpdate = true;
```

or:

```js
positionAttribute.needsUpdate = true;
```

### Touch gestures scroll the page

For a full-screen canvas:

```js
renderer.domElement.style.touchAction = "none";
```

### Scene feels jumpy

Use `deltaTime`, not hardcoded per-frame movement, when possible.

Good:

```js
position += speed * deltaTime;
```

Risky:

```js
position += 0.01;
```

Hardcoded per-frame values change speed depending on frame rate.

## Good Experiments

Try one at a time:

1. Increase `ambientOrbRepelRadius`.
2. Change `floorType` to `"radial"`.
3. Lower `sidePreviewScale`.
4. Increase `portfolioLetterStagger`.
5. Raise `justCosErraticStrength`.
6. Lower `particleCount`.
7. Increase `explosionDistance`.
8. Change the color palettes.
9. Make `introShardRows` larger.
10. Change `touchHoldDelay`.

Rule of thumb:

Change one number, refresh, observe. That is how you build a feel for the machine.
