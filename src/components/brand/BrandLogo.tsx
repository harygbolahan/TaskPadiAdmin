import { cn } from "@/lib/utils"

import { HORIZONTAL, MARK, STACKED, WORDMARK } from "./brandPaths"

/**
 * - `auto`: follows the active theme (ink + green on light, green + white on dark).
 * - `onDark`: always the reversed artwork, for surfaces that stay dark in both themes.
 * - `onLight`: always the full-colour artwork, for surfaces that stay light in both themes.
 */
type Tone = "auto" | "onDark" | "onLight"

const TONES: Record<Tone, { bracket: string; hand: string; word: string }> = {
  auto: {
    bracket: "fill-brand-ink dark:fill-brand",
    hand: "fill-brand dark:fill-white",
    word: "fill-brand dark:fill-white",
  },
  onDark: { bracket: "fill-brand", hand: "fill-white", word: "fill-white" },
  onLight: {
    bracket: "fill-brand-ink",
    hand: "fill-brand",
    word: "fill-brand",
  },
}

type BrandProps = {
  tone?: Tone
  className?: string
}

function MarkPaths({ tone }: { tone: Tone }) {
  const t = TONES[tone]
  return (
    <>
      <path fillRule="evenodd" className={t.bracket} d={MARK.bracket} />
      <path fillRule="evenodd" className={t.hand} d={MARK.hand} />
    </>
  )
}

/** The Taskpadi checkbox-and-hand mark on its own. Size it with a height class, e.g. `h-8`. */
export function BrandMark({ tone = "auto", className }: BrandProps) {
  return (
    <svg
      viewBox={`0 0 ${MARK.width} ${MARK.height}`}
      role="img"
      aria-label="Taskpadi"
      className={cn("h-8 w-auto shrink-0", className)}
    >
      <MarkPaths tone={tone} />
    </svg>
  )
}

/** Mark + wordmark lockup. Size it with a height class, e.g. `h-8`. */
export function BrandLogo({
  layout = "horizontal",
  tone = "auto",
  className,
}: BrandProps & { layout?: "horizontal" | "stacked" }) {
  const t = TONES[tone]
  const horizontal = layout === "horizontal"
  const box = horizontal ? HORIZONTAL : STACKED
  const iconScale = box.iconScale
  const iconTransform = horizontal ? "" : `${STACKED.iconTransform} `
  const wordTransform = box.wordTransform
  // The stacked lockup sets the wordmark in ink on the light artwork.
  const wordClass =
    !horizontal && tone !== "onDark" ? "fill-brand-ink dark:fill-white" : t.word

  return (
    <svg
      viewBox={`0 0 ${box.width} ${box.height}`}
      role="img"
      aria-label="Taskpadi"
      className={cn("h-8 w-auto shrink-0", className)}
    >
      <g transform={`${iconTransform}scale(${iconScale})`}>
        <MarkPaths tone={tone} />
      </g>
      <path
        fillRule="evenodd"
        transform={wordTransform}
        className={wordClass}
        d={WORDMARK}
      />
    </svg>
  )
}
