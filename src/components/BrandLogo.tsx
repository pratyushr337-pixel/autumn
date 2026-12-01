const LOGO_SRC = '/assets/aistudio/New_Project__D45C732__d2f235ed.png';

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = 'h-11 w-11' }: BrandLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-[#f4b6c2] transition-all duration-200 group-hover:scale-105 group-hover:bg-[#f9bec7] ${className}`}
      style={{
        WebkitMaskImage: `url('${LOGO_SRC}')`,
        maskImage: `url('${LOGO_SRC}')`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  );
}
