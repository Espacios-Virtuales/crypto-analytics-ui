import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicLandingComponent } from './public-landing.component';

class ObserverStub {
  static instances: ObserverStub[] = [];
  readonly observe = jasmine.createSpy('observe');
  readonly disconnect = jasmine.createSpy('disconnect');
  constructor(readonly callback: IntersectionObserverCallback, readonly options?: IntersectionObserverInit) {
    ObserverStub.instances.push(this);
  }
  notify(): void { this.callback([], this as unknown as IntersectionObserver); }
}

class HeaderResizeObserverStub {
  static instances: HeaderResizeObserverStub[] = [];
  readonly observe = jasmine.createSpy('observe');
  readonly disconnect = jasmine.createSpy('disconnect');
  constructor(private readonly callback: ResizeObserverCallback) {
    HeaderResizeObserverStub.instances.push(this);
  }
  notify(): void { this.callback([], this as unknown as ResizeObserver); }
}

describe('landing ScrollNav', () => {
  let fixture: ComponentFixture<PublicLandingComponent>;
  let raf: jasmine.Spy;
  let callbacks: Map<number, FrameRequestCallback>;
  let sequence: number;
  let position: number;
  const originalObserver = Object.getOwnPropertyDescriptor(window, 'IntersectionObserver');
  const originalResizeObserver = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
  let rects: Map<HTMLElement, { top: number; bottom: number }>;

  function flushFrame(): void {
    const pending = [...callbacks.values()];
    callbacks.clear();
    pending.forEach(callback => callback(0));
    fixture.detectChanges();
  }
  function place(section: HTMLElement): void {
    position = rects.get(section)!.top + 20;
    window.dispatchEvent(new Event('scroll'));
    flushFrame();
  }
  function create(): void {
    fixture = TestBed.createComponent(PublicLandingComponent);
    fixture.detectChanges();
    const sections = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.landing > section'));
    rects = new Map(sections.map((section, index) => [section, { top: index * 400, bottom: (index + 1) * 400 }]));
    sections.forEach(section => spyOn(section, 'getBoundingClientRect').and.callFake(() => {
      const item = rects.get(section)!;
      const header = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.landing__header')!;
      const line = Math.max(0, Math.min(window.innerHeight - 1, header.getBoundingClientRect().height + 24));
      return { top: item.top - position + line, bottom: item.bottom - position + line } as DOMRect;
    }));
    flushFrame();
  }

  beforeEach(async () => {
    ObserverStub.instances = [];
    HeaderResizeObserverStub.instances = [];
    Object.defineProperty(window, 'IntersectionObserver', { configurable: true, writable: true, value: ObserverStub });
    Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: HeaderResizeObserverStub });
    callbacks = new Map(); sequence = 0; position = 0;
    raf = spyOn(window, 'requestAnimationFrame').and.callFake(cb => { callbacks.set(++sequence, cb); return sequence; });
    spyOn(window, 'cancelAnimationFrame').and.callFake(id => { callbacks.delete(id); });
    await TestBed.configureTestingModule({ imports: [PublicLandingComponent], providers: [provideRouter([])] }).compileComponents();
    create();
  });

  afterEach(() => {
    fixture.destroy();
    if (originalObserver) Object.defineProperty(window, 'IntersectionObserver', originalObserver);
    else delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
    if (originalResizeObserver) Object.defineProperty(window, 'ResizeObserver', originalResizeObserver);
    else delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  });

  it('tracks down and up, marks both navigations and clears on unlinked sections without moving focus or hash', () => {
    const host = fixture.nativeElement as HTMLElement;
    const focus = document.activeElement;
    const hash = location.hash;
    expect(fixture.componentInstance.activeSection()).toBeNull();
    place(host.querySelector('#analiza')!);
    expect(fixture.componentInstance.activeSection()).toBe('analiza');
    expect(host.querySelectorAll('nav a[aria-current="location"]').length).toBe(2);
    place(host.querySelector('#compara')!);
    expect(fixture.componentInstance.activeSection()).toBe('compara');
    place(host.querySelector('#predice')!);
    expect(fixture.componentInstance.activeSection()).toBe('predice');
    place(host.querySelector('.landing__communications')!);
    expect(fixture.componentInstance.activeSection()).toBeNull();
    expect(host.querySelector('nav a[aria-current]')).toBeNull();
    expect(document.activeElement).toBe(focus);
    expect(location.hash).toBe(hash);
  });

  it('uses a boundary band to prevent repeated toggles and observes all sections', () => {
    const host = fixture.nativeElement as HTMLElement;
    const analiza = host.querySelector<HTMLElement>('#analiza')!;
    place(analiza);
    const end = rects.get(analiza)!.bottom;
    position = end + 2;
    ObserverStub.instances.at(-1)!.notify(); flushFrame();
    expect(fixture.componentInstance.activeSection()).toBe('analiza');
    position = end + 8;
    ObserverStub.instances.at(-1)!.notify(); flushFrame();
    expect(fixture.componentInstance.activeSection()).toBe('predice');
    expect(ObserverStub.instances.at(-1)!.observe.calls.count()).toBe(rects.size);
  });

  it('recalculates on hash, history and resize without changing the URL', () => {
    const host = fixture.nativeElement as HTMLElement;
    const originalUrl = location.href;
    position = rects.get(host.querySelector<HTMLElement>('#sigue')!)!.top + 20;
    window.dispatchEvent(new Event('hashchange')); flushFrame();
    expect(fixture.componentInstance.activeSection()).toBe('sigue');
    position = rects.get(host.querySelector<HTMLElement>('#flujo')!)!.top + 20;
    window.dispatchEvent(new PopStateEvent('popstate')); flushFrame();
    expect(fixture.componentInstance.activeSection()).toBe('flujo');
    const observer = ObserverStub.instances.at(-1)!;
    window.dispatchEvent(new Event('resize')); flushFrame();
    expect(observer.disconnect).toHaveBeenCalled();
    expect(location.href).toBe(originalUrl);
  });

  it('measures the sticky header on resize and moves the observer line and anchor offset together', () => {
    const host = fixture.nativeElement as HTMLElement;
    const header = host.querySelector<HTMLElement>('.landing__header')!;
    spyOn(header, 'getBoundingClientRect').and.returnValue({ height: 146 } as DOMRect);
    const old = ObserverStub.instances.at(-1)!;
    window.dispatchEvent(new Event('resize'));
    flushFrame();
    expect(old.disconnect).toHaveBeenCalled();
    expect(host.querySelector<HTMLElement>('.landing')!.style.getPropertyValue('--landing-header-height')).toBe('146px');
    expect(ObserverStub.instances.at(-1)!.options?.rootMargin).toContain('-170px');
    place(host.querySelector('#analiza')!);
    expect(fixture.componentInstance.activeSection()).toBe('analiza');
  });

  it('updates after header-only layout changes and disconnects its resize observer', () => {
    const host = fixture.nativeElement as HTMLElement;
    const header = host.querySelector<HTMLElement>('.landing__header')!;
    spyOn(header, 'getBoundingClientRect').and.returnValue({ height: 160 } as DOMRect);
    const resizeObserver = HeaderResizeObserverStub.instances.at(-1)!;
    const observer = ObserverStub.instances.at(-1)!;
    resizeObserver.notify();
    flushFrame();
    expect(resizeObserver.observe).toHaveBeenCalledWith(header);
    expect(observer.disconnect).toHaveBeenCalled();
    expect(host.querySelector<HTMLElement>('.landing')!.style.getPropertyValue('--landing-header-height')).toBe('160px');
    expect(ObserverStub.instances.at(-1)!.options?.rootMargin).toContain('-184px');
    fixture.destroy();
    expect(resizeObserver.disconnect).toHaveBeenCalled();
  });

  it('retains native anchor and mobile focus behavior and does not request motion', fakeAsync(() => {
    const host = fixture.nativeElement as HTMLElement;
    const link = host.querySelector<HTMLAnchorElement>('.landing__mobile-nav a[href="#predice"]')!;
    const destination = host.querySelector<HTMLElement>('#predice')!;
    const focus = spyOn(destination, 'focus');
    const scroll = spyOn(window, 'scrollTo');
    fixture.componentInstance.toggleMobileMenu();
    expect(link.getAttribute('href')).toBe('#predice');
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    tick();
    expect(fixture.componentInstance.mobileMenuOpen()).toBeFalse();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(scroll).not.toHaveBeenCalled();
  }));

  it('keeps the login destinations and cancels pending focus on destruction', fakeAsync(() => {
    const host = fixture.nativeElement as HTMLElement;
    const loginLinks = host.querySelectorAll<HTMLAnchorElement>('a.landing__login');
    expect(loginLinks.length).toBeGreaterThan(0);
    expect(Array.from(loginLinks, link => link.getAttribute('href')).every(href => href === '/login')).toBeTrue();
    const destination = host.querySelector<HTMLElement>('#analiza')!;
    const focus = spyOn(destination, 'focus');
    fixture.componentInstance.navigateToSection('analiza');
    fixture.destroy();
    tick();
    expect(focus).not.toHaveBeenCalled();
  }));

  it('works without IntersectionObserver and cleans up before recreation', () => {
    const old = ObserverStub.instances.at(-1)!;
    window.dispatchEvent(new Event('scroll'));
    fixture.destroy();
    expect(old.disconnect).toHaveBeenCalled();
    expect(callbacks.size).toBe(0);
    Object.defineProperty(window, 'IntersectionObserver', { configurable: true, writable: true, value: undefined });
    // A missing API is represented by absence, as in older browsers.
    delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
    create();
    place((fixture.nativeElement as HTMLElement).querySelector('#flujo')!);
    expect(fixture.componentInstance.activeSection()).toBe('flujo');
    expect(raf).toHaveBeenCalled();
  });
});
