'use client';

import Link from 'next/link';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Beaker,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudOff,
  Play,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { AssignmentDto, AttemptDto, SimulationDto } from '@senlabvisa/shared-types';
import { LabShell } from '@/components/lab/lab-shell';
import { LabBadge } from '@/components/lab/lab-badge';
import { LabBreadcrumb } from '@/components/lab/breadcrumb';
import { PanelCard } from '@/components/lab/section';
import { ParticleField } from '@/components/lab/motion/particle-field';
import { MoleculeLoader } from '@/components/lab/motion/molecule-loader';
import { PageTransition } from '@/components/lab/motion/page-transition';
import { EASE } from '@/lib/motion';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/cn';
import {
  completeAttemptOfflineFirst,
  startAttemptOfflineFirst,
} from '@/lib/sync-queue';
import { getModule } from '@/simulations/registry';
import { imageUrl, organesDuTp } from '@/lib/anatomie/organes';
import { CollabPanel } from '@/components/lab/collab-panel';
import { BoutonPleinEcran, CLASSES_REPLI, usePleinEcran } from '@/components/lab/plein-ecran';

export default function TpPage({ params }: { params: { slug: string } }) {
  return (
    <LabShell allowedRoles={['student']}>
      <TpContent slug={params.slug} />
      <CollabPanelHook slug={params.slug} />
    </LabShell>
  );
}

function CollabPanelHook({ slug }: { slug: string }) {
  const { user } = useAuth();
  if (!user) return null;
  return <CollabPanel slug={slug} hostId={user.id} />;
}

type Phase = 'idle' | 'running' | 'completed' | 'error';

