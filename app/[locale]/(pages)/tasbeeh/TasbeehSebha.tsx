"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";

interface TasbeehSebhaProps {
  count: number;
  displayCount: string;
  onIncrement: () => void;
  onDecrement: () => void;
  ariaLabel: string;
}

const N = 34;
const R = 150;
const CX = 200;
const CY = 190;
const CIRC = 2 * Math.PI * R;
const GAP = 2.8;
const D = CIRC / (N + GAP);
const S0 = -D * 1.2;

const slotFor = (n: number) => 1 + n + Math.floor(n / 33);

/**
 * Round geometry to a fixed precision. Server and browser engines can differ
 * in the last floating-point digits of sin/cos, which would otherwise cause a
 * React hydration mismatch on the generated SVG attributes.
 */
const round = (value: number): number => Math.round(value * 1000) / 1000;

function beadPosition(k: number, shown: number) {
  const p = (((k - shown) % N) + N) % N;
  const s = S0 + GAP * D + p * D;
  const a = s / R;
  return {
    x: CX + R * Math.cos(a),
    y: CY - R * Math.sin(a),
    angle: 90 - (a * 180) / Math.PI,
  };
}

function beadTransform(k: number, shown: number): string {
  const { x, y, angle } = beadPosition(k, shown);
  return `translate(${round(x)} ${round(y)}) rotate(${round(angle)})`;
}

function tasselTransform(shown: number, swing: number): string {
  const { x, y, angle } = beadPosition(0, shown);
  return `translate(${round(x)} ${round(y)}) rotate(${round(angle - 180 + swing)}) scale(.68)`;
}

export default function TasbeehSebha({
  count,
  displayCount,
  onIncrement,
  onDecrement,
  ariaLabel,
}: TasbeehSebhaProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const woodId = `sebha-wood-${uid}`;
  const goldId = `sebha-gold-${uid}`;

  const initialSteps = ((count % 33) + 33) % 33;
  const initialShown = slotFor(initialSteps);

  const stepsRef = useRef(initialSteps);
  const shownRef = useRef(initialShown);
  const targetRef = useRef(initialShown);
  const swingRef = useRef(0);
  const swingVRef = useRef(0);
  const lastCountRef = useRef(count);
  const beadRefs = useRef<Array<SVGGElement | null>>([]);
  const tasselRef = useRef<SVGGElement | null>(null);
  const pointerStartYRef = useRef<number | null>(null);

  const draw = useCallback(() => {
    beadRefs.current.forEach((bead, k) => {
      if (bead) {
        bead.setAttribute("transform", beadTransform(k, shownRef.current));
      }
    });
    if (tasselRef.current) {
      tasselRef.current.setAttribute(
        "transform",
        tasselTransform(shownRef.current, swingRef.current),
      );
    }
  }, []);

  useEffect(() => {
    const previous = lastCountRef.current;
    lastCountRef.current = count;
    const delta = count - previous;
    if (delta === 0) return;

    if (count <= 0) {
      stepsRef.current = 0;
      targetRef.current = slotFor(0);
      shownRef.current = slotFor(0);
      swingRef.current = 0;
      swingVRef.current = 0;
      draw();
      return;
    }

    stepsRef.current += delta;
    if (stepsRef.current < 0) {
      stepsRef.current += 33;
      shownRef.current += N;
      targetRef.current += N;
    }
    targetRef.current = slotFor(stepsRef.current);
  }, [count, draw]);

  useEffect(() => {
    let frameId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;

      const before = shownRef.current;
      shownRef.current +=
        (targetRef.current - shownRef.current) * (1 - Math.exp(-dt * 16));
      if (Math.abs(targetRef.current - shownRef.current) < 0.002) {
        shownRef.current = targetRef.current;
      }

      swingVRef.current +=
        (-60 * swingRef.current - 3 * swingVRef.current) * dt +
        (shownRef.current - before) * 25;
      swingRef.current += swingVRef.current * dt;

      draw();
      frameId = requestAnimationFrame(frame);
    };

    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, [draw]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointerStartYRef.current = event.clientY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const startY = pointerStartYRef.current;
    if (startY === null) return;
    pointerStartYRef.current = null;
    if (event.clientY - startY < -30) {
      onDecrement();
    } else {
      onIncrement();
    }
  };

  const handlePointerCancel = () => {
    pointerStartYRef.current = null;
  };

  const fontSize = Math.max(30, 68 - Math.max(0, displayCount.length - 3) * 8);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="w-full cursor-pointer touch-none select-none"
      >
        <svg
          viewBox="-35 -50 470 480"
          className="block h-auto w-full overflow-visible text-foreground"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={woodId} cx=".35" cy=".3" r=".75">
              <stop offset="0" stopColor="#f0b46a" />
              <stop offset=".4" stopColor="#9c5424" />
              <stop offset="1" stopColor="#35170a" />
            </radialGradient>
            <radialGradient id={goldId} cx=".35" cy=".3" r=".75">
              <stop offset="0" stopColor="#fff3c4" />
              <stop offset=".5" stopColor="#c99a35" />
              <stop offset="1" stopColor="#5c4010" />
            </radialGradient>
          </defs>

          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#c9a65a" strokeWidth={2.5} />

          <g ref={tasselRef} transform={tasselTransform(initialShown, 0)}>
            <path d="M0 0V30" stroke="#8e6a22" strokeWidth={3.5} />
            <circle cy={12} r={5} fill={`url(#${woodId})`} />
            <ellipse cy={22} rx={4} ry={6} fill={`url(#${goldId})`} />
            {Array.from({ length: 46 }, (_, j) => {
              const u = (j / 45) * 2 - 1;
              const w = Math.sin(j * 7.3);
              const len = 100 + w * 7 - u * u * 8;
              const colors = ["#7d1620", "#a3202c", "#c0313b", "#8f1b26"];
              return (
                <path
                  key={j}
                  d={`M${round(u * 7)} 44C${round(u * 13)} 62 ${round(u * 11 + w * 3)} 80 ${round(u * 17 + w * 2)} ${round(len)}`}
                  stroke={colors[j % 4]}
                  strokeWidth={1.3}
                  strokeLinecap="round"
                  fill="none"
                />
              );
            })}
            <path d="M-9 46C-9 33 -5 28 0 28S9 33 9 46Z" fill={`url(#${goldId})`} />
            {[45, 49, 53].map((y) => (
              <path
                key={y}
                d={`M-9 ${y}Q0 ${y + 3} 9 ${y}`}
                stroke="#d9b04c"
                strokeWidth={2.6}
                fill="none"
              />
            ))}
          </g>

          <g>
            {Array.from({ length: N }, (_, k) => (
              <g
                key={k}
                ref={(element) => {
                  beadRefs.current[k] = element;
                }}
                transform={beadTransform(k, initialShown)}
              >
                {k === 0 ? (
                  <ellipse rx={17} ry={12} fill={`url(#${goldId})`} />
                ) : (
                  <circle r={12.3} fill={`url(#${woodId})`} />
                )}
              </g>
            ))}
          </g>

          <text
            x={CX}
            y={CY}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={fontSize}
            fontWeight={700}
            fill="currentColor"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {displayCount}
          </text>
        </svg>
      </div>
      <span className="sr-only" aria-live="polite">
        {displayCount}
      </span>
    </>
  );
}
