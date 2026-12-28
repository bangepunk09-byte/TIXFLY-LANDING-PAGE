import type { SVGProps } from 'react';

type IllustrationProps = SVGProps<SVGSVGElement>;

/**
 * Transparent-background architectural SVG illustrations for TixFly Solutions.
 * Uses CSS design tokens + TixFly brand colors so they adapt seamlessly in both Light & Dark mode.
 */

export function SolutionsHeroIllustration({ className = '', ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 460 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`w-full max-w-[440px] h-auto select-none ${className}`}
      {...props}
    >
      {/* Subtle architectural guide rings (no background fill) */}
      <circle
        cx="235"
        cy="160"
        r="128"
        stroke="var(--c-border)"
        strokeWidth="1.25"
        strokeDasharray="6 6"
      />
      <circle
        cx="235"
        cy="160"
        r="86"
        stroke="#6043E8"
        strokeOpacity="0.22"
        strokeWidth="1.25"
      />

      {/* Connector lines to modular nodes */}
      <path
        d="M110 92L168 122M358 84L298 118M104 226L164 196M356 232L298 198"
        stroke="#6043E8"
        strokeOpacity="0.4"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Central Floating E-Ticket Pass (Core Ticketing) */}
      <g transform="translate(145, 74)">
        <rect
          x="0"
          y="0"
          width="180"
          height="174"
          rx="24"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        {/* Purple header strip */}
        <path
          d="M1.5 24C1.5 11.5736 11.5736 1.5 24 1.5H156C168.426 1.5 178.5 11.5736 178.5 24V50H1.5V24Z"
          fill="#6043E8"
        />
        {/* Ticket brand mark */}
        <path d="M20 34L27 18H35L28 34H20Z" fill="#FFFFFF" />
        <path d="M31 35L38 19H46L39 35H31Z" fill="#C6FF34" />
        <rect x="56" y="21" width="54" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.9" />
        <rect x="56" y="31" width="34" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.55" />

        {/* Live badge */}
        <rect x="128" y="18" width="36" height="16" rx="8" fill="#C6FF34" />
        <circle cx="137" cy="26" r="2.5" fill="#000000" />
        <rect x="143" y="24" width="14" height="4" rx="2" fill="#000000" />

        {/* Perforation line */}
        <line
          x1="14"
          y1="104"
          x2="166"
          y2="104"
          stroke="var(--c-border)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Ticket lines */}
        <rect x="20" y="66" width="84" height="7" rx="3.5" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="20" y="80" width="58" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.45" />
        <rect x="20" y="90" width="42" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.3" />

        {/* Mini QR matrix */}
        <g transform="translate(120, 62)">
          <rect x="0" y="0" width="36" height="36" rx="6" fill="var(--c-surface2)" stroke="var(--c-border)" />
          <rect x="6" y="6" width="9" height="9" rx="1.5" fill="#6043E8" />
          <rect x="21" y="6" width="9" height="9" rx="1.5" fill="var(--c-text)" fillOpacity="0.8" />
          <rect x="6" y="21" width="9" height="9" rx="1.5" fill="var(--c-text)" fillOpacity="0.8" />
          <rect x="18" y="18" width="5" height="5" rx="1" fill="#6043E8" />
          <rect x="25" y="25" width="5" height="5" rx="1" fill="#6043E8" />
        </g>

        {/* Bottom quota progress */}
        <rect x="20" y="120" width="60" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.45" />
        <rect x="128" y="120" width="32" height="5" rx="2.5" fill="#6043E8" />
        <rect x="20" y="135" width="140" height="8" rx="4" fill="var(--c-surface2)" />
        <rect x="20" y="135" width="106" height="8" rx="4" fill="#6043E8" />
        <rect x="20" y="152" width="44" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.3" />
      </g>

      {/* Top-Left Node: Instant QR */}
      <g transform="translate(36, 56)">
        <rect
          x="0"
          y="0"
          width="84"
          height="52"
          rx="14"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.25"
        />
        <circle cx="22" cy="26" r="11" fill="#6043E8" fillOpacity="0.16" />
        <path
          d="M17.5 26L20.5 29L26.5 23"
          stroke="#6043E8"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="40" y="18" width="32" height="5" rx="2.5" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="40" y="28" width="22" height="4" rx="2" fill="var(--c-muted)" fillOpacity="0.45" />
      </g>

      {/* Top-Right Node: Guest Checkout */}
      <g transform="translate(348, 48)">
        <rect
          x="0"
          y="0"
          width="88"
          height="54"
          rx="14"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.25"
        />
        <rect x="12" y="13" width="24" height="10" rx="5" fill="#C6FF34" />
        <rect x="42" y="15" width="34" height="5" rx="2.5" fill="var(--c-text)" fillOpacity="0.8" />
        <rect x="12" y="32" width="64" height="6" rx="3" fill="#6043E8" fillOpacity="0.25" />
      </g>

      {/* Bottom-Left Node: Gate Scan */}
      <g transform="translate(32, 206)">
        <rect
          x="0"
          y="0"
          width="86"
          height="52"
          rx="14"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.25"
        />
        <rect x="12" y="14" width="22" height="22" rx="6" fill="#6043E8" />
        <path d="M18 25H28M23 20V30" stroke="#C6FF34" strokeWidth="2" strokeLinecap="round" />
        <rect x="42" y="17" width="32" height="5" rx="2.5" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="42" y="27" width="24" height="4" rx="2" fill="var(--c-muted)" fillOpacity="0.45" />
      </g>

      {/* Bottom-Right Node: Real-Time Analytics */}
      <g transform="translate(344, 208)">
        <rect
          x="0"
          y="0"
          width="92"
          height="54"
          rx="14"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.25"
        />
        <rect x="14" y="32" width="8" height="10" rx="2" fill="#6043E8" fillOpacity="0.35" />
        <rect x="26" y="24" width="8" height="18" rx="2" fill="#6043E8" fillOpacity="0.65" />
        <rect x="38" y="16" width="8" height="26" rx="2" fill="#6043E8" />
        <rect x="54" y="18" width="26" height="5" rx="2.5" fill="var(--c-text)" fillOpacity="0.8" />
        <rect x="54" y="28" width="18" height="4" rx="2" fill="#C6FF34" />
      </g>
    </svg>
  );
}

