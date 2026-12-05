'use client';

import { type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Circle, Info, Lightbulb, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Briques de l'établi : elles se combinent dans les onglets du panneau ou
 * par-dessus la scène. Toutes suivent la palette Sénégal :
 *   vert = action / réussite · jaune = valeur vivante, surlignage · rouge = conséquence.
 */

// ── Titre de section du panneau ─────────────────────────────────────────
export function PanelSection({
  title,
  children,
  aside,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold uppercase tracking-wider text-sable-900">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

// ── Coach de démarrage (« Étape 1 sur 3 ») ──────────────────────────────
export type CoachStep = { title: string; text: string };

/**
 * Guide de prise en main façon « Touche un os » : 2-3 bulles courtes qui
 * apprennent le geste avant le contenu. Le TP décide quand l'afficher.
 */
export function CoachCard({
  steps,
  index,
  onNext,
  onSkip,
}: {
  steps: CoachStep[];
  index: number;
  onNext: () => void;
  onSkip: () => void;
}) {
  const reduce = useReducedMotion();
  const step = steps[index];
  if (!step) return null;
  const last = index === steps.length - 1;
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={index}
        role="dialog"
        aria-label={`Guide, étape ${index + 1} sur ${steps.length}`}
        initial={reduce ? false : { opacity: 0, y: 10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? undefined : { opacity: 0, y: -6 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="pointer-events-auto w-full max-w-sm rounded-2xl bg-sable-900 p-4 text-sable-50 shadow-card ring-1 ring-white/10"
      >
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-soleil-300">
          Étape {index + 1} sur {steps.length}
        </div>
        <div className="mt-1 font-display text-base font-bold">{step.title}</div>
        <p className="mt-1 text-sm leading-relaxed text-sable-200">{step.text}</p>
        <div className="mt-3 flex items-center justify-between">
          <button type="button" onClick={onSkip} className="min-h-touch text-xs text-sable-400 hover:text-sable-100">
            Passer le guide
          </button>
          <div className="flex items-center gap-3">
            <span className="flex gap-1" aria-hidden="true">
              {steps.map((_, i) => (
                <span key={i} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-4 bg-soleil-300' : 'w-1.5 bg-sable-600')} />
              ))}
            </span>
            <button
              type="button"
              onClick={last ? onSkip : onNext}
              className="min-h-touch rounded-xl bg-soleil-300 px-4 text-sm font-semibold text-soleil-900 transition hover:bg-soleil-200"
            >
              {last ? 'C’est parti' : 'Suivant'}
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// ── Bandeau de conséquence (posé sur la scène) ──────────────────────────
export function ConsequenceBanner({
  tone,
  title,
  children,
  action,
  onClose,
}: {
  tone: 'success' | 'danger' | 'info';
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  onClose?: () => void;
}) {
  const reduce = useReducedMotion();
  const styles = {
    success: { box: 'bg-lab-50 ring-lab-200 text-lab-900', icon: <CheckCircle2 className="h-5 w-5 text-lab-600" /> },
    danger: { box: 'bg-hibiscus-50 ring-hibiscus-200 text-hibiscus-900', icon: <AlertTriangle className="h-5 w-5 text-hibiscus-600" /> },
    info: { box: 'bg-white ring-sable-300 text-sable-900', icon: <Info className="h-5 w-5 text-lab-600" /> },
  }[tone];
  return (
    <motion.div
      role={tone === 'danger' ? 'alert' : 'status'}
      initial={reduce ? false : { opacity: 0, y: -10 }}
      animate={
        reduce || tone !== 'danger'
          ? { opacity: 1, y: 0 }
          : { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
      }
      transition={{ duration: 0.45 }}
      className={cn('pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl p-3 shadow-card ring-1', styles.box)}
    >
      <span className="mt-0.5 shrink-0">{styles.icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold">{title}</div>
        {children ? <div className="mt-0.5 text-[13px] leading-relaxed opacity-90">{children}</div> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
      {onClose ? (
        <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-7 w-7 place-items-center rounded-lg opacity-60 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </motion.div>
  );
}

// ── Ligne de calcul vivante : I = U ÷ R = 6,0 ÷ 30 = 0,200 A ────────────
export type MathToken = string | { v: string; live?: boolean; tone?: 'result' | 'danger' };

/**
 * Formule dont les nombres viennent de la scène. Les valeurs `live` sont
 * surlignées en jaune soleil et « clignent » quand elles changent.
 */
export function MathLine({ tokens, size = 'md' }: { tokens: MathToken[]; size?: 'md' | 'lg' }) {
  const reduce = useReducedMotion();
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl bg-white px-3 py-2 font-mono ring-1 ring-sable-300',
        size === 'lg' ? 'text-base' : 'text-sm',
      )}
    >
      {tokens.map((t, i) => {
        if (typeof t === 'string') return <span key={i} className="text-sable-800">{t}</span>;
        const cls =
          t.tone === 'danger'
            ? 'bg-hibiscus-100 text-hibiscus-800'
            : t.tone === 'result'
              ? 'bg-lab-100 font-bold text-lab-800'
              : t.live
                ? 'bg-soleil-200 text-soleil-900'
                : 'text-sable-900';
        return (
          <motion.span
            key={`${i}-${t.v}`}
            initial={reduce || !t.live ? false : { backgroundColor: '#FDEF42' }}
            animate={{ backgroundColor: 'rgba(0,0,0,0)' }}
            transition={{ duration: 0.6 }}
            className={cn('rounded px-1 tabular-nums', cls)}
          >
            {t.v}
          </motion.span>
        );
      })}
    </div>
  );
}

// ── Tableau de mesures avec la ligne courante surlignée ─────────────────
export function ValueTable({
  columns,
  rows,
  highlight,
  empty,
}: {
  columns: string[];
  rows: (string | number)[][];
  /** Index de la ligne à surligner (ex. la ligne qui correspond au réglage actuel). */
  highlight?: number | null;
  empty?: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-sable-300">
      <table className="w-full text-sm">
        <thead className="bg-sable-200 text-[11px] uppercase tracking-wider text-sable-700">
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col" className="px-3 py-1.5 text-left font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-3 text-center text-xs text-sable-600">
                {empty ?? 'Aucune mesure pour l’instant.'}
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i} className={cn('border-t border-sable-200 transition-colors', i === highlight && 'bg-soleil-100')}>
                {r.map((cell, j) => (
                  <td key={j} className="px-3 py-1.5 font-mono tabular-nums text-sable-900">
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

// ── Prédiction avant d'agir (Prédire → Observer → Expliquer) ────────────
export function PredictionChips<K extends string>({
  question,
  options,
  value,
  onChange,
  revealed,
  correct,
  verdict,
}: {
  question: string;
  options: { key: K; label: string }[];
  value: K | null;
  onChange: (k: K) => void;
  /** Vrai quand l'élève a manipulé : on montre si sa prédiction tient. */
  revealed?: boolean;
  correct?: K;
  verdict?: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-soleil-50 p-3 ring-1 ring-soleil-200">
      <div className="flex items-start gap-2">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-soleil-700" />
        <div className="text-sm font-semibold text-soleil-900">{question}</div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => {
          const chosen = value === o.key;
          const isRight = revealed && correct === o.key;
          const isWrong = revealed && chosen && correct !== o.key;
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={chosen}
              disabled={revealed}
              onClick={() => onChange(o.key)}
              className={cn(
                'min-h-[36px] rounded-full px-3 text-xs font-semibold ring-1 transition',
                isRight
                  ? 'bg-lab-500 text-white ring-lab-500'
                  : isWrong
                    ? 'bg-hibiscus-100 text-hibiscus-800 ring-hibiscus-300'
                    : chosen
                      ? 'bg-sable-900 text-white ring-sable-900'
                      : 'bg-white text-sable-800 ring-sable-300 hover:ring-sable-500',
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {revealed && verdict ? <div className="mt-2 text-[13px] leading-relaxed text-soleil-900">{verdict}</div> : null}
    </div>
  );
}

// ── Objectifs de la leçon, cochés en direct ─────────────────────────────
export function GoalChecklist({ goals }: { goals: { label: string; done: boolean }[] }) {
  const reduce = useReducedMotion();
  return (
    <ul className="space-y-1.5">
      {goals.map((g) => (
        <li key={g.label} className="flex items-start gap-2 text-sm">
          {g.done ? (
            <motion.span initial={reduce ? false : { scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-lab-600" />
            </motion.span>
          ) : (
            <Circle className="mt-0.5 h-4 w-4 text-sable-400" />
          )}
          <span className={g.done ? 'text-sable-600 line-through decoration-lab-500/50' : 'text-sable-900'}>{g.label}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Fiche d'un composant (onglet « Pièces ») ────────────────────────────
export function PartFiche({
  name,
  symbol,
  role,
  remember,
  live,
}: {
  name: string;
  /** Petit schéma normalisé (SVG) du composant. */
  symbol?: ReactNode;
  role: ReactNode;
  remember?: ReactNode;
  /** Valeur actuelle dans la scène (« 6 V », « 0,200 A »). */
  live?: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-sable-300">
      <div className="flex items-center gap-3">
        {symbol ? <div className="grid h-12 w-16 shrink-0 place-items-center rounded-xl bg-sable-100 text-sable-900">{symbol}</div> : null}
        <div className="min-w-0 flex-1">
          <div className="font-display text-base font-bold text-sable-900">{name}</div>
          {live ? <div className="font-mono text-xs text-lab-700">en ce moment : {live}</div> : null}
        </div>
      </div>
      <div className="mt-2 text-sm leading-relaxed text-sable-800">{role}</div>
      {remember ? (
        <div className="mt-2 rounded-xl bg-lab-50 px-3 py-2 text-[13px] text-lab-900 ring-1 ring-lab-100">
          <span className="font-semibold">À retenir : </span>
          {remember}
        </div>
      ) : null}
    </div>
  );
}
