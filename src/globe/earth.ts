import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector3,
  type Texture,
} from 'three'

/**
 * The Earth's look, built for realism:
 * - Blue Marble daylight imagery, NASA city lights on the night side, a soft terminator
 * - relief shading from a height map, sun glint on oceans only (water mask), a blue rim of atmosphere
 * - a separate cloud layer that is lit by the same sun and drifts slowly
 * - a 3D star field
 * Textures live in public/globe (made by scripts/make-globe-textures.mjs).
 */

const base = import.meta.env.BASE_URL
const loader = new TextureLoader()
export const loadTexture = (file: string) =>
  new Promise<Texture>((resolve, reject) =>
    loader.load(`${base}globe/${file}`, (t) => {
      t.anisotropy = 8
      resolve(t)
    }, undefined, reject),
  )

const EARTH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const EARTH_FRAGMENT = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D heightMap;
  uniform sampler2D waterMap;
  uniform vec3 sunDir;      // world space, normalised
  uniform vec2 texel;       // one height-map texel in uv
  uniform float relief;     // strength of the terrain shading
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 n = normalize(vNormalW);
    // Relief: tilt the normal along the height map's slope (east and north on the sphere)
    vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5));
    vec3 north = cross(n, east);
    float hx = texture2D(heightMap, vUv + vec2(texel.x, 0.0)).r - texture2D(heightMap, vUv - vec2(texel.x, 0.0)).r;
    float hy = texture2D(heightMap, vUv + vec2(0.0, texel.y)).r - texture2D(heightMap, vUv - vec2(0.0, texel.y)).r;
    vec3 nr = normalize(n - relief * (hx * east + hy * north));

    vec3 day = texture2D(dayMap, vUv).rgb;
    vec3 night = texture2D(nightMap, vUv).rgb;
    float water = texture2D(waterMap, vUv).r;

    float sunAmount = dot(n, sunDir);
    float dayMix = smoothstep(-0.08, 0.22, sunAmount);
    float diffuse = max(dot(nr, sunDir), 0.0);

    vec3 viewDir = normalize(cameraPosition - vPosW);
    vec3 halfDir = normalize(sunDir + viewDir);
    float glint = pow(max(dot(n, halfDir), 0.0), 120.0) * water * 0.45;
    float sheen = pow(max(dot(n, halfDir), 0.0), 10.0) * water * 0.07;

    vec3 lit = day * (0.42 + 0.78 * diffuse) + vec3(1.0, 0.96, 0.88) * (glint + sheen) * dayMix;
    // A touch more contrast and saturation, like a clear-day satellite view
    lit = mix(vec3(dot(lit, vec3(0.299, 0.587, 0.114))), lit, 1.12);
    vec3 dark = day * 0.035 + night * vec3(1.05, 0.85, 0.6) * 1.35;
    vec3 color = mix(dark, lit, dayMix);

    // Thin blue haze towards the edge of the disc, where we look through more air
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6);
    color += vec3(0.32, 0.58, 1.0) * rim * (0.12 + 0.5 * dayMix);
    // A warm band along the terminator (dawn and dusk)
    color += vec3(1.0, 0.45, 0.15) * smoothstep(0.18, 0.0, abs(sunAmount - 0.02)) * 0.06;

    gl_FragColor = vec4(color, 1.0);
  }
`

export interface EarthTextures {
  day: Texture
  night: Texture
  height: Texture
  water: Texture
}

export function createEarthMaterial(t: EarthTextures) {
  // Textures are sampled as stored (sRGB) and written out as-is, so the photo keeps its true colours
  return new ShaderMaterial({
    uniforms: {
      dayMap: { value: t.day },
      nightMap: { value: t.night },
      heightMap: { value: t.height },
      waterMap: { value: t.water },
      sunDir: { value: new Vector3(1, 0.3, 1).normalize() },
      texel: { value: [1 / 2048, 1 / 1024] },
      relief: { value: 2.2 },
    },
    vertexShader: EARTH_VERTEX,
    fragmentShader: EARTH_FRAGMENT,
  })
}

const CLOUD_FRAGMENT = /* glsl */ `
  uniform sampler2D cloudMap;
  uniform vec3 sunDir;
  uniform float opacity;
  varying vec2 vUv;
  varying vec3 vNormalW;
  void main() {
    vec4 c = texture2D(cloudMap, vUv);
    float a = c.a * opacity; // the cloud texture keeps its clouds in the alpha channel
    float light = smoothstep(-0.1, 0.25, dot(normalize(vNormalW), sunDir));
    gl_FragColor = vec4(vec3(1.0) * (0.08 + 0.92 * light), a * (0.25 + 0.75 * light));
  }
`

/** A slightly larger, transparent sphere of clouds that the caller rotates slowly */
export function createClouds(texture: Texture, radius: number) {
  const material = new ShaderMaterial({
    uniforms: { cloudMap: { value: texture }, sunDir: { value: new Vector3(1, 0.3, 1).normalize() }, opacity: { value: 0.85 } },
    vertexShader: EARTH_VERTEX,
    fragmentShader: CLOUD_FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(new SphereGeometry(radius * 1.012, 96, 64), material)
  // three-globe turns its sphere so longitude 0 faces the right way; clouds use the same orientation
  mesh.rotation.y = -Math.PI / 2
  return mesh
}

/** Stars: a few thousand points on a far sphere, a little brighter and bluer at random */
export function createStars(count = 4000, radius = 4000) {
  const positions: number[] = []
  const colors: number[] = []
  const tint = new Color()
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1
    const theta = Math.random() * Math.PI * 2
    const r = Math.sqrt(1 - u * u)
    positions.push(radius * r * Math.cos(theta), radius * u, radius * r * Math.sin(theta))
    const b = 0.45 + Math.random() ** 3 * 0.55
    tint.setRGB(b * (0.85 + Math.random() * 0.15), b * 0.92, b)
    colors.push(tint.r, tint.g, tint.b)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const material = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 1.2 + 1.6 * color.b;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vColor, smoothstep(0.5, 0.1, d));
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  return new Points(geometry, material)
}

/** Where the sun is overhead right now (latitude, longitude), close enough for shading */
export function subsolarPoint(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const dayOfYear = (date.getTime() - start) / 864e5
  const declination = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10))
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60
  const lng = ((12 - utcHours) * 15 + 540) % 360 - 180
  return { lat: declination, lng }
}
