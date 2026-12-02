import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicLandingComponent } from './public-landing.component';

@Component({ standalone: true, template: '<p>Login</p>' })
class LoginStubComponent {}

describe('PublicLandingComponent', () => {
  let fixture: ComponentFixture<PublicLandingComponent>;
  let component: PublicLandingComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLandingComponent],
      providers: [provideRouter([{ path: 'login', component: LoginStubComponent }])],
    }).compileComponents();

    fixture = TestBed.createComponent(PublicLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('exposes every public section in desktop and mobile navigation', () => {
    const host = fixture.nativeElement as HTMLElement;
    const desktopLinks = host.querySelectorAll<HTMLAnchorElement>('.landing__nav a');
    const mobileLinks = host.querySelectorAll<HTMLAnchorElement>('.landing__mobile-nav a');

    expect(Array.from(desktopLinks, link => link.hash)).toEqual([
      '#analiza',
      '#predice',
      '#compara',
      '#sigue',
      '#flujo',
    ]);
    expect(Array.from(mobileLinks, link => link.hash)).toEqual([
      '#analiza',
      '#predice',
      '#compara',
      '#sigue',
      '#flujo',
    ]);
    expect(Array.from(mobileLinks, link => link.querySelector('b')?.textContent)).toEqual([
      '01', '02', '03', '04', '05',
    ]);
  });

  it('labels every product preview as illustrative rather than live analysis', () => {
    const host = fixture.nativeElement as HTMLElement;
    const pulse = host.querySelector('.pulse-panel') as HTMLElement;
    const compare = host.querySelector('.compare-preview') as HTMLElement;
    const history = host.querySelector('.history-preview') as HTMLElement;

    expect(pulse.textContent).toContain('Vista ilustrativa · datos de ejemplo');
    expect(pulse.textContent).toContain('Valores ficticios, sin consulta de mercado ni orden de trading.');
    expect(compare.textContent).toContain('Vista ilustrativa de Trading Mode');
    expect(compare.textContent).toContain('Datos ficticios del Activo A');
    expect(history.textContent).toContain('Vista ilustrativa del histórico · datos de ejemplo');
    expect(history.textContent).toContain('Serie temporal ficticia');
    expect(pulse.querySelector('svg[role="img"] title')?.textContent).toBe('Evolución ilustrativa');
    expect(pulse.querySelector('figcaption')?.textContent).toContain('sin escala de mercado');
    expect(pulse.textContent).toContain('Activo A · temporalidad 4 h');
    expect(pulse.textContent).toContain('Precio actual · ejemplo');
    expect(pulse.textContent).toContain('HOLD');
  });

  it('shows the four dashboard metric categories with fictitious values in Analiza', () => {
    const section = fixture.nativeElement.querySelector('#analiza') as HTMLElement;
    const cards = section.querySelectorAll('.landing__analyze-grid article');

    expect(section.querySelector('h2')?.textContent).toBe('Los indicadores que necesitas, en una misma vista.');
    expect(section.textContent).toContain('datos ficticios del Activo A · sin análisis ejecutado');
    expect(Array.from(cards, card => card.querySelector('h3')?.textContent)).toEqual([
      'Precio actual', 'Indicadores técnicos', 'Predicción ML', 'Señal derivada',
    ]);
    expect(cards[1].textContent).toContain('RSI');
    expect(cards[1].textContent).toContain('MACD');
    expect(cards[1].textContent).toContain('Volatilidad');
    expect(cards[2].textContent).toContain('Horizonte de ejemplo: 24 h');
    expect(cards[2].textContent).toContain('123,00');
    expect(cards[3].textContent).toContain('HOLD');
  });

  it('shows a historical close series and the three summary metrics', () => {
    const host = fixture.nativeElement as HTMLElement;
    const history = host.querySelector('.history-preview') as HTMLElement;
    const chart = history.querySelector('svg[role="img"]') as SVGElement;
    const metricNames = Array.from(history.querySelectorAll('.history-preview__metrics dt'), item => item.textContent);

    expect(host.querySelector('#sigue .crypto-eyebrow')?.textContent).toBe('04 · SIGUE');
    expect(host.querySelector('#sigue h2')?.textContent).toBe('Sigue el mercado. Comprende su evolución.');
    expect(history.textContent).toContain('Temporalidad 1 día · valores en unidades ficticias');
    expect(chart.querySelector('title')?.textContent).toBe('Evolución del cierre histórico del Activo A');
    expect(chart.querySelector('desc')?.textContent).toContain('del día 1 al día 7');
    expect(chart.querySelectorAll('.history-preview__points circle').length).toBe(7);
    expect(history.querySelector('.history-preview__legend')?.textContent).toContain('Cierre observado');
    expect(metricNames).toEqual(['Último cierre', 'Última predicción', 'Último RSI']);
    expect(history.textContent).toContain('122,00');
    expect(history.textContent).toContain('123,00');
    expect(history.querySelector('.prediction-preview__estimated')).toBeNull();
  });

  it('orders Analiza, Predice, Compara, Sigue and Flujo without removing signal context', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(Array.from(host.querySelectorAll('main > section[id]'), section => section.id)).toEqual([
      'analiza', 'predice', 'compara', 'sigue', 'flujo',
    ]);
    expect(host.querySelector('#sigue')?.nextElementSibling?.classList.contains('landing__signals')).toBeTrue();
    expect(host.querySelector('.landing__signals')?.nextElementSibling?.classList.contains('landing__communications')).toBeTrue();
    expect(host.querySelector('.landing__communications')?.nextElementSibling?.id).toBe('flujo');
    expect(host.querySelector('#predice .crypto-eyebrow')?.textContent).toBe('02 · PREDICE');
    expect(host.querySelector('#compara .crypto-eyebrow')?.textContent).toBe('03 · COMPARA');
  });

  it('distinguishes observed and predicted chart series with accessible labels and fictitious units', () => {
    const section = fixture.nativeElement.querySelector('#predice') as HTMLElement;
    const chart = section.querySelector('svg[role="img"]') as SVGElement;
    const legend = Array.from(section.querySelectorAll('.prediction-preview__legend li'), item => item.textContent?.trim());

    expect(section.textContent).toContain('Simulación visual · datos ficticios');
    expect(chart.querySelector('title')?.textContent).toBe('Precio observado frente a predicción ML');
    expect(chart.querySelector('desc')?.textContent).toContain('misma escala, de 116 a 124');
    expect(chart.querySelector('.prediction-preview__observed')).not.toBeNull();
    expect(chart.querySelector('.prediction-preview__estimated')).not.toBeNull();
    expect(legend).toEqual(['Precio observado', 'Predicción ML']);
    expect(section.textContent).toContain('unidades ficticias');
    expect(section.textContent).toContain('Horizonte');
    expect(section.textContent).toContain('72/100 · puntaje ilustrativo');
    expect(section.textContent).toContain('no equivale a una probabilidad de acierto');
  });

  it('presents Trading Mode as a static contextual example', () => {
    const preview = fixture.nativeElement.querySelector('.trading-preview') as HTMLElement;

    expect(preview.textContent).toContain('Vista ilustrativa de Trading Mode');
    expect(preview.textContent).toContain('Activo A (ficticio)');
    expect(preview.textContent).toContain('Señal consolidada');
    expect(preview.textContent).toContain('HOLD');
    expect(preview.textContent).toContain('72/100 · puntaje ilustrativo');
    expect(preview.textContent).toContain('123,00 u. frente a 120,00 u.');
    expect(preview.textContent).toContain('Fuerza de la señal');
    expect(preview.textContent).toContain('RSI');
    expect(preview.textContent).toContain('MACD');
    expect(preview.textContent).toContain('Volatilidad');
    expect(preview.querySelector('svg title')?.textContent).toBe('Evolución de mercado ilustrativa');
    expect(preview.querySelector('form, select, button')).toBeNull();
  });

  it('keeps the Activo A example consistent and separates the BUY scenario', () => {
    const host = fixture.nativeElement as HTMLElement;
    const pulse = host.querySelector('.pulse-panel') as HTMLElement;
    const analyze = host.querySelector('#analiza') as HTMLElement;
    const predict = host.querySelector('#predice') as HTMLElement;
    const compare = host.querySelector('#compara') as HTMLElement;
    const independentSignal = host.querySelector('.landing__signals-preview') as HTMLElement;

    expect(pulse.textContent).toContain('120,00');
    expect(analyze.textContent).toContain('120,00');
    expect(analyze.textContent).toContain('123,00');
    expect(predict.textContent).toContain('120,00');
    expect(predict.textContent).toContain('123,00');
    expect(compare.textContent).toContain('120,00');
    expect(compare.textContent).toContain('123,00');
    expect([pulse, analyze, compare].every(section => section.textContent?.includes('HOLD'))).toBeTrue();
    expect(independentSignal.textContent).toContain('Activo B (ficticio)');
    expect(independentSignal.textContent).toContain('BUY');
    expect(host.textContent).not.toContain('NEUTRAL');
  });

  it('keeps the signal explanation after Sigue with its essential context', () => {
    const host = fixture.nativeElement as HTMLElement;
    const section = host.querySelector('.landing__signals') as HTMLElement;
    const title = section.querySelector('h2') as HTMLHeadingElement;

    expect(host.querySelector('#sigue')?.nextElementSibling).toBe(section);
    expect(section.nextElementSibling?.classList.contains('landing__communications')).toBeTrue();
    expect(section.getAttribute('aria-labelledby')).toBe(title.id);
    expect(title.textContent).toBe('Señales con contexto.');
    expect(Array.from(section.querySelectorAll('h3'), heading => heading.textContent)).toContain('Qué expresa la confianza');
    expect(Array.from(section.querySelectorAll('h3'), heading => heading.textContent)).toContain('El tiempo cambia la lectura');
    expect(section.textContent).toContain('No equivale a una probabilidad de acierto demostrada');
    expect(section.textContent).toContain('La temporalidad identifica el intervalo observado');
    expect(section.textContent).toContain('el horizonte, el período al que apunta la lectura');
    expect(section.textContent).toContain('La decisión final corresponde a cada persona');
  });

  it('labels communication capabilities by current, validating and future status', () => {
    const section = fixture.nativeElement.querySelector('.landing__communications') as HTMLElement;
    const rows = Array.from(section.querySelectorAll('.communications-preview li'));
    const names = rows.map(row => row.querySelector('h4')?.textContent);
    const statuses = rows.map(row => row.querySelector('.communications-preview__status')?.textContent);

    expect(section.querySelector('h2')?.textContent).toBe('El mercado evoluciona. Mantente informado.');
    expect(names).toEqual(['Alertas BUY/SELL por correo', 'Reportes diarios', 'Boletines semanales', 'WhatsApp y Telegram']);
    expect(statuses).toEqual(['En validación', 'Implementado', 'Planificado', 'Próximamente']);
    expect(rows[0].textContent).toContain('confianza, fuerza y vigencia');
    expect(rows[1].textContent).toContain('reportes programados por correo');
    expect(section.querySelector('form, input, button, a')).toBeNull();
  });

  it('labels the fictitious signal and presents its fields as a description list', () => {
    const preview = fixture.nativeElement.querySelector('.landing__signals-preview') as HTMLElement;
    const fields = Array.from(preview.querySelectorAll('dl > div'), row => [
      row.querySelector('dt')?.textContent,
      row.querySelector('dd')?.textContent,
    ]);

    expect(preview.querySelector('h3')?.textContent).toBe('Escenario independiente y ficticio · sin análisis ejecutado');
    expect(fields).toEqual([
      ['Activo', 'Activo B (ficticio)'],
      ['Dirección', 'BUY'],
      ['Confianza', '72/100 · puntaje ilustrativo'],
      ['Temporalidad', '4 h'],
      ['Horizonte', '24 h'],
    ]);
    expect(preview.textContent).toContain('Esta ficha no usa datos de mercado ni representa una señal calculada.');
    expect(preview.querySelector('progress, meter')).toBeNull();
  });

  it('moves focus to Flujo from the signal section CTA', fakeAsync(() => {
    const host = fixture.nativeElement as HTMLElement;
    const link = host.querySelector('.landing__signals-link') as HTMLAnchorElement;
    const destination = host.querySelector('#flujo') as HTMLElement;
    const focusSpy = spyOn(destination, 'focus');

    expect(link.hash).toBe('#flujo');
    link.click();
    tick();

    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  }));

  it('separates technical interaction from value hierarchy', () => {
    const host = fixture.nativeElement as HTMLElement;
    const waypoints = host.querySelectorAll('.landing__waypoint > .crypto-value');
    const humanOutcome = host.querySelector('.landing__principle--human');

    expect(waypoints.length).toBe(4);
    expect(humanOutcome?.textContent).toContain('Decisión humana');
    expect(host.querySelector('.landing__login--primary.crypto-value')).toBeNull();
  });

  it('announces and toggles the mobile menu', () => {
    const toggle = fixture.nativeElement.querySelector(
      '.landing__menu-toggle',
    ) as HTMLButtonElement;
    const menu = fixture.nativeElement.querySelector('.landing__mobile-nav') as HTMLElement;

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toContain('Menú');
    expect(menu.hidden).toBeTrue();

    toggle.click();
    fixture.detectChanges();

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-controls')).toBe(menu.id);
    expect(menu.hidden).toBeFalse();
  });

  it('closes with Escape and returns focus to the menu button', () => {
    const toggle = fixture.nativeElement.querySelector(
      '.landing__menu-toggle',
    ) as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(component.mobileMenuOpen()).toBeFalse();
    expect(document.activeElement).toBe(toggle);
  });

  it('closes from an outside click', () => {
    component.toggleMobileMenu();
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(component.mobileMenuOpen()).toBeFalse();
  });

  it('closes after navigation and moves focus to the destination', fakeAsync(() => {
    const destination = fixture.nativeElement.querySelector('#compara') as HTMLElement;
    const focusSpy = spyOn(destination, 'focus');
    component.toggleMobileMenu();

    component.navigateToSection('compara');
    tick();

    expect(component.mobileMenuOpen()).toBeFalse();
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  }));

  it('moves focus to Predice from the mobile navigation', fakeAsync(() => {
    const host = fixture.nativeElement as HTMLElement;
    const destination = host.querySelector('#predice') as HTMLElement;
    const link = host.querySelector('.landing__mobile-nav a[href="#predice"]') as HTMLAnchorElement;
    const focusSpy = spyOn(destination, 'focus');
    component.toggleMobileMenu();

    link.click();
    tick();

    expect(component.mobileMenuOpen()).toBeFalse();
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  }));
});
