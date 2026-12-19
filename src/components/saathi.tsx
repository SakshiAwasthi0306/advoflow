"use client";

import { useEffect, useId, useRef } from "react";

// Saathi ("companion"): the help chatbot's character. A round helper wearing an advocate's white bands.
// Moods change its face; while idle its eyes follow the pointer. All motion stops under prefers-reduced-motion.

export type SaathiMood = "idle" | "thinking" | "happy" | "sad" | "wave";

export function Saathi({ mood = "idle", size = 40, track = false, className = "" }: { mood?: SaathiMood; size?: number; track?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const eyes = useRef<SVGGElement>(null);

  // Eyes follow the pointer (at most 1.8 units), only when asked and idle.
  useEffect(() => {
    if (!track || mood !== "idle" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (eyes.current) eyes.current.style.transform = "";
      return;
    }
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = svg.current?.getBoundingClientRect();
        if (!r || !eyes.current) return;
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 300) * 1.8;
        eyes.current.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`;
      });
    };
    window.addEventListener("pointermove", move);
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, [track, mood]);

  const eyesFor = () => {
    if (mood === "happy" || mood === "wave") return <g stroke="#0A2540" strokeWidth="2.4" strokeLinecap="round" fill="none"><path d="M21.5 30.5q3-3.6 6 0" /><path d="M36.5 30.5q3-3.6 6 0" /></g>;
    if (mood === "sad") return <g fill="#0A2540"><ellipse cx="24.5" cy="30" rx="2.4" ry="3" /><ellipse cx="39.5" cy="30" rx="2.4" ry="3" /><path d="M20.5 25.5l6.5 1.6M43.5 25.5l-6.5 1.6" stroke="#0A2540" strokeWidth="1.8" strokeLinecap="round" /></g>;
    const look = mood === "thinking" ? "translate(1.6px,-2px)" : undefined;
    return (
      <g ref={eyes} style={{ transform: look, transition: "transform .18s ease-out" }}>
        <g className="saathi-blink" fill="#0A2540">
          <ellipse cx="24.5" cy="30" rx="2.7" ry="3.5" /><ellipse cx="39.5" cy="30" rx="2.7" ry="3.5" />
        </g>
        <circle cx="25.4" cy="28.7" r=".9" fill="#fff" /><circle cx="40.4" cy="28.7" r=".9" fill="#fff" />
      </g>
    );
  };
  const mouth = mood === "thinking" ? <ellipse cx="32" cy="38.5" rx="1.8" ry="1.4" fill="#0A2540" />
    : mood === "sad" ? <path d="M27.5 40q4.5-3.4 9 0" stroke="#0A2540" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    : <path d={mood === "happy" || mood === "wave" ? "M26 36.5q6 6 12 0z" : "M27.5 37q4.5 3.6 9 0"} stroke="#0A2540" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill={mood === "happy" || mood === "wave" ? "#0A2540" : "none"} />;

  return (
    <svg ref={svg} viewBox="0 0 64 64" width={size} height={size} className={`saathi saathi-${mood} ${className}`} role="img" aria-label={`Saathi, ${mood === "thinking" ? "thinking" : mood === "sad" ? "sorry" : "smiling"}`}>
      <defs>
        <linearGradient id={`sb${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3B8BF0" /><stop offset="1" stopColor="#14918C" /></linearGradient>
        <radialGradient id={`sh${id}`} cx=".35" cy=".3" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".45" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <g className="saathi-body">
        {mood === "wave" && <path className="saathi-hand" d="M52 30q6-5 7-12" stroke="#2E86D6" strokeWidth="5" strokeLinecap="round" fill="none" />}
        <circle cx="32" cy="32" r="24" fill={`url(#sb${id})`} />
        <circle cx="32" cy="32" r="24" fill={`url(#sh${id})`} />
        <ellipse cx="32" cy="32.5" rx="16.5" ry="13" fill="#F5F9FF" />
        {eyesFor()}
        <circle cx="19.5" cy="35.5" r="2.4" fill="#FF8FA3" opacity=".55" /><circle cx="44.5" cy="35.5" r="2.4" fill="#FF8FA3" opacity=".55" />
        {mouth}
        {/* The advocate's bands. */}
        <path d="M28.6 50.5h3l-.3 9.5h-3.4z M32.4 50.5h3l.7 9.5h-3.4z" fill="#fff" stroke="#0A2540" strokeWidth=".9" strokeLinejoin="round" />
      </g>
      {mood === "thinking" && <g className="saathi-dots" fill="#14918C"><circle cx="49" cy="10" r="2.2" /><circle cx="55" cy="6" r="1.7" /><circle cx="59.5" cy="3" r="1.2" /></g>}
    </svg>
  );
}