function TpContent({ slug }: { slug: string }) {
  const router = useRouter();
  const { token, user } = useAuth();
  const Module = getModule(slug);

  const [sim, setSim] = useState<SimulationDto | null>(null);
  const [assignment, setAssignment] = useState<AssignmentDto | null>(null);
  const [attempt, setAttempt] = useState<AttemptDto | null>(null);
  const [isLocalAttempt, setIsLocalAttempt] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!token) return;
    api.simulations
      .getBySlug(token, slug)
      .then(setSim)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erreur'));
  }, [token, slug]);

  useEffect(() => {
    if (!token || !sim) return;
    api.classes
      .myAssignments(token)
      .then((all) => {
        const match = all.find((a) => a.simulationId === sim.id);
        setAssignment(match ?? null);
      })
      .catch(() => undefined);
  }, [token, sim]);

  useEffect(() => {
    if (phase !== 'running' || startedAtRef.current === null) return;
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current!) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);

  const start = useCallback(async () => {
    if (!token || !sim) return;
    setBusy(true);
    setError(null);
    try {
      const { attempt: a, local } = await startAttemptOfflineFirst(token, sim.id);
      setAttempt(a);
      setIsLocalAttempt(local);
      startedAtRef.current = Date.now();
      setElapsed(0);
      setPhase('running');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
      setPhase('error');
    } finally {
      setBusy(false);
    }
  }, [token, sim]);

  const completeWithScore = useCallback(
    async (dataJson: Record<string, unknown>, score: number) => {
      if (!token || !attempt) return;
      setBusy(true);
      setError(null);
      try {
        const { attempt: completed, local } = await completeAttemptOfflineFirst(
          token,
          attempt.id,
          isLocalAttempt,
          score,
          { ...dataJson, elapsedSeconds: elapsed },
        );
        setAttempt(completed);
        setIsLocalAttempt(local);
        setPhase('completed');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erreur');
      } finally {
        setBusy(false);
      }
    },
    [token, attempt, isLocalAttempt, elapsed],
  );

  const validateFallback = useCallback(async () => {
    const penalty = Math.min(30, Math.floor(elapsed / 30));
    const score = Math.max(50, 100 - penalty);
    await completeWithScore({ shell: 'generic-mvp' }, score);
  }, [completeWithScore, elapsed]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const reset = () => {
    setAttempt(null);
    setIsLocalAttempt(false);
    setElapsed(0);
    startedAtRef.current = null;
    setPhase('idle');
  };

  const isCourseMode = useMemo(() => assignment !== null, [assignment]);

  if (!user) return null;

  // ============================
  // PHASE 1 — Idle (avant démarrage)
  // ============================
  if (phase === 'idle') {
    return (
      <IdleView
        sim={sim}
        assignment={assignment}
        isCourseMode={isCourseMode}
        error={error}
        busy={busy}
        onStart={start}
      />
    );
  }

  // ============================
  // PHASE 3 — Completed
  // ============================
  if (phase === 'completed') {
    return (
      <CompletedView
        sim={sim}
        attempt={attempt}
        elapsed={elapsed}
        isLocalAttempt={isLocalAttempt}
        isCourseMode={isCourseMode}
        formatTime={formatTime}
        onReplay={reset}
        onBack={() => router.push('/student/tps' as Route)}
        user={user}
      />
    );
  }

  // ============================
  // PHASE 2 — Running : la simulation, en grand, sans habillage
  // ============================
  return (
    <TpEnCours
      sim={sim}
      Module={Module}
      elapsed={formatTime(elapsed)}
      isLocalAttempt={isLocalAttempt}
      error={error}
      busy={busy}
      onComplete={completeWithScore}
      onValidateFallback={validateFallback}
      onReset={reset}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────
// Idle view — avant de démarrer le TP
// ─────────────────────────────────────────────────────────────────────
function IdleView({
  sim,
  assignment,
  isCourseMode,
  error,
  busy,
  onStart,
}: {
  sim: SimulationDto | null;
  assignment: AssignmentDto | null;
  isCourseMode: boolean;
  error: string | null;
  busy: boolean;
  onStart: () => void;
}) {
  return (
    <PageTransition className="mx-auto w-full max-w-3xl space-y-4">
      <LabBreadcrumb
        items={[
          { label: 'Mes TPs', href: '/student/tps' as Route },
          { label: sim?.title ?? '…' },
        ]}
      />

      {sim ? (
        <PanelCard padding="lg" className="relative overflow-hidden bg-lab-mesh">
          <ParticleField count={12} variant="lab" />
          <div className="relative z-10 flex flex-wrap items-center gap-4">
            <motion.span
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ ...EASE.spring, delay: 0.1 }}
              className="grid h-14 w-14 place-items-center rounded-2xl bg-lab-gradient text-white shadow-lab-glow text-2xl"
            >
              {subjectEmoji(sim.subject)}
            </motion.span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <LabBadge tone={subjectTone(sim.subject)}>{sim.subject ?? 'STEM'}</LabBadge>
                <LabBadge tone="virtual">Niveau {sim.targetGrade}</LabBadge>
                {isCourseMode ? (
                  <LabBadge tone="certified">
                    <BookOpen className="h-3 w-3" /> Mes cours
                  </LabBadge>
                ) : null}
                {assignment?.dueAt ? (
                  <LabBadge tone="demand">
                    <Clock className="h-3 w-3" /> à rendre le{' '}
                    {new Date(assignment.dueAt).toLocaleDateString('fr-FR')}
                  </LabBadge>
                ) : null}
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold text-night-900 md:text-3xl">
                {sim.title}
              </h1>
            </div>
            {busy ? (
              <MoleculeLoader size={48} label="Démarrage du TP…" />
            ) : (
              <motion.button
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={onStart}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-lab-gradient px-6 text-sm font-semibold text-white shadow-lab-glow transition hover:opacity-95"
              >
                <Play className="h-4 w-4" />
                Commencer le TP
              </motion.button>
            )}
          </div>
        </PanelCard>
      ) : (
        <PanelCard padding="lg">
          <div className="h-8 w-2/3 animate-pulse rounded-full bg-night-100" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded-full bg-night-100" />
        </PanelCard>
      )}

      {error ? (
        <div role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-200">
          {error}
        </div>
      ) : null}

      <OrganesDeCeTp slug={sim?.slug} />
    </PageTransition>
  );
}

/**
 * Renvoi vers l'atlas depuis un TP.
 *
 * Le lien existait dans l'autre sens seulement : l'atlas proposait ses TP, mais
 * un élève lancé dans « la circulation sanguine » n'apprenait jamais qu'une
 * fiche cœur complète l'attendait. Placé avant le démarrage, c'est une
 * révision ; pendant le TP, ce serait une distraction.
 */
