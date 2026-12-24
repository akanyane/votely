/**
 * Cores dos partidos, só para os mapas por cidade. O resto do site
 * continua colorindo por posição no ranking, nunca por partido.
 * Aproximações das cores de cada legenda; ajustar aqui.
 */
const CORES: Record<string, string> = {
  PT: '#c8102e',
  PL: '#1f3f99',
  AVANTE: '#f08a00',
  PSD: '#e3b505',
  MISSÃO: '#7b3fa8',
  NOVO: '#00a3a6',
  UP: '#7a1e1e',
  PSTU: '#e4572e',
  DC: '#3c8d40',
  PCB: '#9e1b32',
  DEMOCRATA: '#4a90d9',
  PCO: '#5a5a5a',
  MDB: '#2fa866',
  PP: '#7db9e8',
  UNIÃO: '#1fb5c9',
  REPUBLICANOS: '#0e7c4a',
  PODE: '#a3d65c',
  PSB: '#f26b5b',
  PSDB: '#4b6fff',
  PDT: '#b5485d',
  PSOL: '#f7d046',
  PCDOB: '#8c2f39',
  PV: '#4caf50',
  SOLIDARIEDADE: '#ff9f68',
}

const RESERVA = ['#8d6e63', '#607d8b', '#9c27b0', '#795548']

export function corPartido(partido: string, i = 0) {
  return CORES[partido] ?? RESERVA[i % RESERVA.length]
}
