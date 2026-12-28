interface TixFlyLogoProps {
  variant?: 'dark' | 'light';
  className?: string;
}

const WHITE_LOGO_SRC = '/assets/aistudio/WHITE_2_b1d56ce1.png';
const COLOR_LOGO_SRC = '/assets/aistudio/COLOR_ce237bd5.png';

export function TixFlyLogo({
  variant = 'dark',
  className = '',
}: TixFlyLogoProps) {
  if (variant === 'light') {
    return (
      <span className={`inline-flex items-center whitespace-nowrap shrink-0 select-none ${className}`}>
        <img
          src={WHITE_LOGO_SRC}
          alt="TixFly"
          referrerPolicy="no-referrer"
          className="h-7 w-auto object-contain sm:h-8"
        />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center whitespace-nowrap shrink-0 select-none ${className}`}>
      <img
        src={COLOR_LOGO_SRC}
        alt="TixFly"
        referrerPolicy="no-referrer"
        className="h-7 w-auto object-contain sm:h-8 dark:hidden"
      />
      <img
        src={WHITE_LOGO_SRC}
        alt="TixFly"
        referrerPolicy="no-referrer"
        className="hidden h-7 w-auto object-contain sm:h-8 dark:block"
      />
    </span>
  );
}

