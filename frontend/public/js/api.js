// Cálculo local: el motor de la API (api/src) corre en el navegador.
// El build lo copia a /calc/ y el servidor de desarrollo lo sirve en la misma ruta,
// así el sitio funciona como archivos estáticos (Netlify) sin un servidor aparte.
import { calculate as runEngine } from '/calc/engine/calculate.js';
import { validateProject } from '/calc/validation.js';
import { getReference as engineReference } from '/calc/reference.js';

export class ApiError extends Error {
  constructor(message, { status = 0, details = [] } = {}) {
    super(message);
    this.status = status; // 400 = datos inválidos (mismo contrato que la API)
    this.details = details;
  }
}

export async function getReference() {
  return engineReference();
}

export async function calculate(body) {
  const { project, errors } = validateProject(JSON.parse(JSON.stringify(body)));
  if (errors.length > 0) throw new ApiError('Hay datos para revisar', { status: 400, details: errors });
  return { input: project, results: runEngine(project) };
}
