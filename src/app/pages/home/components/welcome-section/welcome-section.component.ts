import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'app-welcome-section',
  standalone: true,
  imports: [],
  templateUrl: './welcome-section.component.html',
  styleUrls: ['./welcome-section.component.css'],
})
export class WelcomeSectionComponent {
  // Animación para el texto rotativo
  currentTextIndex = signal(0);
  rotatingTexts = [
    'encontrarás paz interior',
    'descubrirás tu fuerza',
    'hallarás equilibrio',
    'conectarás con tu energía',
    'encontrarás disciplina',
  ];

  constructor() {
    const intervalId = setInterval(() => {
      this.currentTextIndex.update((i) => (i + 1) % this.rotatingTexts.length);
    }, 3000);

    // Evita acumular intervalos cada vez que se visita la página
    inject(DestroyRef).onDestroy(() => clearInterval(intervalId));
  }
}
