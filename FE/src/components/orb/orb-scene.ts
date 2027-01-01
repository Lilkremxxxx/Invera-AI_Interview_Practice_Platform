import { Color, Mesh, OrthographicCamera, Scene, ShaderMaterial, SphereGeometry, Vector3, Vector4, WebGLRenderer } from "three";
import { motionTokens } from "@/lib/motion";
import type { OrbState } from "./InterviewerOrb";

// Every state is the same ball cut with sound grooves; only the wavefront the grooves follow changes.
const GROOVES = /* glsl */ `
  const float TAU = 6.2831853;
  uniform vec4 uMix; // weights of idle, listening, thinking, speaking
  uniform vec3 uAxis;
  uniform float uPhase;

  float groove(vec3 p) {
    vec4 fronts = vec4(
      dot(p, vec3(0.0, 0.9, 0.436)) * 3.5,     // idle: level lines
      length(p.xy) * 3.5,                      // listening: rings around the face
      dot(p, uAxis) * 5.5,                     // thinking: finer lines on a rocking axis
      distance(p, vec3(0.0, -0.85, 0.53)) * 3. // speaking: arcs leaving the mouth
    );
    return dot(uMix, fronts) + uPhase;
  }
`;

const VERTEX = /* glsl */ `
  ${GROOVES}
  uniform float uRelief;
  uniform float uScale;
  varying vec3 vPoint;

  void main() {
    vPoint = position;
    float wave = cos(groove(position) * TAU);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (uScale + uRelief * wave), 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${GROOVES}
  uniform vec3 uBody;
  uniform vec3 uGroove;
  uniform float uWidth;
  varying vec3 vPoint;

  void main() {
    vec3 normal = normalize(vPoint);
    float g = groove(normal);
    float blur = clamp(fwidth(g) * 3.0, 0.02, 0.6);
    float line = smoothstep(uWidth - blur, uWidth + blur, cos(g * TAU));

    // Light one wall of each groove so that it reads as cut into the ball, not painted on.
    vec2 across = vec2(dFdx(g), dFdy(g));
    float wall = -sin(g * TAU) * dot(across / max(length(across), 1e-5), vec2(-0.5, 0.86));

    float light = 0.55 + 0.6 * max(dot(normal, vec3(-0.41, 0.62, 0.67)), 0.0);
    float rim = pow(1.0 - normal.z, 3.0);
    vec3 color = mix(uBody, uGroove, line) * light;
    color += uGroove * (0.1 * max(wall, 0.0) + 0.45 * rim);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const STATES: OrbState[] = ["idle", "listening", "thinking", "speaking"];
const MAX_PIXEL_RATIO = 2;
// Same radius as the CSS face (6% inset), which leaves room for the relief at full level.
const RADIUS = 0.88;
const TILT = 0.436;

const { ambient, normal, pulse } = motionTokens.duration;

export function createOrbScene(context: WebGL2RenderingContext) {
  const canvas = context.canvas as HTMLCanvasElement;
  const renderer = new WebGLRenderer({ canvas, context });
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 4);
  camera.position.z = 2;

  const uniforms = {
    uMix: { value: new Vector4(1, 0, 0, 0) },
    uAxis: { value: new Vector3() },
    uPhase: { value: 0 },
    uRelief: { value: 0 },
    uScale: { value: RADIUS },
    uWidth: { value: 0 },
    uBody: { value: new Color() },
    uGroove: { value: new Color() },
  };
  // Only the half that faces the camera, with its pole towards the viewer: the ball itself never turns.
  const geometry = new SphereGeometry(1, 128, 48, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT });
  const scene = new Scene().add(new Mesh(geometry, material));

  let first = true;
  // Object fields, because V8 allocates a new number on every write to a captured variable.
  const moving = { loudness: 0, angle: 0, breath: 0 };
  let width = 0;
  let ratio = 0;

  return {
    readColors(element: Element) {
      const style = getComputedStyle(element);
      // The sidebar token is the brand navy in both themes; --primary turns teal in the dark one.
      uniforms.uBody.value.setStyle(toHsl(style.getPropertyValue("--sidebar-background")));
      uniforms.uGroove.value.setStyle(toHsl(style.getPropertyValue("--accent")));
    },

    draw(seconds: number, state: OrbState, level: number, size: number) {
      const nextRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
      if (size !== width || nextRatio !== ratio) {
        width = size;
        ratio = nextRatio;
        renderer.setPixelRatio(ratio);
        renderer.setSize(size, size);
      }

      const mix = uniforms.uMix.value;
      const follow = first ? 1 : 1 - Math.exp(-seconds / normal);
      first = false;
      for (let i = 0; i < STATES.length; i++) {
        const weight = mix.getComponent(i);
        mix.setComponent(i, weight + ((state === STATES[i] ? 1 : 0) - weight) * follow);
      }
      const voice = mix.y + mix.w;
      moving.loudness += (level - moving.loudness) * (1 - Math.exp(-seconds / motionTokens.duration.instant));

      // Rings close in while listening and travel outwards while speaking, faster when it is loud.
      uniforms.uPhase.value = (uniforms.uPhase.value + ((mix.y - mix.w) * (0.5 + moving.loudness) * seconds) / pulse) % 1;
      moving.angle = (moving.angle + (mix.z * seconds * Math.PI * 2) / ambient) % (Math.PI * 2);
      moving.breath = (moving.breath + (seconds * Math.PI * 2) / ambient) % (Math.PI * 2);
      // Rocks 45 degrees around the horizontal, so that the lines are never level as in idle.
      const roll = (Math.PI / 4) * (2 + Math.sin(moving.angle));
      uniforms.uAxis.value.set(0.9 * Math.sin(roll), 0.9 * Math.cos(roll), TILT);
      uniforms.uScale.value = RADIUS + 0.015 * mix.x * Math.sin(moving.breath);
      uniforms.uRelief.value = 0.012 + 0.07 * voice * moving.loudness;
      uniforms.uWidth.value = 0.45 - 0.75 * voice * moving.loudness;
      renderer.render(scene, camera);
    },

    dispose() {
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      // Browsers cap live contexts, so give this one back now instead of at garbage collection.
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}

/** Theme tokens are bare `H S% L%` triplets; three.js only parses the comma form. */
function toHsl(token: string) {
  return `hsl(${token.trim().split(/\s+/).join(",")})`;
}
