import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import {
  closeOutline,
  documentTextOutline,
  flagOutline,
  gridOutline,
  logOutOutline,
  menuOutline,
  peopleOutline,
  pulseOutline,
  shieldCheckmarkOutline,
  trophyOutline,
} from 'ionicons/icons';
import { BrandLogo } from '../design/brand-logo';
import { ThemeToggle } from '../design/theme-toggle';
import { AdminSession } from '../../core/session/admin-session';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { AdminBell } from './admin-bell';
import { ReauthModal } from './reauth-modal';

type AdminNavSection =
  | 'inicio'
  | 'denuncias'
  | 'usuarios'
  | 'torneos'
  | 'auditoria'
  | 'seguridad'
  | 'sistema'
  | 'notificaciones';

@Component({
  selector: 'fc-admin-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    RouterLink,
    BrandLogo,
    ThemeToggle,
    AdminBell,
    ReauthModal,
  ],
  template: `
    <ion-header class="admin-arena-header">
      <ion-toolbar>
        <div class="admin-arena-toolbar admin-shell-toolbar">
          <div class="admin-arena-identity">
            <ion-button
              class="admin-menu-trigger"
              fill="clear"
              type="button"
              [attr.aria-expanded]="menuOpen()"
              aria-controls="admin-primary-nav"
              [attr.aria-label]="
                menuOpen() ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'
              "
              (click)="toggleMenu()"
            >
              <ion-icon
                slot="icon-only"
                [icon]="menuOpen() ? closeIcon : menuIcon"
                aria-hidden="true"
              />
            </ion-button>
            <a class="arena-brand" routerLink="/inicio" aria-label="Inicio de AdminWeb">
              <fc-brand-logo /><span>FCMatch</span>
            </a>
            <span class="admin-arena-context">AdminWeb</span>
          </div>
          <ion-buttons class="admin-header-controls">
            <fc-admin-bell />
            @if (session.session()?.admin?.displayName; as ownerName) {
              <span class="admin-owner-pill">{{ ownerName }}</span>
            }
            <fc-theme-toggle />
            <ion-button
              class="admin-logout-btn"
              fill="outline"
              type="button"
              aria-label="Cerrar sesión"
              [disabled]="signingOut()"
              (click)="signOut()"
            >
              <ion-icon slot="start" [icon]="logoutIcon" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </ion-button>
          </ion-buttons>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="admin-arena-content">
      <div class="admin-workspace" [class.menu-open]="menuOpen()">
        <aside id="admin-primary-nav" class="admin-sidebar" aria-label="Navegación administrativa">
          <nav class="admin-nav-list" aria-label="Secciones principales">
            <a
              routerLink="/inicio"
              [class.active]="activeSection() === 'inicio'"
              [attr.aria-current]="activeSection() === 'inicio' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="homeIcon" aria-hidden="true" />
              <span>Inicio</span>
            </a>
            <a
              routerLink="/denuncias"
              [class.active]="activeSection() === 'denuncias'"
              [attr.aria-current]="activeSection() === 'denuncias' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="reportsIcon" aria-hidden="true" />
              <span>Denuncias</span>
            </a>
            <a
              routerLink="/usuarios"
              [class.active]="activeSection() === 'usuarios'"
              [attr.aria-current]="activeSection() === 'usuarios' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="usersIcon" aria-hidden="true" />
              <span>Usuarios</span>
            </a>
            <a
              routerLink="/torneos"
              [class.active]="activeSection() === 'torneos'"
              [attr.aria-current]="activeSection() === 'torneos' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="tournamentsIcon" aria-hidden="true" />
              <span>Torneos</span>
            </a>
            <a
              routerLink="/auditoria"
              [class.active]="activeSection() === 'auditoria'"
              [attr.aria-current]="activeSection() === 'auditoria' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="auditIcon" aria-hidden="true" />
              <span>Auditoría</span>
            </a>
            <a
              routerLink="/seguridad"
              [class.active]="activeSection() === 'seguridad'"
              [attr.aria-current]="activeSection() === 'seguridad' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="securityIcon" aria-hidden="true" />
              <span>Seguridad</span>
            </a>
          </nav>

          <nav class="admin-nav-list admin-nav-secondary" aria-label="Diagnóstico del sistema">
            <a
              routerLink="/sistema"
              [class.active]="activeSection() === 'sistema'"
              [attr.aria-current]="activeSection() === 'sistema' ? 'page' : null"
              (click)="closeMenu()"
            >
              <ion-icon [icon]="systemIcon" aria-hidden="true" />
              <span>Sistema</span>
            </a>
          </nav>

          <p class="admin-sidebar-footnote muted">Panel exclusivo del propietario.</p>
        </aside>

        <main class="admin-workspace-main">
          @if (logoutError()) {
            <p class="feedback error" role="alert">{{ logoutError() }}</p>
          }
          <ng-content />
        </main>
      </div>
    </ion-content>
    @defer (when session.reauthDialog().open) {
      <fc-reauth-modal />
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      min-width: 0;
    }
    ion-content {
      flex: 1;
    }
  `,
})
export class AdminShell {
  protected readonly session = inject(AdminSession);
  private readonly router = inject(Router);