export function EcosystemIllustration({ className = '', ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`w-full max-w-[390px] h-auto select-none ${className}`}
      {...props}
    >
      {/* Subtle geometric orbit */}
      <circle cx="210" cy="130" r="102" stroke="var(--c-border)" strokeWidth="1.25" strokeDasharray="5 5" />

      {/* Back stacked ticket */}
      <g transform="translate(68, 50) rotate(-6)">
        <rect
          x="0"
          y="0"
          width="210"
          height="118"
          rx="18"
          fill="var(--c-surface2)"
          stroke="var(--c-border)"
          strokeWidth="1.25"
        />
      </g>

      {/* Main Ticket Pass */}
      <g transform="translate(86, 62)">
        <rect
          x="0"
          y="0"
          width="248"
          height="136"
          rx="20"
          fill="var(--c-surface)"
          stroke="#6043E8"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {/* Left brand panel */}
        <path
          d="M1.5 20C1.5 9.78273 9.78273 1.5 20 1.5H76V134.5H20C9.78273 134.5 1.5 126.217 1.5 116V20Z"
          fill="#6043E8"
        />
        {/* Winged icon */}
        <path d="M22 60L32 38H44L34 60H22Z" fill="#FFFFFF" />
        <path d="M37 62L47 40H59L49 62H37Z" fill="#C6FF34" />
        <rect x="22" y="84" width="36" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="22" y="95" width="24" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.5" />

        {/* Right pass details */}
        <rect x="96" y="22" width="76" height="8" rx="4" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="96" y="37" width="110" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.4" />
        <rect x="96" y="54" width="46" height="16" rx="8" fill="#C6FF34" />
        <rect x="105" y="60" width="28" height="4" rx="2" fill="#000000" />

        {/* Perforated vertical divider */}
        <line x1="176" y1="80" x2="176" y2="122" stroke="var(--c-border)" strokeWidth="1.5" strokeDasharray="3 3" />

        {/* Quota bar */}
        <rect x="96" y="86" width="66" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.4" />
        <rect x="96" y="98" width="66" height="7" rx="3.5" fill="var(--c-surface2)" />
        <rect x="96" y="98" width="48" height="7" rx="3.5" fill="#6043E8" />
        <rect x="96" y="113" width="38" height="4" rx="2" fill="#6043E8" />

        {/* QR verification block */}
        <g transform="translate(190, 76)">
          <rect x="0" y="0" width="42" height="42" rx="8" fill="var(--c-surface2)" stroke="var(--c-border)" />
          <rect x="7" y="7" width="10" height="10" rx="2" fill="#6043E8" />
          <rect x="25" y="7" width="10" height="10" rx="2" fill="var(--c-text)" fillOpacity="0.85" />
          <rect x="7" y="25" width="10" height="10" rx="2" fill="var(--c-text)" fillOpacity="0.85" />
          <rect x="22" y="22" width="12" height="12" rx="2" fill="#6043E8" />
        </g>
      </g>

      {/* Floating Verified Pill */}
      <g transform="translate(268, 28)">
        <rect x="0" y="0" width="114" height="34" rx="17" fill="#513EDD" />
        <circle cx="18" cy="17" r="7" fill="#C6FF34" />
        <path
          d="M15 17L17.2 19.2L21.5 14.8"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="33" y="14" width="64" height="6" rx="3" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function DiscoveryIllustration({ className = '', ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`w-full max-w-[390px] h-auto select-none ${className}`}
      {...props}
    >
      {/* Floating search pill bar */}
      <g transform="translate(46, 28)">
        <rect
          x="0"
          y="0"
          width="328"
          height="42"
          rx="21"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        <circle cx="23" cy="20" r="6.5" stroke="#6043E8" strokeWidth="2" />
        <path d="M28 25L32 29" stroke="#6043E8" strokeWidth="2" strokeLinecap="round" />
        <rect x="44" y="18" width="96" height="6" rx="3" fill="var(--c-muted)" fillOpacity="0.45" />
        <rect x="200" y="11" width="54" height="20" rx="10" fill="var(--c-surface2)" />
        <rect x="262" y="11" width="54" height="20" rx="10" fill="#6043E8" />
      </g>

      {/* Two Floating Event Discovery Cards */}
      <g transform="translate(46, 88)">
        <rect
          x="0"
          y="0"
          width="154"
          height="140"
          rx="18"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        <rect x="10" y="10" width="134" height="64" rx="12" fill="#513EDD" />
        <circle cx="118" cy="28" r="18" fill="#C6FF34" fillOpacity="0.22" />
        <path d="M24 54L56 26L84 48L108 32L134 58" stroke="#C6FF34" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="14" y="86" width="92" height="7" rx="3.5" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="14" y="99" width="64" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.4" />
        <rect x="14" y="114" width="52" height="14" rx="7" fill="#6043E8" fillOpacity="0.16" />
        <rect x="96" y="114" width="44" height="14" rx="7" fill="#6043E8" />
      </g>

      <g transform="translate(220, 88)">
        <rect
          x="0"
          y="0"
          width="154"
          height="140"
          rx="18"
          fill="var(--c-surface)"
          stroke="#6043E8"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <rect x="10" y="10" width="134" height="64" rx="12" fill="#6043E8" />
        <rect x="20" y="22" width="48" height="14" rx="7" fill="#C6FF34" />
        <rect x="20" y="46" width="84" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="14" y="86" width="102" height="7" rx="3.5" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="14" y="99" width="72" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.4" />
        <rect x="14" y="114" width="62" height="14" rx="7" fill="var(--c-surface2)" />
        <rect x="96" y="114" width="44" height="14" rx="7" fill="#C6FF34" />
      </g>

      {/* Guest Checkout Callout Pill */}
      <g transform="translate(136, 212)">
        <rect
          x="0"
          y="0"
          width="148"
          height="32"
          rx="16"
          fill="var(--c-surface)"
          stroke="#6043E8"
          strokeWidth="1.5"
        />
        <circle cx="18" cy="16" r="5" fill="#C6FF34" />
        <rect x="30" y="13" width="100" height="6" rx="3" fill="var(--c-text)" fillOpacity="0.85" />
      </g>
    </svg>
  );
}

