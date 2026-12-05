'use client';

import { type ReactNode, useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * <LabWorkbench> — l'« établi » commun des TP Sen Lab Visa.
 *
 * Principe pédagogique (inspiré des leçons 3D interactives type Electronics 101
 * ou Easy Anat) : la manipulation et l'explication sont visibles EN MÊME TEMPS.
 *
 *   ┌───────────────────────────────┬──────────────────┐
 *   │ scène 3D (paillasse)          │ panneau à onglets│
 *   │  + bandeau de conséquence     │  Leçon · Pièces  │
 *   │  + guide (coach) au 1er usage │  Schéma · Calculs│
 *   │  + commandes en bas           │  (valeurs vivantes)
 *   ├───────────────────────────────┴──────────────────┤
 *   │ bande des micro-leçons (1 · 2 · 3 · 4 · 5)       │
 *   └──────────────────────────────────────────────────┘
 *
 * Le composant est « contrôlé » : le TP garde tout l'état (leçon courante,
 * onglet, leçons terminées) et fournit le contenu. L'établi ne fait que la mise
 * en page, les transitions et l'accessibilité (tablist, aria-current…).
 */

/**
 * Les étiquettes 3D de drei (<Html>) prennent un z-index jusqu'à 16 777 271 :
 * les calques de l'établi posés sur la scène doivent passer au-dessus.
 */
const OVER_HTML = 16_777_280;

export type WorkbenchLesson = {
  id: string;
  /** Titre court affiché dans la bande (« Le rhéostat freine »). */
  title: string;
  /** Petit pictogramme (élément lucide-react déjà rendu). */
  icon?: ReactNode;
};

export type WorkbenchTab = {
  id: string;
  label: string;
  content: ReactNode;
  /** Pastille d'attention (ex. « ! » quand un calcul vient de changer). */
  dot?: boolean;
};

export type LabWorkbenchProps = {
  /** Sur-titre : matière · niveau. */
  kicker: string;
  title: string;
  /** Scène 3D (déjà chargée en dynamic, ssr:false). */
  scene: ReactNode;
  /** Éléments posés par-dessus la scène, en haut (bandeau de conséquence…). */
  sceneTop?: ReactNode;
  /** Éléments posés par-dessus la scène, au centre-bas (coach de démarrage). */
  sceneCoach?: ReactNode;
  /** Commandes en bas de la scène (curseurs, bouton « relever »). */
  sceneControls?: ReactNode;
  /** Aide de navigation 3D (« glisse pour tourner · molette pour zoomer »). */
  sceneHint?: string;
  tabs: WorkbenchTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  lessons: WorkbenchLesson[];
  currentLesson: number;
  completedLessons: ReadonlySet<string>;
  onLessonChange: (index: number) => void;
  /** Action principale à droite de l'en-tête (ex. « Valider le TP »). */
  headerAction?: ReactNode;
};

