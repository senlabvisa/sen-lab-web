// Outils partagés par les vérifications automatiques des TP (scripts/qa/).
//
// On pilote un VRAI navigateur installé sur la machine (Chrome par défaut) via
// playwright-core, qui ne télécharge aucun navigateur. Un vrai navigateur est
// indispensable : les scènes 3D ont besoin de WebGL, que les navigateurs
// embarqués ou purement logiciels n'offrent pas toujours.
//
// Variables d'environnement communes :
//   QA_URL               adresse du site            (défaut http://localhost:13050)
//   QA_NAVIGATEUR        chrome | msedge | chromium (défaut chrome)
//   QA_CHEMIN_NAVIGATEUR chemin d'un exécutable précis (prioritaire sur QA_NAVIGATEUR)
//   QA_VISIBLE=1         ouvre la fenêtre au lieu de tourner en arrière-plan
import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const URL_SITE = (process.env.QA_URL || 'http://localhost:13050').replace(/\/$/, '');

/** Les slugs des TP = les dossiers de src/simulations qui contiennent un module.tsx. */
export function listerSlugs() {
  const dossier = fileURLToPath(new URL('../../src/simulations/', import.meta.url));
  return readdirSync(dossier, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${dossier}${d.name}/module.tsx`))
    .map((d) => d.name)
    .sort();
}

export async function lancerNavigateur() {
  const options = {
    headless: process.env.QA_VISIBLE !== '1',
    args: ['--ignore-gpu-blocklist'],
  };
  if (process.env.QA_CHEMIN_NAVIGATEUR) options.executablePath = process.env.QA_CHEMIN_NAVIGATEUR;
  else if (process.env.QA_NAVIGATEUR !== 'chromium') options.channel = process.env.QA_NAVIGATEUR || 'chrome';
  try {
    return await chromium.launch(options);
  } catch (e) {
    console.error(
      "Impossible de lancer le navigateur. Installe Google Chrome, ou indique-en un autre :\n" +
        '  QA_NAVIGATEUR=msedge   ou   QA_CHEMIN_NAVIGATEUR=/chemin/vers/le/navigateur\n\n' +
        String(e.message).split('\n')[0],
    );
    process.exit(2);
  }
}

/** Vérifie que le site répond et que le navigateur offre WebGL2 ; renvoie le nom du GPU. */
export async function verifierEnvironnement(navigateur) {
  try {
    const r = await fetch(`${URL_SITE}/login`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  } catch (e) {
    console.error(`Le site ne répond pas sur ${URL_SITE} (${e.message}). Lance d'abord la stack : ./up.sh`);
    process.exit(2);
  }
  const page = await navigateur.newPage();
  await page.goto(`${URL_SITE}/login`);
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  await page.close();
  if (!gpu) {
    console.error("Ce navigateur n'offre pas WebGL2 : les scènes 3D ne peuvent pas être vérifiées.");
    process.exit(2);
  }
  return gpu;
}

/** Enregistre les erreurs JavaScript (exceptions et console.error) d'une page. */
export function collecterErreurs(page) {
  const erreurs = new Set();
  page.on('pageerror', (e) => erreurs.add('exception : ' + String(e.message).split('\n')[0].slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.add('console : ' + m.text().split('\n')[0].slice(0, 200));
  });
  return erreurs;
}

// Pour savoir si le canvas d'une scène a un contexte WebGL ATTACHÉ, les scripts
// testent `canvas.getContext('2d') === null` (null = un contexte 3D existe déjà).
// ⚠️ Seulement une fois la scène montée : sur un canvas encore vierge, cet appel
// créerait un contexte 2D et volerait le canvas à la scène (faux échec).
