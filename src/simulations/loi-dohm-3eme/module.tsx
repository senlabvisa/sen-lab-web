'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { ArrowRight, Calculator, CheckCircle2, Gauge, Plug, Save, Shirt, Waves, Zap } from 'lucide-react';
import type { SimulationModuleProps } from '@senlabvisa/shared-types';
import { Button } from '@/components/ui/button';
import { NarrationButton } from '@/components/lab/narration-button';
import {
  CoachCard,
  ConsequenceBanner,
  GoalChecklist,
  LabWorkbench,
  MathLine,
  PanelSection,
  PartFiche,
  PredictionChips,
  ValueTable,
  type CoachStep,
  type WorkbenchLesson,
} from '@/components/lab/workbench';
import type { OhmFocus, OhmPart } from './ohm-scene';
import { ChateauDeau, SchemaCircuit } from './visuels';

/**
 * TP — Loi d'Ohm (3ème, Physique-Chimie), version « établi ».
 *
 * Au lieu d'un parcours en écrans successifs, l'élève reste sur UNE paillasse
 * 3D et avance par 5 micro-leçons. Chaque leçon suit Prédire → Observer →
 * Expliquer : une prédiction rapide, un défi qui se coche tout seul quand la
 * scène atteint l'état voulu, puis une explication qui réagit aux réglages.
 * Les onglets du panneau (Leçon, Pièces, Schéma, Calculs) montrent les MÊMES
 * valeurs que la scène, en direct.
 *
 *   1. Le courant circule        — monter la tension, voir le débit augmenter
 *   2. Le rhéostat freine        — explorer les deux extrêmes du rhéostat
 *   3. Où brancher l'ampèremètre ? — conséquence d'un mauvais branchement
 *   4. La caractéristique        — relever 4 couples (I ; U), voir la droite
 *   5. Le fer du tailleur        — appliquer U = R × I (contexte Woyofal)
 *
 * Physique : I = E / (R + R_rhéostat), U = R × I, R = 20 Ω.
 */

const OhmScene = dynamic(() => import('./ohm-scene'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-sable-600">Installation de la paillasse…</div>
  ),
});

const R_OHM = 20;
const RH_MAX = 30;
const MIN_POINTS = 4;
const MAX_POINTS = 8;
const FER_U = 230;
const FER_R = 46;
const FER_I = FER_U / FER_R; // 5 A

type Point = { i: number; u: number; e: number; rh: number };
type TabId = 'lecon' | 'pieces' | 'schema' | 'calculs';
type Pred1 = 'plus-vite' | 'moins-vite' | 'pareil';
type Pred3 = 'normal' | 'zero' | 'fusible';
type Pred4 = 'double' | 'pareil' | 'moitie';

const LESSONS: WorkbenchLesson[] = [
  { id: 'courant', title: 'Le courant circule', icon: <Zap className="h-4 w-4" /> },
  { id: 'rheostat', title: 'Le rhéostat freine', icon: <Waves className="h-4 w-4" /> },
  { id: 'branchement', title: 'Où brancher l’ampèremètre ?', icon: <Plug className="h-4 w-4" /> },
  { id: 'caracteristique', title: 'La caractéristique U = f(I)', icon: <Gauge className="h-4 w-4" /> },
  { id: 'fer', title: 'Le fer du tailleur', icon: <Shirt className="h-4 w-4" /> },
];

const COACH: CoachStep[] = [
  { title: 'Tourne la paillasse', text: 'Glisse avec la souris ou le doigt pour tourner. La molette ou deux doigts pour zoomer.' },
  { title: 'Touche une pièce', text: 'Clique sur le générateur, le rhéostat ou un appareil : sa fiche s’ouvre dans l’onglet Pièces.' },
  { title: 'Suis les 5 leçons', text: 'En bas, chaque petite leçon a un défi. Elle se coche toute seule quand tu l’as réussi.' },
];

const PARTS: { id: OhmPart; label: string }[] = [
  { id: 'generateur', label: 'Générateur' },
  { id: 'rheostat', label: 'Rhéostat' },
  { id: 'resistance', label: 'Conducteur ohmique' },
  { id: 'amperemetre', label: 'Ampèremètre' },
  { id: 'voltmetre', label: 'Voltmètre' },
];

const fmt = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
const parseNum = (s: string) => {
  const n = Number(s.replace(',', '.').trim());
  return Number.isFinite(n) && s.trim() !== '' ? n : null;
};

function physics(e: number, rh: number) {
  const i = e / (R_OHM + rh);
  return { i, u: R_OHM * i };
}

function slopeThroughOrigin(pts: Point[]): number | null {
  if (pts.length < 2) return null;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += p.u * p.i;
    den += p.i * p.i;
  }
  return den > 0 ? num / den : null;
}

