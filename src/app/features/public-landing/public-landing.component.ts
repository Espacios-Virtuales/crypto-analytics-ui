import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Component, ElementRef, HostListener, Inject, NgZone, OnDestroy, PLATFORM_ID, ViewChild, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CryptoRevealDirective } from '../../shared/directives/crypto-reveal.directive';

@Component({
  selector: 'app-public-landing',
  standalone: true,
  imports: [RouterLink, CryptoRevealDirective],
  templateUrl: './public-landing.component.html',
  styleUrl: './public-landing.component.scss',
})
export class PublicLandingComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mobileMenuToggle') private mobileMenuToggle?: ElementRef<HTMLButtonElement>;
  @ViewChild('mobileNav') private mobileNav?: ElementRef<HTMLElement>;
  @ViewChild('landingHeader') private landingHeader?: ElementRef<HTMLElement>;

  readonly mobileMenuOpen = signal(false);
  readonly activeSection = signal<string | null>(null);

  private readonly destinations = new Set(['analiza', 'predice', 'compara', 'sigue', 'flujo']);
  private sections: HTMLElement[] = [];
  private observer?: IntersectionObserver;
  private headerObserver?: ResizeObserver;
  private headerHeight = 0;
  private frame?: number;
  private focusTimer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  private readonly scheduleUpdate = (): void => {
    if (this.frame !== undefined || this.destroyed) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = undefined;
      this.updateActiveSection();
    });
  };
  private readonly handleResize = (): void => {
    this.measureHeader();
    this.createObserver();
    this.scheduleUpdate();
  };

  constructor(
    private readonly host: ElementRef<HTMLElement>,
    private readonly zone: NgZone,
    @Inject(PLATFORM_ID) private readonly platformId: object,
  ) {}

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.sections = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.landing > section'));
    this.zone.runOutsideAngular(() => {
      this.measureHeader();
      this.createObserver();
      if (typeof window.ResizeObserver === 'function' && this.landingHeader) {
        this.headerObserver = new ResizeObserver(() => {
          if (this.destroyed || !this.measureHeader()) return;
          this.createObserver();
          this.scheduleUpdate();
        });
        this.headerObserver.observe(this.landingHeader.nativeElement);
      }
      window.addEventListener('scroll', this.scheduleUpdate, { passive: true });
      window.addEventListener('resize', this.handleResize);
      window.addEventListener('hashchange', this.scheduleUpdate);
      window.addEventListener('popstate', this.scheduleUpdate);
      this.scheduleUpdate();
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.observer?.disconnect();
    this.headerObserver?.disconnect();
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    if (this.focusTimer !== undefined) clearTimeout(this.focusTimer);
    if (!isPlatformBrowser(this.platformId)) return;
    window.removeEventListener('scroll', this.scheduleUpdate);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('hashchange', this.scheduleUpdate);
    window.removeEventListener('popstate', this.scheduleUpdate);
  }

  private activationLine(): number {
    return Math.max(0, Math.min(window.innerHeight - 1, this.headerHeight + 24));
  }

  private measureHeader(): boolean {
    const height = this.landingHeader?.nativeElement.getBoundingClientRect().height ?? 0;
    if (height === this.headerHeight) return false;
    this.headerHeight = height;
    this.host.nativeElement.querySelector<HTMLElement>('.landing')?.style.setProperty('--landing-header-height', `${height}px`);
    return true;
  }

  private createObserver(): void {
    this.observer?.disconnect();
    if (typeof window.IntersectionObserver !== 'function' || !window.innerHeight) return;
    const line = this.activationLine();
    this.observer = new IntersectionObserver(() => this.scheduleUpdate(), {
      rootMargin: `-${line}px 0px -${Math.max(0, window.innerHeight - line - 1)}px 0px`,
      threshold: 0,
    });
    this.sections.forEach(section => this.observer?.observe(section));
  }

  private updateActiveSection(): void {
    const line = this.activationLine();
    const current = this.activeSection();
    const currentElement = current && this.sections.find(section => section.id === current);
    const bounds = currentElement && currentElement.getBoundingClientRect();
    // Keep the current destination within a small boundary band to prevent flicker.
    if (bounds && bounds.top <= line + 4 && bounds.bottom > line - 4) return;
    const section = this.sections.find(node => {
      const rect = node.getBoundingClientRect();
      return rect.top <= line && rect.bottom > line;
    });
    const next = section && this.destinations.has(section.id) ? section.id : null;
    if (next !== current) this.zone.run(() => this.activeSection.set(next));
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(open => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  navigateToSection(sectionId: string): void {
    this.closeMobileMenu();

    if (this.focusTimer !== undefined) clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => {
      this.focusTimer = undefined;
      document.getElementById(sectionId)?.focus({ preventScroll: true });
    });
  }

  @HostListener('document:keydown.escape')
  closeMobileMenuWithEscape(): void {
    if (!this.mobileMenuOpen()) return;

    this.closeMobileMenu();
    this.mobileMenuToggle?.nativeElement.focus();
  }

  @HostListener('document:click', ['$event'])
  closeMobileMenuFromOutside(event: MouseEvent): void {
    if (!this.mobileMenuOpen()) return;

    const target = event.target as Node | null;
    const clickedToggle = target && this.mobileMenuToggle?.nativeElement.contains(target);
    const clickedMenu = target && this.mobileNav?.nativeElement.contains(target);

    if (!clickedToggle && !clickedMenu) this.closeMobileMenu();
  }

  @HostListener('window:resize')
  closeMobileMenuOnDesktop(): void {
    if (window.innerWidth >= 768) this.closeMobileMenu();
  }
}
