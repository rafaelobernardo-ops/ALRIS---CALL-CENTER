/* ==========================================================================
   ALRIS — Motor de Animações GSAP Core (Alta Performance, GPU & Acessível)
   Regras aplicadas da skill oficial gsap-core:
   - Apenas transform aliases (x, y, scale) e autoAlpha (zero layout thrash)
   - gsap.defaults() e gsap.matchMedia() com suporte a prefers-reduced-motion
   - overwrite: "auto" + clearProps para nunca interferir no hover de 80ms
   ========================================================================== */
(function initAlrisGsapMotion() {
  const state = {
    reduceMotion: false,
    isDesktop: true,
    activeTweens: []
  };

  function hasGsap() {
    return typeof window.gsap !== 'undefined';
  }

  if (hasGsap()) {
    // Curva criticamente amortecida (estilo Apple Design: sem overshoot artificial em painéis de UI)
    window.gsap.defaults({
      duration: 0.26,
      ease: 'power3.out'
    });

    // Responsividade e acessibilidade (prefers-reduced-motion) via gsap.matchMedia()
    const mm = window.gsap.matchMedia();
    mm.add(
      {
        isDesktop: '(min-width: 1024px)',
        isMobile: '(max-width: 1023px)',
        reduceMotion: '(prefers-reduced-motion: reduce)'
      },
      (context) => {
        state.isDesktop = Boolean(context.conditions.isDesktop);
        state.reduceMotion = Boolean(context.conditions.reduceMotion);
      }
    );
  }

  function d(seconds) {
    return state.reduceMotion ? 0 : seconds;
  }

  // Limpa tweens inativos ao trocar de tela (evita trabalho off-screen — gsap-performance)
  function killInactiveTweens() {
    if (!hasGsap()) return;
    window.gsap.killTweensOf('#kanbanColumnsGrid > div, #kanbanColumnsGrid .pipefy-card, #view-callcenter .alris-glass-panel');
  }

  function animateKanbanEnter() {
    if (!hasGsap()) return;
    killInactiveTweens();
    const cols = document.querySelectorAll('#kanbanColumnsGrid > div');
    if (!cols.length) return;

    if (state.reduceMotion) {
      window.gsap.fromTo(cols, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, overwrite: 'auto', clearProps: 'opacity,visibility' });
      return;
    }

    // Único tween em stagger nos containers (sem sobrepor tweens nos cards internos — 60fps liso)
    window.gsap.fromTo(
      cols,
      { autoAlpha: 0, y: 10 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.26,
        stagger: 0.038,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility'
      }
    );
  }

  function animateCallCenterEnter() {
    if (!hasGsap()) return;
    killInactiveTweens();
    const panels = document.querySelectorAll('#view-callcenter .alris-glass-panel');
    if (!panels.length) return;

    if (state.reduceMotion) {
      window.gsap.fromTo(panels, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, overwrite: 'auto', clearProps: 'opacity,visibility' });
      return;
    }

    window.gsap.fromTo(
      panels,
      { autoAlpha: 0, y: 10 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.26,
        stagger: 0.04,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility'
      }
    );
  }

  function animateTelemetryReveal(targetEl, fromRight) {
    if (!hasGsap() || !targetEl) return;
    window.gsap.killTweensOf(targetEl);
    if (state.reduceMotion) {
      window.gsap.fromTo(targetEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, overwrite: 'auto', clearProps: 'opacity,visibility' });
      return;
    }
    window.gsap.fromTo(
      targetEl,
      { autoAlpha: 0, x: fromRight ? 10 : -8 },
      {
        autoAlpha: 1,
        x: 0,
        duration: 0.20,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility'
      }
    );
  }

  function animateModalOpen(modalEl) {
    if (!hasGsap() || !modalEl) return;
    const dialog = modalEl.firstElementChild || modalEl;
    window.gsap.killTweensOf(dialog);
    if (state.reduceMotion) {
      window.gsap.fromTo(dialog, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, overwrite: 'auto', clearProps: 'opacity,visibility' });
      return;
    }
    window.gsap.fromTo(
      dialog,
      { autoAlpha: 0, y: 8, scale: 0.97 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.22,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility'
      }
    );
  }

  function animateProfileDropdown(dropEl) {
    if (!hasGsap() || !dropEl) return;
    window.gsap.killTweensOf(dropEl);
    if (state.reduceMotion) {
      window.gsap.fromTo(dropEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, overwrite: 'auto', clearProps: 'opacity,visibility' });
      return;
    }
    window.gsap.fromTo(
      dropEl,
      { autoAlpha: 0, y: -6, scale: 0.98 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.18,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility'
      }
    );
  }

  function animateNewCard(cardEl) {
    if (!hasGsap() || !cardEl) return;
    if (state.reduceMotion) {
      window.gsap.fromTo(cardEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, overwrite: 'auto', clearProps: 'opacity,visibility' });
      return;
    }
    window.gsap.fromTo(
      cardEl,
      { autoAlpha: 0, y: -8, scale: 0.98 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.24,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility'
      }
    );
  }

  function animateLoginTransition(overlay, ring, onOpenKanban) {
    if (!overlay) {
      if (typeof onOpenKanban === 'function') onOpenKanban();
      return;
    }

    if (!hasGsap() || state.reduceMotion) {
      if (typeof onOpenKanban === 'function') onOpenKanban();
      overlay.classList.add('hidden');
      return;
    }

    overlay.classList.remove('hidden', 'opacity-0', 'opacity-100');
    window.gsap.killTweensOf([overlay, ring]);

    if (ring) {
      window.gsap.set(ring, { strokeDashoffset: 220 });
    }

    window.gsap.fromTo(
      overlay,
      { autoAlpha: 0 },
      {
        autoAlpha: 1,
        duration: 0.12,
        ease: 'power1.out',
        onComplete: () => {
          if (ring) {
            window.gsap.to(ring, {
              strokeDashoffset: 0,
              duration: 0.20,
              ease: 'power2.out'
            });
          }
          window.gsap.delayedCall(0.18, () => {
            if (typeof onOpenKanban === 'function') onOpenKanban();
            window.gsap.to(overlay, {
              autoAlpha: 0,
              duration: 0.14,
              ease: 'power1.in',
              onComplete: () => {
                overlay.classList.add('hidden');
                window.gsap.set(overlay, { clearProps: 'opacity,visibility' });
              }
            });
          });
        }
      }
    );
  }

  window.ALRISMotion = {
    killInactiveTweens,
    animateKanbanEnter,
    animateCallCenterEnter,
    animateTelemetryReveal,
    animateModalOpen,
    animateProfileDropdown,
    animateNewCard,
    animateLoginTransition
  };
})();