export function LoiDohm3eme({ onComplete, busy }: SimulationModuleProps) {
  // ── Navigation ───────────────────────────────────────────────────────
  const [lesson, setLesson] = useState(0);
  const [tab, setTab] = useState<TabId>('lecon');
  const [coach, setCoach] = useState(0); // -1 = guide terminé
  const [submitted, setSubmitted] = useState(false);

  // ── Paillasse ────────────────────────────────────────────────────────
  const [e, setE] = useState(6);
  const [rh, setRh] = useState(10);
  const [points, setPoints] = useState<Point[]>([]);
  const [selected, setSelected] = useState<OhmPart | null>(null);
  const [focus, setFocus] = useState<OhmFocus>('none');

  // ── Leçon 1 · 2 ──────────────────────────────────────────────────────
  const [pred1, setPred1] = useState<Pred1 | null>(null);
  const [eMax, setEMax] = useState(6);
  const [rhSeen, setRhSeen] = useState({ min: false, max: false });

  // ── Leçon 3 : mauvais branchement ────────────────────────────────────
  const [pred3, setPred3] = useState<Pred3 | null>(null);
  const [fault, setFault] = useState(false);
  // Décharge du court-circuit : le courant s'engouffre ~1,8 s, puis le fusible
  // fond et plus rien ne passe.
  const [surge, setSurge] = useState(false);
  useEffect(() => {
    if (!fault) return;
    setSurge(true);
    const t = setTimeout(() => setSurge(false), 1800);
    return () => clearTimeout(t);
  }, [fault]);
  const [faultSeen, setFaultSeen] = useState(false);
  const [repaired, setRepaired] = useState(false);
  const [voltSeen, setVoltSeen] = useState(false);

  // ── Leçon 4 · 5 ──────────────────────────────────────────────────────
  const [pred4, setPred4] = useState<Pred4 | null>(null);
  const [ansR, setAnsR] = useState('');
  const [ansI, setAnsI] = useState('');
  const [checkR, setCheckR] = useState<boolean | null>(null);
  const [checkI, setCheckI] = useState<boolean | null>(null);

  const phys = useMemo(() => physics(e, rh), [e, rh]);
  // Fusible fondu : plus rien ne passe dans les appareils.
  const cur = fault ? { i: 0, u: 0 } : phys;
  const slope = useMemo(() => slopeThroughOrigin(points), [points]);

  useEffect(() => setEMax((m) => Math.max(m, e)), [e]);
  useEffect(() => {
    if (lesson !== 1) return;
    setRhSeen((s) => ({ min: s.min || rh === 0, max: s.max || rh === RH_MAX }));
  }, [rh, lesson]);

  // ── Défis : chaque leçon se coche quand la scène atteint l'état voulu ──
  const goals: { label: string; done: boolean }[][] = [
    [
      { label: 'Fais une prédiction', done: pred1 !== null },
      { label: 'Monte la tension du générateur jusqu’à 10 V ou plus', done: eMax >= 10 },
    ],
    [
      { label: 'Pousse le rhéostat à 0 Ω (aucun frein)', done: rhSeen.min },
      { label: 'Pousse le rhéostat à 30 Ω (frein maximal)', done: rhSeen.max },
    ],
    [
      { label: 'Fais une prédiction', done: pred3 !== null },
      { label: 'Mets le courant avec le montage d’Awa', done: faultSeen },
      { label: 'Répare : ampèremètre en série', done: repaired },
      { label: 'Observe le voltmètre en dérivation', done: voltSeen },
    ],
    [
      { label: 'Fais une prédiction', done: pred4 !== null },
      { label: `Relève au moins ${MIN_POINTS} couples (I ; U) différents`, done: points.length >= MIN_POINTS },
    ],
    [
      { label: 'Trouve la résistance R du conducteur', done: checkR === true },
      { label: 'Calcule l’intensité dans le fer du tailleur', done: checkI === true },
    ],
  ];
  const completed = useMemo(
    () => new Set(LESSONS.filter((_, k) => goals[k].every((g) => g.done)).map((l) => l.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pred1, eMax, rhSeen, pred3, faultSeen, repaired, voltSeen, pred4, points.length, checkR, checkI],
  );
  const lessonDone = completed.has(LESSONS[lesson].id);

  // Le bandeau « Leçon réussie » s'efface seul : il ne doit pas masquer la scène.
  const [cheer, setCheer] = useState<string | null>(null);
  useEffect(() => {
    if (!lessonDone) return;
    const id = LESSONS[lesson].id;
    setCheer(id);
    const t = setTimeout(() => setCheer((c) => (c === id ? null : c)), 3500);
    return () => clearTimeout(t);
  }, [lessonDone, lesson]);

  // ── Score (100 pts) ──────────────────────────────────────────────────
  const score = useMemo(() => {
    let s = 0;
    if (completed.has('courant')) s += 10;
    if (pred1 === 'plus-vite') s += 5;
    if (completed.has('rheostat')) s += 10;
    if (completed.has('branchement')) s += 10;
    if (pred3 === 'fusible') s += 10;
    s += Math.min(20, points.length * 5);
    if (pred4 === 'double') s += 5;
    if (checkR) s += 15;
    if (checkI) s += 15;
    return Math.min(100, s);
  }, [completed, pred1, pred3, pred4, points.length, checkR, checkI]);

  // ── Actions ──────────────────────────────────────────────────────────
  function pick(part: OhmPart) {
    setSelected(part);
    setTab('pieces');
    if (part === 'voltmetre' && lesson === 2 && repaired) setVoltSeen(true);
    if (coach === 1) setCoach(2);
  }

  function goLesson(k: number) {
    setLesson(k);
    setTab('lecon');
    setFocus('none');
    if (k !== 2) setFault(false);
  }

  const alreadyTaken = points.some((p) => Math.abs(p.i - cur.i) < 0.004);
  const canRecord = !fault && points.length < MAX_POINTS && !alreadyTaken && cur.i > 0.005;
  function recordPoint() {
    if (!canRecord) return;
    setPoints((prev) => [...prev, { i: cur.i, u: cur.u, e, rh }].sort((a, b) => a.i - b.i));
  }

  async function submit() {
    await onComplete(
      {
        shell: 'loi-dohm-3eme',
        version: '3.0-etabli',
        steps: {
          lessonsCompleted: [...completed],
          predictions: { pred1, pred3, pred4 },
          points: points.map((p) => ({ e: p.e, rheostat: p.rh, i: Number(p.i.toFixed(4)), u: Number(p.u.toFixed(3)) })),
          slope: slope !== null ? Number(slope.toFixed(2)) : null,
          trueR: R_OHM,
          answers: { r: ansR, ferI: ansI },
          branchementRepare: repaired,
        },
      },
      score,
    );
    setSubmitted(true);
  }

  // ── Bandeaux posés sur la scène ──────────────────────────────────────
  let sceneTop: ReactNode = null;
  if (fault) {
    sceneTop = (
      <ConsequenceBanner
        tone="danger"
        title="Court-circuit ! Le fusible de l’ampèremètre a fondu"
        action={
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setFault(false);
              setRepaired(true);
              setFocus('amperemetre');
            }}
          >
            Débrancher, changer le fusible et le mettre en série
          </Button>
        }
      >
        Branché à côté du conducteur, l’ampèremètre relie ses deux bornes avec presque aucune résistance. Le courant
        s’engouffre dans l’appareil, son fusible fond et il affiche 0.
      </ConsequenceBanner>
    );
  } else if (lessonDone && cheer === LESSONS[lesson].id && !submitted) {
    sceneTop = (
      <ConsequenceBanner tone="success" title={`Leçon ${lesson + 1} réussie`}>
        {lesson < LESSONS.length - 1 ? 'Passe à la suivante quand tu veux, en bas à droite.' : 'Tu peux valider ton TP.'}
      </ConsequenceBanner>
    );
  }

  // ── Contenu de l'onglet « Leçon » ────────────────────────────────────
  const leconContent = (
    <LeconPanel
      lesson={lesson}
      goals={goals[lesson]}
      done={lessonDone}
      onNext={() => goLesson(Math.min(LESSONS.length - 1, lesson + 1))}
    >
      {lesson === 0 && (
        <>
          <PredictionChips
            question="Si tu montes la tension du générateur, le courant va…"
            options={[
              { key: 'plus-vite', label: 'Circuler plus fort' },
              { key: 'moins-vite', label: 'Circuler moins fort' },
              { key: 'pareil', label: 'Ne pas changer' },
            ]}
            value={pred1}
            onChange={setPred1}
            revealed={eMax >= 10 && pred1 !== null}
            correct="plus-vite"
            verdict="Les traits lumineux du courant défilent plus vite et plus fort dans les fils, et l’aiguille de l’ampèremètre monte : plus la poussée est forte, plus l’intensité est grande."
          />
          <Explain narration="La tension, c'est la poussée du générateur. Comme un château d'eau plus haut pousse l'eau plus fort, une tension plus grande fait circuler un courant plus intense.">
            La <strong>tension</strong> (en volts, V) est la <em>poussée</em> du générateur. Comme un château d’eau plus haut
            pousse l’eau plus fort, une tension plus grande fait passer une <strong>intensité</strong> plus grande (en
            ampères, A). En ce moment : <Live>{fmt(e, 0)} V</Live> → <Live>{fmt(cur.i * 1000, 0)} mA</Live>.
          </Explain>
          <ChateauDeau e={e} rTotal={R_OHM + rh} i={cur.i} />
        </>
      )}

      {lesson === 1 && (
        <>
          <Explain narration="Le rhéostat est une résistance réglable. Plus il freine, plus le tuyau est étroit, et moins le courant passe, même si le générateur pousse pareil.">
            Le <strong>rhéostat</strong> est une résistance réglable : c’est un <em>rétrécissement</em> que tu peux serrer.
            À tension égale (<Live>{fmt(e, 0)} V</Live>), plus il freine, moins le courant passe. Rhéostat à{' '}
            <Live>{fmt(rh, 0)} Ω</Live> → <Live>{fmt(cur.i * 1000, 0)} mA</Live>.
          </Explain>
          <ChateauDeau e={e} rTotal={R_OHM + rh} i={cur.i} />
          {rhSeen.min && rhSeen.max ? (
            <Callout>
              Résistance totale = R + rhéostat. Elle va de <strong>20 Ω</strong> à <strong>50 Ω</strong> : le courant est
              2,5 fois plus faible quand le rhéostat freine au maximum.
            </Callout>
          ) : null}
        </>
      )}

      {lesson === 2 && (
        <>
          <Explain narration="Awa, ta camarade, a branché l'ampèremètre comme un voltmètre, à côté du conducteur ohmique. Avant de mettre le courant, prédis ce qui va se passer.">
            Awa, ta camarade, a branché l’ampèremètre <strong>comme un voltmètre</strong> : à côté du conducteur
            ohmique, et non dans la boucle. Avant de mettre le courant, prédis ce qui va arriver.
          </Explain>
          <PredictionChips
            question="Quand on met le courant, l’ampèremètre d’Awa…"
            options={[
              { key: 'normal', label: 'Affiche I normalement' },
              { key: 'zero', label: 'Affiche 0, sans dégât' },
              { key: 'fusible', label: 'Grille son fusible' },
            ]}
            value={pred3}
            onChange={setPred3}
            revealed={faultSeen}
            correct="fusible"
            verdict="Un ampèremètre n’a presque pas de résistance. En dérivation, il crée un raccourci : le courant s’y précipite et le fusible qui le protège fond."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant={faultSeen ? 'outline' : 'primary'}
              size="sm"
              disabled={pred3 === null || fault}
              onClick={() => {
                setFault(true);
                setFaultSeen(true);
                setRepaired(false);
                setFocus('none');
              }}
            >
              <Zap className="h-4 w-4" /> Mettre le courant (montage d’Awa)
            </Button>
            {repaired ? (
              <Button
                variant={voltSeen ? 'outline' : 'primary'}
                size="sm"
                onClick={() => {
                  setFocus((f) => (f === 'voltmetre' ? 'none' : 'voltmetre'));
                  setVoltSeen(true);
                }}
              >
                Voir le voltmètre en dérivation
              </Button>
            ) : null}
          </div>
          {repaired ? (
            <Callout>
              <strong>Ampèremètre en série</strong> : il est <em>dans</em> la boucle, tout le courant le traverse.{' '}
              <strong>Voltmètre en dérivation</strong> : il est posé <em>aux bornes</em> du dipôle, il compare deux
              points sans faire passer le courant.
            </Callout>
          ) : null}
        </>
      )}

      {lesson === 3 && (
        <>
          <PredictionChips
            question="Aux bornes du même conducteur, si la tension U double, l’intensité I…"
            options={[
              { key: 'double', label: 'Double aussi' },
              { key: 'pareil', label: 'Ne change pas' },
              { key: 'moitie', label: 'Est divisée par deux' },
            ]}
            value={pred4}
            onChange={setPred4}
            revealed={points.length >= MIN_POINTS && pred4 !== null}
            correct="double"
            verdict={
              <>
                Regarde la colonne U ÷ I dans l’onglet Calculs : elle reste à environ{' '}
                <strong>{slope !== null ? `${fmt(slope)} Ω` : '20 Ω'}</strong>. U et I sont{' '}
                <strong>proportionnelles</strong>.
              </>
            }
          />
          <Explain narration="Change les réglages, puis relève le point. Chaque couple intensité, tension s'ajoute sur le graphe de la paillasse. Si les points sont alignés avec l'origine, U et I sont proportionnelles.">
            Change E ou le rhéostat, puis <strong>relève le point</strong> (bouton sous la paillasse). Chaque couple (I ; U)
            s’ajoute sur le graphe à droite de la paillasse. Points relevés : <Live>{points.length}</Live>/{MIN_POINTS}.
          </Explain>
          {slope !== null ? (
            <MathLine
              tokens={['pente', '=', { v: `${fmt(slope)} Ω`, live: true }, '→', 'U', '=', { v: `${fmt(slope)}`, tone: 'result' }, '× I']}
            />
          ) : null}
        </>
      )}

      {lesson === 4 && (
        <>
          <Explain narration="Le fer à repasser du tailleur est branché sur la prise de l'atelier, alimentée par le compteur Woyofal, sous 230 volts. Sa résistance chauffante vaut 46 ohms. Utilise la loi d'Ohm.">
            Le tailleur du quartier branche son fer à repasser sur la prise de l’atelier, derrière le compteur{' '}
            <strong>Woyofal</strong> : <strong>230 V</strong>. Sa résistance chauffante vaut <strong>46 Ω</strong>.
          </Explain>
          <AnswerField
            id="ans-r"
            label="1. Quelle est la résistance R du conducteur de ta paillasse ?"
            unit="Ω"
            value={ansR}
            onChange={(v) => {
              setAnsR(v);
              setCheckR(null);
            }}
            onCheck={() => {
              const n = parseNum(ansR);
              setCheckR(n !== null && Math.abs(n - R_OHM) <= 1.5);
            }}
            state={checkR}
            okText="Oui : la pente de la caractéristique, ou U ÷ I sur n’importe quelle ligne, vaut 20 Ω."
            koText="Indice : dans l’onglet Calculs, regarde U ÷ I, ou la pente de ta droite."
          />
          <AnswerField
            id="ans-i"
            label="2. Quelle intensité traverse le fer du tailleur ?"
            unit="A"
            value={ansI}
            onChange={(v) => {
              setAnsI(v);
              setCheckI(null);
            }}
            onCheck={() => {
              const n = parseNum(ansI);
              setCheckI(n !== null && Math.abs(n - FER_I) <= 0.2);
            }}
            state={checkI}
            okText={`I = U ÷ R = 230 ÷ 46 = 5 A. Le fer consomme environ 230 × 5 ≈ 1 150 W : une heure de repassage, c’est à peu près 1,15 kWh de crédit Woyofal.`}
            koText="Indice : la loi d’Ohm U = R × I donne I = U ÷ R."
          />
          {checkI ? <MathLine size="lg" tokens={['I', '=', 'U ÷ R', '=', '230 ÷ 46', '=', { v: '5 A', tone: 'result' }]} /> : null}
          {completed.size === LESSONS.length && !submitted ? (
            <Button variant="success" className="w-full" disabled={busy} onClick={submit}>
              <CheckCircle2 className="h-4 w-4" /> {busy ? 'Envoi…' : `Valider le TP · ${score}/100`}
            </Button>
          ) : null}
          {submitted ? (
            <ConsequenceBanner tone="success" title={`TP validé · ${score}/100`}>
              U = R × I : la tension aux bornes d’un conducteur ohmique est proportionnelle à l’intensité qui le traverse.
            </ConsequenceBanner>
          ) : null}
        </>
      )}
    </LeconPanel>
  );

  const fiche = selected ?? 'generateur';

  return (
    <LabWorkbench
      kicker="Physique-Chimie · 3e"
      title="Loi d’Ohm : le fer à repasser du tailleur"
      lessons={LESSONS}
      currentLesson={lesson}
      completedLessons={completed}
      onLessonChange={goLesson}
      activeTab={tab}
      onTabChange={(id) => setTab(id as TabId)}
      headerAction={
        completed.size === LESSONS.length && !submitted ? (
          <Button size="sm" variant="success" disabled={busy} onClick={submit}>
            <CheckCircle2 className="h-4 w-4" /> Valider
          </Button>
        ) : null
      }
      scene={
        <OhmScene
          e={e}
          rh={rh}
          i={cur.i}
          u={cur.u}
          slope={slope}
          points={points}
          focus={focus}
          trueR={R_OHM}
          minPoints={MIN_POINTS}
          chrome={false}
          selected={selected}
          onPick={pick}
          fault={fault}
          faultSurge={surge}
          showGraph={lesson >= 3}
        />
      }
      sceneTop={sceneTop}
      sceneCoach={
        coach >= 0 ? (
          <CoachCard steps={COACH} index={coach} onNext={() => setCoach((c) => c + 1)} onSkip={() => setCoach(-1)} />
        ) : null
      }
      sceneHint={coach < 0 ? 'Glisse pour tourner · molette pour zoomer · clique une pièce' : undefined}
      sceneControls={
        <Controls
          e={e}
          rh={rh}
          i={cur.i}
          u={cur.u}
          onE={setE}
          onRh={setRh}
          showRecord={lesson >= 3}
          canRecord={canRecord}
          alreadyTaken={alreadyTaken}
          nPoints={points.length}
          onRecord={recordPoint}
        />
      }
      tabs={[
        { id: 'lecon', label: 'Leçon', content: leconContent },
        {
          id: 'pieces',
          label: 'Pièces',
          content: (
            <>
              <div className="flex flex-wrap gap-1.5">
                {PARTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={fiche === p.id}
                    onClick={() => pick(p.id)}
                    className={
                      'min-h-[36px] rounded-full px-3 text-xs font-semibold ring-1 transition ' +
                      (fiche === p.id ? 'bg-lab-600 text-white ring-lab-600' : 'bg-white text-sable-800 ring-sable-300 hover:ring-sable-500')
                    }
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <PartInfo part={fiche} e={e} rh={rh} i={cur.i} u={cur.u} focus={focus} setFocus={setFocus} />
            </>
          ),
        },
        {
          id: 'schema',
          label: 'Schéma',
          dot: fault,
          content: <SchemaCircuit e={e} rh={rh} i={cur.i} u={cur.u} fault={fault} />,
        },
        {
          id: 'calculs',
          label: 'Calculs',
          content: (
            <CalculsPanel e={e} rh={rh} i={cur.i} u={cur.u} fault={fault} points={points} slope={slope} />
          ),
        },
      ]}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Sous-composants
// ─────────────────────────────────────────────────────────────────────────

const LESSON_INTRO = [
  'Le générateur pousse le courant dans la boucle. Que se passe-t-il quand il pousse plus fort ?',
  'Le rhéostat est une résistance que l’on peut régler. Explore ses deux extrêmes.',
  'Un appareil mal branché peut griller. Observe la conséquence, puis répare.',
  'Relève des couples (I ; U) et regarde la forme que prennent les points.',
  'Utilise la loi d’Ohm dans une situation de tous les jours.',
];

function LeconPanel({
  lesson,
  goals,
  done,
  onNext,
  children,
}: {
  lesson: number;
  goals: { label: string; done: boolean }[];
  done: boolean;
  onNext: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lab-700">
          Leçon {lesson + 1} sur {LESSONS.length}
        </div>
        <h3 className="font-display text-lg font-bold text-sable-900">{LESSONS[lesson].title}</h3>
        <p className="mt-1 text-sm text-sable-700">{LESSON_INTRO[lesson]}</p>
      </div>
      <PanelSection title="Ton défi">
        <GoalChecklist goals={goals} />
      </PanelSection>
      {children}
      {done && lesson < LESSONS.length - 1 ? (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
          <Button className="w-full" onClick={onNext}>
            Leçon suivante : {LESSONS[lesson + 1].title} <ArrowRight className="h-4 w-4" />
          </Button>
        </motion.div>
      ) : null}
    </>
  );
}

function Explain({ children, narration }: { children: ReactNode; narration: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed text-sable-800">
      <p>{children}</p>
      <NarrationButton text={narration} label="Écouter" />
    </div>
  );
}

function Live({ children }: { children: ReactNode }) {
  return <span className="rounded bg-soleil-200 px-1 font-mono text-[13px] tabular-nums text-soleil-900">{children}</span>;
}

function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl bg-lab-50 px-3 py-2 text-[13px] leading-relaxed text-lab-900 ring-1 ring-lab-100">{children}</div>
  );
}

