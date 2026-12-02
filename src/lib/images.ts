/** Galeria de imagens incluídas no sistema (geradas para a identidade "barbearia de luxo"). */
export const SERVICE_IMAGES = [
  { path: '/img/servicos/corte.jpg', label: 'Corte' },
  { path: '/img/servicos/barba.jpg', label: 'Barba' },
  { path: '/img/servicos/combo.jpg', label: 'Corte + barba' },
  { path: '/img/servicos/acabamento.jpg', label: 'Acabamento' },
  { path: '/img/servicos/sobrancelha.jpg', label: 'Sobrancelha' },
  { path: '/img/servicos/coloracao.jpg', label: 'Coloração' },
] as const;

export const DEFAULT_COVER = '/img/capa.jpg';

/** Sugere uma imagem pelo nome do serviço (usado ao criar serviços novos). */
export function guessServiceImage(name: string): string {
  const n = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/barba/.test(n) && /corte|cabelo/.test(n)) return '/img/servicos/combo.jpg';
  if (/barba/.test(n)) return '/img/servicos/barba.jpg';
  if (/sobrancelha/.test(n)) return '/img/servicos/sobrancelha.jpg';
  if (/pezinho|acabamento|contorno|nuca/.test(n)) return '/img/servicos/acabamento.jpg';
  if (/platin|luzes|color|tint|descolor|reflexo/.test(n)) return '/img/servicos/coloracao.jpg';
  if (/corte|cabelo|degrade|social/.test(n)) return '/img/servicos/corte.jpg';
  return '';
}
