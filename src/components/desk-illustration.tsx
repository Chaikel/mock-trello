// A tidy desk seen from above. Everything sits on a 600 x 600 grid.
const INK = "#11110f";
const PAPER = "#f7f7f4";
const YELLOW = "#ffc629";
const CORAL = "#ff6a4d";
const SKY = "#a9bdff";
const COFFEE = "#4a2c1d";

function Pencil({ y, color }: { y: number; color: string }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <rect width="34" height="26" rx="5" fill={SKY} />
      <rect x="28" width="24" height="26" fill={PAPER} />
      <path d="M36 0v26M44 0v26" stroke={INK} strokeWidth="2" />
      <rect x="52" width="484" height="26" fill={color} />
      <path d="M52 13h484" stroke={INK} strokeOpacity=".18" strokeWidth="8" />
      <path d="M536 0l64 13-64 13z" fill="#f3d9b1" />
      <path d="M580 9l20 4-20 4z" fill={INK} />
    </g>
  );
}

function Paperclip({ x }: { x: number }) {
  return (
    <path
      transform={`translate(${x} 402)`}
      d="M8 24v42a8 8 0 0 0 16 0V14a12 12 0 0 0-24 0v56a16 16 0 0 0 32 0V24"
      fill="none"
      stroke={PAPER}
      strokeWidth="4"
      strokeLinecap="round"
    />
  );
}

function Pushpin({ x, color }: { x: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy="580" r="20" fill={color} />
      <circle cx={x} cy="580" r="10" fill={INK} fillOpacity=".22" />
    </g>
  );
}

type Props = { className?: string; crop?: "top-row" };

export function DeskIllustration({ className, crop }: Props) {
  return (
    <svg
      viewBox={crop === "top-row" ? "0 0 600 180" : "0 0 600 600"}
      preserveAspectRatio="xMinYMid"
      className={className}
      aria-hidden="true"
    >
      {/* Notebook */}
      <rect width="136" height="180" rx="6" fill={INK} />
      <rect x="28" y="34" width="62" height="40" rx="2" fill={PAPER} />
      <path d="M40 49h38M40 60h24" stroke={INK} strokeWidth="3" />
      <rect x="110" width="9" height="180" fill={CORAL} />

      {/* Sticky notes */}
      <rect x="176" width="82" height="82" fill={YELLOW} />
      <rect x="274" width="82" height="82" fill={CORAL} />
      <rect x="176" y="98" width="82" height="82" fill={SKY} />
      <rect x="274" y="98" width="82" height="82" fill={PAPER} />
      <path d="M297 140l13 13 25-28" fill="none" stroke={INK} strokeWidth="7" />

      {/* Coffee */}
      <rect x="540" y="76" width="60" height="28" rx="10" fill={PAPER} />
      <circle cx="486" cy="90" r="90" fill={PAPER} />
      <circle cx="486" cy="90" r="74" fill={COFFEE} />
      <path d="M434 90a52 52 0 0 1 52-52" fill="none" stroke={PAPER} strokeOpacity=".35" strokeWidth="6" strokeLinecap="round" />

      {/* Ruler */}
      <rect y="220" width="600" height="56" rx="3" fill={PAPER} />
      {Array.from({ length: 29 }, (_, i) => (
        <path key={i} d={`M${(i + 1) * 20} 220v${(i + 1) % 5 === 0 ? 28 : 15}`} stroke={INK} strokeWidth="2.5" />
      ))}

      <Pencil y={302} color={YELLOW} />
      <Pencil y={342} color={CORAL} />

      {/* Checklist */}
      <rect y="402" width="156" height="198" rx="3" fill={PAPER} />
      {[432, 474, 516, 558].map((y, i) => (
        <g key={y} fill="none" stroke={INK} strokeWidth="3.5">
          <rect x="22" y={y - 9} width="18" height="18" fill={i < 2 ? YELLOW : "none"} />
          <path d={`M56 ${y}h${[74, 56, 74, 44][i]}`} />
        </g>
      ))}

      {[192, 246, 300].map((x) => (
        <Paperclip key={x} x={x} />
      ))}
      {/* Eraser */}
      <rect x="190" y="508" width="144" height="36" rx="5" fill={SKY} />
      <path d="M190 513a5 5 0 0 1 5-5h45v36h-45a5 5 0 0 1-5-5z" fill={PAPER} />
      <Pushpin x={210} color={CORAL} />
      <Pushpin x={262} color={YELLOW} />
      <Pushpin x={314} color={PAPER} />

      {/* Scissors */}
      <path d="M400 402l14 112-22 10-6-14z" fill={PAPER} />
      <path d="M404 402l-14 112 22 10 6-14z" fill={SKY} />
      <circle cx="402" cy="500" r="5" fill={INK} />
      <g fill="none" stroke={INK} strokeWidth="13">
        <ellipse cx="381" cy="561" rx="15" ry="32" transform="rotate(8 381 561)" />
        <ellipse cx="423" cy="561" rx="15" ry="32" transform="rotate(-8 423 561)" />
      </g>

      {/* Tape */}
      <circle cx="534" cy="468" r="49" fill="none" stroke={YELLOW} strokeWidth="34" />
      <circle cx="534" cy="468" r="33" fill="none" stroke={INK} strokeWidth="5" />

      {/* Index card */}
      <rect x="468" y="552" width="132" height="48" rx="3" fill={CORAL} />
      <path d="M484 569h70M484 584h44" stroke={INK} strokeWidth="3.5" />
    </svg>
  );
}
