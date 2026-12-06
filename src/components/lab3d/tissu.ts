import { Color, MeshPhysicalMaterial, MeshStandardMaterial, Uniform, type Material } from 'three';

/**
 * Matière « tissu vivant » pour les organes, et mode « fantôme ».
 *
 * Un modèle d'organe rendu avec un matériau standard se lit « plastique ». Les
 * visionneuses anatomiques soignées s'en sortent avec trois réglages simples,
 * repris ici :
 *
 *   1. un reflet satiné (`sheen`) chaud : le velouté des tissus mous ;
 *   2. un vernis très léger (`clearcoat`) : la surface humide d'un organe ;
 *   3. un grain organique PROCÉDURAL — un bruit 3D dans l'espace de l'objet qui
 *      module légèrement la teinte et la rugosité. Aucune texture à charger
 *      (important hors ligne), et le grain reste collé à l'organe quand il tourne.
 *
 * Le mode fantôme rend l'enveloppe transparente AU CENTRE et lumineuse sur ses
 * bords (effet Fresnel) : on voit à travers tout en gardant la silhouette, ce
 * qui permet de montrer un repère ou une structure située derrière.
 * Il se pilote par un uniforme (0 → 1) : basculer ne recompile pas le shader.
 */

export type TissuUniforms = {
  uFantome: Uniform<number>;
  uEchelle: Uniform<number>;
  uGrain: Uniform<number>;
};

const NOISE = /* glsl */ `
  varying vec3 vTissuPos;
  uniform float uFantome;
  uniform float uGrain;
  float tissuHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float tissuNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(tissuHash(i), tissuHash(i + vec3(1, 0, 0)), f.x),
          mix(tissuHash(i + vec3(0, 1, 0)), tissuHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(tissuHash(i + vec3(0, 0, 1)), tissuHash(i + vec3(1, 0, 1)), f.x),
          mix(tissuHash(i + vec3(0, 1, 1)), tissuHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float tissuFbm(vec3 p) {
    float a = 0.5;
    float s = 0.0;
    for (int k = 0; k < 4; k++) { s += a * tissuNoise(p); p *= 2.07; a *= 0.5; }
    return s;
  }
`;

/**
 * Convertit (sans le muter) un matériau standard en matière « tissu ».
 * Les cartes (couleur, normales, occlusion…) sont conservées.
 *
 * @param echelle facteur qui ramène l'objet à sa taille normalisée : le grain a
 *                alors la même finesse quel que soit le modèle d'origine.
 */
export function versTissu(source: Material, echelle = 1): MeshPhysicalMaterial | Material {
  if (!(source instanceof MeshStandardMaterial)) return source;

  const m = new MeshPhysicalMaterial({
    color: source.color.clone(),
    map: source.map,
    normalMap: source.normalMap,
    normalScale: source.normalScale.clone(),
    roughness: source.roughness,
    roughnessMap: source.roughnessMap,
    aoMap: source.aoMap,
    aoMapIntensity: source.aoMapIntensity,
    metalness: 0,
    envMapIntensity: source.envMapIntensity,
    sheen: 0.4,
    sheenRoughness: 0.55,
    sheenColor: new Color('#FFE6DA'),
    clearcoat: 0.12,
    clearcoatRoughness: 0.42,
  });
  m.name = `${source.name || 'organe'}·tissu`;

  const uniforms: TissuUniforms = {
    uFantome: new Uniform(0),
    uEchelle: new Uniform(echelle),
    uGrain: new Uniform(1),
  };
  m.userData.tissu = uniforms;

  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTissuPos;\nuniform float uEchelle;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTissuPos = transformed * uEchelle;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      // grain de teinte : ±7 %, à deux échelles (marbrure + pores)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float tissuG = tissuFbm(vTissuPos * 2.2) * 0.65 + tissuNoise(vTissuPos * 11.0) * 0.35;
        diffuseColor.rgb *= mix(1.0, 0.9 + 0.2 * tissuG, uGrain);`,
      )
      // la rugosité varie aussi : des zones plus humides accrochent la lumière
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (tissuG - 0.5) * 0.18 * uGrain, 0.25, 1.0);`,
      )
      // fantôme : transparent au centre, lumineux sur la silhouette
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        if (uFantome > 0.001) {
          float fr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
          vec3 bord = gl_FragColor.rgb + fr * 0.22;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, bord, uFantome);
          gl_FragColor.a = mix(gl_FragColor.a, clamp(0.1 + 1.5 * fr, 0.0, 1.0), uFantome);
        }`,
      );
  };
  m.customProgramCacheKey = () => 'sen-lab-tissu-v1';
  return m;
}

/** Uniformes « tissu » d'un matériau, s'il en a. */
export function tissuDe(m: Material): TissuUniforms | null {
  return (m.userData?.tissu as TissuUniforms | undefined) ?? null;
}
