import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  selector: 'of-shell',
  imports: [Sidebar, RouterOutlet],
  host: { class: 'block min-h-dvh bg-canvas' },
  template: `
    <a
      class="fixed top-2 left-[calc(var(--of-rail-width)+8px)] z-[100] -translate-y-[200%] rounded-control bg-primary px-4 py-2 text-on-primary focus:translate-y-0"
      href="#workspace"
      >Saltar al contenido</a
    >
    <of-sidebar />
    <main
      id="workspace"
      class="ml-rail min-h-dvh pt-18 outline-none compact:pt-14"
      tabindex="-1"
      aria-label="Espacio de trabajo"
    >
      <router-outlet />
    </main>
  `,
})
export class Shell {}
