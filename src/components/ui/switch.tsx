type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Ids of the elements that name the switch and say what its current state means. */
  labelledBy: string;
  describedBy: string;
};

/**
 * An on/off setting that takes effect at once (DESIGN.md §4). Off is a pale track with the material's rim; on fills it
 * with ink, so the state shows in the knob's place and in the colour. Two answers to a question are two buttons.
 */
export function Switch({ checked, onChange, labelledBy, describedBy }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className="group flex h-11 w-18 shrink-0 cursor-pointer items-center rounded-full border-2 border-world-rim bg-world-card p-1 transition-colors duration-fast aria-checked:border-world-ink aria-checked:bg-world-ink"
    >
      <span className="size-8 rounded-full border-2 border-world-rim bg-linear-to-b from-white to-world-soft transition-transform duration-(--duration-spring) ease-spring group-active:scale-90 group-aria-checked:translate-x-7 motion-reduce:transition-none" />
    </button>
  );
}