export function LabWorkbench({
  kicker,
  title,
  scene,
  sceneTop,
  sceneCoach,
  sceneControls,
  sceneHint,
  tabs,
  activeTab,
  onTabChange,
  lessons,
  currentLesson,
  completedLessons,
  onLessonChange,
  headerAction,
}: LabWorkbenchProps) {
  const reduce = useReducedMotion();
  const tabsId = useId();
  const done = completedLessons.size;
  const active = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  return (
    <div className="overflow-hidden rounded-3xl bg-sable-100 text-sable-900 ring-1 ring-sable-300">
      <div aria-hidden="true" className="h-1 bg-drapeau" />

      {/* ── En-tête ─────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center gap-3 border-b border-sable-300 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lab-700">{kicker}</div>
          <h2 className="truncate font-display text-lg font-bold text-sable-900">{title}</h2>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <div className="text-[11px] text-sable-600">Leçons terminées</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sable-900">
              {done}/{lessons.length}
            </div>
          </div>
          <div
            className="h-2 w-28 overflow-hidden rounded-full bg-sable-300"
            role="progressbar"
            aria-label="Progression du TP"
            aria-valuemin={0}
            aria-valuemax={lessons.length}
            aria-valuenow={done}
          >
            <motion.div
              className="h-full rounded-full bg-lab-500"
              initial={false}
              animate={{ width: `${(done / Math.max(1, lessons.length)) * 100}%` }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 24 }}
            />
          </div>
          {headerAction}
        </div>
      </header>

      {/* ── Scène + panneau ─────────────────────────────────────── */}
      <div className="grid xl:grid-cols-[minmax(0,1fr)_400px]">
        <section
          aria-label="Paillasse 3D"
          className="relative min-h-[480px] bg-sable-200 bg-paillasse bg-[length:24px_24px] xl:min-h-[600px]"
        >
          <div className="absolute inset-0">{scene}</div>

          {sceneTop ? (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-col items-start gap-2" style={{ zIndex: OVER_HTML + 1 }}>
              {sceneTop}
            </div>
          ) : null}

          {sceneCoach ? (
            <div className="pointer-events-none absolute inset-x-3 bottom-28 flex justify-center" style={{ zIndex: OVER_HTML + 2 }}>
              {sceneCoach}
            </div>
          ) : null}

          {sceneControls || sceneHint ? (
            <div className="absolute inset-x-3 bottom-3 flex flex-col items-center gap-2" style={{ zIndex: OVER_HTML }}>
              {sceneHint ? (
                <span className="pointer-events-none rounded-full bg-sable-900/80 px-3 py-1 text-[11px] text-sable-100">
                  {sceneHint}
                </span>
              ) : null}
              {sceneControls ? (
                <div className="w-full rounded-2xl bg-white/95 p-3 shadow-card ring-1 ring-sable-300 backdrop-blur">
                  {sceneControls}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        <aside className="flex min-h-0 flex-col border-t border-sable-300 bg-sable-50 xl:max-h-[600px] xl:border-l xl:border-t-0">
          <div role="tablist" aria-label="Panneaux du TP" className="flex gap-1 border-b border-sable-300 px-3 pt-2">
            {tabs.map((t) => {
              const isActive = t.id === active.id;
              return (
                <button
                  key={t.id}
                  id={`${tabsId}-tab-${t.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`${tabsId}-panel`}
                  onClick={() => onTabChange(t.id)}
                  className={cn(
                    'relative min-h-touch px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider transition',
                    isActive ? 'text-lab-700' : 'text-sable-600 hover:text-sable-900',
                  )}
                >
                  {t.label}
                  {t.dot && !isActive ? (
                    <span aria-hidden="true" className="absolute right-1 top-2 h-1.5 w-1.5 rounded-full bg-soleil-500" />
                  ) : null}
                  {isActive ? (
                    <motion.span
                      layoutId={`${tabsId}-underline`}
                      className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-lab-500"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div
            id={`${tabsId}-panel`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-tab-${active.id}`}
            className="min-h-0 flex-1 overflow-y-auto p-4"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                {active.content}
              </motion.div>
            </AnimatePresence>
          </div>
        </aside>
      </div>

      <LessonStrip
        lessons={lessons}
        current={currentLesson}
        completed={completedLessons}
        onChange={onLessonChange}
      />
    </div>
  );
}

/** Bande des micro-leçons, en bas de l'établi. Navigation libre, ✓ quand réussie. */
function LessonStrip({
  lessons,
  current,
  completed,
  onChange,
}: {
  lessons: WorkbenchLesson[];
  current: number;
  completed: ReadonlySet<string>;
  onChange: (index: number) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <nav aria-label="Leçons du TP" className="flex items-stretch gap-2 border-t border-sable-300 bg-sable-100 p-3">
      <button
        type="button"
        aria-label="Leçon précédente"
        disabled={current === 0}
        onClick={() => onChange(current - 1)}
        className="grid min-h-touch w-10 shrink-0 place-items-center rounded-xl text-sable-700 ring-1 ring-sable-300 transition hover:bg-white disabled:opacity-40"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <ol className="no-scrollbar flex flex-1 gap-2 overflow-x-auto">
        {lessons.map((l, idx) => {
          const isCurrent = idx === current;
          const isDone = completed.has(l.id);
          return (
            <li key={l.id} className="min-w-[150px] flex-1">
              <button
                type="button"
                onClick={() => onChange(idx)}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'relative flex h-full w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition',
                  isCurrent
                    ? 'bg-white font-semibold text-sable-900 shadow-soft ring-2 ring-lab-500'
                    : 'bg-white/60 text-sable-700 ring-1 ring-sable-300 hover:bg-white',
                )}
              >
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-bold',
                    isDone ? 'bg-lab-500 text-white' : isCurrent ? 'bg-soleil-300 text-soleil-900' : 'bg-sable-200 text-sable-700',
                  )}
                >
                  {isDone ? (
                    <motion.span
                      initial={reduce ? false : { scale: 0.4, rotate: -30 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </motion.span>
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="line-clamp-2 leading-tight">{l.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        aria-label="Leçon suivante"
        disabled={current === lessons.length - 1}
        onClick={() => onChange(current + 1)}
        className="grid min-h-touch w-10 shrink-0 place-items-center rounded-xl bg-lab-600 text-white transition hover:bg-lab-700 disabled:opacity-40"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
