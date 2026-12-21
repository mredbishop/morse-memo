import confetti from 'canvas-confetti';

/** Harbour-coloured confetti, drawn without a worker to suit the security policy. */
export function celebrate(big = false) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '2000',
  });
  document.body.append(canvas);
  const fire = confetti.create(canvas, { resize: true, useWorker: false });
  const colors = ['#FFC145', '#4FE0B5', '#FF7A6B', '#B69CFF', '#F4F1E8'];
  void Promise.all([
    fire({ particleCount: big ? 90 : 50, spread: 75, angle: 60, origin: { x: 0, y: 0.7 }, colors }),
    fire({ particleCount: big ? 90 : 50, spread: 75, angle: 120, origin: { x: 1, y: 0.7 }, colors }),
  ]).then(() => canvas.remove());
}
