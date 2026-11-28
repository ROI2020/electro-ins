// Estado compartido de la herramienta: un solo proyecto y un solo cálculo para las
// dos pestañas. Cada vista se suscribe a los resultados y se vuelve a dibujar al mostrarse.
import { getReference, calculate } from './api.js';
import { blankProject, loadSaved, save, toPayload } from './store.js';

const CALC_DELAY_MS = 200;

export const app = {
  ref: null, // tablas, opciones y valores por defecto
  project: null, // datos cargados
  results: null, // último cálculo válido
  error: null, // último error de validación { details, catalogRows } o null
};

const listeners = new Set();
let calcTimer = null;

/** fn(app) se llama después de cada cálculo (válido o con errores). */
export const onCalculated = (fn) => listeners.add(fn);

export async function initState() {
  app.ref = await getReference();
  app.project = loadSaved(app.ref) ?? blankProject(app.ref);
  save(app.project);
  await runCalculation();
}

/** Algo cambió: guardar y recalcular (con una pequeña espera mientras se escribe). */
export function changed() {
  save(app.project);
  clearTimeout(calcTimer);
  calcTimer = setTimeout(runCalculation, CALC_DELAY_MS);
}

export function replaceProject(next) {
  app.project = next;
  app.results = null;
  save(app.project);
  runCalculation();
}

export async function runCalculation() {
  clearTimeout(calcTimer);
  const { payload, catalogRows } = toPayload(app.project);
  try {
    const data = await calculate(payload);
    app.results = data.results;
    app.error = null;
  } catch (err) {
    app.error = { details: err.details || [], catalogRows, message: err.message, status: err.status };
  }
  for (const fn of listeners) fn(app);
}