function AnswerField({
  id,
  label,
  unit,
  value,
  onChange,
  onCheck,
  state,
  okText,
  koText,
}: {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  onCheck: () => void;
  state: boolean | null;
  okText: string;
  koText: string;
}) {
  const empty = value.trim() === '';
  const [tried, setTried] = useState(false);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-sable-900">
        {label}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            id={id}
            inputMode="decimal"
            value={value}
            onChange={(ev) => {
              onChange(ev.target.value);
              setTried(false);
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter') {
                setTried(true);
                if (!empty) onCheck();
              }
            }}
            placeholder="ta réponse"
            aria-invalid={state === false}
            className="h-11 w-full rounded-xl bg-white pl-3 pr-10 font-mono text-sm ring-1 ring-sable-300 focus:outline-none focus:ring-2 focus:ring-lab-400"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-sable-600">{unit}</span>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setTried(true);
            if (!empty) onCheck();
          }}
        >
          <Calculator className="h-4 w-4" /> Vérifier
        </Button>
      </div>
      {tried && empty ? <p className="text-[13px] text-hibiscus-700">Écris d’abord une valeur.</p> : null}
      {state === true ? <p className="text-[13px] text-lab-800">{okText}</p> : null}
      {state === false ? <p className="text-[13px] text-hibiscus-700">{koText}</p> : null}
    </div>
  );
}

