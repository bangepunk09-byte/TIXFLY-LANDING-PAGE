/** Clean brand-consistent SVG illustrations for the 5 TixFly Product pages */

export function ProductIllustration({ slug }: { slug: string }) {
  switch (slug) {
    case 'tixfly-close-loop':
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[440px]" fill="none" aria-hidden="true">
          {/* NFC Wristband & Wallet Card */}
          <rect x="28" y="32" width="236" height="150" rx="22" fill="var(--c-surface)" stroke="var(--c-border)" strokeWidth="2" />
          <rect x="48" y="54" width="108" height="22" rx="11" fill="#6043E8" fillOpacity="0.16" />
          <text x="64" y="69" fill="#6043E8" fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">EVENT WALLET</text>
          <text x="48" y="108" fill="var(--c-text)" fontSize="24" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">Rp 450.000</text>
          <rect x="48" y="130" width="94" height="30" rx="15" fill="#C6FF34" />
          <text x="70" y="149" fill="#000000" fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">TOP-UP +</text>
          <rect x="152" y="130" width="92" height="30" rx="15" fill="var(--c-surface2)" stroke="var(--c-border)" strokeWidth="1.5" />
          <text x="172" y="149" fill="var(--c-text)" fontSize="11" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">NFC ACTIVE</text>

          {/* Right Floating NFC Tap Pill */}
          <rect x="220" y="124" width="172" height="122" rx="22" fill="#171236" stroke="#6043E8" strokeWidth="2" />
          <circle cx="268" cy="185" r="24" fill="#6043E8" fillOpacity="0.28" />
          <path d="M262 174 C272 178 272 192 262 196" stroke="#C6FF34" strokeWidth="3" strokeLinecap="round" />
          <path d="M270 168 C284 176 284 194 270 202" stroke="#C6FF34" strokeWidth="3" strokeLinecap="round" />
          <text x="306" y="177" fill="#FFFFFF" fontSize="13" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">TAP PAID</text>
          <text x="306" y="198" fill="#C6FF34" fontSize="14" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">-Rp35.000</text>
        </svg>
      );

    case 'tixfly-gamification':
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[440px]" fill="none" aria-hidden="true">
          {/* Spin Wheel */}
          <circle cx="145" cy="142" r="98" fill="var(--c-surface)" stroke="var(--c-border)" strokeWidth="2" />
          <path d="M145 142 L145 54 A88 88 0 0 1 221 98 Z" fill="#6043E8" />
          <path d="M145 142 L221 98 A88 88 0 0 1 221 186 Z" fill="#C6FF34" />
          <path d="M145 142 L221 186 A88 88 0 0 1 145 230 Z" fill="#513EDD" />
          <path d="M145 142 L145 230 A88 88 0 0 1 69 186 Z" fill="#6043E8" fillOpacity="0.35" />
          <path d="M145 142 L69 186 A88 88 0 0 1 69 98 Z" fill="#C6FF34" fillOpacity="0.6" />
          <path d="M145 142 L69 98 A88 88 0 0 1 145 54 Z" fill="var(--c-surface2)" />
          <circle cx="145" cy="142" r="22" fill="#FFFFFF" stroke="#000000" strokeWidth="3" />
          <polygon points="145,42 135,22 155,22" fill="#C6FF34" stroke="#000000" strokeWidth="2" />

          {/* Leaderboard Card */}
          <rect x="236" y="48" width="160" height="184" rx="20" fill="var(--c-surface)" stroke="var(--c-border)" strokeWidth="2" />
          <text x="254" y="78" fill="#6043E8" fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">LEADERBOARD</text>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(252 ${96 + i * 40})`}>
              <rect width="128" height="30" rx="10" fill={i === 0 ? '#C6FF34' : 'var(--c-surface2)'} />
              <text x="12" y="19" fill={i === 0 ? '#000000' : 'var(--c-text)'} fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
                #{i + 1} · {1420 - i * 260} PTS
              </text>
            </g>
          ))}
        </svg>
      );

    case 'tixfly-sport-mode':
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[440px]" fill="none" aria-hidden="true">
          {/* Runner BIB Card */}
          <rect x="34" y="34" width="212" height="162" rx="20" fill="var(--c-surface)" stroke="var(--c-border)" strokeWidth="2" />
          <rect x="34" y="34" width="212" height="42" rx="20" fill="#6043E8" />
          <rect x="34" y="56" width="212" height="20" fill="#6043E8" />
          <text x="54" y="60" fill="#C6FF34" fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">SPORT MODE · HALF MARATHON</text>
          <text x="54" y="138" fill="var(--c-text)" fontSize="48" fontWeight="900" fontFamily="Plus Jakarta Sans, sans-serif">4028</text>
          <rect x="54" y="156" width="82" height="22" rx="11" fill="#C6FF34" />
          <text x="68" y="171" fill="#000000" fontSize="10" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">JERSEY: M</text>

          {/* Right RPC Status Card */}
          <rect x="214" y="114" width="176" height="132" rx="20" fill="#171236" stroke="#6043E8" strokeWidth="2" />
          <text x="234" y="144" fill="#C6FF34" fontSize="10" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">RACE PACK COLLECTION</text>
          <text x="234" y="174" fill="#FFFFFF" fontSize="15" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">BIB + Kit Claimed</text>
          <rect x="234" y="192" width="136" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="234" y="192" width="112" height="8" rx="4" fill="#C6FF34" />
          <text x="234" y="222" fill="#FFFFFF" fillOpacity="0.8" fontSize="11" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">82% Redeemed Live</text>
        </svg>
      );

    case 'tixfly-seatmap':
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[440px]" fill="none" aria-hidden="true">
          <rect x="30" y="26" width="360" height="228" rx="24" fill="var(--c-surface)" stroke="var(--c-border)" strokeWidth="2" />
          {/* Curved Stage */}
          <path d="M90 62 Q210 42 330 62" stroke="#6043E8" strokeWidth="8" strokeLinecap="round" />
          <text x="188" y="82" fill="var(--c-muted)" fontSize="10" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">STAGE</text>

          {/* Seat Rows */}
          {[0, 1, 2, 3].map((row) =>
            Array.from({ length: 10 }, (_, col) => {
              const x = 68 + col * 29 + (col >= 5 ? 12 : 0);
              const y = 102 + row * 28;
              const fill =
                row === 0
                  ? '#C6FF34'
                  : row === 1
                    ? '#6043E8'
                    : col === 3 && row === 2
                      ? '#38BDF8'
                      : 'var(--c-surface2)';
              const stroke = row <= 1 ? 'none' : 'var(--c-border)';
              return (
                <rect
                  key={`${row}-${col}`}
                  x={x}
                  y={y}
                  width="20"
                  height="18"
                  rx="5"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="1.5"
                />
              );
            }),
          )}

          {/* Bottom Legend */}
          <circle cx="84" cy="226" r="5" fill="#C6FF34" />
          <text x="95" y="230" fill="var(--c-muted)" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">VVIP</text>
          <circle cx="152" cy="226" r="5" fill="#6043E8" />
          <text x="163" y="230" fill="var(--c-muted)" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">VIP</text>
          <circle cx="212" cy="226" r="5" fill="#38BDF8" />
          <text x="223" y="230" fill="var(--c-muted)" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">SELECTED</text>
        </svg>
      );

    case 'posfly':
    default:
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[440px]" fill="none" aria-hidden="true">
          {/* POS Terminal Frame */}
          <rect x="28" y="30" width="248" height="196" rx="22" fill="var(--c-surface)" stroke="var(--c-border)" strokeWidth="2" />
          <text x="48" y="60" fill="#6043E8" fontSize="11" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">POSFLY · CENTRAL CASHIER</text>
          <rect x="48" y="76" width="96" height="54" rx="12" fill="var(--c-surface2)" />
          <text x="60" y="99" fill="var(--c-text)" fontSize="12" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">Expo Booth</text>
          <text x="60" y="117" fill="#6043E8" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Rp 120.000</text>
          <rect x="156" y="76" width="98" height="54" rx="12" fill="var(--c-surface2)" />
          <text x="168" y="99" fill="var(--c-text)" fontSize="12" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">FnB Combo</text>
          <text x="168" y="117" fill="#6043E8" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Rp 65.000</text>

          <rect x="48" y="148" width="206" height="56" rx="14" fill="#171236" />
          <text x="64" y="172" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">OFFLINE SYNC READY</text>
          <rect x="64" y="182" width="66" height="10" rx="5" fill="#C6FF34" />

          {/* QRIS Card */}
          <rect x="242" y="96" width="150" height="154" rx="20" fill="#171236" stroke="#C6FF34" strokeWidth="2" />
          <text x="294" y="122" fill="#C6FF34" fontSize="12" fontWeight="900" fontFamily="Plus Jakarta Sans, sans-serif">QRIS</text>
          <rect x="272" y="136" width="90" height="90" rx="10" fill="#FFFFFF" />
          <rect x="284" y="148" width="22" height="22" fill="#0B0B0D" />
          <rect x="328" y="148" width="22" height="22" fill="#0B0B0D" />
          <rect x="284" y="192" width="22" height="22" fill="#0B0B0D" />
          <rect x="312" y="174" width="16" height="16" fill="#6043E8" />
        </svg>
      );
  }
}