function OrganesDeCeTp({ slug }: { slug?: string }) {
  const organes = slug ? organesDuTp(slug) : [];
  if (organes.length === 0) return null;

  return (
    <PanelCard>
      <p className="font-display text-sm font-bold text-night-900">
        {organes.length > 1 ? 'Ces organes' : 'Cet organe'} en 3D avant de commencer
      </p>
      <p className="mt-0.5 text-xs text-night-500">
        Fais-{organes.length > 1 ? 'les' : 'le'} tourner dans l’atlas, puis reviens lancer le TP.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {organes.map((organe) => (
          <Link
            key={organe.id}
            href={`/atlas/${organe.id}` as Route}
            className="group inline-flex items-center gap-2 rounded-2xl bg-night-50/70 py-1.5 pl-1.5 pr-3 transition hover:bg-lab-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl(organe.id, 'thumb')}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              className="h-8 w-8 object-contain"
            />
            <span className="text-sm font-semibold text-night-800 group-hover:text-lab-700">
              {organe.nom}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-night-400 transition group-hover:translate-x-0.5 group-hover:text-lab-700" />
          </Link>
        ))}
      </div>
    </PanelCard>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Completed view — après validation
// ─────────────────────────────────────────────────────────────────────
function CompletedView({
  sim,
  attempt,
  elapsed,
  isLocalAttempt,
  isCourseMode,
  formatTime,
  onReplay,
  onBack,
  user,
}: {
  sim: SimulationDto | null;
  attempt: AttemptDto | null;
  elapsed: number;
  isLocalAttempt: boolean;
  isCourseMode: boolean;
  formatTime: (s: number) => string;
  onReplay: () => void;
  onBack: () => void;
  user: { id: string; identifier: string; fullName: string; role: string } | null;
}) {
  return (
    <PageTransition className="mx-auto w-full max-w-2xl">
      <PanelCard padding="lg" className="relative overflow-hidden">
        <ParticleField count={20} variant="subtle" />
        <div className="relative z-10 space-y-4 text-center">
          <motion.span
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ ...EASE.spring, delay: 0.1 }}
            className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-mint text-mintInk"
          >
            <CheckCircle2 className="h-10 w-10" />
          </motion.span>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...EASE.smooth, delay: 0.3 }}
          >
            <h1 className="font-display text-3xl font-bold text-night-900">Bravo !</h1>
            <p className="mt-1 text-sm text-night-500">
              {sim?.title ? `Ton TP « ${sim.title} » est enregistré.` : 'Ton TP est enregistré.'}
            </p>
          </motion.div>
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...EASE.spring, delay: 0.5 }}
            className="mx-auto inline-flex items-baseline gap-1 rounded-3xl bg-lab-mesh px-8 py-4 ring-1 ring-lab-100"
          >
            <span className="font-display text-5xl font-bold text-lab-700">{attempt?.score ?? 0}</span>
            <span className="text-base font-medium text-lab-700/70">/100</span>
          </motion.div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-night-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Durée : {formatTime(elapsed)}
            </span>
            {isCourseMode ? (
              <LabBadge tone="certified">
                <BookOpen className="h-3 w-3" /> Mode cours
              </LabBadge>
            ) : null}
            {isLocalAttempt ? (
              <LabBadge tone="demand">
                <CloudOff className="h-3 w-3" />
                Sync au retour réseau
              </LabBadge>
            ) : null}
          </div>
          {isCourseMode ? (
            <p className="mx-auto max-w-md text-xs text-night-500">
              Score auto enregistré. Ton enseignant·e recevra le détail et publiera la note finale.
            </p>
          ) : null}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
            className="flex flex-wrap justify-center gap-3 pt-2"
          >
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onBack}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-night-900 ring-1 ring-night-200 transition hover:bg-night-50"
            >
              Retour aux TPs
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onReplay}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-lab-gradient px-5 text-sm font-semibold text-white shadow-lab-glow transition hover:opacity-95"
            >
              <RotateCcw className="h-4 w-4" />
              Recommencer
            </motion.button>
            {!isLocalAttempt && attempt && sim && user && (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={async () => {
                  const { generateAttemptReport } = await import('@/lib/pdf-report');
                  generateAttemptReport(attempt, sim, user);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white shadow-soft transition hover:bg-emerald-700"
                title="Télécharger le rapport en PDF"
              >
                📄 Télécharger PDF
              </motion.button>
            )}
          </motion.div>
        </div>
      </PanelCard>
    </PageTransition>
  );
}

// ─────────────────────────────────────────────────────────────────────
// TP en cours — la simulation pleine largeur, agrandissable
// ─────────────────────────────────────────────────────────────────────

/**
 * Pendant le TP, rien que la simulation.
 *
 * Chaque module porte déjà sa démarche (amorce, hypothèse, manipulation,
 * mesures, QCM) : l'ancienne coque en cinq étapes génériques la répétait avec
 * des textes passe-partout, et la colonne de guide et de chat mangeait la
 * moitié de l'écran. La scène prend maintenant toute la largeur, et le bouton
 * « Agrandir » passe tout le TP en plein écran.
 */