function Controls({
  e,
  rh,
  i,
  u,
  onE,
  onRh,
  showRecord,
  canRecord,
  alreadyTaken,
  nPoints,
  onRecord,
}: {
  e: number;
  rh: number;
  i: number;
  u: number;
  onE: (v: number) => void;
  onRh: (v: number) => void;
  showRecord: boolean;
  canRecord: boolean;
  alreadyTaken: boolean;
  nPoints: number;
  onRecord: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <label className="flex min-w-[150px] flex-1 flex-col gap-1">
        <span className="flex justify-between text-[11px] font-semibold text-sable-700">
          Générateur E <span className="font-mono text-lab-700">{fmt(e, 0)} V</span>
        </span>
        <input type="range" min={2} max={12} step={1} value={e} onChange={(ev) => onE(Number(ev.target.value))} className="slider-lab w-full" aria-label="Tension du générateur" />
      </label>
      <label className="flex min-w-[150px] flex-1 flex-col gap-1">
        <span className="flex justify-between text-[11px] font-semibold text-sable-700">
          Rhéostat <span className="font-mono text-lab-700">{fmt(rh, 0)} Ω</span>
        </span>
        <input type="range" min={0} max={RH_MAX} step={5} value={rh} onChange={(ev) => onRh(Number(ev.target.value))} className="slider-lab w-full" aria-label="Résistance du rhéostat" />
      </label>
      <div className="flex gap-2 font-mono text-xs tabular-nums" aria-live="polite">
        <span className="rounded-lg bg-sable-900 px-2 py-1 text-lab-200">I {fmt(i, 3)} A</span>
        <span className="rounded-lg bg-sable-900 px-2 py-1 text-soleil-200">U {fmt(u, 2)} V</span>
      </div>
      {showRecord ? (
        <Button size="sm" variant="soft" disabled={!canRecord} onClick={onRecord}>
          <Save className="h-4 w-4" />
          {alreadyTaken ? 'Déjà relevé · change un réglage' : `Relever ce point (${nPoints})`}
        </Button>
      ) : null}
    </div>
  );
}

