'use client';

import { forwardRef, useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { EffectComposerContext } from '@react-three/postprocessing';
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  Uniform,
  Vector3,
  type Texture,
  type Vector3Tuple,
} from 'three';

/**
 * Rendu « planche illustrée » pour les TP qui expliquent un mécanisme
 * (électricité, circuits) — techniques de rendu temps réel classiques,
 * réécrites pour le kit :
 *
 *   • <FlowWire>    le courant se VOIT : des bandes lumineuses défilent dans le
 *                   fil, d'autant plus vite et plus fort que l'intensité est
 *                   grande ; en court-circuit, des « comètes » rouges foncent.
 *   • <PaperGrid>   un sol quadrillé procédural qui s'estompe vers les bords,
 *                   comme une feuille posée sous le montage.
 *   • <InkOutline>  un trait d'encre autour des objets et sur leurs arêtes,
 *                   calculé à l'écran à partir de la profondeur et des normales
 *                   (détection de contours) : la scène se lit comme un schéma.
 */

// ─────────────────────────────────────────────────────────────────────────
// 1. Fil parcouru par le courant
// ─────────────────────────────────────────────────────────────────────────

const FLOW_VERTEX = /* glsl */ `
  uniform float uLen;
  varying float vS;
  varying vec3 vN;
  void main() {
    vS = uv.x * uLen;                       // abscisse le long du fil (unités monde)
    vN = normalize(normalMatrix * normal);  // normale en espace caméra
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;     // gaine du fil
  uniform vec3 uFlow;      // couleur du courant
  uniform float uOffset;   // avance du motif (intégrée sur le temps)
  uniform float uSpacing;  // distance entre deux bandes
  uniform float uK;        // intensité lumineuse du courant (0 = rien ne passe)
  uniform float uMode;     // 0 = flux régulier, 1 = comètes (court-circuit)
  varying float vS;
  varying vec3 vN;

  void main() {
    vec3 n = normalize(vN);
    // Éclairage simple et stable : une lumière haute, un peu de fill.
    vec3 L = normalize(vec3(0.35, 0.75, 0.55));
    float diff = 0.42 + 0.58 * max(dot(n, L), 0.0);
    float rim = pow(1.0 - abs(n.z), 3.0) * 0.18;
    vec3 base = uColor * diff + rim;

    float x = fract((vS - uOffset) / uSpacing);
    float band;
    if (uMode < 0.5) {
      // bandes douces et régulières
      band = pow(0.5 + 0.5 * cos(6.2831853 * x), 4.0);
    } else {
      // tête brillante, traîne qui s'efface
      band = smoothstep(0.5, 0.94, x) * (1.0 - smoothstep(0.965, 1.0, x));
    }
    // Le cœur du tube, face à la caméra, brille plus que ses bords :
    // le fil se lit comme un trait de lumière plutôt qu'un tuyau.
    float core = mix(0.35, 1.0, smoothstep(0.1, 1.0, abs(n.z)));
    vec3 glow = uFlow * band * uK * core * 2.2;

    gl_FragColor = vec4(base + glow, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export type FlowWireProps = {
  points: Vector3Tuple[];
  /** Couleur de la gaine. */
  color?: string;
  radius?: number;
  /** Intensité du courant (A). 0 = circuit ouvert : le fil reste éteint. */
  current?: number;
  /** Intensité qui donne la pleine luminosité / la vitesse maximale. */
  maxCurrent?: number;
  /** Couleur du courant. */
  flowColor?: string;
  /** +1 dans le sens des points, −1 à rebours. */
  direction?: 1 | -1;
  /** 'stream' : flux régulier · 'comets' : court-circuit, rapide et violent. */
  mode?: 'stream' | 'comets';
  /** Distance entre deux bandes lumineuses (unités monde). */
  spacing?: number;
};

export function FlowWire({
  points,
  color = '#B45309',
  radius = 0.05,
  current = 0,
  maxCurrent = 1,
  flowColor = '#FDEF42',
  direction = 1,
  mode = 'stream',
  spacing = 0.55,
}: FlowWireProps) {
  const { curve, length, segments } = useMemo(() => {
    const c = new CatmullRomCurve3(
      points.map((p) => new Vector3(...p)),
      false,
      'catmullrom',
      0.1,
    );
    return { curve: c, length: c.getLength(), segments: Math.max(24, points.length * 16) };
  }, [points]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: FLOW_VERTEX,
        fragmentShader: FLOW_FRAGMENT,
        uniforms: {
          uLen: new Uniform(1),
          uColor: new Uniform(new Color()),
          uFlow: new Uniform(new Color()),
          uOffset: new Uniform(0),
          uSpacing: new Uniform(0.55),
          uK: new Uniform(0),
          uMode: new Uniform(0),
        },
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  // La vitesse et l'éclat suivent l'intensité ; on lisse pour éviter les sauts
  // quand l'élève bouge un curseur.
  //
  // ⚠ Les uniformes sont écrits sur le matériau PORTÉ par le maillage à chaque
  // image, pas sur `material` : un parent comme <DimGroup> clone les matériaux
  // de ses enfants pour pouvoir les atténuer, et le clone a ses propres
  // uniformes.
  const mesh = useRef<Mesh>(null);
  const offset = useRef(0);
  const k = useRef(0);
  useFrame((_, dt) => {
    const mat = (mesh.current?.material as ShaderMaterial | undefined) ?? material;
    const u = mat.uniforms;
    if (!u?.uK) return;
    const step = Math.min(dt, 0.05);
    const ratio = Math.max(0, Math.min(1.4, current / Math.max(maxCurrent, 1e-6)));
    const comets = mode === 'comets';
    const targetK = current > 1e-4 ? (comets ? 1.6 : 0.22 + 0.9 * Math.min(ratio, 1)) : 0;
    k.current += (targetK - k.current) * Math.min(1, step * 6);
    const speed = current > 1e-4 ? (comets ? 9 : 0.35 + 3.2 * ratio) : 0;
    offset.current += step * speed * direction;
    u.uOffset.value = offset.current;
    u.uK.value = k.current;
    u.uLen.value = length;
    (u.uColor.value as Color).set(color);
    (u.uFlow.value as Color).set(flowColor);
    u.uSpacing.value = comets ? spacing * 2.6 : spacing;
    u.uMode.value = comets ? 1 : 0;
  });

  return (
    <mesh ref={mesh} material={material}>
      <tubeGeometry args={[curve, segments, radius, 12, false]} />
    </mesh>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// 2. Sol quadrillé procédural
// ─────────────────────────────────────────────────────────────────────────

const GRID_VERTEX = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPos = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GRID_FRAGMENT = /* glsl */ `
  uniform vec3 uLine;
  uniform float uCell;
  uniform float uMajor;
  uniform vec2 uCenter;
  uniform float uInner;
  uniform float uOuter;
  uniform float uStrength;
  varying vec2 vPos;

  float gridLine(vec2 p, float cell) {
    vec2 q = p / cell;
    // distance au trait la plus proche, exprimée en pixels écran (fwidth) :
    // le trait garde la même finesse quel que soit le zoom.
    vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }

  void main() {
    float minor = gridLine(vPos, uCell) * 0.55;
    float major = gridLine(vPos, uCell * uMajor);
    float line = max(minor, major);
    float fade = 1.0 - smoothstep(uInner, uOuter, length(vPos - uCenter));
    gl_FragColor = vec4(uLine, line * fade * uStrength);
    #include <colorspace_fragment>
  }
