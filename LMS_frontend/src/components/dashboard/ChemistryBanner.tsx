import React from 'react';

interface ChemistryBannerProps {
  bannerSrc?: string;
  altText?: string;
  quote?: string;
}

export const ChemistryBanner: React.FC<ChemistryBannerProps> = ({
  bannerSrc = '/banner.png?v=3',
  altText = 'منصة الصادق في الكيمياء والفيزياء',
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-l from-teal-50/70 via-white to-amber-50/60 border border-teal-100/90 shadow-xs px-2 py-2 sm:px-4 sm:py-2.5 md:px-6 md:py-3 flex items-center justify-center">
      {/* Subtle brand ambient glows on left & right edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-teal-200/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-amber-200/25 blur-3xl"
      />
      {/* Subtle decorative accent bar at bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-gradient-to-l from-[#0D8A82] via-cyan-400 to-amber-400 opacity-75"
      />

      <img
        src={bannerSrc}
        alt={altText}
        className="relative z-10 w-full h-auto max-h-44 sm:max-h-56 md:max-h-64 lg:max-h-72 xl:max-h-80 object-contain object-center select-none mix-blend-multiply"
      />
    </div>
  );
};

export default ChemistryBanner;
