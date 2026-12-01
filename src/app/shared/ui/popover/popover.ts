import { Component, input, output } from '@angular/core';

@Component({
  selector: 'of-popover',
  template:
    '<div [id]="popoverId()" popover="auto" role="dialog" [attr.aria-label]="label()" (toggle)="onToggle($event)"><ng-content /></div>',
  styles: [
    'div{position:fixed;inset:76px 24px auto auto;margin:0;width:280px;max-width:calc(100vw - 32px);padding:20px;border:1px solid var(--of-outline-subtle);border-radius:var(--of-radius-panel);background:var(--of-surface-elevated);color:var(--of-text-strong);box-shadow:var(--of-popover-shadow)}div::backdrop{background:transparent}@media(max-width:600px){div{inset:66px 12px auto auto}}',
  ],
})
export class Popover {
  readonly popoverId = input.required<string>();
  readonly label = input.required<string>();
  readonly toggled = output<boolean>();

  protected onToggle(event: Event): void {
    this.toggled.emit((event as ToggleEvent).newState === 'open');
  }
}
