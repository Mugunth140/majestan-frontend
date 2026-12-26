import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { HeroCarousel } from './hero-carousel';

afterEach(cleanup);

vi.mock('swiper/react', () => ({
  Swiper: ({ children }: any) => <div data-testid="swiper-mock">{children}</div>,
  SwiperSlide: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('swiper/modules', () => ({ Autoplay: {} }));

const banners = [
  {
    id: 1,
    title: 'Diwali',
    desktopImage: 'https://cdn.example/a.webp',
    mobileImage: 'https://cdn.example/am.webp',
    linkType: 'preset',
    linkPreset: 'buy-apartments',
    linkCustom: null,
  },
] as any;

describe('HeroCarousel', () => {
  it('links the slide to the resolved internal path', () => {
    render(<HeroCarousel banners={banners} citySlug="coimbatore" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/apartments-for-sale-in-coimbatore');
  });

  it('renders one picture: desktop source from md up, mobile image otherwise', () => {
    const { container } = render(<HeroCarousel banners={banners} citySlug="coimbatore" />);
    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(1);
    expect((imgs[0] as HTMLImageElement).src).toBe('https://cdn.example/am.webp');
    const source = container.querySelector('picture > source');
    expect(source).toHaveAttribute('media', '(min-width: 768px)');
    expect(source).toHaveAttribute('srcset', 'https://cdn.example/a.webp');
  });

  it('renders nothing when empty (caller shows the static fallback)', () => {
    const { container } = render(<HeroCarousel banners={[]} citySlug="coimbatore" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps the exact ad aspect ratio instead of filling the viewport', () => {
    render(<HeroCarousel banners={banners} citySlug="coimbatore" />);
    const box = screen.getByTestId('swiper-mock').parentElement as HTMLElement;
    expect(box.className).toContain('aspect-square');
    expect(box.className).toContain('md:aspect-[32/9]');
  });

  it('crops the square phone card from the top, keeping the headline baked into the art', () => {
    render(<HeroCarousel banners={banners} citySlug="coimbatore" />);
    expect(screen.getByRole('img').className).toContain('max-md:object-top!');
  });

  it('phone-short: a 2:1 phone-only banner that never downloads on desktop', () => {
    const phone = [{ ...banners[0], id: 9, desktopImage: 'https://cdn.example/phone.webp', mobileImage: 'https://cdn.example/phone.webp' }];
    const { container } = render(<HeroCarousel banners={phone} citySlug="coimbatore" variant="phone-short" />);
    const box = screen.getByTestId('swiper-mock').parentElement as HTMLElement;
    expect(box.className).toContain('aspect-[2/1]');
    expect(box.className).toContain('md:hidden!');
    expect((screen.getByRole('img') as HTMLImageElement).src).toBe('https://cdn.example/phone.webp');
    const source = container.querySelector('picture > source')!;
    expect(source).toHaveAttribute('media', '(min-width: 768px)');
    expect(source.getAttribute('srcset')).toMatch(/^data:image\/gif/);
  });

  it('desktop-only: hidden on phones and never downloads the phone creative', () => {
    const { container } = render(<HeroCarousel banners={banners} citySlug="coimbatore" variant="desktop-only" />);
    const box = screen.getByTestId('swiper-mock').parentElement as HTMLElement;
    expect(box.className).toContain('max-md:hidden!');
    expect(box.className).toContain('md:aspect-[32/9]');
    expect((screen.getByRole('img') as HTMLImageElement).src).toBe('https://cdn.example/a.webp');
    const source = container.querySelector('picture > source')!;
    expect(source).toHaveAttribute('media', '(max-width: 767px)');
    expect(source.getAttribute('srcset')).toMatch(/^data:image\/gif/);
  });
});
