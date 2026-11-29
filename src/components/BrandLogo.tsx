import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; img: string }> = {
  sm: {
    box: 'w-[76px] h-11',
    img: 'w-full h-full object-cover object-center scale-[1.30]',
  },
  md: {
    box: 'w-[86px] h-12',
    img: 'w-full h-full object-cover object-center scale-[1.30]',
  },
  lg: {
    box: 'w-[136px] h-[74px]',
    img: 'w-full h-full object-cover object-center scale-[1.28]',
  },
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const styles = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 select-none ${styles.box} ${className}`}
    >
      <img
        src="/assets/aistudio/image_76e73009.png"
        alt="WearWhere"
        className={`${styles.img} brightness-[1.06] contrast-[1.12] mix-blend-multiply pointer-events-none`}
      />
    </span>
  );
}
