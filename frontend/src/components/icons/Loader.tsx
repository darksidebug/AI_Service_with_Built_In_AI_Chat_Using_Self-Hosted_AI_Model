// src/components/SequentialLoader.jsx
import { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";

const PATHS = [
  "M12 2v4",
  "m16.2 7.8 2.9-2.9",
  "M18 12h4",
  "m16.2 16.2 2.9 2.9",
  "M12 18v4",
  "m4.9 19.1 2.9-2.9",
  "M2 12h4",
  "m4.9 4.9 2.9 2.9",
];

export default function SequentialLoader({
  size = 48,
  pathDuration = 350,    // ms animation per path
  stepDelay = 150,       // ms delay between paths
  className = "text-black",
}) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [reset, setReset] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [indexes, setIndexes] = useState<number[]>([]);

  useEffect(() => {

    const runSequence = () => {
      // Clear previous timeouts
      timers.current.forEach(clearTimeout);
      timers.current = [];

      // Reset to step 0 (hide everything)
      setVisibleCount(0);

      // Schedule animation for each path
      PATHS.forEach((_, i) => {
        const t = i * stepDelay;
        timers.current.push(
          setTimeout(() => {
            if (i === PATHS.length - 1) {
              setReset(true);
            } else if (i === 0) {
              setReset(false);
            }
            setVisibleCount((c) => Math.max(c, i + 1));
            setIndexes(state => {
              if (state?.includes(i)) {
                return state.filter(v => v !== i)
              }

              return ([...state, i]);
            });
          }, t)
        );
      });

      // Compute total runtime, then immediately restart
      const totalTime =
        (PATHS.length - 1) * stepDelay + pathDuration;

      // Restart instantly when last path ends
      timers.current.push(
        setTimeout(() => {
          runSequence(); // restart immediately
        }, totalTime)
      );
    }

    runSequence();

    return () => timers.current.forEach(clearTimeout);
  }, [pathDuration, stepDelay]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS.map((d, i) => {
        let show = i <= visibleCount;
        if (reset) show = false;

        return (
          <motion.path
            key={i}
            d={d}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={show && !indexes?.includes(i) ? { pathLength: 1, opacity: 1 } : { pathLength: 1, opacity: 0.5 }}
            transition={{ duration: pathDuration / 1500, ease: "easeOut" }}
          />
        );
      })}
    </svg>
  );
}
