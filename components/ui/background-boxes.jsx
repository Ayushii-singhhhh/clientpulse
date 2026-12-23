"use client";

import React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const COLORS = [
  "#93c5fd",
  "#f9a8d4",
  "#86efac",
  "#fde047",
  "#fca5a5",
  "#d8b4fe",
  "#93c5fd",
  "#a5b4fc",
  "#c4b5fd",
];

function getRandomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

const ROWS = Array.from({ length: 55 });
const COLS = Array.from({ length: 48 });

export const BoxesCore = ({ className, ...rest }) => {
  return (
    <div
      style={{
        transform:
          "translate(-50%, -50%) skewX(-48deg) skewY(14deg) scale(0.75) rotate(0deg) translateZ(0)",
      }}
      className={cn(
        "absolute left-1/2 top-1/2 z-0 flex w-fit h-fit p-4",
        className
      )}
      {...rest}
    >
      {ROWS.map((_, i) => (
        <motion.div
          key={`row-${i}`}
          className="relative h-10 w-20 border-l border-slate-600/60"
        >
          {COLS.map((_, j) => (
            <motion.div
              key={`col-${j}`}
              onMouseEnter={(e) => {
                e.currentTarget.style.transitionDuration = "0ms";
                e.currentTarget.style.backgroundColor = getRandomColor();
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transitionDuration = "2000ms";
                e.currentTarget.style.backgroundColor = "transparent";
              }}
              className="relative h-10 w-20 border-t border-r border-slate-600/60 transition-colors"
            >
              {j % 2 === 0 && i % 2 === 0 ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth="1.5"
                  stroke="currentColor"
                  className="pointer-events-none absolute -top-[14px] -left-[22px] h-6 w-10 stroke-[1px] text-slate-600/70"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 6v12m6-6H6"
                  />
                </svg>
              ) : null}
            </motion.div>
          ))}
        </motion.div>
      ))}
    </div>
  );
};

export const Boxes = React.memo(BoxesCore);
