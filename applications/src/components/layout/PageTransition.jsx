import { m, useReducedMotion } from "framer-motion";

export function PageTransition({ pageKey, children }) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      key={pageKey}
      data-slot="page-transition"
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduceMotion ? { duration: 0 } : undefined}
    >
      {children}
    </m.div>
  );
}