  protected readonly homeIcon = gridOutline;
  protected readonly reportsIcon = flagOutline;
  protected readonly usersIcon = peopleOutline;
  protected readonly tournamentsIcon = trophyOutline;
  protected readonly auditIcon = documentTextOutline;
  protected readonly securityIcon = shieldCheckmarkOutline;
  protected readonly systemIcon = pulseOutline;
  protected readonly logoutIcon = logOutOutline;
  protected readonly menuIcon = menuOutline;
  protected readonly closeIcon = closeOutline;

  readonly menuOpen = signal(false);
  readonly signingOut = signal(false);
  readonly logoutError = signal('');

  constructor() {
    // Defensa reactiva: si la sesión expira, se revoca o sufre un corte ambiguo mientras el shell
    // está activo, abandona de inmediato cualquier ruta privada para limpiar el DOM.
    effect(() => {
      const state = this.session.state();
      const failure = this.session.refreshFailure();
      const url = this.router.url;
      if (
        state === 'unauthenticated' &&
        !url.startsWith('/iniciar-sesion') &&
        !url.startsWith('/verificacion-mfa')
      ) {
        this.menuOpen.set(false);
        void this.router.navigateByUrl('/iniciar-sesion', { replaceUrl: true });
      } else if (
        state === 'unavailable' &&
        failure === 'ambiguous' &&
        !url.startsWith('/servicio-no-disponible')
      ) {
        this.menuOpen.set(false);
        void this.router.navigateByUrl('/servicio-no-disponible', { replaceUrl: true });
      }
    });
  }

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly activeSection = computed<AdminNavSection>(() => {
    const path = (this.currentUrl().split(/[?#]/)[0] ?? '').toLowerCase();
    if (path.startsWith('/denuncias')) return 'denuncias';
    if (path.startsWith('/usuarios')) return 'usuarios';
    if (path.startsWith('/torneos') || path.startsWith('/partidos')) return 'torneos';
    if (path.startsWith('/auditoria')) return 'auditoria';
    if (path.startsWith('/seguridad')) return 'seguridad';
    if (path.startsWith('/sistema')) return 'sistema';
    if (path.startsWith('/notificaciones')) return 'notificaciones';
    return 'inicio';
  });

  toggleMenu() {
    this.menuOpen.update((open) => !open);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  async signOut() {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.logoutError.set('');
    try {
      await this.session.logout(false);
    } catch (error) {
      this.logoutError.set(
        adminErrorMessage(
          error,
          'No se pudo confirmar el cierre de sesión en el servidor. Inténtalo de nuevo.',
        ),
      );
    } finally {
      this.signingOut.set(false);
    }
  }
}
