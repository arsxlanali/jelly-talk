import type { CharacterLook } from "../look";

/** Body units to the poster's 130 × 130 viewBox, framed like the canvas (±1.2 units = 65 px from the centre). */
const UNIT = 65 / 1.2;
const toX = (x: number) => 65 + x * UNIT;
const toY = (y: number) => 65 - y * UNIT;

/**
 * A still drawing of the character from the same look data: shown on first paint, before WebGL starts, and
 * wherever WebGL2 is not available. Same place, same colours, a resting face.
 */
export function JellyPoster({
  look,
  id,
  className,
}: {
  look: CharacterLook;
  id: string;
  className?: string;
}) {
  const { colors, face, floorY } = look;
  const gradient = `${id}-body`;
  const eyeY = toY(face.eyeY);
  const mouthY = toY(face.mouthY);
  const mouthHalf = face.mouthWidth * UNIT;
  return (
    <svg viewBox="0 0 130 130" aria-hidden className={className}>
      <defs>
        <linearGradient id={gradient} x1="0.3" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor={colors.light} />
          <stop offset="55%" stopColor={colors.base} />
          <stop offset="100%" stopColor={colors.deep} />
        </linearGradient>
      </defs>
      <ellipse cx="65" cy={toY(floorY)} rx="31" ry="4" fill={colors.deep} opacity="0.2" />
      <path d={look.posterPath} fill={`url(#${gradient})`} />
      {[-1, 1].map((side) => (
        <ellipse
          key={side}
          cx={toX(side * face.eyeSpacing)}
          cy={eyeY}
          rx={face.eyeWidth * UNIT}
          ry={face.eyeHeight * UNIT}
          fill={colors.ink}
        />
      ))}
      <path
        d={`M${65 - mouthHalf} ${mouthY} Q65 ${mouthY + mouthHalf * 0.45} ${65 + mouthHalf} ${mouthY}`}
        fill="none"
        stroke={colors.ink}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
