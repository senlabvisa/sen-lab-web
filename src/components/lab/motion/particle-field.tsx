'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';

/**
 * ParticleField — fond animé "atomes/électrons en mouvement".
 * Signature visuelle d'un labo virtuel STEM.
 *
 * Particules positionnées en CSS (left/top en %) et animées par transformations
 * (x/y) : animation GPU, aucun attribut SVG à interpoler. L'ancienne version
 * animait `cx`/`cy` en pourcentages, que framer-motion interpolait en
 * « undefined » (erreur console sur toutes les pages).
 *
 * Positions pseudo-aléatoires DÉTERMINISTES : identiques au rendu serveur et
 * dans le navigateur, donc pas de divergence d'hydratation (Math.random()
 * donnait des valeurs différentes des deux côtés).
 *
 * À utiliser en arrière-plan d'un container `relative overflow-hidden`.
 * Masqué si l'utilisateur a demandé à réduire les animations.
 */

/**
 * Bruit déterministe dans [0, 1[ pour la particule i et le canal n.
 *
 * Arrondi à 4 décimales : Math.sin n'est pas tenu d'être identique au dernier
 * bit entre Node et le navigateur, et une différence infime suffisait à faire
 * diverger les styles sérialisés (« 5.778829367468461px ») à l'hydratation.
 */
function hash01(i: number, n: number): number {
  const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1e4) / 1e4;
}

export function ParticleField({
  count = 18,
  variant = 'lab',
  className,
}: {
  count?: number;
  variant?: 'lab' | 'dark' | 'subtle';
  className?: string;
}) {
  const particles = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        id: i,
        x: hash01(i, 1) * 100,
        y: hash01(i, 2) * 100,
        size: hash01(i, 3) * 3 + 2,
        duration: hash01(i, 4) * 12 + 14,
        delay: hash01(i, 5) * 5,
        // dérive en pixels (l'ancienne dérive en % du conteneur, à l'échelle d'un écran)
        drift: hash01(i, 6) * 90 + 60,
      })),
    [count],
  );

  const palette = {
    lab: ['#2FA463', '#66BF8C', '#FDEF42', '#CDEBD9'],
    dark: ['rgba(255,255,255,0.4)', 'rgba(167,139,250,0.6)', 'rgba(196,181,253,0.5)'],
    subtle: ['rgba(139,92,246,0.25)', 'rgba(167,139,250,0.18)'],
  }[variant];

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden', className)}
    >
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size * 2,
            height: p.size * 2,
            background: palette[p.id % palette.length],
          }}
          initial={{ opacity: 0 }}
          animate={{
            opacity: [0, 0.8, 0.8, 0],
            x: [0, p.drift, -p.drift / 2, 0],
            y: [0, p.drift / 2, -p.drift / 3, 0],
          }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </div>
  );
}