function PartInfo({
  part,
  e,
  rh,
  i,
  u,
  focus,
  setFocus,
}: {
  part: OhmPart;
  e: number;
  rh: number;
  i: number;
  u: number;
  focus: OhmFocus;
  setFocus: (f: OhmFocus) => void;
}) {
  const stroke = { stroke: 'currentColor', strokeWidth: 2, fill: 'none' } as const;
  switch (part) {
    case 'generateur':
      return (
        <PartFiche
          name="Générateur réglable"
          live={`${fmt(e, 0)} V`}
          symbol={
            <svg viewBox="0 0 48 32" className="h-8 w-12">
              <line x1="0" y1="16" x2="14" y2="16" {...stroke} />
              <circle cx="24" cy="16" r="10" {...stroke} />
              <line x1="24" y1="8" x2="24" y2="24" {...stroke} />
              <line x1="34" y1="16" x2="48" y2="16" {...stroke} />
            </svg>
          }
          role="Il « pousse » les porteurs de charge dans la boucle, de sa borne + vers sa borne −. Sa tension E se règle de 2 à 12 V."
          remember="Plus la tension est grande, plus le courant est intense (à résistance égale)."
        />
      );
    case 'rheostat':
      return (
        <PartFiche
          name="Rhéostat"
          live={`${fmt(rh, 0)} Ω`}
          symbol={
            <svg viewBox="0 0 48 32" className="h-8 w-12">
              <line x1="0" y1="16" x2="10" y2="16" {...stroke} />
              <rect x="10" y="10" width="28" height="12" {...stroke} />
              <line x1="38" y1="16" x2="48" y2="16" {...stroke} />
              <line x1="12" y1="28" x2="36" y2="4" {...stroke} />
            </svg>
          }
          role="Une résistance réglable : un curseur glisse sur un long fil. Plus le fil parcouru est long, plus il freine le courant."
          remember="Il sert à faire varier l’intensité sans changer le générateur."
        />
      );
    case 'resistance':
      return (
        <PartFiche
          name="Conducteur ohmique"
          live={`U = ${fmt(u, 2)} V`}
          symbol={
            <svg viewBox="0 0 48 32" className="h-8 w-12">
              <line x1="0" y1="16" x2="10" y2="16" {...stroke} />
              <rect x="10" y="10" width="28" height="12" {...stroke} />
              <line x1="38" y1="16" x2="48" y2="16" {...stroke} />
            </svg>
          }
          role="Le dipôle étudié. Ses anneaux rouge, noir, noir indiquent sa résistance. C’est le même genre de fil que celui qui chauffe dans un fer à repasser."
          remember="Pour un conducteur ohmique, U = R × I : la tension est proportionnelle à l’intensité."
        />
      );
    case 'amperemetre':
      return (
        <>
          <PartFiche
            name="Ampèremètre"
            live={`${fmt(i, 3)} A`}
            symbol={
              <svg viewBox="0 0 48 32" className="h-8 w-12">
                <line x1="0" y1="16" x2="14" y2="16" {...stroke} />
                <circle cx="24" cy="16" r="10" {...stroke} />
                <text x="24" y="20" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">A</text>
                <line x1="34" y1="16" x2="48" y2="16" {...stroke} />
              </svg>
            }
            role="Il mesure l’intensité I du courant, en ampères. Il doit être traversé par tout le courant : on le branche DANS la boucle."
            remember="Ampèremètre en série. En dérivation, il crée un court-circuit et son fusible fond."
          />
          <Button size="sm" variant={focus === 'amperemetre' ? 'primary' : 'outline'} onClick={() => setFocus(focus === 'amperemetre' ? 'none' : 'amperemetre')}>
            {focus === 'amperemetre' ? 'Tout rallumer' : 'Coup de projecteur sur son branchement'}
          </Button>
        </>
      );
    case 'voltmetre':
      return (
        <>
          <PartFiche
            name="Voltmètre"
            live={`${fmt(u, 2)} V`}
            symbol={
              <svg viewBox="0 0 48 32" className="h-8 w-12">
                <line x1="0" y1="16" x2="14" y2="16" {...stroke} />
                <circle cx="24" cy="16" r="10" {...stroke} />
                <text x="24" y="20" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">V</text>
                <line x1="34" y1="16" x2="48" y2="16" {...stroke} />
              </svg>
            }
            role="Il mesure la tension U entre deux points, en volts. On le pose aux bornes du dipôle, à côté de lui : le courant de la boucle ne le traverse pas."
            remember="Voltmètre en dérivation, aux bornes du dipôle."
          />
          <Button size="sm" variant={focus === 'voltmetre' ? 'primary' : 'outline'} onClick={() => setFocus(focus === 'voltmetre' ? 'none' : 'voltmetre')}>
            {focus === 'voltmetre' ? 'Tout rallumer' : 'Coup de projecteur sur son branchement'}
          </Button>
        </>
      );
  }
}

