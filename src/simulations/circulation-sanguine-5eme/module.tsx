'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Activity, ArrowRight, CheckCircle2, Droplets, Heart, HelpCircle } from 'lucide-react';
import type { SimulationModuleProps } from '@senlabvisa/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { NarrationButton } from '@/components/lab/narration-button';
import { QcmStep } from '@/components/lab/qcm-step';
import { AttributionModele } from '@/components/anatomie/attribution-modele';
import { ORGANE_PAR_ID } from '@/lib/anatomie/organes';

/**
 * TP — Le cœur et la double circulation sanguine (SVT, 5ème).
 *
 * Flow Lab Premium : amorce → hypothèse → manipulation 3D (cœur battant,
 * hématies animées le long des vaisseaux, isolation de la petite / grande
 * circulation) → mesures (débit cardiaque) → QCM → bilan.
 * Physiologie réelle : Q = VES × Fc avec VES ≈ 70 mL.
 * Contexte : un match de navétanes, on prend son pouls avant / après.
 */

const HeartScene = dynamic(() => import('./heart-scene'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full min-h-[320px] place-items-center bg-red-50 text-sm text-ink/50">
      Chargement de la scène 3D…
    </div>
  ),
});

// Mention de licence du cœur réel (CC BY-SA 4.0), exigée partout où il s'affiche.
const ATTRIBUTION_COEUR = ORGANE_PAR_ID.coeur.modele?.attribution;

// La pièce anatomique pèse environ 400 Ko : elle n'est chargée que si l'élève
// bascule sur « Cœur réel », jamais à l'ouverture du TP.
const CoeurReelScene = dynamic(() => import('./coeur-reel-scene'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full min-h-[320px] place-items-center bg-red-50 text-sm text-ink/50">
      Chargement du cœur réel…
    </div>
  ),
});

type Step = 'intro' | 'hypo' | 'manip' | 'mesures' | 'qcm' | 'done';
type Vue = 'schema' | 'reel';
type Focus = 'double' | 'pulmonaire' | 'generale';
type HypoRep = 'augmente' | 'diminue' | 'constante' | null;

const VES_ML = 70; // volume d'éjection systolique, en millilitres
const debitLmin = (bpm: number) => (bpm * VES_ML) / 1000;

const FOCUS_LABEL: Record<Focus, string> = {
  double: 'Les deux circulations',
  pulmonaire: 'Petite circulation (poumons)',
  generale: 'Grande circulation (organes)',
};

const INTRO =
  "Après un match de navétanes, tu poses deux doigts sur ton poignet : ton cœur cogne beaucoup plus vite qu'au repos. " +
  "Ce muscle gros comme ton poing ne s'arrête jamais : il pousse le sang dans deux circuits fermés. " +
  "Un petit circuit va chercher le dioxygène dans les poumons, un grand circuit le distribue à tous les organes. " +
  "Aujourd'hui tu vas suivre le sang dans ces deux circuits et mesurer le débit du cœur.";

const CONCLUSION =
  "Bravo ! Le cœur est une double pompe. Le cœur droit envoie le sang pauvre en dioxygène vers les poumons : c'est la petite circulation. " +
  "Le sang y prend du dioxygène, devient rouge vif et revient au cœur gauche. Le cœur gauche l'envoie ensuite dans tout le corps par l'aorte : c'est la grande circulation. " +
  "Les vaisseaux qui partent du cœur sont les artères, ceux qui y reviennent sont les veines. " +
  "À chaque battement le cœur éjecte environ 70 millilitres de sang : si la fréquence double, le débit double aussi.";

