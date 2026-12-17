"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, ImageOff, X, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sizedImage } from "@/lib/mediaLinks";

/**
 * Note image:
 * - card uses a resized copy (=w800; 2x for high-DPI phones via srcset) instead of the original;
 *   the lightbox uses =w1600, and only once it is opened;
 * - starts loading only when about one screen away (the browser's own lazy-loading fetched half of
 *   a long page up front on phones);
 * - a fixed 4:3 frame is reserved, so cards don't jump when the image arrives (no layout shift).
 */
export default function NoteImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const box = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    if (!("IntersectionObserver" in window)) { setNear(true); return; }
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [open]);

  if (failed) {
    // Usually a Drive file that isn't shared as "Anyone with the link" — don't show a broken image.
    return (
      <a href={src} target="_blank" rel="noopener noreferrer" className="no-print mb-3 flex items-center gap-2 rounded-xl border border-dashed border-line p-3 text-xs text-muted hover:text-accent">
        <ImageOff size={16} /> Gambar tidak dapat dipaparkan — buka pautan
      </a>
    );
  }

  const card = sizedImage(src, 800);
  const card2x = sizedImage(src, 1600);
  const full = sizedImage(src, 1600);

  return (
    <>
      <button
        ref={box}
        type="button"
        onClick={() => setOpen(true)}
        className="group relative mb-3 block aspect-[4/3] max-h-72 w-full overflow-hidden rounded-xl border border-line bg-paper sm:max-h-80"
        aria-label="Lihat gambar penuh"
      >
        {!loaded && <span className="absolute inset-0 animate-pulse bg-line/40" aria-hidden />}
        {near && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card}
            srcSet={card !== src ? `${card} 1x, ${card2x} 2x` : undefined}
            alt={alt}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`absolute inset-0 h-full w-full object-contain transition-[opacity,transform] duration-300 group-hover:scale-[1.01] ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        )}
        <span className="no-print absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white opacity-80 transition group-hover:opacity-100">
          <ZoomIn size={16} />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-3 sm:p-8"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            role="dialog" aria-modal="true" aria-label={alt}
          >
            <div className="absolute right-3 top-3 flex gap-2 pt-[env(safe-area-inset-top)]">
              <a href={src} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Buka gambar asal di tab baharu"><ExternalLink size={18} /></a>
              <button onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Tutup"><X size={20} /></button>
            </div>
            <motion.img
              src={full}
              alt={alt}
              referrerPolicy="no-referrer"
              initial={{ scale: 0.96 }} animate={{ scale: 1 }} exit={{ scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
