// A picture that flies from one rectangle to another (a bought card to its slot, a coin to the counter).
// It lives on <body> so no clipping container cuts it; it is removed when it lands.
import { reducedMotion } from './feedback';

const base = (): string => import.meta.env.BASE_URL;

export interface Box { left: number; top: number; width: number; height: number }

export const boxOf = (el: Element | null | undefined): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

export function flyPicture(art: string, from: Box, to: Box | null, opts: { ms?: number; arc?: number; spin?: number; ring?: string } = {}): Promise<void> {
  if (!to || reducedMotion()) return Promise.resolve();
  return new Promise((resolve) => {
    const size = Math.max(36, Math.min(from.width, from.height, 96));
    const el = document.createElement('div');
    el.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px;z-index:80;pointer-events:none;will-change:transform,opacity;` +
      (opts.ring ? `border-radius:22%;background:#153324;box-shadow:inset 0 0 0 3px ${opts.ring},0 8px 16px rgba(0,0,0,.45);padding:6%;` : 'filter:drop-shadow(0 6px 6px rgba(0,0,0,.45));');
    const img = document.createElement('img');
    img.src = `${base()}art/${art}.png`;
    img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block';
    el.appendChild(img);
    document.body.appendChild(el);
    const fx = from.left + from.width / 2 - size / 2;
    const fy = from.top + from.height / 2 - size / 2;
    const tx = to.left + to.width / 2 - size / 2;
    const ty = to.top + to.height / 2 - size / 2;
    const arc = opts.arc ?? -60;
    const endScale = Math.max(0.4, Math.min(1, Math.min(to.width, to.height) / size));
    const anim = el.animate(
      [
        { transform: `translate(${fx}px,${fy}px) scale(1.1)`, opacity: 1 },
        { transform: `translate(${(fx + tx) / 2}px,${Math.min(fy, ty) + arc}px) scale(1.25) rotate(${(opts.spin ?? 8) / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${tx}px,${ty}px) scale(${endScale}) rotate(${opts.spin ?? 8}deg)`, opacity: 0.9 },
      ],
      { duration: opts.ms ?? 520, easing: 'cubic-bezier(0.45, 0, 0.35, 1)', fill: 'forwards' },
    );
    const done = () => { el.remove(); resolve(); };
    anim.finished.then(done, done);
  });
}

/** Several coins leaving one rectangle for another, one after the other. */
export function flyCoins(n: number, from: Box | null, to: Box | null, opts: { ms?: number } = {}): Promise<void> {
  if (!from || !to) return Promise.resolve();
  const count = Math.max(1, Math.min(7, Math.round(n)));
  const jobs = Array.from({ length: count }, (_, i) =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        const jitter = { ...from, left: from.left + (Math.random() - 0.5) * from.width * 0.6, top: from.top + (Math.random() - 0.5) * from.height * 0.4 };
        void flyPicture('chestnut', { ...jitter, width: 28, height: 28 }, to, { ms: opts.ms ?? 560, arc: -50 - Math.random() * 40, spin: (Math.random() - 0.5) * 120 }).then(resolve);
      }, i * 70);
    }),
  );
  return Promise.all(jobs).then(() => undefined);
}
