/** The shader that paints a look inside an area. */
import { strikeSpeed } from "./rules.mjs";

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
      uniform sampler2D border; // where the border is, in the same square
      uniform vec4 borderColour;
      uniform vec2 middle;
      uniform float artHalf;
      uniform float tileSize;
      uniform float core;
      uniform vec2 along;       // the way a line or cone points
      uniform int fill;
      uniform float artAlpha;
      uniform float recolour;
      uniform vec2 levels;      // the art's darkest and lightest, stretched to the whole range before recolouring
      uniform vec3 colour;
      uniform float haze;
      uniform float hazeFloor;  // how much of the haze is left where it is thinnest
      uniform float hazeSize;
      uniform float gloss;      // how much it shines like something wet
      uniform float lightning;
      uniform float wind;
      uniform float opacity;
      uniform float intensity;  // how much the pattern stands out: 0 is an even tint, 1 the look's own, 2 bold
      uniform float time;
      uniform float strikes;    // the lightning's own clock
      uniform float appear;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float sum = 0.0, weight = 0.5;
        for ( int i = 0; i < 5; i++ ) {
          sum += weight * noise(p);
          p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
          weight *= 0.5;
        }
        return sum / 0.96875;
      }

      // The same value, nearer to its middle or further from it, without a hard edge where it reaches 0 or 1.
      float contrast(float value) {
        return intensity <= 1.0 ? 0.5 + (value - 0.5) * intensity : mix(value, smoothstep(0.0, 1.0, value), intensity - 1.0);
      }

      // The slow swell of something thick and wet.
      float swell(vec2 p) {
        return noise(p) + 0.35 * noise(p * 2.3 + 4.1);
      }

      // The middle of the picture, repeated with every other copy mirrored so that no seams show.
      vec4 repeated(vec2 p) {
        vec2 t = abs(mod(p + 1.0, 4.0) - 2.0) - 1.0;
        return texture2D(art, 0.5 + t * core);
      }

      // Wind: long thin streaks that race along x, a little wavy, in gusts.
      float gusts(vec2 q) {
        float sum = 0.0;
        for ( int i = 0; i < 2; i++ ) {
          float layer = float(i), pace = time * (1.5 + 0.8 * layer);
          float y = q.y + 0.4 * noise(vec2(q.x * 0.9 - pace * 0.6, q.y * 0.8 + 9.0 * layer));
          float streak = noise(vec2(q.x * 0.7 - pace, y * (15.0 + 12.0 * layer) + 31.0 * layer));
          sum += smoothstep(0.58, 0.95, streak) * smoothstep(0.25, 0.65, noise(vec2(q.x * 0.35 - pace * 0.7, q.y * 1.1 + 17.0 * layer)));
        }
        return min(sum, 1.0);
      }

      // Lightning: thin winding lines that light up in one part of the area at a time, about twice a second.
      float arcs(vec2 q) {
        float sum = 0.0;
        for ( int i = 0; i < 2; i++ ) {
          float turn = strikes * 1.7 + float(i) * 0.5, now = 13.7 * mod(floor(turn), 97.0) + 41.0 * float(i), part = fract(turn);
          float line = abs(fbm(q * 1.6 + now) - 0.5);
          float where = smoothstep(0.5, 0.68, noise(q * 1.1 - now));
          sum += where * (0.006 / (line + 0.004) + 0.3 * smoothstep(0.12, 0.0, line)) * smoothstep(0.0, 0.1, part) * smoothstep(1.0, 0.3, part);
        }
        return min(sum, 1.6);
      }

      void main() {
        vec2 p = vPos - middle;

        // Drifting colour: noise bent by slower noise, so it curls like smoke.
        vec2 q = p / hazeSize;
        vec2 bend = vec2(fbm(q + vec2(0.0, time * 0.07)), fbm(q + vec2(5.2, 1.3 - time * 0.06)));
        float cloud = fbm(q * 1.3 + 1.1 * min(intensity, 1.4) * bend + vec2(time * 0.05, -time * 0.03));
        float wisps = contrast(smoothstep(0.3, 0.72, cloud));
        cloud = contrast(cloud);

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
            a = mix(one, two, smoothstep(0.3, 0.7, noise(q * 1.5 - time * 0.04))) * mix(0.35, 1.0, wisps);
          }
          if ( recolour > 0.0 && a.a > 0.0 ) {
            float light = dot(a.rgb / a.a, vec3(0.299, 0.587, 0.114));
            light = contrast(clamp((light - levels.x) / (levels.y - levels.x), 0.0, 1.0));
            vec3 painted = mix(colour * (0.45 + 0.75 * light), vec3(1.0), 0.45 * light * light * light);
            a.rgb = mix(a.rgb, painted * a.a, recolour);
          }
          a *= artAlpha * intensity;
          a /= max(a.a, 1.0);
        }

        // As the pattern fades, an even tint takes its place, so the area stays as easy to see.
        float base = haze > 0.0 ? mix(max(haze, 0.5), haze, min(intensity, 1.0)) : 0.0;
        float h = base * mix(hazeFloor, 1.0, wisps);
        vec3 hazeColour = colour * mix(0.7, 1.1, cloud);
        vec4 result = a + vec4(hazeColour * h, h) * (1.0 - a.a);

        float wet = gloss * min(intensity, 1.4);
        if ( wet > 0.0 ) {
          vec2 w = q * 2.4 + 1.6 * bend;
          float here = swell(w);
          vec2 slope = vec2(swell(w + vec2(0.05, 0.0)) - here, swell(w + vec2(0.0, 0.05)) - here) / 0.05;
          vec3 normal = normalize(vec3(-slope, 1.6));
          float shade = dot(normal, normalize(vec3(-0.5, -0.6, 1.0)));
          float shine = pow(max(dot(normal, normalize(vec3(-0.45, -0.55, 1.4))), 0.0), 60.0);
          result.rgb = result.rgb * mix(1.0, 0.35 + 0.8 * shade, wet) + vec3(0.4 * shine * wet * result.a);
        }
        if ( wind * intensity > 0.0 ) {
          float streaks = min(wind * intensity * gusts(vec2(dot(q, along), dot(q, vec2(-along.y, along.x)))), 1.0);
          result = vec4(mix(colour, vec3(1.0), 0.6) * streaks, streaks) + result * (1.0 - streaks);
        }
        if ( lightning * intensity > 0.0 ) {
          float glow = lightning * intensity * arcs(q);
          result += vec4(mix(vec3(0.35, 0.6, 1.0), vec3(1.0), smoothstep(0.5, 1.2, glow)) * glow, glow) * (1.0 - 0.5 * result.a);
          result = min(result, vec4(1.0));
        }

        // Fade out towards the edge, never past it.
        vec2 at = (vPos - edgeFrame.xy) * edgeFrame.z;
        result *= smoothstep(0.5, 0.98, texture2D(edge, at).a) * opacity;

        // The border has an opacity of its own, so that a faint look can have a clear one.
        if ( borderColour.a > 0.0 ) {
          float line = borderColour.a * texture2D(border, at).a;
          result = vec4(borderColour.rgb * line, line) + result * (1.0 - line);
        }
        gl_FragColor = result * appear * tintAlpha.a;
      }`;
    }

    static defaultUniforms = {
      tintAlpha: [1, 1, 1, 1], art: null, edge: null, edgeFrame: [0, 0, 1], border: null, borderColour: [1, 1, 1, 0], middle: [0, 0], artHalf: 1, tileSize: 1, core: 0.35, along: [1, 0],
      fill: 0, artAlpha: 0, recolour: 0, levels: [0, 1], colour: [1, 1, 1], haze: 0, hazeFloor: 0.25, hazeSize: 1, gloss: 0, lightning: 0, wind: 0, opacity: 1, intensity: 1, time: 0, strikes: 0, appear: 1
    };

    /** When the look began to fade in, or null for one that is there at once. */
    born = null;

    /** How fast everything moves. */
    speed = 1;

    /** When it was last drawn. */
    #drawn = null;

    /** Called by Foundry's RegionMesh right before it draws. */
    _preRender(mesh) {
      this.uniforms.tintAlpha = mesh._cachedTint;
      const now = performance.now(), { uniforms } = this;
      // Counted from the last picture, so that another speed carries on from where the pattern is.
      const passed = (now - (this.#drawn ?? 0)) / 1000;
      this.#drawn = now;
      uniforms.time = (uniforms.time + passed * this.speed) % 3600;
      uniforms.strikes = (uniforms.strikes + passed * strikeSpeed(this.speed)) % 3600;
      uniforms.appear = this.born === null ? 1 : Math.min(1, (now - this.born) / FADE_IN);
    }
  };
}