function CalculsPanel({
  e,
  rh,
  i,
  u,
  fault,
  points,
  slope,
}: {
  e: number;
  rh: number;
  i: number;
  u: number;
  fault: boolean;
  points: Point[];
  slope: number | null;
}) {
  const highlight = points.findIndex((p) => Math.abs(p.i - i) < 0.004);
  return (
    <>
      <PanelSection title="Ce que mesurent les appareils">
        {fault ? (
          <MathLine tokens={['I', '=', { v: '0 A', tone: 'danger' }, '·', 'fusible fondu']} />
        ) : (
          <>
            <MathLine tokens={['R totale', '=', 'R', '+', { v: `${fmt(rh, 0)} Ω`, live: true }]} />
            <MathLine tokens={['I', '=', 'E ÷ R totale', '=', { v: fmt(e, 0), live: true }, '÷', { v: `(R + ${fmt(rh, 0)})`, live: true }, '=', { v: `${fmt(i, 3)} A`, tone: 'result' }]} />
            <MathLine tokens={['U ÷ I', '=', { v: fmt(u, 2), live: true }, '÷', { v: fmt(i, 3), live: true }, '=', { v: `${fmt(u / i, 1)} Ω`, tone: 'result' }]} />
          </>
        )}
      </PanelSection>
      <PanelSection title="Tes mesures" aside={<span className="text-[11px] text-sable-600">ligne surlignée = réglage actuel</span>}>
        <ValueTable
          columns={['I (A)', 'U (V)', 'U ÷ I (Ω)']}
          rows={points.map((p) => [fmt(p.i, 3), fmt(p.u, 2), fmt(p.u / p.i, 1)])}
          highlight={highlight >= 0 ? highlight : null}
          empty="Relève des points à la leçon 4 : ils s’ajoutent ici."
        />
      </PanelSection>
      {slope !== null ? (
        <PanelSection title="La loi d’Ohm">
          <MathLine size="lg" tokens={['U', '=', { v: fmt(slope, 1), tone: 'result' }, '×', 'I']} />
          <p className="text-[13px] leading-relaxed text-sable-700">
            U ÷ I est constant : les points sont alignés sur une droite qui passe par l’origine. Sa pente est la
            résistance R, en ohms.
          </p>
        </PanelSection>
      ) : null}
    </>
  );
}