export function AddonsIllustration({ className = '', ...props }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`w-full max-w-[390px] h-auto select-none ${className}`}
      {...props}
    >
      {/* Connection lines radiating from central core */}
      <path
        d="M210 130L94 64M210 130L326 64M210 130L94 196M210 130L326 196"
        stroke="#6043E8"
        strokeOpacity="0.45"
        strokeWidth="1.75"
        strokeDasharray="4 4"
      />

      {/* Central Core Hub */}
      <g transform="translate(168, 88)">
        <rect x="0" y="0" width="84" height="84" rx="22" fill="#6043E8" />
        <path d="M24 54L34 28H46L36 54H24Z" fill="#FFFFFF" />
        <path d="M40 56L50 30H62L52 56H40Z" fill="#C6FF34" />
      </g>

      {/* Module 1: Gate Scan */}
      <g transform="translate(28, 34)">
        <rect
          x="0"
          y="0"
          width="116"
          height="58"
          rx="16"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        <rect x="12" y="13" width="32" height="32" rx="9" fill="#6043E8" fillOpacity="0.14" />
        <rect x="20" y="21" width="16" height="16" rx="3" stroke="#6043E8" strokeWidth="1.8" />
        <line x1="18" y1="29" x2="38" y2="29" stroke="#C6FF34" strokeWidth="2" />
        <rect x="52" y="18" width="48" height="6" rx="3" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="52" y="30" width="34" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.45" />
      </g>

      {/* Module 2: Seatmap */}
      <g transform="translate(276, 34)">
        <rect
          x="0"
          y="0"
          width="116"
          height="58"
          rx="16"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        <circle cx="20" cy="21" r="4" fill="#6043E8" />
        <circle cx="32" cy="21" r="4" fill="#6043E8" />
        <circle cx="20" cy="34" r="4" fill="#C6FF34" />
        <circle cx="32" cy="34" r="4" fill="var(--c-border)" />
        <rect x="48" y="18" width="52" height="6" rx="3" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="48" y="30" width="36" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.45" />
      </g>

      {/* Module 3: Race Pack & Bag Drop */}
      <g transform="translate(28, 168)">
        <rect
          x="0"
          y="0"
          width="116"
          height="58"
          rx="16"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        <rect x="12" y="13" width="32" height="32" rx="9" fill="#C6FF34" />
        <path
          d="M22 25H34L33 36H23L22 25Z"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M25 25V22.5C25 21.1 26.1 20 27.5 20H28.5C29.9 20 31 21.1 31 22.5V25" stroke="#000000" strokeWidth="1.8" />
        <rect x="52" y="18" width="48" height="6" rx="3" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="52" y="30" width="36" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.45" />
      </g>

      {/* Module 4: Cashless POS */}
      <g transform="translate(276, 168)">
        <rect
          x="0"
          y="0"
          width="116"
          height="58"
          rx="16"
          fill="var(--c-surface)"
          stroke="var(--c-border)"
          strokeWidth="1.5"
        />
        <rect x="12" y="13" width="32" height="32" rx="9" fill="#513EDD" />
        <rect x="19" y="22" width="18" height="13" rx="3" stroke="#FFFFFF" strokeWidth="1.6" />
        <line x1="19" y1="26" x2="37" y2="26" stroke="#C6FF34" strokeWidth="1.6" />
        <rect x="52" y="18" width="48" height="6" rx="3" fill="var(--c-text)" fillOpacity="0.85" />
        <rect x="52" y="30" width="32" height="5" rx="2.5" fill="var(--c-muted)" fillOpacity="0.45" />
      </g>
    </svg>
  );
}
