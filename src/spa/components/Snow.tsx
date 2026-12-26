import { useEffect, useRef } from "react";

/** La nieve se apaga sola a partir de esta fecha (hora local del visitante). */
const SNOW_UNTIL = new Date("2027-01-01T00:00:00").getTime();

/** Copos de nieve suaves y discretos, solo hasta el 1 de enero. No bloquean clics. */
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (Date.now() >= SNOW_UNTIL) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const count = Math.round(Math.min(70, Math.max(28, (window.innerWidth * window.innerHeight) / 24000)));
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.2, v: 0.35 + Math.random() * 0.8, drift: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.45,
    }));

    let t = 0;
    const tick = () => {
      if (Date.now() >= SNOW_UNTIL) { ctx.clearRect(0, 0, w, h); return; } // se desactiva sola el 1 de enero
      const dark = document.documentElement.classList.contains("dark");
      ctx.clearRect(0, 0, w, h);
      t += 0.01;
      for (const f of flakes) {
        f.y += f.v; f.x += Math.sin(t + f.drift) * 0.35;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        if (f.x > w + 5) f.x = -5; else if (f.x < -5) f.x = w + 5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        // blanco en tema oscuro; azul claro en tema claro para que se vea sobre fondo blanco
        ctx.fillStyle = dark ? `rgba(255,255,255,${f.a})` : `rgba(110,160,230,${f.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  if (Date.now() >= SNOW_UNTIL) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40" />;
}