`;

export function PaperGrid({
  y = 0,
  size = 40,
  cell = 0.5,
  major = 4,
  color = '#C9B994',
  center = [0, 0],
  inner = 4,
  outer = 12,
  strength = 0.85,
}: {
  y?: number;
  size?: number;
  /** Côté d'un petit carreau (unités monde). */
  cell?: number;
  /** Un trait épais tous les `major` carreaux. */
  major?: number;
  color?: string;
  center?: [number, number];
  /** Rayon où le quadrillage commence à s'estomper, puis où il disparaît. */
  inner?: number;
  outer?: number;
  strength?: number;
}) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: GRID_VERTEX,
        fragmentShader: GRID_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        uniforms: {
          uLine: new Uniform(new Color()),
          uCell: new Uniform(0.5),
          uMajor: new Uniform(4),
          uCenter: new Uniform([0, 0]),
          uInner: new Uniform(4),
          uOuter: new Uniform(12),
          uStrength: new Uniform(0.85),
        },
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    (material.uniforms.uLine.value as Color).set(color);
    material.uniforms.uCell.value = cell;
    material.uniforms.uMajor.value = major;
    material.uniforms.uCenter.value = center;
    material.uniforms.uInner.value = inner;
    material.uniforms.uOuter.value = outer;
    material.uniforms.uStrength.value = strength;
  }, [material, color, cell, major, center, inner, outer, strength]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + 0.004, 0]} material={material} renderOrder={1}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// 3. Trait d'encre (post-traitement)
// ─────────────────────────────────────────────────────────────────────────

const INK_FRAGMENT = /* glsl */ `
  uniform sampler2D tNormal;
  uniform vec3 uInk;
  uniform float uThickness;
  uniform float uDepthK;
  uniform float uNormalK;
  uniform float uOpacity;

  float linDepth(vec2 uv) { return -getViewZ(readDepth(uv)); }
  float isBack(vec2 uv) { return step(0.99999, readDepth(uv)); }
  vec3 nrm(vec2 uv) { return normalize(texture2D(tNormal, uv).rgb * 2.0 - 1.0); }

  // Force du contour entre le pixel central et deux voisins opposés.
  float edge(vec2 uv, vec2 o, float d0, float b0, vec3 n0) {
    float ba = isBack(uv + o);
    float bb = isBack(uv - o);
    // silhouette : un objet contre le fond
    float e = max(abs(ba - b0), abs(bb - b0));
    if (b0 < 0.5) {
      float da = linDepth(uv + o);
      float db = linDepth(uv - o);
      // dérivée seconde de la profondeur, relative à la distance : ignore les
      // plans inclinés, attrape les marches (un objet posé devant un autre)
      float lap = abs(da + db - 2.0 * d0) / max(d0, 1e-3);
      e = max(e, smoothstep(uDepthK, uDepthK * 2.5, lap));
      // pli : la normale tourne brusquement (arête vive)
      float nd = max(1.0 - dot(n0, nrm(uv + o)), 1.0 - dot(n0, nrm(uv - o)));
      e = max(e, smoothstep(uNormalK, uNormalK * 2.0, nd));
    }
    return e;
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    vec2 t = texelSize * uThickness;
    float d0 = linDepth(uv);
    float b0 = isBack(uv);
    vec3 n0 = nrm(uv);
    float e = edge(uv, vec2(t.x, 0.0), d0, b0, n0);
    e = max(e, edge(uv, vec2(0.0, t.y), d0, b0, n0));
    e = max(e, edge(uv, vec2(t.x, t.y), d0, b0, n0) * 0.85);
    e = max(e, edge(uv, vec2(t.x, -t.y), d0, b0, n0) * 0.85);
    outputColor = vec4(mix(inputColor.rgb, uInk, clamp(e, 0.0, 1.0) * uOpacity), inputColor.a);
  }
