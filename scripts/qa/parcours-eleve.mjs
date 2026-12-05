// Joue le parcours d'un élève sur TOUS les TP, jusqu'à la scène 3D.
//
//   pnpm qa:parcours
//
// Pour chaque TP : connexion → /tp/<slug> → « Commencer le TP » → onglet
// Manipulation → traverse les étapes du module (répond à l'hypothèse, clique le
// bouton principal) jusqu'à l'apparition de la scène 3D, puis vérifie qu'elle a
// un contexte WebGL. Relève toute erreur JavaScript et toute réponse d'erreur
// de l'API (4xx/5xx).
//
// ⚠️ Chaque TP démarre une vraie tentative en base pour le compte utilisé.
// Pour ne pas encombrer ta base de travail, lance-le sur une base jetable :
//   ./up.sh down && COMPOSE_PROJECT_NAME=senlab-qa ./up.sh
// puis, à la fin :
//   COMPOSE_PROJECT_NAME=senlab-qa ./up.sh down && ./up.sh
//
// Variables (en plus de celles de commun.mjs) :
//   QA_IDENTIFIANT / QA_MOT_DE_PASSE  compte élève (défaut : le compte de démo du README)
//   QA_TP=slug1,slug2                 ne vérifier que ces TP
//   QA_PARALLELE                      parcours simultanés (défaut 3)
// Code de sortie : 0 si tout passe, 1 sinon.
import { URL_SITE, listerSlugs, lancerNavigateur, verifierEnvironnement, collecterErreurs } from './commun.mjs';

const IDENTIFIANT = process.env.QA_IDENTIFIANT || 'lycee-limamou/moussa';
const MOT_DE_PASSE = process.env.QA_MOT_DE_PASSE || 'moussa123';
const PARALLELE = Number(process.env.QA_PARALLELE || 3);
const slugs = process.env.QA_TP ? process.env.QA_TP.split(',').map((s) => s.trim()) : listerSlugs();

// Conteneur du module pédagogique dans la page d'un TP (étape Manipulation).
const MODULE = 'div.overflow-hidden.rounded-2xl.ring-1.ring-night-100';
const API = /:\d+\/(auth|users|schools|classes|simulations|attempts|analytics|sessions)\b/;

async function parcourir(navigateur, slug) {
  const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const erreurs = collecterErreurs(page);
  const erreursApi = new Set();
  page.on('response', (r) => {
    if (API.test(r.url()) && r.status() >= 400) {
      erreursApi.add(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
    }
  });

  const res = { slug, etape: 'connexion', actions: [], ok: false };
  try {
    await page.goto(`${URL_SITE}/login`);
    await page.fill('#identifier', IDENTIFIANT);
    await page.fill('#password', MOT_DE_PASSE);
    await page.click('button[type=submit]');
    await page.waitForURL(/\/dashboard/, { timeout: 20000 });

    res.etape = 'ouverture du TP';
    await page.goto(`${URL_SITE}/tp/${slug}`);
    const demarrer = page.getByRole('button', { name: /Commencer le TP/ });
    await demarrer.waitFor({ timeout: 25000 });
    res.etape = 'démarrage';
    await demarrer.click();
    await page.waitForTimeout(1500);

    res.etape = 'onglet Manipulation';
    await page.getByRole('button', { name: /Manipulation/ }).first().click({ timeout: 15000 });
    await page.waitForTimeout(1200);

    res.etape = 'étapes du module';
    let scene = false;
    for (let i = 0; i < 14 && !scene; i++) {
      const etat = await page.evaluate((sel) => {
        const module = document.querySelector(sel);
        if (!module) return { absent: true, enIntegration: document.body.innerText.includes("en cours d'intégration") };
        if (module.querySelector('canvas')) return { scene: true };
        // Répond aux questions encore vides (1re option de chaque groupe radio).
        const groupes = {};
        for (const r of module.querySelectorAll('input[type=radio]')) (groupes[r.name] ||= []).push(r);
        let repondu = 0;
        for (const g of Object.values(groupes)) if (!g.some((r) => r.checked)) { g[0].click(); repondu++; }
        if (repondu) return { action: `réponse x${repondu}` };
        const boutons = [...module.querySelectorAll('button')].filter((b) => !b.disabled);
        const b = boutons.find((x) => x.className.includes('bg-science-gradient')) || boutons[0];
        if (b) { b.click(); return { action: b.innerText.trim().replace(/\s+/g, ' ').slice(0, 28) }; }
        return { bloque: true };
      }, MODULE);
      if (etat.absent) { res.etape = etat.enIntegration ? 'module absent du registre' : 'module introuvable'; break; }
      if (etat.bloque) { res.etape = 'bloqué (aucun bouton actif)'; break; }
      if (etat.scene) scene = true;
      else { res.actions.push(etat.action); await page.waitForTimeout(700); }
    }

    if (scene) {
      res.etape = 'scène 3D';
      await page.waitForTimeout(5000); // la scène doit prendre son contexte avant qu'on le sonde
      const sonde = await page.evaluate((sel) => {
        const c = document.querySelector(sel)?.querySelector('canvas');
        return c ? { webgl: c.getContext('2d') === null } : { disparue: true };
      }, MODULE);
      if (sonde.disparue) res.etape = 'scène disparue';
      else if (!sonde.webgl) res.etape = 'scène sans contexte WebGL';
      else res.ok = true;
    } else if (res.etape === 'étapes du module') {
      res.etape = 'scène jamais atteinte';
    }
    if (await page.evaluate(() => document.body.innerText.includes('Application error'))) {
      res.ok = false;
      res.etape = "plantage de l'application";
    }
  } catch (e) {
    res.etape += ' : ' + String(e.message).split('\n')[0].slice(0, 120);
  }
  res.erreurs = [...erreurs];
  res.erreursApi = [...erreursApi];
  await ctx.close();
  return res;
}

const navigateur = await lancerNavigateur();
const gpu = await verifierEnvironnement(navigateur);
console.log(`Site : ${URL_SITE}\nGPU  : ${gpu}\nCompte : ${IDENTIFIANT}\nTP   : ${slugs.length}\n`);

const file = [...slugs];
const resultats = [];
await Promise.all(
  Array.from({ length: Math.min(PARALLELE, slugs.length) }, async () => {
    while (file.length) {
      const r = await parcourir(navigateur, file.shift());
      resultats.push(r);
      process.stderr.write(`${resultats.length}/${slugs.length}\r`);
    }
  }),
);
await navigateur.close();

resultats.sort((a, b) => a.slug.localeCompare(b.slug));
let echecs = 0;
for (const r of resultats) {
  const reussi = r.ok && !r.erreurs.length && !r.erreursApi.length;
  if (!reussi) echecs++;
  if (!reussi || process.env.QA_DETAIL === '1') {
    console.log(`${reussi ? 'OK   ' : 'ÉCHEC'}  ${r.slug.padEnd(38)} ${r.ok ? 'scène OK' : r.etape}${r.actions.length ? '  [' + r.actions.join(' > ') + ']' : ''}`);
    for (const e of r.erreurs) console.log(`         JS  ${e}`);
    for (const a of r.erreursApi) console.log(`         API ${a}`);
  }
}
console.log(`\n${resultats.length} TP parcourus : ${resultats.length - echecs} OK, ${echecs} en échec.`);
process.exit(echecs ? 1 : 0);
