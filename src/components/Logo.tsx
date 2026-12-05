interface LogoProps {
  className?: string;
}

export const HEALTH_MATCH_LOGO_URL =
  '/assets/aistudio/Gemini_Generated_Image_7rsi6t7rsi6t7rsi_fd7caffa.jpg';

export function HealthMatchLogo({ className = 'w-10 h-10' }: LogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full overflow-hidden bg-white border border-teal-100/80 shadow-xs shrink-0 ${className}`}
    >
      <img
        src={HEALTH_MATCH_LOGO_URL}
        alt="HEALTH MATCH Logo"
        className="h-full w-full object-cover object-[50%_46%] scale-[1.78]"
      />
    </span>
  );
}
