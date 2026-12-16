import {useLayoutEffect, useRef, type ReactNode} from 'react';

type Props = {
  className: 'desktop-nav' | 'mobile-nav';
  'aria-label': string;
  active: number;
  children: ReactNode;
};

export default function PrimaryNav({className, active, children, ...label}: Props) {
  const nav = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = nav.current;
    const tab = element?.children[active] as HTMLElement | undefined;
    if (!element || !tab) return;

    const align = () => {
      if (!tab.offsetWidth) return;
      const center = tab.offsetLeft + tab.offsetWidth / 2;
      element.style.setProperty('--underline-x', `${center - 15}px`);
    };
    align();

    // Saved counts and viewport changes can resize or move any tab.
    const observer = new ResizeObserver(align);
    observer.observe(element);
    for (const button of element.children) observer.observe(button);
    return () => observer.disconnect();
  }, [active]);

  return <nav ref={nav} className={`primary-nav ${className}`} {...label}>{children}</nav>;
}