function TpEnCours({
  sim,
  Module,
  elapsed,
  isLocalAttempt,
  error,
  busy,
  onComplete,
  onValidateFallback,
  onReset,
}: {
  sim: SimulationDto | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Module: any;
  elapsed: string;
  isLocalAttempt: boolean;
  error: string | null;
  busy: boolean;
  onComplete: (data: Record<string, unknown>, score: number) => Promise<void>;
  onValidateFallback: () => Promise<void>;
  onReset: () => void;
}) {
  const pleinEcran = usePleinEcran<HTMLDivElement>();

  return (
    <PageTransition>
      <div
        ref={pleinEcran.ref}
        className={cn(
          'space-y-3',
          pleinEcran.actif && 'overflow-y-auto bg-[#FAF7F0] p-3 sm:p-4',
          pleinEcran.repli && CLASSES_REPLI,
        )}
      >
        <motion.header
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={EASE.smooth}
          className="relative flex flex-wrap items-center gap-2 overflow-hidden rounded-3xl bg-night-900 px-4 py-2.5 text-white"
        >
          <div className="relative z-10 min-w-0 flex-1">
            <div className="truncate font-display text-base font-semibold">
              {sim?.title ?? 'Chargement…'}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span className="font-mono">{elapsed}</span>
              </span>
              {isLocalAttempt ? (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <CloudOff className="h-3 w-3" />
                  Hors-ligne
                </span>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onReset}
            disabled={busy}
            title="Recommencer le TP"
            aria-label="Recommencer le TP"
            className="relative z-10 grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white disabled:opacity-30"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <BoutonPleinEcran
            actif={pleinEcran.actif}
            onClick={pleinEcran.basculer}
            libelle="le TP"
            className="relative z-10 bg-white/10 text-white ring-white/10 hover:bg-white/20 hover:text-white"
          />
          {!Module ? (
            <button
              type="button"
              onClick={onValidateFallback}
              disabled={busy}
              className="relative z-10 inline-flex h-9 items-center gap-1.5 rounded-lg bg-lab-500 px-4 text-xs font-semibold text-white shadow-lab-glow transition hover:bg-lab-600 disabled:opacity-50"
            >
              {busy ? 'Envoi…' : 'Valider le TP'}
            </button>
          ) : null}
        </motion.header>

        {error ? (
          <div role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-200">
            {error}
          </div>
        ) : null}

        {Module && sim ? (
          <div data-tp-module className="overflow-hidden rounded-3xl bg-white ring-1 ring-night-100">
            <Module
              title={sim.title}
              subject={sim.subject}
              targetGrade={sim.targetGrade}
              onComplete={onComplete}
              busy={busy}
            />
          </div>
        ) : (
          <SansModule onValidate={onValidateFallback} busy={busy} />
        )}
      </div>
    </PageTransition>
  );
}

/** TP encore sans simulateur : on permet seulement de valider sa participation. */
function SansModule({ onValidate, busy }: { onValidate: () => Promise<void>; busy: boolean }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-lab-200 bg-lab-50 p-8 text-center">
      <Beaker className="mx-auto h-10 w-10 text-lab-500" />
      <p className="mt-3 font-display text-lg font-semibold text-night-900">
        Simulateur en cours d&apos;intégration
      </p>
      <button
        type="button"
        onClick={onValidate}
        disabled={busy}
        className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-lab-gradient px-4 text-sm font-semibold text-white shadow-lab-glow transition hover:opacity-95 disabled:opacity-50"
      >
        <CheckCircle2 className="h-4 w-4" />
        {busy ? 'Envoi…' : 'Valider ma participation'}
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────
function subjectTone(
  subject?: string | null,
): 'maths' | 'physique' | 'svt' | 'info' | 'techno' | 'neutral' {
  if (!subject) return 'neutral';
  const s = subject.toLowerCase();
  if (s.includes('math')) return 'maths';
  if (s.includes('physique') || s.includes('chimie')) return 'physique';
  if (s.includes('svt')) return 'svt';
  if (s.includes('info')) return 'info';
  if (s.includes('techno')) return 'techno';
  return 'neutral';
}

function subjectEmoji(subject?: string | null): string {
  const tone = subjectTone(subject);
  return {
    maths: '∑',
    physique: '⚛︎',
    svt: '🌱',
    info: '⌨︎',
    techno: '⚙︎',
    neutral: '🧪',
  }[tone];
}
