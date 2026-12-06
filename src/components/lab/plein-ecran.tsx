'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Plein écran d'un élément — une scène 3D, ou tout un TP.
 *
 * L'élément passe TOUJOURS en superposition fixe qui couvre la fenêtre : c'est
 * ce qui garantit le grand format partout, y compris là où l'API Fullscreen
 * est absente ou refusée (Safari sur iPhone, vues intégrées, certains
 * navigateurs Android d'entrée de gamme). En plus, on demande au navigateur de
 * passer la PAGE en plein écran pour masquer ses barres ; si ce bonus est
 * refusé, la superposition suffit. Échap referme dans les deux cas.
 */
export function usePleinEcran<T extends HTMLElement>(): {
  ref: RefObject<T>;
  actif: boolean;
  /** Superposition fixe : classes CLASSES_REPLI à poser sur l'élément. */
  repli: boolean;
  basculer: () => void;
} {
  const ref = useRef<T>(null);
  const [actif, setActif] = useState(false);
  // La page est-elle passée en plein écran natif À NOTRE DEMANDE ?
  const natifDemande = useRef(false);

  const fermer = useCallback(() => {
    setActif(false);
    if (natifDemande.current && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
    natifDemande.current = false;
  }, []);

  useEffect(() => {
    if (!actif) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer();
    };
    // Échap en plein écran natif est capté par le navigateur, qui sort du
    // plein écran : on referme alors aussi la superposition.
    const surChangement = () => {
      if (natifDemande.current && !document.fullscreenElement) fermer();
    };
    window.addEventListener('keydown', surTouche);
    document.addEventListener('fullscreenchange', surChangement);
    // La page derrière ne doit pas défiler sous la superposition.
    const debordement = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', surTouche);
      document.removeEventListener('fullscreenchange', surChangement);
      document.body.style.overflow = debordement;
    };
  }, [actif, fermer]);

  const basculer = useCallback(() => {
    if (actif) {
      fermer();
      return;
    }
    setActif(true);
    const page = document.documentElement;
    if (!document.fullscreenElement && document.fullscreenEnabled && page.requestFullscreen) {
      page
        .requestFullscreen()
        .then(() => {
          natifDemande.current = true;
        })
        .catch(() => undefined);
    }
  }, [actif, fermer]);

  return { ref, actif, repli: actif, basculer };
}

/** Classes de la superposition plein fenêtre. */
export const CLASSES_REPLI = 'fixed inset-0 z-[200] h-[100dvh] w-screen';

/** Bouton « Agrandir / Réduire », icône seule (le libellé est en info-bulle). */
export function BoutonPleinEcran({
  actif,
  onClick,
  className,
  libelle = 'la scène',
}: {
  actif: boolean;
  onClick: () => void;
  className?: string;
  /** Ce qu'on agrandit, pour l'info-bulle et les lecteurs d'écran. */
  libelle?: string;
}) {
  const texte = actif ? `Réduire ${libelle}` : `Agrandir ${libelle}`;
  const Icone = actif ? Minimize2 : Maximize2;
  return (
    <button
      type="button"
      onClick={onClick}
      title={texte}
      aria-label={texte}
      aria-pressed={actif}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-xl bg-white/90 text-night-700 shadow-soft ring-1 ring-night-100 backdrop-blur transition hover:bg-white hover:text-lab-700',
        className,
      )}
    >
      <Icone className="h-4 w-4" strokeWidth={1.9} />
    </button>
  );
}