export function CirculationSanguine5eme({ onComplete, busy }: SimulationModuleProps) {
  const [step, setStep] = useState<Step>('intro');
  const [bpm, setBpm] = useState(70);
  const [vue, setVue] = useState<Vue>('schema');
  const [coupeReel, setCoupeReel] = useState(false);
  const [focus, setFocus] = useState<Focus>('double');
  const [seen, setSeen] = useState<Set<Focus>>(new Set<Focus>(['double']));
  const [measures, setMeasures] = useState<Set<number>>(new Set<number>());

  const [hypo, setHypo] = useState<HypoRep>(null);
  const [qVaisseau, setQVaisseau] = useState<string | null>(null);
  const [qPoumons, setQPoumons] = useState<string | null>(null);
  const [qDebit, setQDebit] = useState<string | null>(null);

  const debit = debitLmin(bpm);
  const circuitsOk = seen.has('pulmonaire') && seen.has('generale');
  const manipOk = circuitsOk && measures.size >= 3;

  function pickFocus(f: Focus) {
    setFocus(f);
    setSeen((prev) => new Set(prev).add(f));
    // Isoler une circulation n'a de sens que sur le schéma : c'est lui qui
    // dessine les deux circuits. On y ramène l'élève plutôt que de laisser un
    // bouton sans effet visible.
    setVue('schema');
  }

  function recordMeasure() {
    setMeasures((prev) => new Set(prev).add(bpm));
  }

  const score = useMemo(() => {
    let s = 0;
    s += Math.min(20, measures.size * 7); // mesures enregistrées
    if (seen.has('pulmonaire')) s += 5; // a isolé la petite circulation
    if (seen.has('generale')) s += 5; // a isolé la grande circulation
    if (hypo === 'augmente') s += 10; // hypothèse juste
    if (qVaisseau === 'arteres') s += 20;
    if (qPoumons === 'prend-o2') s += 20;
    if (qDebit === 'double') s += 20;
    return Math.max(0, Math.min(100, s));
  }, [measures, seen, hypo, qVaisseau, qPoumons, qDebit]);

  async function handleValidate() {
    await onComplete(
      {
        shell: 'circulation-sanguine-5eme',
        version: '2.0',
        steps: {
          circuitsObserves: Array.from(seen),
          mesures: Array.from(measures)
            .sort((a, b) => a - b)
            .map((f) => ({ bpm: f, debitLmin: Number(debitLmin(f).toFixed(2)) })),
          hypothesis: hypo,
          qcm: { qVaisseau, qPoumons, qDebit },
        },
      },
      score,
    );
    setStep('done');
  }

  return (
    <div className="space-y-4">
      {step === 'intro' && (
        <Card variant="hero-svt" padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-red-700 shadow-soft ring-1 ring-red-100">
                <Heart className="h-5 w-5" />
              </span>
              Le cœur et la double circulation
            </CardTitle>
            <Badge tone="svt">SVT · 5ème</Badge>
          </CardHeader>
          <div className="space-y-3 text-ink/80">
            <p>
              Après le match de <strong>navétanes</strong>, ton cœur bat beaucoup plus vite. Il pousse le sang dans{' '}
              <strong>deux circuits fermés</strong>.
            </p>
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-100">
              <strong>Objectif :</strong> suivre le sang dans la <strong>petite</strong> et la{' '}
              <strong>grande circulation</strong>, puis mesurer le <strong>débit cardiaque</strong>.
            </p>
            <NarrationButton text={INTRO} label="Écouter l'introduction" />
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="gradient" onClick={() => setStep('hypo')}>
              Commencer <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 'hypo' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-red-700" /> Étape 1 — Ton hypothèse
            </CardTitle>
            <Badge tone="svt">1/4</Badge>
          </CardHeader>
          <p className="mb-3 text-sm text-ink/70">
            Le cœur éjecte environ <strong>70 mL</strong> par battement ; pendant le match, il passe de 70 à 160
            battements par minute.
          </p>
          <QcmStep
            label="Mon hypothèse : quand la fréquence cardiaque augmente, le sang envoyé par minute…"
            tone="action"
            options={[
              { key: 'augmente', label: 'Augmente' },
              { key: 'diminue', label: 'Diminue' },
              { key: 'constante', label: 'Ne change pas' },
            ]}
            value={hypo}
            onChange={(v) => setHypo(v as HypoRep)}
          />
          <div className="mt-5 flex justify-end">
            <Button variant="gradient" disabled={!hypo} onClick={() => setStep('manip')}>
              Observer le cœur <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 'manip' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-red-700" /> Étape 2 — Suis le sang
            </CardTitle>
            <Badge tone="svt">2/4</Badge>
          </CardHeader>
          <p className="mb-3 text-sm text-ink/70">
            Isole chaque circulation, fais varier le rythme et enregistre <strong>3 mesures</strong>.
          </p>
          {/* Schéma ↔ pièce réelle : le schéma explique, la pièce fait
              reconnaître. L'élève doit pouvoir passer de l'un à l'autre. */}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {(['schema', 'reel'] as Vue[]).map((v) => (
              <Button
                key={v}
                variant={vue === v ? 'gradient' : 'outline'}
                size="sm"
                onClick={() => setVue(v)}
              >
                {v === 'schema' ? 'Schéma animé' : 'Cœur réel'}
              </Button>
            ))}
            {vue === 'reel' && (
              <Button variant={coupeReel ? 'gradient' : 'outline'} size="sm" onClick={() => setCoupeReel((c) => !c)}>
                {coupeReel ? 'Refermer la coupe' : 'Couper le cœur'}
              </Button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl ring-1 ring-red-100">
            <div className="aspect-[4/3] w-full">
              {vue === 'schema' ? (
                <HeartScene bpm={bpm} focus={focus} />
              ) : (
                <CoeurReelScene coupe={coupeReel} />
              )}
            </div>
          </div>

          {vue === 'reel' && (
            <>
              {ATTRIBUTION_COEUR && (
                <AttributionModele attribution={ATTRIBUTION_COEUR} className="mt-1.5 px-1" />
              )}
              <p className="mt-2 rounded-xl bg-red-50 p-3 text-xs text-red-900 ring-1 ring-red-100">
                Coupe le cœur : la paroi du ventricule gauche est bien plus épaisse que celle du droit.
              </p>
            </>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(['double', 'pulmonaire', 'generale'] as Focus[]).map((f) => (
              <Button key={f} variant={focus === f ? 'gradient' : 'outline'} size="sm" onClick={() => pickFocus(f)}>
                {FOCUS_LABEL[f]} {seen.has(f) && focus !== f ? '✓' : ''}
              </Button>
            ))}
            <Badge tone={circuitsOk ? 'action' : 'neutral'} size="sm">
              {circuitsOk ? '2/2 circulations isolées' : 'Isole les 2 circulations'}
            </Badge>
          </div>

          <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-900 ring-1 ring-red-100">
            <strong className="text-blue-700">Anneaux bleus</strong> = sang pauvre en dioxygène ·{' '}
            <strong className="text-red-700">disques rouges</strong> = sang riche en dioxygène · le{' '}
            <strong>cœur droit</strong> est à gauche de l&apos;image.
          </p>

          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs">
              <Label htmlFor="bpm">Fréquence cardiaque</Label>
              <span className="font-mono text-sm font-semibold text-red-700">{bpm} bpm</span>
            </div>
            <input
              id="bpm"
              type="range"
              min={50}
              max={180}
              step={10}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="slider-lab w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-ink/40">
              <span>Sommeil</span>
              <span>Repos</span>
              <span>Marche</span>
              <span>Match</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <Stat label="Fréquence" value={`${bpm} bpm`} />
            <Stat label="Éjecté / battement" value={`${VES_ML} mL`} />
            <Stat label="Débit cardiaque" value={`${debit.toFixed(1)} L/min`} />
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="soft" size="sm" onClick={recordMeasure}>
              <Droplets className="h-4 w-4" /> Enregistrer cette mesure ({measures.size}/3)
            </Button>
            <Button variant="gradient" disabled={!manipOk} onClick={() => setStep('mesures')}>
              {!circuitsOk
                ? "Regarde d'abord les 2 circulations"
                : measures.size < 3
                  ? `Encore ${3 - measures.size} mesure(s)`
                  : 'Voir mes mesures'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 'mesures' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle>Étape 3 — Tes mesures</CardTitle>
            <Badge tone="svt">3/4</Badge>
          </CardHeader>
          <p className="mb-3 text-sm text-ink/70">
            <strong>Débit cardiaque</strong> : <span className="font-mono">Q = 70 mL × fréquence</span>.
          </p>
          <div className="overflow-hidden rounded-2xl ring-1 ring-night-100">
            <table className="w-full text-sm">
              <thead className="bg-red-50 text-xs uppercase tracking-wider text-red-700">
                <tr>
                  <th className="px-4 py-2 text-left">Fréquence</th>
                  <th className="px-4 py-2 text-left">Débit cardiaque</th>
                  <th className="px-4 py-2 text-left">Situation</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(measures)
                  .sort((a, b) => a - b)
                  .map((f) => (
                    <tr key={f} className="border-t border-night-100">
                      <td className="px-4 py-2 font-mono">{f} bpm</td>
                      <td className="px-4 py-2 font-mono font-semibold text-red-700">
                        {debitLmin(f).toFixed(1)} L/min
                      </td>
                      <td className="px-4 py-2 text-ink/60">
                        {f <= 60 ? 'Sommeil' : f <= 90 ? 'Repos' : f <= 130 ? 'Marche rapide' : 'Effort intense'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-100">
            Fréquence <strong>doublée</strong> = débit <strong>doublé</strong>.{' '}
            {hypo === 'augmente' ? 'Ton hypothèse était juste !' : 'Ton hypothèse était fausse : le débit augmente.'}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStep('manip')}>
              Retester
            </Button>
            <Button variant="gradient" onClick={() => setStep('qcm')}>
              Conclure <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 'qcm' && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle>Étape 4 — Valide ta compréhension</CardTitle>
            <Badge tone="svt">4/4</Badge>
          </CardHeader>
          <div className="space-y-5">
            <QcmStep
              label="Comment appelle-t-on les vaisseaux qui PARTENT du cœur ?"
              tone="action"
              options={[
                { key: 'arteres', label: 'Les artères (aorte, artère pulmonaire)' },
                { key: 'veines', label: 'Les veines (veines caves, veines pulmonaires)' },
                { key: 'capillaires', label: 'Les capillaires' },
              ]}
              value={qVaisseau}
              onChange={setQVaisseau}
            />
            <QcmStep
              label="Dans la petite circulation (cœur → poumons → cœur), que se passe-t-il dans les poumons ?"
              tone="action"
              options={[
                { key: 'prend-o2', label: 'Le sang prend du dioxygène et rejette du dioxyde de carbone' },
                { key: 'prend-co2', label: 'Le sang prend du dioxyde de carbone et rejette du dioxygène' },
                { key: 'rien', label: 'Le sang ne change pas, il ne fait que passer' },
              ]}
              value={qPoumons}
              onChange={setQPoumons}
            />
            <QcmStep
              label="Ta fréquence passe de 70 à 140 bpm. Le débit cardiaque…"
              tone="action"
              options={[
                { key: 'double', label: 'Double aussi (de ~4,9 à ~9,8 L/min)' },
                { key: 'constant', label: 'Ne change pas' },
                { key: 'moitie', label: 'Est divisé par deux' },
              ]}
              value={qDebit}
              onChange={setQDebit}
            />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStep('mesures')}>
              Revoir
            </Button>
            <Button variant="success" disabled={!qVaisseau || !qPoumons || !qDebit || busy} onClick={handleValidate}>
              <CheckCircle2 className="h-4 w-4" /> {busy ? 'Envoi…' : 'Valider le TP'}
            </Button>
          </div>
        </Card>
      )}

      {step === 'done' && (
        <Card variant="hero-svt">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-action-700" /> TP terminé — score {score}/100
            </CardTitle>
          </CardHeader>
          <div className="space-y-3 text-ink/80">
            <p>
              Le <strong>cœur droit</strong> envoie le sang aux poumons (<strong>petite circulation</strong>), le{' '}
              <strong>cœur gauche</strong> dans tout le corps (<strong>grande circulation</strong>). Les{' '}
              <strong>artères</strong> partent du cœur, les <strong>veines</strong> y reviennent.
            </p>
            <NarrationButton text={CONCLUSION} label="Écouter le résumé" />
          </div>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-red-50 p-2 ring-1 ring-red-100">
      <div className="text-[10px] uppercase tracking-wider text-red-700/70">{label}</div>
      <div className="font-mono text-sm font-bold text-red-800">{value}</div>
    </div>
  );
}
