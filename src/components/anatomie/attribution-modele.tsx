import type { Attribution } from '@/lib/anatomie/organes';
import { cn } from '@/lib/cn';

/**
 * Mention de licence d'un modèle 3D libre (CC BY-SA).
 *
 * La licence l'exige à chaque endroit où la pièce est montrée : on la pose donc
 * directement sous la scène, pas seulement dans une page de crédits. Le texte
 * complet et les modifications apportées sont dans
 * `public/anatomie/modeles/LICENCE.md`.
 */
export function AttributionModele({
  attribution,
  className,
}: {
  attribution: Attribution;
  className?: string;
}) {
  return (
    <p className={cn('text-[10px] leading-snug text-night-500', className)}>
      {attribution.texte} —{' '}
      <a
        href={attribution.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="underline decoration-night-200 underline-offset-2 hover:text-lab-700"
      >
        source
      </a>
      {' · '}
      <a
        href={attribution.licenceUrl}
        target="_blank"
        rel="license noreferrer"
        className="underline decoration-night-200 underline-offset-2 hover:text-lab-700"
      >
        {attribution.licence}
      </a>
      {' · '}
      <a
        href="/anatomie/modeles/LICENCE.md"
        target="_blank"
        rel="noreferrer"
        className="underline decoration-night-200 underline-offset-2 hover:text-lab-700"
      >
        modifications
      </a>
    </p>
  );
}
