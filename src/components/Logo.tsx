interface LogoProps {
  className?: string;
}

export const HEALTH_MATCH_LOGO_URL =
  '/assets/aistudio/Gemini_Generated_Image_4ax1fj4ax1fj4ax1_959b88cf.jpg';

export function HealthMatchLogo({ className = 'w-10 h-10' }: LogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full overflow-hidden bg-white shrink-0 ${className}`}
    >
      <img
        src={HEALTH_MATCH_LOGO_URL}
        alt="HEALTH MATCH Logo"
        className="h-full w-full object-cover object-center scale-[1.08]"
      />
    </span>
  );
}
