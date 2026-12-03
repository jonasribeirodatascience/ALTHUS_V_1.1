import React, { useId } from 'react';

export interface AlthusLogoProps {
  variant?: 'sidebar' | 'sidebar-collapsed' | 'full-light' | 'full-dark' | 'icon-dark' | 'icon-light';
  className?: string;
  showTagline?: boolean;
}

/**
 * Logótipo Oficial ALTHUS (Seção 2: sem referência "by Datalis" na logo;
 * a referência de que é um produto da Datalis permanece exclusivamente no rodapé).
 */
export const AlthusLogo: React.FC<AlthusLogoProps> = ({
  variant = 'sidebar',
  className = '',
  showTagline = false,
}) => {
  const uid = useId().replace(/:/g, '');

  const SymbolSvg = ({ size = 40 }: { size?: number }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`ringGrad-${uid}`} x1="25" y1="20" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0066FF" />
          <stop offset="45%" stopColor="#00A2E8" />
          <stop offset="100%" stopColor="#39B54A" />
        </linearGradient>
        <linearGradient id={`arrowLight-${uid}`} x1="22" y1="98" x2="105" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0056B3" />
          <stop offset="55%" stopColor="#00A2E8" />
          <stop offset="100%" stopColor="#00D2FF" />
        </linearGradient>
        <linearGradient id={`arrowDark-${uid}`} x1="30" y1="95" x2="105" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#061A40" />
          <stop offset="60%" stopColor="#003E8A" />
          <stop offset="100%" stopColor="#0066FF" />
        </linearGradient>
      </defs>

      {/* Partículas dinâmicas à esquerda do anel */}
      <g fill="#0066FF">
        <circle cx="10" cy="60" r="1.4" opacity="0.6" />
        <circle cx="14" cy="48" r="1.8" opacity="0.7" />
        <circle cx="15" cy="72" r="1.6" opacity="0.65" />
        <circle cx="19" cy="39" r="2.1" opacity="0.75" />
        <circle cx="20" cy="56" r="2.4" opacity="0.85" />
        <circle cx="21" cy="66" r="2.2" opacity="0.8" />
        <circle cx="22" cy="80" r="1.7" opacity="0.7" />
        <circle cx="26" cy="33" r="2.6" opacity="0.85" />
        <circle cx="26" cy="46" r="2.9" opacity="0.9" />
        <circle cx="27" cy="61" r="3.1" opacity="0.95" />
        <circle cx="28" cy="73" r="2.7" opacity="0.9" />
        <circle cx="32" cy="39" r="3.2" />
        <circle cx="32" cy="52" r="3.5" />
        <circle cx="33" cy="67" r="3.3" />
        <circle cx="34" cy="80" r="2.6" />
      </g>
      <g fill="#00A2E8">
        <circle cx="37" cy="31" r="2.8" />
        <circle cx="37" cy="45" r="3.4" />
        <circle cx="38" cy="59" r="3.6" />
        <circle cx="38" cy="72" r="3.1" />
      </g>

      {/* Anel principal em gradiente azul -> ciano -> verde */}
      <path
        d="M 43 27 A 38 38 0 1 1 39 87"
        stroke={`url(#ringGrad-${uid})`}
        strokeWidth="9.5"
        strokeLinecap="round"
      />

      {/* Seta facetada 3D ascendente (45 graus) */}
      {/* Haste inferior esquerda (face iluminada) */}
      <polygon
        points="22,102 58,56 64,61"
        fill={`url(#arrowLight-${uid})`}
      />
      {/* Haste inferior direita (face escura de profundidade) */}
      <polygon
        points="22,102 64,61 68,66"
        fill={`url(#arrowDark-${uid})`}
      />
      {/* Cabeça da seta - Asa superior esquerda (ciano brilhante) */}
      <polygon
        points="46,53 106,16 74,53"
        fill={`url(#arrowLight-${uid})`}
      />
      {/* Cabeça da seta - Asa inferior direita (azul profundo) */}
      <polygon
        points="106,16 70,76 74,53"
        fill={`url(#arrowDark-${uid})`}
      />
    </svg>
  );

  // Modo recolhido da barra lateral (V-01: apenas o símbolo)
  if (variant === 'sidebar-collapsed') {
    return (
      <div className={`inline-flex items-center justify-center select-none ${className}`} aria-label="ALTHUS">
        <SymbolSvg size={34} />
      </div>
    );
  }

  // Ícones isolados (Tiles arredondados conforme canto direito de inspiracao-logo.jpg)
  if (variant === 'icon-dark' || variant === 'icon-light') {
    const isDark = variant === 'icon-dark';
    return (
      <div
        className={`inline-flex items-center justify-center rounded-2xl p-2 shadow-card ${
          isDark ? 'bg-[#0A1128]' : 'bg-white border border-[#E2E8F0]'
        } ${className}`}
      >
        <SymbolSvg size={36} />
      </div>
    );
  }

  const isDarkText = variant === 'full-light';
  const wordmarkColor = isDarkText ? '#0A1128' : '#FFFFFF';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <SymbolSvg size={variant === 'sidebar' ? 38 : 52} />

      <div className="flex flex-col justify-center">
        {/* Wordmark ALTHUS em SVG para preservar o 'A' estilizado com prisma em gradiente */}
        <svg
          height={variant === 'sidebar' ? 19 : 26}
          viewBox="0 0 215 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="ALTHUS"
        >
          <defs>
            <linearGradient id={`aPrism-${uid}`} x1="12" y1="34" x2="28" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0056B3" />
              <stop offset="50%" stopColor="#00A2E8" />
              <stop offset="100%" stopColor="#39B54A" />
            </linearGradient>
          </defs>

          {/* Letra A sem barra horizontal + Prisma colorido inclinado na base */}
          <path
            d="M19 3 L36 33 H28.5 L19 15 L9.5 33 H2 L19 3 Z"
            fill={wordmarkColor}
          />
          <polygon points="13.5,33 19.5,22 25,22 19,33" fill={`url(#aPrism-${uid})`} />

          {/* Letra L */}
          <path d="M44 3 H51 V26.5 H68 V33 H44 V3 Z" fill={wordmarkColor} />

          {/* Letra T */}
          <path d="M72 3 H102 V9.5 H90.5 V33 H83.5 V9.5 H72 V3 Z" fill={wordmarkColor} />

          {/* Letra H */}
          <path d="M108 3 H115 V14.5 H131 V3 H138 V33 H131 V21 H115 V33 H108 V3 Z" fill={wordmarkColor} />

          {/* Letra U */}
          <path
            d="M146 3 H153 V21.5 C153 25.5 156 27.5 161.5 27.5 C167 27.5 170 25.5 170 21.5 V3 H177 V22 C177 29.5 171 33.5 161.5 33.5 C152 33.5 146 29.5 146 22 V3 Z"
            fill={wordmarkColor}
          />

          {/* Letra S */}
          <path
            d="M184 25.5 L189 21.5 C191.5 25 195.5 27 200.5 27 C205 27 207.5 25.5 207.5 23.5 C207.5 21.5 205.5 20.5 198.5 19.5 C189.5 18 185 15.5 185 10.5 C185 5.5 190.5 2.5 199 2.5 C205.5 2.5 210.5 4.2 213.5 7.5 L208.5 12 C206 9.5 202.5 8.2 198.8 8.2 C194.8 8.2 192.2 9.5 192.2 11.2 C192.2 13 194.5 14 201.5 15 C210 16.5 214.5 19 214.5 24 C214.5 29.8 209 33.5 200 33.5 C192.5 33.5 187 30.5 184 25.5 Z"
            fill={wordmarkColor}
          />
        </svg>

        {/* Lema Oficial (quando showTagline = true) */}
        {showTagline && (
          <p
            className={`text-[9px] tracking-[0.14em] uppercase font-semibold mt-1.5 ${
              isDarkText ? 'text-[#64748B]' : 'text-slate-300'
            }`}
          >
            INTELIGÊNCIA QUE <span className="text-[#00A2E8] font-bold">ORIENTA.</span> RESULTADOS QUE{' '}
            <span className="text-[#39B54A] font-bold">TRANSFORMAM.</span>
          </p>
        )}
      </div>
    </div>
  );
};

