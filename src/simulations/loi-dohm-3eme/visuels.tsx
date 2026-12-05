'use client';

import { motion, useReducedMotion } from 'framer-motion';

/**
 * Visuels 2D de l'établi « loi d'Ohm » :
 *  - <ChateauDeau>  : métaphore du château d'eau du quartier (tension = hauteur,
 *                     résistance = rétrécissement du tuyau, intensité = débit) ;
 *  - <SchemaCircuit>: schéma normalisé du montage, annoté avec les valeurs
 *                     vivantes de la scène.
 * Les deux suivent exactement les réglages de l'élève.
 */

const fmt = (n: number, d = 1) => n.toFixed(d).replace('.', ',');

/** Durée d'un cycle de « courant » qui défile : plus I est grande, plus c'est rapide. */
function flowDuration(i: number) {
  if (i <= 0.001) return 0;
  return Math.min(6, Math.max(0.35, 0.5 / i));
}

// ─────────────────────────────────────────────────────────────────────────
// Métaphore : le château d'eau du quartier
// ─────────────────────────────────────────────────────────────────────────
export function ChateauDeau({
  e,
  rTotal,
  i,
  fault = false,
}: {
  /** Tension du générateur (V), 2 → 12. */
  e: number;
  /** Résistance totale du circuit (Ω). */
  rTotal: number;
  /** Intensité (A). */
  i: number;
  fault?: boolean;
}) {
  const reduce = useReducedMotion();
  const ground = 132;
  const tankTop = 92 - ((e - 2) / 10) * 70; // 2 V → 92 · 12 V → 22
  const tankH = 26;
  const pipeY = 118;
  const pipeH = 14;
  // Rétrécissement : plus R est grand, plus le tuyau est étroit (court-circuit : on le contourne)
  const narrow = fault ? pipeH : Math.max(3.5, Math.min(pipeH, (pipeH * 20) / rTotal));
  const flowI = fault ? 3 : i;
  const dur = flowDuration(flowI);
  const water = fault ? '#E31B23' : '#2F8FD8';

  return (
    <figure className="rounded-2xl bg-white p-3 ring-1 ring-sable-300">
      <svg viewBox="0 0 320 162" className="h-auto w-full" role="img" aria-labelledby="chateau-titre chateau-desc">
        <title id="chateau-titre">Le circuit vu comme le château d’eau du quartier</title>
        <desc id="chateau-desc">
          {`Hauteur du château d'eau : ${fmt(e, 0)} volts. Rétrécissement du tuyau : ${fmt(rTotal, 0)} ohms. Débit : ${fmt(i * 1000, 0)} milliampères.`}
        </desc>

        {/* sol */}
        <line x1="8" y1={ground} x2="312" y2={ground} stroke="#D5CBB6" strokeWidth="2" />

        {/* pieds du château d'eau */}
        <motion.g initial={false} animate={{ y: 0 }}>
          <motion.line x1="30" x2="22" y2={ground} stroke="#8C8474" strokeWidth="3" initial={false} animate={{ y1: tankTop + tankH }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
          <motion.line x1="66" x2="74" y2={ground} stroke="#8C8474" strokeWidth="3" initial={false} animate={{ y1: tankTop + tankH }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
          <motion.line x1="48" x2="48" y2={pipeY} stroke="#2F8FD8" strokeWidth="5" initial={false} animate={{ y1: tankTop + tankH }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
          {/* cuve */}
          <motion.rect x="20" width="56" height={tankH} rx="8" fill="#E8F2FB" stroke="#1F6FB2" strokeWidth="2" initial={false} animate={{ y: tankTop }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
          <motion.rect x="24" width="48" height={tankH - 10} rx="5" fill="#2F8FD8" opacity="0.8" initial={false} animate={{ y: tankTop + 6 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
        </motion.g>

        {/* tuyau : avant · rétrécissement · après */}
        <rect x="48" y={pipeY - pipeH / 2} width="104" height={pipeH} fill="#EDE6D6" stroke="#8C8474" />
        <motion.rect x="152" width="56" fill="#EDE6D6" stroke={fault ? '#E31B23' : '#8C8474'} initial={false} animate={{ y: pipeY - narrow / 2, height: narrow }} transition={{ type: 'spring', stiffness: 160, damping: 20 }} />
        <rect x="208" y={pipeY - pipeH / 2} width="70" height={pipeH} fill="#EDE6D6" stroke="#8C8474" />
        {/* robinet / bassine */}
        <path d="M278 111 h18 v18 h-8 v-8 h-10 z" fill="#B3A88F" />
        <path d="M282 134 h20 l-3 -6 h-14 z" fill="#D5CBB6" />

        {/* débit qui défile (vitesse ∝ I) */}
        {dur > 0 ? (
          <motion.path
            d={`M48 ${pipeY} H290`}
            stroke={water}
            strokeWidth={Math.max(2, narrow - 3)}
            strokeLinecap="round"
            strokeDasharray="6 10"
            fill="none"
            initial={false}
            animate={reduce ? { strokeDashoffset: 0 } : { strokeDashoffset: [0, -32] }}
            transition={reduce ? { duration: 0 } : { duration: dur, ease: 'linear', repeat: Infinity }}
          />
        ) : null}

        {/* légendes */}
        <text x="86" y={Math.max(14, tankTop + 8)} fontSize="10" fill="#1F6FB2" fontWeight="600">Tension U</text>
        <text x="86" y={Math.max(26, tankTop + 20)} fontSize="9" fill="#5E5848">= hauteur · {fmt(e, 0)} V</text>
        <text x="152" y={pipeY - 30} fontSize="10" fill={fault ? '#B3141B' : '#5E5848'} fontWeight="600">
          {fault ? 'contourné !' : 'Résistance R'}
        </text>
        <text x="152" y={pipeY - 18} fontSize="9" fill="#5E5848">{fault ? '' : `= rétrécissement · ${fmt(rTotal, 0)} Ω`}</text>
        <text x="196" y={pipeY + 28} fontSize="10" fill={fault ? '#B3141B' : '#00853F'} fontWeight="600">Intensité I</text>
        <text x="196" y={pipeY + 40} fontSize="9" fill="#5E5848">
          = débit · {fault ? 'énorme' : `${fmt(i * 1000, 0)} mA`}
        </text>
      </svg>
      <figcaption className="mt-1 text-[12px] leading-snug text-sable-700">
        Plus le château d’eau est haut, plus l’eau pousse. Plus le tuyau est étroit, moins il en passe.
      </figcaption>
    </figure>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Schéma normalisé du montage, valeurs vivantes
// ─────────────────────────────────────────────────────────────────────────
export function SchemaCircuit({
  e,
  rh,
  i,
  u,
  fault = false,
}: {
  e: number;
  rh: number;
  i: number;
  u: number;
  fault?: boolean;
}) {
  const reduce = useReducedMotion();
  const L = 44;
  const R = 232;
  const T = 44;
  const B = 184;
  const dur = flowDuration(fault ? 3 : i);
  const ink = '#1C1A16';
  const loop = `M${L} ${(T + B) / 2} V${T} H${R} V${B} H${L} Z`;

  return (
    <figure className="rounded-2xl bg-white p-3 ring-1 ring-sable-300">
      <svg viewBox="0 0 340 220" className="h-auto w-full" role="img" aria-labelledby="schema-titre">
        <title id="schema-titre">
          {fault
            ? 'Schéma : ampèremètre branché en dérivation, court-circuit'
            : `Schéma du montage : E ${fmt(e, 0)} V, rhéostat ${fmt(rh, 0)} Ω, I ${fmt(i, 3)} A, U ${fmt(u, 2)} V`}
        </title>

        {/* boucle principale + courant qui circule (sens conventionnel) */}
        <path d={loop} fill="none" stroke={ink} strokeWidth="2" />
        {dur > 0 ? (
          <motion.path
            d={loop}
            fill="none"
            stroke={fault ? '#E31B23' : '#E0B800'}
            strokeWidth="3"
            strokeDasharray="4 14"
            initial={false}
            animate={reduce ? { strokeDashoffset: 0 } : { strokeDashoffset: [0, -36] }}
            transition={reduce ? { duration: 0 } : { duration: dur, ease: 'linear', repeat: Infinity }}
          />
        ) : null}

        {/* dérivation du voltmètre */}
        <g opacity={fault ? 0.25 : 1}>
          <path d={`M${R} 74 H302 V154 H${R}`} fill="none" stroke="#1F6FB2" strokeWidth="1.6" />
          <circle cx="302" cy="114" r="15" fill="#fff" stroke="#1F6FB2" strokeWidth="2" />
          <text x="302" y="118" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1F6FB2">V</text>
          <text x="302" y="146" textAnchor="middle" fontSize="10" fill="#1F6FB2">U = {fmt(u, 2)} V</text>
        </g>

        {/* générateur */}
        <circle cx={L} cy={(T + B) / 2} r="16" fill="#fff" stroke={ink} strokeWidth="2" />
        <line x1={L} y1={(T + B) / 2 - 9} x2={L} y2={(T + B) / 2 + 9} stroke={ink} strokeWidth="2" />
        <text x={L - 22} y={(T + B) / 2 - 18} fontSize="11" fill={ink}>+</text>
        <text x={L} y={(T + B) / 2 + 32} textAnchor="middle" fontSize="10" fill="#5E5848">E = {fmt(e, 0)} V</text>

        {/* rhéostat */}
        <rect x="118" y={T - 8} width="52" height="16" fill="#fff" stroke={ink} strokeWidth="2" />
        <line x1="122" y1={T + 14} x2="166" y2={T - 14} stroke={ink} strokeWidth="1.6" />
        <path d={`M166 ${T - 14} l-7 1 l4 5 z`} fill={ink} />
        <text x="144" y={T - 18} textAnchor="middle" fontSize="10" fill="#5E5848">Rh = {fmt(rh, 0)} Ω</text>

        {/* conducteur ohmique */}
        <rect x={R - 8} y="92" width="16" height="44" fill="#fff" stroke={ink} strokeWidth="2" />
        <text x={R - 14} y="118" textAnchor="end" fontSize="12" fontWeight="700" fill={ink}>R</text>

        {/* ampèremètre en série */}
        <g opacity={fault ? 0.3 : 1}>
          <circle cx="138" cy={B} r="15" fill="#fff" stroke={ink} strokeWidth="2" />
          <text x="138" y={B + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill={ink}>A</text>
          <text x="138" y={B + 30} textAnchor="middle" fontSize="10" fill="#00853F">I = {fmt(i, 3)} A</text>
        </g>

        {/* erreur : ampèremètre en dérivation */}
        {fault ? (
          <g>
            <path d={`M${R} 74 H266 V154 H${R}`} fill="none" stroke="#E31B23" strokeWidth="2.4" />
            <circle cx="266" cy="114" r="15" fill="#FDECEC" stroke="#E31B23" strokeWidth="2" />
            <text x="266" y="118" textAnchor="middle" fontSize="13" fontWeight="700" fill="#B3141B">A</text>
            <text x="266" y="206" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B3141B">fusible fondu</text>
          </g>
        ) : null}
      </svg>
      <figcaption className="mt-1 text-[12px] leading-snug text-sable-700">
        {fault
          ? 'L’ampèremètre relie directement les deux bornes de R : c’est un court-circuit.'
          : 'L’ampèremètre est dans la boucle (en série) ; le voltmètre est posé aux bornes de R (en dérivation).'}
      </figcaption>
    </figure>
  );
}
