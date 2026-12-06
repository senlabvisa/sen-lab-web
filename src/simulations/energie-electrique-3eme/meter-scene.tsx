'use client';

import { LabScene } from '@/components/lab/lab-scene';
import { PaperGrid } from '@/components/lab3d/stylise';
import { LabBench } from '@/components/lab3d/environment';
import { Battery, Bulb, Resistor, Meter, Wire } from '@/components/lab3d/electric';
import { SceneLabel, Readout, Tag3D } from '@/components/lab3d/annotations';

/**
 * Scène 3D — puissance et énergie électrique (Physique-Chimie, 3ème).
 *
 * Circuit réel : une pile (générateur), l'appareil branché (ampoule pour la
 * lampe, résistance chauffante pour le fer/la télé), un ampèremètre à aiguille
 * et un fil fermé. Des électrons (points bleus) circulent le long du fil ;
 * leur vitesse est proportionnelle à l'intensité I. La puissance P = U·I est
 * affichée façon afficheur du compteur Woyofal. Construit sur le kit lab3d.
 */

export type MeterSceneProps = {
  u: number; // tension (V)
  i: number; // intensité (A)
  heating?: boolean; // true = appareil chauffant (résistance), false = lampe (ampoule)
};

const GROUND_Y = -1.5;

// Boucle fermée du fil (rectangle posé sur la paillasse)
const LOOP: [number, number, number][] = [
  [-2.4, GROUND_Y + 0.18, 0.9],
  [2.4, GROUND_Y + 0.18, 0.9],
  [2.4, GROUND_Y + 0.18, -0.9],
  [-2.4, GROUND_Y + 0.18, -0.9],
  [-2.4, GROUND_Y + 0.18, 0.9],
];

export default function MeterScene({ u, i, heating = false }: MeterSceneProps) {
  const power = u * i; // watts
  // luminosité / vitesse normalisées sur une puissance « héros » de ~120 W
  const intensityRatio = Math.max(0, Math.min(1, power / 120));

  return (
    <LabScene cameraPosition={[0, 2.4, 6.4]} background="#F4EEE1" minDistance={4} maxDistance={12} groundY={GROUND_Y} ink>
      <LabBench y={GROUND_Y} color="#E3D6BA" size={24} />
      <PaperGrid y={GROUND_Y} inner={4} outer={11} />

      {/* Fil conducteur (boucle fermée) : le courant y circule en bandes
          lumineuses, d'autant plus vite et plus fort que I est grande. */}
      <Wire points={LOOP} color="#0F172A" radius={0.05} current={i} maxCurrent={8} />

      {/* Générateur (pile) à gauche */}
      <group position={[-2.4, GROUND_Y + 0.9, 0]}>
        <Battery voltage={u} />
      </group>
      <Tag3D position={[-2.4, GROUND_Y + 2, 0]} label={`Générateur ${u} V`} tone="physique" />

      {/* Ampèremètre (aiguille ∝ I) en bas */}
      <group position={[0, GROUND_Y + 0.7, 0.9]}>
        <Meter kind="A" value={i} max={10} />
      </group>
      <Tag3D position={[0, GROUND_Y + 1.6, 0.9]} label={`I = ${i.toFixed(1)} A`} tone="physique" />

      {/* Appareil branché à droite : résistance chauffante OU ampoule */}
      {heating ? (
        <group position={[2.4, GROUND_Y + 0.7, 0]}>
          <Resistor rotation={[0, 0, 0]} bands={['#DC2626', '#F59E0B', '#DC2626']} />
          {/* halo de chaleur quand la puissance est élevée */}
          {intensityRatio > 0.3 && <pointLight position={[0, 0, 0]} intensity={intensityRatio * 1.8} distance={3} color="#FB923C" />}
        </group>
      ) : (
        <group position={[2.4, GROUND_Y + 0.95, 0]}>
          <Bulb on brightness={intensityRatio} />
        </group>
      )}
      <Tag3D position={[2.4, GROUND_Y + 2, 0]} label={heating ? 'Appareil chauffant' : 'Lampe'} tone="physique" />

      {/* Afficheur du compteur Woyofal : la puissance instantanée */}
      <SceneLabel
        position={[0, 2.6, 0]}
        title={`P = U × I = ${power.toFixed(0)} W`}
        subtitle="Compteur Woyofal · Senelec"
        tone="physique"
      />
      <Readout position={[0, GROUND_Y + 2.5, 0]} value={power.toFixed(0)} unit="W" caption="puissance" />

    </LabScene>
  );
}
