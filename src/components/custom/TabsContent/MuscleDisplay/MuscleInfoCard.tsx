"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BicepsFlexed, X } from "lucide-react";
import { Muscle } from "@/types/Muscle";
import { Button } from "@/components/ui/button";
import { getMuscleImageWithFallback } from "@/lib/muscleImageMapper";
import { cn } from "@/lib/utils";
import DifficultyDots from "@/components/custom/DifficultyDots";

const KEY_EXERCISES = 3;

interface MuscleInfoCardProps {
  muscle: Muscle;
  onClose: () => void;
  className?: string;
}

/** The essentials about a muscle picked on the 3D model. Kept short on small screens, where it lies over the model. */
const MuscleInfoCard = ({ muscle, onClose, className }: MuscleInfoCardProps) => {
  const href = `/muscles/${muscle.id}`;
  const imagePath = getMuscleImageWithFallback(muscle.id, muscle.img);
  const exercises = muscle.ex ?? [];

  return (
    <section
      aria-label={muscle.n}
      className={cn(
        "glass flex flex-col gap-3 overflow-hidden rounded-xl border p-3.5 shadow-elevated duration-300 animate-in fade-in slide-in-from-bottom-2 lg:gap-4 lg:p-4",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-2 lg:h-16 lg:w-16">
          {imagePath ? (
            <Image src={imagePath} alt="" fill sizes="64px" className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <BicepsFlexed className="h-5 w-5 text-muted-foreground" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold leading-tight lg:text-xl">{muscle.n}</h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground lg:whitespace-normal">{muscle.sn}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 -mt-1 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
        <DifficultyDots level={muscle.lvl} size="sm" showLabel className="hidden lg:flex" />
        <p className="line-clamp-2 text-sm text-foreground/80 lg:line-clamp-none">{muscle.func}</p>

        {exercises.length > 0 && (
          <div className="hidden lg:block">
            <h4 className="font-sans text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Key exercises
            </h4>
            <ul className="mt-2 space-y-1.5">
              {exercises.slice(0, KEY_EXERCISES).map((exercise) => (
                <li key={exercise.n}>
                  <Link
                    href={`${href}?tab=exercises&exercise=${encodeURIComponent(exercise.n)}`}
                    className="group flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-2/70 px-3 py-2 text-sm transition-colors hover:border-emerald-400/40"
                  >
                    <span className="truncate">{exercise.n}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-emerald-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <Button asChild size="sm" className="shrink-0">
        <Link href={href}>
          Open muscle page
          <ArrowRight />
        </Link>
      </Button>
    </section>
  );
};

export default MuscleInfoCard;
