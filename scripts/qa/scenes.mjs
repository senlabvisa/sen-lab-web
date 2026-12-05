// Vérifie que les scènes 3D de TOUS les TP s'affichent, via la page /lab3d-check.
// Aucune connexion, rien n'est écrit en base.
//
//   pnpm qa:scenes
//
// Pour chaque scène : canvas monté, contexte WebGL réellement attaché, taille
// réelle (et non 300x150 par défaut), annotations affichées, aucune erreur JS.
// Chaque lot de 6 scènes est chargé dans une page neuve (les navigateurs
// plafonnent le nombre de contextes WebGL simultanés).
// Code de sortie : 0 si tout passe, 1 sinon (utilisable en intégration continue).
import { URL_SITE, lancerNavigateur, verifierEnvironnement, collecterErreurs } from './commun.mjs';

const ATTENTE_MS = Number(process.env.QA_ATTENTE_MS || 8000);

const navigateur = await lancerNavigateur();
const gpu = await verifierEnvironnement(navigateur);
console.log(`Site : ${URL_SITE}\nGPU  : ${gpu}\n`);

const resultats = [];
let totalLots = 1;
for (let lot = 0; lot < totalLots; lot++) {
  const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const erreurs = collecterErreurs(page);
  await page.goto(`${URL_SITE}/lab3d-check?batch=${lot}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(ATTENTE_MS);

  if (lot === 0) {
    const m = (await page.textContent('body')).match(/lot \d+\/(\d+)/);
    totalLots = m ? Number(m[1]) : 1;
  }

  const tuiles = await page.evaluate(() =>
    [...document.querySelectorAll('.bg-slate-800')].map((titre) => {
      const corps = titre.parentElement.querySelector('.aspect-\\[4\\/3\\]') || titre.parentElement;
      const canvas = corps.querySelector('canvas');
      const texte = (corps.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        nom: titre.textContent.trim().replace(/^[★\s]+/, ''),
        canvas: !!canvas,
        webgl: canvas ? canvas.getContext('2d') === null : false,
        taille: canvas ? `${canvas.width}x${canvas.height}` : '-',
        annotations: texte.length,
        enChargement: texte === '3D…',
      };
    }),
  );
  for (const t of tuiles) resultats.push({ ...t, lot, erreursLot: [...erreurs] });
  await ctx.close();
  process.stderr.write(`lot ${lot + 1}/${totalLots}\r`);
}
await navigateur.close();

let echecs = 0;
const erreursVues = new Set();
for (const r of resultats) {
  const raisons = [];
  if (!r.canvas) raisons.push(r.enChargement ? 'encore en chargement' : 'aucun canvas');
  else if (!r.webgl) raisons.push('pas de contexte WebGL');
  if (r.taille === '300x150') raisons.push('canvas non dimensionné');
  if (r.canvas && r.annotations === 0) raisons.push('aucune annotation');
  if (raisons.length) {
    echecs++;
    console.log(`ÉCHEC  ${r.nom.padEnd(40)} ${raisons.join(', ')}`);
  }
  for (const e of r.erreursLot) {
    const cle = `lot ${r.lot + 1} — ${e}`;
    if (!erreursVues.has(cle)) {
      erreursVues.add(cle);
      console.log(`ERREUR ${cle}`);
    }
  }
}
const ko = echecs + erreursVues.size;
console.log(`\n${resultats.length} scènes vérifiées : ${resultats.length - echecs} OK, ${echecs} en échec, ${erreursVues.size} erreur(s) JavaScript.`);
process.exit(ko ? 1 : 0);