`;

class InkEffect extends Effect {
  constructor({
    normalBuffer,
    color,
    thickness,
    depthThreshold,
    normalThreshold,
    opacity,
  }: {
    normalBuffer: Texture | null;
    color: string;
    thickness: number;
    depthThreshold: number;
    normalThreshold: number;
    opacity: number;
  }) {
    super('InkEffect', INK_FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([
        ['tNormal', new Uniform(normalBuffer)],
        ['uInk', new Uniform(new Color(color))],
        ['uThickness', new Uniform(thickness)],
        ['uDepthK', new Uniform(depthThreshold)],
        ['uNormalK', new Uniform(normalThreshold)],
        ['uOpacity', new Uniform(opacity)],
      ]),
    });
  }
}

export type InkOutlineProps = {
  color?: string;
  /** Épaisseur du trait, en pixels. */
  thickness?: number;
  /** Sensibilité aux marches de profondeur (plus petit = plus de traits). */
  depthThreshold?: number;
  /** Sensibilité aux arêtes (1 − cos de l'angle entre normales). */
  normalThreshold?: number;
  opacity?: number;
};

/**
 * À placer DANS un <EffectComposer enableNormalPass>. Sans passe de normales,
 * seul le contour de silhouette et de profondeur est tracé.
 */
export const InkOutline = forwardRef<InkEffect, InkOutlineProps>(function InkOutline(
  { color = '#3A3529', thickness = 1.15, depthThreshold = 0.012, normalThreshold = 0.22, opacity = 0.72 },
  ref,
) {
  const { normalPass } = useContext(EffectComposerContext);
  const effect = useMemo(
    () =>
      new InkEffect({
        normalBuffer: normalPass?.texture ?? null,
        color,
        thickness,
        depthThreshold,
        normalThreshold,
        opacity,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalPass],
  );
  useEffect(() => {
    (effect.uniforms.get('uInk')!.value as Color).set(color);
    effect.uniforms.get('uThickness')!.value = thickness;
    effect.uniforms.get('uDepthK')!.value = depthThreshold;
    effect.uniforms.get('uNormalK')!.value = normalThreshold;
    effect.uniforms.get('uOpacity')!.value = opacity;
  }, [effect, color, thickness, depthThreshold, normalThreshold, opacity]);
  useEffect(() => () => effect.dispose(), [effect]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
