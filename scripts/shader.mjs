/** The shader that paints a look inside an area. */

/** The shader's numbers for the ways art can fill an area. */
export const FILL = { cover: 0, tile: 1, drift: 2 };

/** How long a look takes to appear, in milliseconds. */
const FADE_IN = 600;

/** Made on demand, because Foundry's classes don't exist yet when modules load. */
let LookShader = null;
export function lookShader() {
  return LookShader ??= class extends foundry.canvas.rendering.shaders.AbstractBaseShader {
    static _createVertexShader() {
      return `
      precision highp float;
      attribute vec2 aVertexPosition;
      uniform mat3 translationMatrix;
      uniform mat3 projectionMatrix;
      varying vec2 vPos;
      void main() {
        vPos = aVertexPosition;
        gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
      }`;
    }

    static _createFragmentShader() {
      return `
      precision highp float;
      varying vec2 vPos;
      uniform vec4 tintAlpha;
      uniform sampler2D art;
      uniform sampler2D edge;
      uniform vec3 edgeFrame;   // left, top, and 1 / the side of the square the edge picture covers
      uniform vec2 middle;
      uniform float artHalf;
      uniform float tileSize;
      uniform float core;
      uniform int fill;
      uniform float artAlpha;
      uniform float recolour;
      uniform vec3 colour;
      uniform float haze;
      uniform float hazeSize;
      uniform float opacity;
      uniform float time;
      uniform float appear;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float sum = 0.0, weight = 0.5;
        for ( int i = 0; i < 4; i++ ) {
          sum += weight * noise(p);
          p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
          weight *= 0.5;
        }
        return sum / 0.9375;
      }

      // The middle of the picture, repeated with every other copy mirrored so that no seams show.
      vec4 repeated(vec2 p) {
        vec2 t = abs(mod(p + 1.0, 4.0) - 2.0) - 1.0;
        return texture2D(art, 0.5 + t * core);
      }

      void main() {
        vec2 p = vPos - middle;

        // Drifting colour: noise bent by slower noise, so it curls like smoke.
        vec2 q = p / hazeSize;
        vec2 bend = vec2(fbm(q + vec2(0.0, time * 0.07)), fbm(q + vec2(5.2, 1.3 - time * 0.06)));
        float cloud = fbm(q + 1.8 * bend + vec2(time * 0.05, -time * 0.03));
        float wisps = smoothstep(0.28, 0.78, cloud);

        vec4 a = vec4(0.0);
        if ( artAlpha > 0.0 ) {
          if ( fill == 0 ) {
            vec2 uv = 0.5 + p / (2.0 * artHalf);
            if ( uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0 ) a = texture2D(art, uv);
          }
          else if ( fill == 1 ) a = repeated(2.0 * p / tileSize);
          else {
            vec4 one = repeated(2.0 * p / tileSize + vec2(time * 0.05, time * 0.02));
            vec4 two = repeated(mat2(0.8, 0.6, -0.6, 0.8) * p * 1.3 / tileSize - vec2(time * 0.03, time * 0.045));
            a = mix(one, two, 0.5) * mix(0.35, 1.0, wisps);
          }
          if ( recolour > 0.0 && a.a > 0.0 ) {
            float light = dot(a.rgb / a.a, vec3(0.299, 0.587, 0.114));
            vec3 painted = light < 0.5 ? colour * (0.3 + 1.4 * light) : mix(colour, vec3(1.0), (light - 0.5) * 0.7);
            a.rgb = mix(a.rgb, painted * a.a, recolour);
          }
          a *= artAlpha;
        }

        float h = haze * mix(0.25, 1.0, wisps);
        vec3 hazeColour = colour * mix(0.7, 1.1, cloud);
        vec4 result = a + vec4(hazeColour * h, h) * (1.0 - a.a);

        // Fade out towards the edge, never past it.
        float soft = smoothstep(0.5, 0.98, texture2D(edge, (vPos - edgeFrame.xy) * edgeFrame.z).a);
        gl_FragColor = result * soft * opacity * appear * tintAlpha.a;
      }`;
    }

    static defaultUniforms = {
      tintAlpha: [1, 1, 1, 1], art: null, edge: null, edgeFrame: [0, 0, 1], middle: [0, 0], artHalf: 1, tileSize: 1, core: 0.35,
      fill: 0, artAlpha: 0, recolour: 0, colour: [1, 1, 1], haze: 0, hazeSize: 1, opacity: 1, time: 0, appear: 1
    };

    /** When the look began to fade in, or null for one that is there at once. */
    born = null;

    /** Called by Foundry's RegionMesh right before it draws. */
    _preRender(mesh) {
      this.uniforms.tintAlpha = mesh._cachedTint;
      this.uniforms.time = (performance.now() / 1000) % 3600;
      this.uniforms.appear = this.born === null ? 1 : Math.min(1, (performance.now() - this.born) / FADE_IN);
    }
  };
}
