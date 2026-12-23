import * as THREE from 'three';
import { lerp, smooth } from './math';

// The art was mixed by eye in plain sRGB. Working in sRGB from end to end keeps those exact colors.
THREE.ColorManagement.enabled = false;

/** Shared by every material. The ride updates them once per frame. */
export const uTime = { value: 0 };
export const uPixel = { value: 0.0018 };

/** Shadow, half light and full light, with a cool tint in the darker steps. */
const ramp = (() => {
  const n = 64;
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const v = lerp(lerp(0.6, 0.7, smooth(0.28, 0.36, x)), 1, smooth(0.53, 0.6, x));
    data.set([v * 255 * 0.98, v * 255 * 0.985, Math.min(255, v * 255 * 1.02 + (1 - v) * 34), 255], i * 4);
  }
  const t = new THREE.DataTexture(data, n, 1);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

function swap(source: string, find: string | RegExp, put: string) {
  const out = source.replace(find, () => put);
  if (out === source)
    throw new Error(`Three.js changed its shaders. Could not find ${String(find).slice(0, 60)}`);
  return out;
}

// Three.js reads only the red channel of a toon ramp, which would drop the tint in the shadows.
const tintedRamp = swap(
  THREE.ShaderChunk.gradientmap_pars_fragment,
  'return vec3( textureLod( gradientMap, coord, 0.0 ).r );',
  'return textureLod( gradientMap, coord, 0.0 ).rgb;',
);
// Its shadow filter is speckled. Nine even taps give the clean, slightly soft edge a cartoon needs.
const evenShadows = swap(
  THREE.ShaderChunk.shadowmap_pars_fragment,
  /float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;\s*shadow = \([\s\S]*?\) \* 0\.2;/,
  `shadow = 0.0;
   for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ )
     shadow += texture( shadowMap, vec3( shadowCoord.xy + vec2( x, y ) * texelSize, shadowCoord.z ) );
   shadow /= 9.0;`,
);

export interface GroundShader {
  key: string;
  uniforms: Record<string, THREE.IUniform>;
  vertexHead: string;
  vertexMain: string;
  fragmentHead: string;
  fragmentMain: string;
}

/** Cel shading. Ground materials add their own colors through a small shader. */
export function toon(options: THREE.MeshToonMaterialParameters = {}, ground?: GroundShader) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: !ground, ...options });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = swap(s.fragmentShader, '#include <gradientmap_pars_fragment>', tintedRamp);
    s.fragmentShader = swap(s.fragmentShader, '#include <shadowmap_pars_fragment>', evenShadows);
    if (ground) {
      Object.assign(s.uniforms, ground.uniforms, { uTime });
      s.vertexShader = swap(s.vertexShader, '#include <common>', `#include <common>\n${ground.vertexHead}`);
      s.vertexShader = swap(
        s.vertexShader,
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${ground.vertexMain}`,
      );
      s.fragmentShader = swap(
        s.fragmentShader,
        '#include <common>',
        `#include <common>\nuniform float uTime;\n${ground.fragmentHead}`,
      );
      s.fragmentShader = swap(
        s.fragmentShader,
        '#include <color_fragment>',
        `#include <color_fragment>\n{ ${ground.fragmentMain} }`,
      );
    } else {
      s.fragmentShader = swap(
        s.fragmentShader,
        '#include <dithering_fragment>',
        `float rim = 1. - max( dot( normalize( vViewPosition ), normal ), 0. );
         gl_FragColor.rgb += smoothstep( .66, .8, rim ) * .09;`,
      );
    }
  };
  m.customProgramCacheKey = () => ground?.key ?? 'paint';
  return m;
}

/** The one material nearly every object uses. Colors come from the vertices. */
export const PAINT = toon();

/** Ink outlines. The same shape drawn inside out, pushed outward by a fixed number of pixels. */
export const INK = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { uPixel },
  vertexShader: `
    attribute vec3 smoothNormal;
    attribute vec3 color;
    uniform float uPixel;
    varying vec3 ink;
    void main() {
      mat4 m = modelViewMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 p = m * vec4( position, 1. );
      p.xyz += normalize( mat3( m ) * smoothNormal ) * uPixel * -p.z;
      ink = color * vec3( .36, .3, .42 );
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: 'varying vec3 ink; void main() { gl_FragColor = vec4( ink, 1. ); }',
});
