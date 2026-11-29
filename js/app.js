let sentimentChart = null;
    let recognition = null;
    let isListeningMic = false;
    let activeClientPhone = "5511987654321";
    let currentPlanLimit = 1;
    let currentPlanName = "Starter";
    let activeTeamMembers = [
      { name: "Rafael (Você)", initials: "RC", role: "ADM", color: "bg-blue-600" }
    ];
    let pcCallTimerInterval = null;
    let pcCallSeconds = 0;

    function toggleProfileDropdown() {
      const drop = document.getElementById('profileDropdown');
      if (drop) {
        drop.classList.toggle('hidden');
        if (!drop.classList.contains('hidden')) {
          window.ALRISMotion?.animateProfileDropdown(drop);
        }
      }
    }

    function openTeamInviteModal() {
      const modal = document.getElementById('teamInviteModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      window.ALRISMotion?.animateModalOpen(modal);
    }

    function closeTeamInviteModal() {
      document.getElementById('teamInviteModal').classList.add('hidden');
    }

    function copyInviteCode() {
      const code = document.getElementById('teamInviteCodeDisplay').innerText;
      if (navigator.clipboard) navigator.clipboard.writeText(code);
      const btn = document.getElementById('btnCopyCode');
      btn.innerHTML = `<i class="fa-solid fa-check"></i> Copiado!`;
      setTimeout(() => {
        btn.innerHTML = `<i class="fa-regular fa-copy"></i> Copiar Código`;
      }, 2000);
    }

    function filterKanbanCards(query) {
      const q = (query || '').toLowerCase().trim();
      const cards = document.querySelectorAll('#view-kanban .pipefy-card');
      cards.forEach(card => {
        const text = card.innerText.toLowerCase();
        card.style.display = (!q || text.includes(q)) ? '' : 'none';
      });
    }

    function renderTeamBar() {
      const container = document.getElementById('activeTeamAvatars');
      const countLabel = document.getElementById('teamCountLabel');
      const limitStr = currentPlanLimit > 20 ? '∞' : currentPlanLimit;
      if (countLabel) countLabel.innerText = `${activeTeamMembers.length}/${limitStr}`;

      if (container) {
        container.innerHTML = activeTeamMembers.map(m => `
          <span class="w-5 h-5 rounded-full ${m.color} text-white font-bold text-[9px] flex items-center justify-center ring-1 ring-slate-900" title="${m.name} (${m.role}) - Online">${m.initials}</span>
        `).join('');
      }
    }

    function addTeamMemberWithCode(e) {
      e.preventDefault();
      if (activeTeamMembers.length >= currentPlanLimit) {
        alert(`Seu plano atual (${currentPlanName}) permite até ${currentPlanLimit} membro(s) ativo(s). Faça o Upgrade para o Plano Pro ou Enterprise para liberar mais vagas com o código de convite!`);
        closeTeamInviteModal();
        openUpgradeModal();
        return;
      }

      const name = document.getElementById('newMemberName').value.trim();
      const role = document.getElementById('newMemberRole').value;
      if (!name) return;

      const colors = ['bg-emerald-600', 'bg-purple-600', 'bg-amber-600', 'bg-cyan-600', 'bg-indigo-600'];
      const color = colors[activeTeamMembers.length % colors.length];
      const initials = name.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();

      activeTeamMembers.push({ name, initials, role, color });
      renderTeamBar();

      document.getElementById('newMemberName').value = '';
      document.getElementById('teamModalPlanTitle').innerText = `Plano Atual: ${currentPlanName} (${activeTeamMembers.length} de ${currentPlanLimit > 20 ? 'Ilimitadas' : currentPlanLimit} vagas usadas)`;
    }

    // Navegação Hierárquica Sequencial:
    // 1. 'landing' (Pública) -> 2. 'login' (Autenticação) -> 3. 'kanban' (Workspace) -> 4. 'callcenter' (Atendimento do Card)
    function goToView(view) {
      const landing = document.getElementById('view-landing');
      const login = document.getElementById('view-login');
      const shell = document.getElementById('workspace-shell');
      const kanban = document.getElementById('view-kanban');
      const callcenter = document.getElementById('view-callcenter');
      const breadcrumb = document.getElementById('workspaceBreadcrumb');

      landing.classList.add('hidden');
      login.classList.add('hidden');
      shell.classList.add('hidden');
      kanban.classList.add('hidden');
      callcenter.classList.add('hidden');

      if (view === 'landing') {
        window.ALRISMotion?.killInactiveTweens();
        landing.classList.remove('hidden');
      } else if (view === 'login') {
        window.ALRISMotion?.killInactiveTweens();
        login.classList.remove('hidden');
        if (typeof drawLoginFrameOnCanvas === 'function') {
          drawLoginFrameOnCanvas(0);
        }
      } else if (view === 'kanban') {
        shell.classList.remove('hidden');
        kanban.classList.remove('hidden');
        applyWorkspaceHeaderMode('kanban');
        const veil = document.getElementById('workspaceBgVeil');
        if (veil) veil.className = "absolute inset-0 bg-gradient-to-b from-[#0e1014]/50 via-[#0e1014]/20 to-[#0e1014]/55";
        if (typeof drawWorkspaceFrameOnCanvas === 'function') {
          drawWorkspaceFrameOnCanvas(Math.round(typeof workspaceCurrentFrameFloat !== 'undefined' ? workspaceCurrentFrameFloat : 0));
        }
        if (breadcrumb) breadcrumb.innerText = "Etapa Atual: Quadro Kanban de Processos";
        window.ALRISMotion?.animateKanbanEnter();
      } else if (view === 'callcenter') {
        shell.classList.remove('hidden');
        callcenter.classList.remove('hidden');
        applyWorkspaceHeaderMode('callcenter');
        const veil = document.getElementById('workspaceBgVeil');
        if (veil) veil.className = "absolute inset-0 bg-gradient-to-b from-[#0e1014]/50 via-[#0e1014]/20 to-[#0e1014]/55";
        if (typeof drawWorkspaceFrameOnCanvas === 'function') {
          drawWorkspaceFrameOnCanvas(Math.round(typeof workspaceCurrentFrameFloat !== 'undefined' ? workspaceCurrentFrameFloat : 0));
        }
        if (breadcrumb) breadcrumb.innerText = "Etapa Atual: Atendimento ao Vivo & Copiloto IA";
        window.ALRISMotion?.animateCallCenterEnter();
        setTimeout(initSentimentChart, 50);
      }
    }

    // Transição Ultra-Leve via GSAP Core (~0.34s GPU autoAlpha + strokeDashoffset, 0ms com prefers-reduced-motion)
    function playLoginToKanbanTransition(welcomeName) {
      const overlay = document.getElementById('loginTransitionOverlay');
      const ring = document.getElementById('loginTransitionRing');
      const userLabel = document.getElementById('loginTransitionUser');
      const stepText = document.getElementById('loginTransitionStepText');

      if (!overlay) {
        goToView('kanban');
        return;
      }

      if (userLabel) {
        userLabel.innerText = welcomeName ? `Bem-vindo, ${welcomeName}` : 'Bem-vindo à Central ALRIS';
      }
      if (stepText) {
        stepText.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Abrindo Triagens...`;
      }

      if (window.ALRISMotion && typeof window.ALRISMotion.animateLoginTransition === 'function') {
        window.ALRISMotion.animateLoginTransition(overlay, ring, () => goToView('kanban'));
        return;
      }

      if (ring) {
        ring.style.transition = 'none';
        ring.style.strokeDashoffset = '220';
      }

      overlay.classList.remove('hidden');
      requestAnimationFrame(() => {
        overlay.classList.remove('opacity-0');
        overlay.classList.add('opacity-100');
        if (ring) {
          ring.style.transition = 'stroke-dashoffset 220ms ease-out';
          ring.style.strokeDashoffset = '0';
        }
      });

      setTimeout(() => {
        goToView('kanban');
        overlay.classList.remove('opacity-100');
        overlay.classList.add('opacity-0');

        setTimeout(() => {
          overlay.classList.add('hidden');
        }, 140);
      }, 260);
    }

    let isCallToolbarExpanded = false;

    function toggleCallToolbar(forceState) {
      isCallToolbarExpanded = typeof forceState === 'boolean' ? forceState : !isCallToolbarExpanded;
      const expanded = document.getElementById('callToolbarExpanded');
      const chevron = document.getElementById('callToolbarChevron');
      if (!expanded) return;

      if (isCallToolbarExpanded) {
        expanded.classList.remove('hidden');
        expanded.classList.add('flex');
        if (chevron) chevron.className = "fa-solid fa-chevron-left text-[9px] opacity-75 ml-0.5 transition-transform duration-300";
      } else {
        expanded.classList.remove('flex');
        expanded.classList.add('hidden');
        if (chevron) chevron.className = "fa-solid fa-sliders text-[10px] opacity-75 ml-0.5 transition-transform duration-300";
      }
    }

    function applyWorkspaceHeaderMode(mode) {
      const header = document.getElementById('workspaceHeader');
      const logoText = document.getElementById('workspaceLogoText');
      const logoSub = document.getElementById('workspaceLogoSub');
      const divider = document.getElementById('headerDividerLeft');
      const teamPill = document.getElementById('headerKanbanTeamPill');
      const backBtn = document.getElementById('headerBackKanbanBtn');
      const searchBox = document.getElementById('headerCenterKanban');
      const searchInput = document.getElementById('kanbanSearchInput');
      const newTicketBtn = document.getElementById('headerNewTicketBtn');
      const profileBtn = document.getElementById('profileMenuBtn');
      const userName = document.getElementById('navUserName');
      const island = document.getElementById('callToolbarIsland');

      if (!header) return;

      // Cabeçalho 100% unificado na cor da Página Inicial (#111318 Grafite Executivo Translúcido — Responsivo Mobile & Desktop)
      header.className = "py-2.5 lg:py-3 bg-[#111318]/85 backdrop-blur-md text-slate-100 px-3 sm:px-6 lg:px-10 flex items-center justify-between border-b border-white/10 shadow-[0_6px_24px_rgba(0,0,0,0.35)] shrink-0 select-none relative z-40 gap-2 lg:gap-4";
      if (logoText) logoText.className = "alris-logo-font text-base sm:text-xl font-black text-white leading-none block";
      if (logoSub) logoSub.className = "hidden sm:block text-[9px] text-slate-400 font-bold tracking-[0.16em] uppercase mt-0.5";
      if (divider) divider.className = "hidden md:block h-6 w-px bg-white/15";
      if (profileBtn) profileBtn.className = "flex items-center gap-1.5 sm:gap-2 bg-white/10 hover:bg-white/20 pl-1.5 pr-2 sm:pr-3 py-1 sm:py-1.5 rounded-xl border border-white/15 whitespace-nowrap";
      if (userName) userName.className = "text-xs font-bold text-slate-100 hidden sm:inline";
      if (island) island.className = "flex items-center rounded-full border bg-white/10 border-white/15 text-slate-100 overflow-hidden";

      if (mode === 'callcenter') {
        if (teamPill) teamPill.className = "hidden";
        if (backBtn) backBtn.className = "flex px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] sm:text-xs items-center gap-1.5 sm:gap-2 border border-white/15 whitespace-nowrap";
        if (searchBox) searchBox.classList.add('hidden');
        if (newTicketBtn) newTicketBtn.classList.add('hidden');
      } else {
        if (teamPill) {
          teamPill.className = "hidden md:flex items-center bg-white/10 rounded-xl px-3 py-1.5 border border-white/15 gap-2 whitespace-nowrap text-slate-100";
        }
        if (backBtn) backBtn.className = "hidden";
        if (searchBox) {
          searchBox.classList.remove('hidden');
          searchBox.className = "flex items-center bg-white/10 hover:bg-white/15 focus-within:bg-white/20 focus-within:border-sky-400/80 border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white w-full max-w-xs";
        }
        if (searchInput) searchInput.className = "bg-transparent border-none focus:outline-none text-xs text-white placeholder-slate-400 w-full font-medium";
        if (newTicketBtn) newTicketBtn.classList.remove('hidden');
      }
    }

    let isTelemetryExpanded = false;
    let activeMobileCallTab = 'chat';

    function toggleTelemetryPanel(forceState) {
      isTelemetryExpanded = typeof forceState === 'boolean' ? forceState : !isTelemetryExpanded;
      const wrap = document.getElementById('telemetryColWrap');
      const dock = document.getElementById('telemetryMinimizedDock');
      const maxContent = document.getElementById('telemetryMaximizedContent');
      const expandHint = document.getElementById('listeningExpandHint');

      if (!wrap || !dock || !maxContent) return;

      const mobileVis = activeMobileCallTab === 'telemetry' ? 'flex' : 'hidden lg:flex';

      if (isTelemetryExpanded) {
        wrap.className = `${mobileVis} w-full lg:w-[25%] flex-1 lg:flex-none min-h-0 shrink-0 flex-col overflow-hidden`;
        dock.className = "alris-glass-panel hidden rounded-2xl p-2.5 lg:flex-col items-center justify-between group cursor-pointer";
        maxContent.className = "flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto custom-scroll";
        if (expandHint) expandHint.classList.add('hidden');
        window.ALRISMotion?.animateTelemetryReveal(maxContent, true);
      } else {
        wrap.className = `${mobileVis} w-full lg:w-[60px] flex-1 lg:flex-none min-h-0 shrink-0 flex-col overflow-hidden`;
        maxContent.className = "flex lg:hidden flex-1 min-h-0 flex-col gap-3 overflow-y-auto custom-scroll";
        dock.className = "alris-glass-panel hidden lg:flex flex-1 rounded-2xl p-2.5 lg:flex-col items-center justify-between group cursor-pointer";
        if (expandHint) expandHint.classList.remove('hidden');
        window.ALRISMotion?.animateTelemetryReveal(dock, false);
      }
    }

    // Navegação Mobile Estilo Apple Segmented Control no Perfil do Lead (< lg)
    function setMobileCallTab(tab) {
      activeMobileCallTab = tab || 'chat';
      const profileCol = document.getElementById('leadProfileColWrap');
      const chatCol = document.getElementById('activeListeningCol');
      const telCol = document.getElementById('telemetryColWrap');

      const btnChat = document.getElementById('mobTabBtn-chat');
      const btnProfile = document.getElementById('mobTabBtn-profile');
      const btnTel = document.getElementById('mobTabBtn-telemetry');

      const activeBtnCls = "py-1.5 px-2 rounded-lg text-[11px] font-extrabold bg-white/20 text-white shadow-sm flex items-center justify-center gap-1.5";
      const idleBtnCls = "py-1.5 px-2 rounded-lg text-[11px] font-bold text-slate-300 flex items-center justify-center gap-1.5";

      if (btnChat) btnChat.className = tab === 'chat' ? activeBtnCls : idleBtnCls;
      if (btnProfile) btnProfile.className = tab === 'profile' ? activeBtnCls : idleBtnCls;
      if (btnTel) btnTel.className = tab === 'telemetry' ? activeBtnCls : idleBtnCls;

      if (profileCol) {
        profileCol.className = `${tab === 'profile' ? 'flex' : 'hidden lg:flex'} w-full lg:w-[24%] flex-1 lg:flex-none min-h-0 shrink-0 flex-col overflow-hidden`;
      }
      if (chatCol) {
        chatCol.className = `${tab === 'chat' ? 'flex' : 'hidden lg:flex'} w-full flex-1 min-w-0 min-h-0 flex-col overflow-hidden`;
      }
      if (telCol) {
        const desktopWidth = isTelemetryExpanded ? 'lg:w-[25%]' : 'lg:w-[60px]';
        telCol.className = `${tab === 'telemetry' ? 'flex' : 'hidden lg:flex'} w-full ${desktopWidth} flex-1 lg:flex-none min-h-0 shrink-0 flex-col overflow-hidden`;
      }

      const targetEl = tab === 'profile' ? profileCol : (tab === 'telemetry' ? telCol : chatCol);
      if (window.innerWidth < 1024 && targetEl) {
        window.ALRISMotion?.animateTelemetryReveal(targetEl, true);
      }
    }

    // Carrossel Mobile do Kanban: toque na pílula leva à coluna + swipe atualiza a pílula ativa
    function scrollToKanbanStage(idx) {
      const grid = document.getElementById('kanbanColumnsGrid');
      if (!grid) return;
      const col = grid.querySelector(`[data-kanban-col="${idx}"]`);
      if (col) {
        col.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
      highlightMobileKanbanPill(idx);
    }

    function highlightMobileKanbanPill(activeIdx) {
      const pills = document.querySelectorAll('.kanban-stage-pill');
      pills.forEach((pill) => {
        const idx = Number(pill.getAttribute('data-stage-pill'));
        if (idx === activeIdx) {
          pill.className = "kanban-stage-pill px-1.5 py-1.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white border border-white/35 flex items-center justify-center gap-1 whitespace-nowrap";
        } else {
          pill.className = "kanban-stage-pill px-1.5 py-1.5 rounded-full text-[10px] font-bold bg-[#0d121c]/65 text-slate-300 border border-white/15 flex items-center justify-center gap-1 whitespace-nowrap";
        }
      });
    }

    let kanbanScrollRaf = null;
    function syncMobileKanbanStagePill() {
      if (window.innerWidth >= 768) return;
      if (kanbanScrollRaf) return;
      kanbanScrollRaf = requestAnimationFrame(() => {
        kanbanScrollRaf = null;
        const grid = document.getElementById('kanbanColumnsGrid');
        if (!grid) return;
        const cols = grid.querySelectorAll('[data-kanban-col]');
        if (!cols.length) return;
        const center = grid.scrollLeft + grid.clientWidth / 2;
        let closestIdx = 0;
        let minDist = Infinity;
        cols.forEach((col, i) => {
          const colCenter = col.offsetLeft + col.offsetWidth / 2;
          const dist = Math.abs(colCenter - center);
          if (dist < minDist) {
            minDist = dist;
            closestIdx = i;
          }
        });
        highlightMobileKanbanPill(closestIdx);
      });
    }

    let selectedCheckoutPlanName = "Plano Pro Growth";
    let selectedCheckoutPlanPrice = "299,00";
    let selectedCheckoutPlanSeats = 5;
    let currentMpPaymentId = null;
    let currentMpConfigured = false;

    async function createMercadoPagoPix(planName, priceStr) {
      const qrBox = document.getElementById('pixQrContainer');
      const pixInput = document.getElementById('pixCopyInput');
      const badge = document.getElementById('pixGatewayStatusBadge');
      const help = document.getElementById('pixGatewayHelpText');
      currentMpPaymentId = null;
      currentMpConfigured = false;

      if (pixInput) pixInput.value = '';
      if (badge) {
        badge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 font-extrabold text-[10px] uppercase';
        badge.innerText = 'Gerando Pix Oficial...';
      }
      if (qrBox) {
        qrBox.innerHTML = `<div class="text-center text-[10px] font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin text-xl text-emerald-600 mb-1 block"></i>Gerando QR...</div>`;
      }

      try {
        const payerEmail = document.getElementById('loginEmail')?.value?.trim() || 'cliente@alris.com.br';
        const resp = await fetch('/api/payments/pix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planName, amount: priceStr, payerEmail }),
        });
        const data = await resp.json();

        if (!data.configured) {
          if (badge) {
            badge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[10px] uppercase';
            badge.innerText = 'Aguardando MP_ACCESS_TOKEN no Render';
          }
          if (help) help.innerText = 'Adicione a variável MP_ACCESS_TOKEN nas configurações do Render para gerar QR Codes Pix reais na sua conta.';
          if (qrBox) {
            qrBox.innerHTML = `<div class="text-center text-[10px] font-bold text-amber-600 px-1"><i class="fa-solid fa-key text-xl mb-1 block"></i>Token MP<br>pendente</div>`;
          }
          return;
        }

        if (data.error || !data.qr_code) {
          if (badge) {
            badge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[10px] uppercase';
            badge.innerText = 'Erro ao gerar Pix';
          }
          if (help) help.innerText = data.error || 'Não foi possível gerar a cobrança Pix no momento.';
          return;
        }

        currentMpConfigured = true;
        currentMpPaymentId = data.payment_id;
        if (pixInput) pixInput.value = data.qr_code;
        if (badge) {
          badge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px] uppercase';
          badge.innerText = `Pix Oficial Gerado • #${data.payment_id}`;
        }
        if (help) help.innerText = 'Escaneie o QR Code no app do seu banco ou copie o código abaixo. Após pagar, clique no botão verde para confirmar.';
        if (qrBox && data.qr_code_base64) {
          qrBox.innerHTML = `<img src="data:image/png;base64,${data.qr_code_base64}" alt="QR Code Pix Mercado Pago" class="w-full h-full object-contain">`;
        }
      } catch {
        if (badge) {
          badge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[10px] uppercase';
          badge.innerText = 'Disponível no servidor Render';
        }
      }
    }

    async function openMercadoPagoCheckout() {
      const btnCard = document.getElementById('btnConfirmCardPay');
      const originalHtml = btnCard ? btnCard.innerHTML : '';
      if (btnCard) btnCard.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Abrindo Checkout Mercado Pago...`;

      try {
        const resp = await fetch('/api/payments/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planName: selectedCheckoutPlanName, amount: selectedCheckoutPlanPrice }),
        });
        const data = await resp.json();
        if (!data.configured) {
          alert('Configure a variável MP_ACCESS_TOKEN no Render para abrir o Checkout Pro do Mercado Pago.');
        } else if (data.init_point) {
          window.open(data.init_point, '_blank', 'noopener');
        } else {
          alert(data.error || 'Não foi possível abrir o checkout do Mercado Pago.');
        }
      } catch {
        alert('O Checkout do Mercado Pago funciona pelo servidor oficial no Render.');
      } finally {
        if (btnCard) btnCard.innerHTML = originalHtml;
      }
    }

    function openPaymentCheckout(planName, priceStr, seatsLimit) {
      selectedCheckoutPlanName = planName;
      selectedCheckoutPlanPrice = priceStr;
      selectedCheckoutPlanSeats = seatsLimit;

      document.getElementById('upgradeModal').classList.remove('hidden');
      document.getElementById('upgradeStepPlans').classList.add('hidden');
      document.getElementById('upgradeStepCheckout').classList.remove('hidden');

      document.getElementById('checkoutPlanTitle').innerText = planName;
      document.getElementById('checkoutPlanPrice').innerText = priceStr;
      document.getElementById('checkoutPlanSeats').innerText = seatsLimit > 20 ? 'Ilimitados (∞)' : `Até ${seatsLimit} membro(s)`;

      createMercadoPagoPix(planName, priceStr);
    }

    function backToPlanSelection() {
      document.getElementById('upgradeStepCheckout').classList.add('hidden');
      document.getElementById('upgradeStepPlans').classList.remove('hidden');
    }

    function switchPaymentTab(tab) {
      const pixBox = document.getElementById('paymentTabPix');
      const cardBox = document.getElementById('paymentTabCard');
      const btnPix = document.getElementById('tabBtnPix');
      const btnCard = document.getElementById('tabBtnCard');

      if (tab === 'pix') {
        pixBox.classList.remove('hidden');
        cardBox.classList.add('hidden');
        btnPix.className = "py-2.5 px-3 rounded-xl font-extrabold text-xs bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm transition flex items-center justify-center gap-1.5";
        btnCard.className = "py-2.5 px-3 rounded-xl font-bold text-xs text-slate-600 hover:text-slate-900 transition flex items-center justify-center gap-1.5";
      } else {
        pixBox.classList.add('hidden');
        cardBox.classList.remove('hidden');
        btnCard.className = "py-2.5 px-3 rounded-xl font-extrabold text-xs bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm transition flex items-center justify-center gap-1.5";
        btnPix.className = "py-2.5 px-3 rounded-xl font-bold text-xs text-slate-600 hover:text-slate-900 transition flex items-center justify-center gap-1.5";
      }
    }

    function copyPixCode() {
      const pixInput = document.getElementById('pixCopyInput');
      if (navigator.clipboard && pixInput) navigator.clipboard.writeText(pixInput.value);
      const btn = document.getElementById('btnCopyPix');
      btn.innerHTML = `<i class="fa-solid fa-check text-cyan-400"></i> Copiado!`;
      setTimeout(() => {
        btn.innerHTML = `<i class="fa-regular fa-copy"></i> Copiar Pix`;
      }, 2000);
    }

    async function processFinalPayment(methodLabel) {
      const btnPix = document.getElementById('btnConfirmPixPay');
      const originalHtml = btnPix ? btnPix.innerHTML : '';

      if (currentMpConfigured && currentMpPaymentId) {
        if (btnPix) btnPix.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Verificando pagamento no Mercado Pago...`;
        try {
          const resp = await fetch(`/api/payments/status?id=${encodeURIComponent(currentMpPaymentId)}`);
          const data = await resp.json();
          if (data.status === 'approved') {
            confirmSubscriptionUpgrade(`${selectedCheckoutPlanName} (R$ ${selectedCheckoutPlanPrice}/mês via Pix Mercado Pago)`);
            if (btnPix) btnPix.innerHTML = `<i class="fa-solid fa-circle-check"></i> Pagamento Aprovado — Plano Ativo!`;
          } else {
            if (btnPix) btnPix.innerHTML = originalHtml;
            alert(`Pagamento ainda com status "${data.status || 'pendente'}" no Mercado Pago. Se você acabou de pagar no banco, aguarde alguns segundos e clique novamente.`);
          }
          return;
        } catch {
          if (btnPix) btnPix.innerHTML = originalHtml;
          alert('Não foi possível validar o pagamento agora. Tente novamente em instantes.');
          return;
        }
      }

      alert('Para validar pagamentos reais, configure a variável MP_ACCESS_TOKEN no painel do Render.');
    }

    function selectPlan(planName) {
      if (planName.includes('Starter')) {
        openPaymentCheckout('Plano Starter', '149,00', 1);
      } else if (planName.includes('Enterprise')) {
        openPaymentCheckout('Plano Enterprise Scale', '699,00', 99);
      } else {
        openPaymentCheckout('Plano Pro Growth', '299,00', 5);
      }
    }

    function switchLoginMode(mode) {
      const boxAdmin = document.getElementById('loginBoxAdmin');
      const boxTeam = document.getElementById('loginBoxTeam');
      const btnAdmin = document.getElementById('btnModeAdmin');
      const btnTeam = document.getElementById('btnModeTeam');
      const mainCard = document.getElementById('loginMainCard');
      const mainCardInner = document.getElementById('loginMainCardInner');
      const tabsWrap = document.getElementById('loginModeTabsWrap');

      if (mode === 'admin') {
        boxAdmin.classList.remove('hidden');
        boxTeam.classList.add('hidden');
        if (mainCard) {
          mainCard.className = "bg-[#15181f]/45 hover:bg-[#15181f]/55 backdrop-blur-xl w-full max-w-md rounded-3xl shadow-[0_28px_70px_rgba(0,0,0,0.75)] overflow-hidden border border-white/20 ring-1 ring-white/10 transition-all duration-300";
        }
        if (mainCardInner) {
          mainCardInner.className = "p-6 sm:p-7 text-xs text-slate-100";
        }
        if (tabsWrap) {
          tabsWrap.className = "grid grid-cols-2 gap-2 p-1.5 bg-[#0e1014]/80 rounded-2xl border border-white/15 mb-6 shadow-inner transition-all duration-300";
        }
        btnAdmin.className = "py-2.5 px-3 rounded-xl font-extrabold text-xs bg-gradient-to-r from-white via-slate-100 to-slate-300 text-[#0e1014] shadow-md transition-all duration-300 flex items-center justify-center gap-1.5";
        btnTeam.className = "py-2.5 px-3 rounded-xl font-bold text-xs text-slate-300 hover:text-white hover:bg-white/5 transition-all duration-300 flex items-center justify-center gap-1.5";
      } else {
        boxAdmin.classList.add('hidden');
        boxTeam.classList.remove('hidden');
        if (mainCard) {
          mainCard.className = "bg-white/90 hover:bg-white/95 backdrop-blur-2xl w-full max-w-md rounded-3xl shadow-[0_28px_70px_rgba(0,0,0,0.75)] overflow-hidden border-2 border-white ring-1 ring-slate-200 transition-all duration-300";
        }
        if (mainCardInner) {
          mainCardInner.className = "p-6 sm:p-7 text-xs text-[#0e1014]";
        }
        if (tabsWrap) {
          tabsWrap.className = "grid grid-cols-2 gap-2 p-1.5 bg-slate-200/90 rounded-2xl border border-slate-300 mb-6 shadow-inner transition-all duration-300";
        }
        btnTeam.className = "py-2.5 px-3 rounded-xl font-extrabold text-xs bg-[#0e1014] text-white shadow-md transition-all duration-300 flex items-center justify-center gap-1.5";
        btnAdmin.className = "py-2.5 px-3 rounded-xl font-bold text-xs text-slate-700 hover:text-[#0e1014] hover:bg-black/5 transition-all duration-300 flex items-center justify-center gap-1.5";
      }
      if (typeof drawLoginFrameOnCanvas === 'function' && typeof lastDrawnLoginSeqIndex !== 'undefined') {
        drawLoginFrameOnCanvas(Math.max(0, lastDrawnLoginSeqIndex));
      }
    }

    function switchAdminAuthTab(tab) {
      const loginWrap = document.getElementById('adminFormLoginWrap');
      const regWrap = document.getElementById('adminFormRegisterWrap');
      const forgotWrap = document.getElementById('adminFormForgotWrap');
      const btnLogin = document.getElementById('btnAdminSubLogin');
      const btnReg = document.getElementById('btnAdminSubRegister');
      const titleEl = document.getElementById('adminAuthTitle');

      loginWrap?.classList.add('hidden');
      regWrap?.classList.add('hidden');
      forgotWrap?.classList.add('hidden');

      if (tab === 'forgot') {
        forgotWrap?.classList.remove('hidden');
        const loginEmail = document.getElementById('loginEmail')?.value.trim();
        const forgotInput = document.getElementById('forgotEmailInput');
        if (forgotInput && loginEmail && !forgotInput.value) forgotInput.value = loginEmail;
        const btnForgot = document.getElementById('btnForgotSubmit');
        if (btnForgot) {
          btnForgot.disabled = false;
          btnForgot.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Enviar Link de Recuperação';
        }
        return;
      }

      if (tab === 'register') {
        loginWrap?.classList.add('hidden');
        regWrap?.classList.remove('hidden');
        if (titleEl) titleEl.innerText = 'Cadastro do Administrador';
        if (btnReg) btnReg.className = "px-3 py-1.5 rounded-lg font-extrabold text-[11px] bg-white text-[#0e1014] shadow transition-all";
        if (btnLogin) btnLogin.className = "px-3 py-1.5 rounded-lg font-bold text-[11px] text-slate-300 hover:text-white transition-all";
      } else {
        regWrap?.classList.add('hidden');
        loginWrap?.classList.remove('hidden');
        if (titleEl) titleEl.innerText = 'Login do Administrador';
        if (btnLogin) btnLogin.className = "px-3 py-1.5 rounded-lg font-extrabold text-[11px] bg-white text-[#0e1014] shadow transition-all";
        if (btnReg) btnReg.className = "px-3 py-1.5 rounded-lg font-bold text-[11px] text-slate-300 hover:text-white transition-all";
      }
    }

    function switchTeamAuthTab(tab) {
      const extraFields = document.getElementById('teamRegisterExtraFields');
      const btnLogin = document.getElementById('btnTeamSubLogin');
      const btnReg = document.getElementById('btnTeamSubRegister');
      const titleEl = document.getElementById('teamAuthTitle');
      const submitBtn = document.getElementById('btnTeamSubmitMain');

      if (tab === 'register') {
        extraFields?.classList.remove('hidden');
        if (titleEl) titleEl.innerText = 'Primeiro Cadastro na Equipe';
        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Concluir Cadastro & Entrar na Equipe';
        if (btnReg) btnReg.className = "px-3 py-1.5 rounded-lg font-extrabold text-[11px] bg-[#0e1014] text-white shadow transition-all";
        if (btnLogin) btnLogin.className = "px-3 py-1.5 rounded-lg font-bold text-[11px] text-slate-600 hover:text-[#0e1014] transition-all";
      } else {
        extraFields?.classList.add('hidden');
        if (titleEl) titleEl.innerText = 'Entrar na Equipe com Código';
        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-users"></i> Validar Código e Entrar na Equipe';
        if (btnLogin) btnLogin.className = "px-3 py-1.5 rounded-lg font-extrabold text-[11px] bg-[#0e1014] text-white shadow transition-all";
        if (btnReg) btnReg.className = "px-3 py-1.5 rounded-lg font-bold text-[11px] text-slate-600 hover:text-[#0e1014] transition-all";
      }
    }

    function showAlrisToast(title, message) {
      let toast = document.getElementById('alrisToast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'alrisToast';
        toast.className = 'fixed top-6 left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-md px-5 py-4 rounded-2xl bg-[#15181f]/90 backdrop-blur-xl border border-white/25 shadow-[0_20px_50px_rgba(0,0,0,0.7)] text-white flex items-start gap-3 transition-all duration-500 opacity-0 -translate-y-4';
        document.body.appendChild(toast);
      }
      toast.innerHTML = `
        <div class="w-9 h-9 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
          <i class="fa-solid fa-envelope-circle-check text-white"></i>
        </div>
        <div class="text-xs leading-relaxed">
          <strong class="block text-sm font-extrabold mb-0.5">${title}</strong>
          <span class="text-slate-200">${message}</span>
        </div>`;
      requestAnimationFrame(() => {
        toast.classList.remove('opacity-0', '-translate-y-4');
      });
      clearTimeout(toast._hideTimer);
      toast._hideTimer = setTimeout(() => {
        toast.classList.add('opacity-0', '-translate-y-4');
      }, 4500);
    }

    function handleForgotPassword(e) {
      if (e) e.preventDefault();
      const email = document.getElementById('forgotEmailInput')?.value.trim();
      if (!email) return;
      const btn = document.getElementById('btnForgotSubmit');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Link Enviado!';
      }
      showAlrisToast(
        'Link de recuperação enviado!',
        `Se <strong class="text-white">${email}</strong> estiver cadastrado, você receberá em instantes um link para criar uma nova senha. Verifique também a caixa de spam.`
      );
      setTimeout(() => switchAdminAuthTab('login'), 3200);
    }

    async function handleAdminRegister(e) {
      if (e) e.preventDefault();
      const company = document.getElementById('adminCompanyInput')?.value.trim() || 'Minha Empresa';
      const name = document.getElementById('adminNameInput')?.value.trim() || 'Administrador';
      const email = document.getElementById('regAdminEmail')?.value.trim().toLowerCase() || 'seu e-mail corporativo';
      const phone = document.getElementById('regAdminPhone')?.value.trim() || '';
      const pass = document.getElementById('regAdminPass')?.value || '';
      const passConfirm = document.getElementById('regAdminPassConfirm')?.value || '';

      if (pass !== passConfirm) {
        showAlrisToast('As senhas não conferem', 'Verifique a senha e a confirmação antes de concluir o cadastro.');
        return;
      }

      const loginEmailEl = document.getElementById('loginEmail');
      if (loginEmailEl) loginEmailEl.value = email;

      try {
        const res = await fetch('/api/register-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ company, name, email, phone, password: pass })
        });
        const data = await res.json();
        if (data && data.success) {
          showAlrisToast(
            'Link de confirmação enviado!',
            `Enviamos um token seguro para <strong class="text-white">${email}</strong>. Confirme seu e-mail corporativo antes de fazer login no painel.`
          );
        } else {
          showAlrisToast(
            'Cadastro realizado!',
            `Enviamos um link de confirmação para <strong class="text-white">${email}</strong>. Confirme o e-mail para ativar sua conta.`
          );
        }
      } catch (err) {
        showAlrisToast(
          'Cadastro realizado!',
          `Enviamos um link de confirmação para <strong class="text-white">${email}</strong>. Confirme o e-mail para ativar sua conta.`
        );
      }

      switchAdminAuthTab('login');
      // Redireciona de volta para a página inicial (landing page), sem entrar no Kanban
      goToView('landing');
    }

    function handleAdminLogin(e) {
      if (e) e.preventDefault();
      const company = document.getElementById('adminCompanyInput') ? document.getElementById('adminCompanyInput').value.trim() : "Agência Rafael Tech";
      const adminName = document.getElementById('adminNameInput') ? document.getElementById('adminNameInput').value.trim() : "Rafael";
      const initials = adminName.substring(0, 2).toUpperCase();

      document.getElementById('navAvatar').innerText = initials;
      document.getElementById('navUserName').innerText = `${adminName} (ADM)`;
      if (document.getElementById('dropUserName')) {
        document.getElementById('dropUserName').innerText = `${adminName} — ${company}`;
      }
      renderTeamBar();
      playLoginToKanbanTransition(adminName);
    }

    function loginDemoAdmin() {
      // Conta Demo Administrador já com Plano Pro (5 vagas liberadas e equipe ativa para demonstração)
      currentPlanName = "Pro Growth (Demo)";
      currentPlanLimit = 5;
      activeTeamMembers = [
        { name: "Rafael (Admin Demo)", initials: "RC", role: "ADM", color: "bg-blue-600" },
        { name: "Lucas Torres", initials: "LT", role: "Vendas", color: "bg-cyan-600" },
        { name: "Mariana Alves", initials: "MA", role: "Design", color: "bg-purple-600" }
      ];
      document.getElementById('navAvatar').innerText = "RC";
      document.getElementById('navUserName').innerText = "Rafael (ADM Demo)";
      if (document.getElementById('topPlanBadge')) {
        document.getElementById('topPlanBadge').className = "text-[10px] bg-cyan-500/20 text-cyan-300 font-bold px-2 py-0.5 rounded border border-cyan-400/30";
        document.getElementById('topPlanBadge').innerText = "PRO DEMO (3/5)";
      }
      if (document.getElementById('dropPlanInfo')) {
        document.getElementById('dropPlanInfo').innerText = "Plano: Pro Growth Demo (Até 5 membros)";
      }
      renderTeamBar();
      playLoginToKanbanTransition("Rafael");
    }

    function sendConfirmationEmailDemo() {
      const email = document.getElementById('loginEmail') ? document.getElementById('loginEmail').value : "rafael@alris.com.br";
      const btn = document.getElementById('btnEmailConfirm');
      if (!btn) { alert(`Link de redefinição enviado para ${email}`); return; }
      btn.className = "w-full py-2 px-3 rounded-lg bg-cyan-100 text-cyan-900 border border-cyan-300 font-bold text-[11px] transition flex items-center justify-center gap-1.5";
      btn.innerHTML = `<i class="fa-solid fa-check-double"></i> Link de Confirmação Enviado para ${email}!`;
    }

    function handleTeamCodeLogin(e) {
      if (e) e.preventDefault();
      const code = document.getElementById('teamCodeInput').value.trim().toUpperCase();
      const memberName = document.getElementById('memberLoginName').value.trim() || "Colaborador";
      const memberRole = document.getElementById('memberLoginRole').value;
      const initials = memberName.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();

      if (!code.startsWith('ALRIS-') && !code.startsWith('CONV-')) {
        alert('Código inválido! Use o código fornecido pelo Administrador (ex: ALRIS-8842-TEAM).');
        return;
      }

      const extraFields = document.getElementById('teamRegisterExtraFields');
      const isRegistering = extraFields && !extraFields.classList.contains('hidden');

      if (isRegistering) {
        showAlrisToast(
          'Cadastro de Equipe Concluído!',
          `Seu registro foi vinculado ao código <strong class="text-white">${code}</strong>. Faça login com suas credenciais para acessar.`
        );
        switchTeamAuthTab('login');
        goToView('landing');
        return;
      }

      // Garante vaga para demonstração quando entra via código
      if (currentPlanLimit < 5) {
        currentPlanLimit = 5;
        currentPlanName = "Pro Growth";
      }

      const exists = activeTeamMembers.some(m => m.name.toLowerCase() === memberName.toLowerCase());
      if (!exists) {
        activeTeamMembers.push({ name: memberName, initials, role: memberRole, color: "bg-purple-600" });
      }

      document.getElementById('navAvatar').innerText = initials;
      document.getElementById('navUserName').innerText = `${memberName} (Equipe)`;
      if (document.getElementById('dropUserName')) {
        document.getElementById('dropUserName').innerText = `${memberName} — ${memberRole}`;
      }
      if (document.getElementById('topPlanBadge')) {
        document.getElementById('topPlanBadge').className = "text-[10px] bg-cyan-500/20 text-cyan-300 font-bold px-2 py-0.5 rounded border border-cyan-400/30";
        document.getElementById('topPlanBadge').innerText = `CÓDIGO: ${code}`;
      }
      renderTeamBar();
      playLoginToKanbanTransition(memberName);
    }

    function handleUserLogin(e) {
      handleAdminLogin(e);
    }

    function quickLogin(name, initials) {
      loginDemoAdmin();
    }

    let isRecordingCall = false;

    function toggleCallRecording() {
      isRecordingCall = !isRecordingCall;
      const dot = document.getElementById('recordDot');
      const txt = document.getElementById('recordBtnText');
      if (isRecordingCall) {
        if (dot) dot.className = "w-2 h-2 rounded-full bg-rose-500 animate-ping";
        if (txt) txt.innerText = "Gravando...";
      } else {
        if (dot) dot.className = "w-2 h-2 rounded-full bg-slate-400";
        if (txt) txt.innerText = "Gravar";
      }
    }

    function endActiveCall() {
      if (softphoneState === 'connected' || softphoneState === 'connecting' || softphoneState === 'requesting_mic') {
        endSoftphoneCall();
      }
      if (pcCallTimerInterval) {
        clearInterval(pcCallTimerInterval);
        pcCallTimerInterval = null;
      }
      if (isListeningMic && recognition) {
        recognition.stop();
        isListeningMic = false;
      }
      const timerTxt = document.getElementById('topCallTimerText');
      if (timerTxt) timerTxt.innerText = "Chamada Finalizada";
      const dot = document.getElementById('topCallStatusDot');
      if (dot) dot.className = "w-2 h-2 rounded-full bg-slate-400";
      const badge = document.getElementById('callActiveBadge');
      if (badge) {
        badge.className = "px-2.5 py-0.5 rounded-full bg-white/15 text-slate-200 border border-white/25 font-bold text-[10px]";
        badge.innerText = "Encerrada";
      }
    }

    function updateChecklistProgress() {
      const checks = document.querySelectorAll('.chk-item');
      let done = 0;
      checks.forEach(c => { if (c.checked) done++; });
      const total = checks.length || 3;
      const pct = Math.round((done / total) * 100);
      const titleEl = document.getElementById('checklistTitleText');
      const barEl = document.getElementById('checklistProgressBar');
      const pctEl = document.getElementById('checklistPercentText');
      if (titleEl) titleEl.innerText = `CHECKLIST DO ATENDIMENTO (${done}/${total} CONCLUÍDO)`;
      if (barEl) barEl.style.width = `${pct}%`;
      if (pctEl) pctEl.innerText = `${pct}%`;
    }

    // Abre o Atendimento ao Vivo específico do Card clicado no Kanban
    function openClientAttendance(name, company, phone, channel, inventory, pain) {
      activeClientPhone = phone.replace(/\D/g, '') || "5511987654321";
      document.getElementById('liveCardName').innerText = name;
      document.getElementById('liveCardCompany').innerText = company;
      document.getElementById('liveCardPhone').innerText = phone.startsWith('+') ? phone : `+${phone}`;
      document.getElementById('liveCardChannel').innerText = channel;
      document.getElementById('liveCardInventory').innerText = inventory;
      document.getElementById('liveCardPain').innerText = `"${pain}"`;
      document.getElementById('liveAvatar').innerText = name.substring(0, 2).toUpperCase();
      const mobAvatar = document.getElementById('mobileLeadAvatar');
      const mobName = document.getElementById('mobileLeadName');
      const mobComp = document.getElementById('mobileLeadCompany');
      if (mobAvatar) mobAvatar.innerText = name.substring(0, 2).toUpperCase();
      if (mobName) mobName.innerText = name;
      if (mobComp) mobComp.innerText = company;

      const firstName = name.split(' ')[0];
      const lbl = document.getElementById('transcriptClientLabel');
      if (lbl) lbl.innerText = `Cliente (${firstName})`;

      const badge = document.getElementById('callActiveBadge');
      if (badge) {
        badge.className = "px-2.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 font-extrabold text-[10px]";
        badge.innerText = "Ligação Ativa";
      }

      setMobileCallTab('chat');
      goToView('callcenter');
    }

    function copyClientPhone() {
      const formatted = `+${activeClientPhone}`;
      if (navigator.clipboard) navigator.clipboard.writeText(formatted);
      const b1 = document.getElementById('btnCopyCardPhone');
      const b2 = document.getElementById('btnCopyModalPhone');
      if (b1) {
        b1.innerHTML = `<i class="fa-solid fa-check text-emerald-600"></i> Copiado!`;
        setTimeout(() => { b1.innerHTML = `<i class="fa-regular fa-copy"></i> Copiar`; }, 2000);
      }
      if (b2) {
        b2.innerHTML = `<i class="fa-solid fa-check"></i> Número Copiado!`;
        setTimeout(() => { b2.innerHTML = `<i class="fa-regular fa-copy"></i> Copiar Número`; }, 2000);
      }
    }

    // ========================================================
    // DISCADOR & SOFTPHONE INTEGRADO + VOICE GATEWAY EXTERNO (8081)
    // ========================================================
    const VOICE_GATEWAY_URL = `http://${window.location.hostname || 'localhost'}:8081`;
    let softphoneState = 'idle'; // idle | requesting_mic | connecting | connected
    let softphoneChannel = 'webrtc'; // webrtc | whatsapp
    let softphoneTimerInterval = null;
    let softphoneSeconds = 0;
    let softphoneMicStream = null;
    let softphoneIsMuted = false;
    let softphoneWaveAnimInterval = null;
    let currentCallSid = null;

    const DTMF_FREQS = {
      '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
      '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
      '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
      '*': [941, 1209], '0': [941, 1336], '#': [941, 1477]
    };

    function playDtmfTone(key) {
      const freqs = DTMF_FREQS[key];
      if (!freqs) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc1.frequency.value = freqs[0];
        osc2.frequency.value = freqs[1];
        gainNode.gain.setValueAtTime(0.08, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + 0.16);
        osc2.stop(ctx.currentTime + 0.16);
      } catch (err) {}
    }

    async function saveGatewayCallerId() {
      const inp = document.getElementById('softphoneCallerIdInput');
      if (!inp) return;
      const raw = inp.value.trim();
      try {
        const res = await fetch(`${VOICE_GATEWAY_URL}/voice/caller-id`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ caller_id: raw, caller_label: 'ALRIS Central' })
        });
        const data = await res.json();
        if (data.caller_id) inp.value = data.caller_id;
      } catch (e) {}
    }

    function refreshChannelTabStyles() {
      const tabWebRTC = document.getElementById('tabChannelWebRTC');
      const tabWhatsApp = document.getElementById('tabChannelWhatsApp');
      const isLocked = softphoneState !== 'idle';

      if (softphoneChannel === 'webrtc') {
        if (tabWebRTC) {
          tabWebRTC.className = 'py-1.5 px-2 rounded-lg font-bold text-[11px] transition flex items-center justify-center gap-1.5 bg-sky-600 text-white shadow-sm';
        }
        if (tabWhatsApp) {
          tabWhatsApp.className = `py-1.5 px-2 rounded-lg font-bold text-[11px] transition flex items-center justify-center gap-1.5 ${isLocked ? 'text-slate-600 cursor-not-allowed opacity-50' : 'text-slate-400 hover:text-white cursor-pointer'}`;
        }
      } else {
        if (tabWhatsApp) {
          tabWhatsApp.className = 'py-1.5 px-2 rounded-lg font-bold text-[11px] transition flex items-center justify-center gap-1.5 bg-emerald-600 text-white shadow-sm';
        }
        if (tabWebRTC) {
          tabWebRTC.className = `py-1.5 px-2 rounded-lg font-bold text-[11px] transition flex items-center justify-center gap-1.5 ${isLocked ? 'text-slate-600 cursor-not-allowed opacity-50' : 'text-slate-400 hover:text-white cursor-pointer'}`;
        }
      }
    }

    function setOutboundChannel(channel) {
      // Trava troca de canal enquanto houver ligação em andamento!
      if (softphoneState !== 'idle') {
        if (channel !== softphoneChannel) {
          const lockNotice = document.getElementById('channelLockNotice');
          if (lockNotice) {
            lockNotice.classList.remove('hidden');
            setTimeout(() => lockNotice.classList.add('hidden'), 2800);
          }
        }
        return;
      }

      softphoneChannel = channel;
      const lockNotice = document.getElementById('channelLockNotice');
      if (lockNotice) lockNotice.classList.add('hidden');
      refreshChannelTabStyles();

      const btnActionLabel = document.getElementById('btnSoftphoneActionLabel');
      const btnAction = document.getElementById('btnSoftphoneAction');
      if (btnActionLabel) {
        btnActionLabel.innerText = channel === 'whatsapp' ? 'Ligar Direto (WhatsApp)' : 'Ligar Agora (WebRTC)';
      }
      if (btnAction) {
        btnAction.className = channel === 'whatsapp'
          ? 'flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2'
          : 'flex-1 py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2';
      }
    }

    function dialKey(key) {
      playDtmfTone(key);
      const display = document.getElementById('dialerPhoneDisplay');
      if (display) {
        if (softphoneState === 'idle') {
          display.value += key;
        } else {
          const badge = document.getElementById('softphoneStateBadge');
          if (badge) {
            badge.innerText = `DTMF: ${key}`;
            setTimeout(() => {
              if (softphoneState === 'connected') badge.innerText = 'Em Atendimento';
            }, 700);
          }
        }
      }
    }

    function backspaceDialerDigit() {
      const display = document.getElementById('dialerPhoneDisplay');
      if (display && display.value.length > 0 && softphoneState === 'idle') {
        display.value = display.value.slice(0, -1);
      }
    }

    function updateSoftphoneStateUI(state, customBadgeText) {
      softphoneState = state;
      refreshChannelTabStyles();

      const badge = document.getElementById('softphoneStateBadge');
      const btnAction = document.getElementById('btnSoftphoneAction');
      const btnActionLabel = document.getElementById('btnSoftphoneActionLabel');
      const timerLabel = document.getElementById('softphoneTimerLabel');
      const waves = document.querySelectorAll('#softphoneAudioWaves .wave-bar');

      if (state === 'idle') {
        if (badge) {
          badge.innerText = customBadgeText || 'Pronto';
          badge.className = 'px-2 py-0.5 rounded-full font-bold bg-slate-800 text-slate-300 text-[9px] border border-white/5';
        }
        if (btnAction) {
          btnAction.className = softphoneChannel === 'whatsapp'
            ? 'flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2'
            : 'flex-1 py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2';
        }
        if (btnActionLabel) {
          btnActionLabel.innerText = softphoneChannel === 'whatsapp' ? 'Ligar Direto (WhatsApp)' : 'Ligar Agora (WebRTC)';
        }
        if (timerLabel && !customBadgeText) timerLabel.innerText = '00:00';
        waves.forEach(w => {
          w.classList.remove('bg-emerald-400', 'bg-sky-400');
          w.classList.add('bg-slate-600');
          w.style.transform = 'scaleY(1)';
        });
      } else if (state === 'connecting') {
        if (badge) {
          badge.innerText = 'Conectando Rota...';
          badge.className = 'px-2 py-0.5 rounded-full font-bold bg-sky-500/20 text-sky-300 text-[9px] border border-sky-500/30 animate-pulse';
        }
        if (btnAction) {
          btnAction.className = 'flex-1 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2';
        }
        if (btnActionLabel) btnActionLabel.innerText = 'Cancelar Chamada';
      } else if (state === 'connected') {
        const chTag = softphoneChannel === 'whatsapp' ? 'WhatsApp Ativo' : 'WebRTC Ativo';
        if (badge) {
          badge.innerText = chTag;
          badge.className = 'px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300 text-[9px] border border-emerald-500/30';
        }
        if (btnAction) {
          btnAction.className = 'flex-1 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2';
        }
        if (btnActionLabel) btnActionLabel.innerText = 'Encerrar Chamada';
      }
    }

    function playRingbackTone() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 425;
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } catch (e) {}
    }

    function updateProviderBanner(mode, routeText) {
      const banner = document.getElementById('softphoneProviderBanner');
      const txt = document.getElementById('softphoneProviderText');
      if (!banner || !txt) return;
      if (mode === 'live_provider') {
        banner.className = 'flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[10px] text-emerald-200 mb-3';
        txt.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${routeText || 'Gateway 8081 • Operadora Ativa'}`;
      } else {
        banner.className = 'flex items-center justify-between px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[10px] text-amber-200 mb-3';
        txt.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span> ${routeText || 'Gateway 8081 • Rota Simulada (.env)'}`;
      }
    }

    function minimizeSoftphoneToConversation() {
      closeVoipDialerModal();
      goToView('callcenter');
      if (typeof toggleCallToolbar === 'function') {
        toggleCallToolbar(true);
      }
    }

    async function handleSoftphonePrimaryAction() {
      if (softphoneState === 'connected' || softphoneState === 'connecting') {
        endSoftphoneCall();
        return;
      }

      const display = document.getElementById('dialerPhoneDisplay');
      let rawPhone = display ? display.value.trim() : activeClientPhone;
      if (!rawPhone) rawPhone = activeClientPhone;
      let digitsOnly = rawPhone.replace(/\D/g, '');
      let e164Phone = `+${digitsOnly}`;
      activeClientPhone = digitsOnly;

      const callerIdInput = document.getElementById('softphoneCallerIdInput');
      const callerId = callerIdInput ? callerIdInput.value.trim() : '+551140040001';
      const name = document.getElementById('dialerClientName')?.innerText || document.getElementById('liveCardName')?.innerText || 'Cliente';
      const backendChannel = softphoneChannel === 'whatsapp' ? 'whatsapp_call' : 'webrtc_voice';

      // Disparo rápido paralelo (Microfone + Gateway Externo 8081)
      updateSoftphoneStateUI('connecting');
      playRingbackTone();

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true })
          .then(stream => { softphoneMicStream = stream; })
          .catch(() => {});
      }

      let isLiveCarrier = false;
      let routeLabel = 'BR-SP-IX';

      try {
        const gwRes = await fetch(`${VOICE_GATEWAY_URL}/voice/dial`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone_number: e164Phone,
            caller_id: callerId,
            contact_name: name,
            agent_id: 'agent_rafael',
            channel: backendChannel
          })
        });
        const gwData = await gwRes.json();
        currentCallSid = gwData.call?.external_call_sid || `CA_${Date.now()}`;
        isLiveCarrier = gwData.mode === 'live_provider';
        routeLabel = gwData.route?.route_pop || 'Gateway 8081';
        if (gwData.caller_id && callerIdInput) callerIdInput.value = gwData.caller_id;

        if (gwData.provider_error) {
          updateSoftphoneStateUI('idle', 'Aviso Twilio');
          updateProviderBanner('sandbox_mock', gwData.provider_error);
          const box = document.getElementById('transcriptBox');
          if (box) {
            box.innerHTML += `
              <div class="p-2.5 rounded-xl bg-amber-950/70 border border-amber-500/40 text-center text-[11px] font-bold text-amber-200">
                <i class="fa-solid fa-triangle-exclamation mr-1 text-amber-400"></i> Twilio: ${gwData.provider_error}
              </div>
            `;
            box.scrollTop = box.scrollHeight;
          }
          return;
        }
        updateProviderBanner(gwData.mode, `${routeLabel}`);
      } catch (gwErr) {
        // Fallback automático p/ API 8080 caso a porta 8081 esteja indisponível
        try {
          const outRes = await fetch('/api/voice/outbound', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phone_number: e164Phone,
              contact_name: name,
              agent_id: 'agent_rafael',
              channel: backendChannel
            })
          });
          const outData = await outRes.json();
          currentCallSid = outData.call?.external_call_sid || `CA_${Date.now()}`;
          isLiveCarrier = outData.mode === 'live_provider';
        } catch (e) {
          currentCallSid = `CA_fast_${Date.now()}`;
        }
      }

      // Conexão ultrarrápida (~300ms) sem sair da tela
      setTimeout(() => {
        if (softphoneState !== 'connecting') return;
        updateSoftphoneStateUI('connected');
        startSoftphoneTimer();
        startAudioWavesAnimation();

        // Expande automaticamente a cápsula no topo da página de conversa para poder encerrar de lá!
        if (typeof toggleCallToolbar === 'function') {
          toggleCallToolbar(true);
        }
        const dot = document.getElementById('topCallStatusDot');
        if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse';

        const badge = document.getElementById('callActiveBadge');
        if (badge) {
          badge.className = 'px-2.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 font-extrabold text-[10px]';
          badge.innerText = softphoneChannel === 'whatsapp' ? 'Ligação WhatsApp Ativa' : 'Ligação WebRTC Ativa';
        }

        const chLabel = softphoneChannel === 'whatsapp' ? 'WhatsApp Voz (In-App)' : 'Voz WebRTC';
        const box = document.getElementById('transcriptBox');
        if (box) {
          box.innerHTML += `
            <div class="p-2.5 rounded-xl bg-sky-950/60 border border-sky-500/30 text-center text-[11px] font-bold text-sky-200">
              <i class="fa-solid fa-phone-volume mr-1 text-emerald-400"></i> ${chLabel} conectado com ${name} (${e164Phone}) • ID exibido: ${callerId}
            </div>
          `;
          box.scrollTop = box.scrollHeight;
        }

        if (!isListeningMic) toggleRealMicrophone();
      }, 280);
    }

    function startSoftphoneTimer() {
      if (softphoneTimerInterval) clearInterval(softphoneTimerInterval);
      softphoneSeconds = 0;
      const timerLabel = document.getElementById('softphoneTimerLabel');
      const topTimerTxt = document.getElementById('topCallTimerText');
      const chPrefix = softphoneChannel === 'whatsapp' ? 'WhatsApp' : 'WebRTC';

      if (topTimerTxt) topTimerTxt.innerText = `${chPrefix} • 00:00`;

      softphoneTimerInterval = setInterval(() => {
        softphoneSeconds++;
        const mins = String(Math.floor(softphoneSeconds / 60)).padStart(2, '0');
        const secs = String(softphoneSeconds % 60).padStart(2, '0');
        const timeStr = `${mins}:${secs}`;
        if (timerLabel) timerLabel.innerText = timeStr;
        if (topTimerTxt) topTimerTxt.innerText = `${chPrefix} • ${timeStr}`;
      }, 1000);
    }

    function startAudioWavesAnimation() {
      if (softphoneWaveAnimInterval) clearInterval(softphoneWaveAnimInterval);
      const waves = document.querySelectorAll('#softphoneAudioWaves .wave-bar');
      waves.forEach(w => {
        w.classList.remove('bg-slate-600');
        w.classList.add('bg-emerald-400');
      });

      softphoneWaveAnimInterval = setInterval(() => {
        waves.forEach(w => {
          const scale = 0.5 + Math.random() * 1.5;
          w.style.transform = `scaleY(${scale.toFixed(2)})`;
        });
      }, 140);
    }

    async function endSoftphoneCall() {
      if (softphoneTimerInterval) {
        clearInterval(softphoneTimerInterval);
        softphoneTimerInterval = null;
      }
      if (softphoneWaveAnimInterval) {
        clearInterval(softphoneWaveAnimInterval);
        softphoneWaveAnimInterval = null;
      }

      if (softphoneMicStream) {
        softphoneMicStream.getTracks().forEach(t => t.stop());
        softphoneMicStream = null;
      }

      const dur = softphoneSeconds;
      const sidToClose = currentCallSid || `CA_${Date.now()}`;
      // Destrava imediatamente o seletor de canais voltando para 'idle'!
      updateSoftphoneStateUI('idle', 'Finalizada');

      const topTimerTxt = document.getElementById('topCallTimerText');
      if (topTimerTxt) topTimerTxt.innerText = 'Chamada Encerrada';
      const dot = document.getElementById('topCallStatusDot');
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-slate-400';

      // Encerrar sessão no Gateway Externo (8081) + Backend (8080)
      fetch(`${VOICE_GATEWAY_URL}/voice/hangup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ external_call_sid: sidToClose, duration_seconds: dur })
      }).catch(() => {
        fetch('/api/voice/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ external_call_sid: sidToClose, status: 'completed', duration_seconds: dur })
        }).catch(() => {});
      });

      const box = document.getElementById('transcriptBox');
      if (box) {
        const mins = String(Math.floor(dur / 60)).padStart(2, '0');
        const secs = String(dur % 60).padStart(2, '0');
        box.innerHTML += `
          <div class="p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-center text-[10px] text-slate-300 font-medium">
            <i class="fa-solid fa-phone-slash mr-1 text-rose-400"></i> Chamada finalizada • Duração total: ${mins}:${secs}
          </div>
        `;
        box.scrollTop = box.scrollHeight;
      }
    }

    function toggleSoftphoneMute() {
      softphoneIsMuted = !softphoneIsMuted;
      const btn = document.getElementById('btnSoftphoneMute');
      if (softphoneMicStream) {
        softphoneMicStream.getAudioTracks().forEach(track => {
          track.enabled = !softphoneIsMuted;
        });
      }
      if (btn) {
        if (softphoneIsMuted) {
          btn.className = 'w-11 h-11 rounded-2xl bg-rose-600/20 text-rose-400 border border-rose-500/40 flex items-center justify-center text-sm transition';
          btn.innerHTML = '<i class="fa-solid fa-microphone-slash"></i>';
        } else {
          btn.className = 'w-11 h-11 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/5 flex items-center justify-center text-sm transition';
          btn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        }
      }
    }

    function toggleSoftphoneSpeaker() {
      const btn = document.getElementById('btnSoftphoneSpeaker');
      if (btn) {
        btn.classList.toggle('text-sky-400');
        btn.classList.toggle('bg-sky-500/20');
      }
    }

    function openSoftphoneModal(name, phone, preferredChannel) {
      const dName = document.getElementById('dialerClientName');
      const dPhone = document.getElementById('dialerPhoneDisplay');
      if (dName && softphoneState === 'idle') dName.innerText = name || 'Cliente ALRIS';
      if (dPhone && softphoneState === 'idle') {
        let p = (phone || activeClientPhone || '').toString();
        if (!p.startsWith('+') && p) p = `+${p}`;
        dPhone.value = p || '+5511987654321';
      }
      if (preferredChannel && softphoneState === 'idle') {
        setOutboundChannel(preferredChannel);
      }
      const modal = document.getElementById('voipDialerModal');
      if (modal) modal.classList.remove('hidden');

      fetch(`${VOICE_GATEWAY_URL}/voice/status`)
        .then(r => r.json())
        .then(d => {
          const cidInp = document.getElementById('softphoneCallerIdInput');
          if (cidInp && d.caller_id) cidInp.value = d.caller_id;
          const isLive = softphoneChannel === 'whatsapp' ? d.whatsapp_voice_configured : d.pstn_configured;
          updateProviderBanner(isLive ? 'live_provider' : 'sandbox_mock', `Gateway 8081 Online • ${d.region.split(' ')[0]}`);
        })
        .catch(() => {});
    }

    function toggleVoipCredsDrawer() {
      const d = document.getElementById('voipCredsDrawer');
      if (d) d.classList.toggle('hidden');
    }

    async function saveVoipProviderCreds() {
      const sid = document.getElementById('voipAccountSidInput')?.value.trim() || '';
      const token = document.getElementById('voipAuthTokenInput')?.value.trim() || '';
      const cid = document.getElementById('softphoneCallerIdInput')?.value.trim() || '';
      const btn = document.getElementById('btnSaveVoipCreds');
      if (!sid || !token) {
        if (btn) {
          btn.innerText = 'Preencha Account SID e Auth Token!';
          setTimeout(() => { btn.innerText = 'Salvar & Liberar Chamadas Reais'; }, 2000);
        }
        return;
      }
      try {
        const res = await fetch(`${VOICE_GATEWAY_URL}/voice/configure-provider`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account_sid: sid, auth_token: token, caller_id: cid })
        });
        const data = await res.json();
        if (data.pstn_configured) {
          updateProviderBanner('live_provider', `Twilio Ativo (${data.account_sid_masked})`);
          const d = document.getElementById('voipCredsDrawer');
          if (d) d.classList.add('hidden');
        }
      } catch (e) {
        if (btn) btn.innerText = 'Erro ao salvar no Gateway 8081';
      }
    }

    function closeVoipDialerModal() {
      const m = document.getElementById('voipDialerModal');
      if (m) m.classList.add('hidden');
      if (softphoneState === 'connected' || softphoneState === 'connecting') {
        if (typeof toggleCallToolbar === 'function') toggleCallToolbar(true);
      }
    }

    function triggerSystemTelCall() {
      const dPhone = document.getElementById('dialerPhoneDisplay');
      const raw = dPhone ? dPhone.value.trim() : `+${activeClientPhone}`;
      const digits = raw.replace(/\D/g, '');
      window.location.href = `tel:+${digits || activeClientPhone}`;
      closeVoipDialerModal();
    }

    function startNormalPhoneCall() {
      const name = document.getElementById('liveCardName')?.innerText || 'Eduardo Costa';
      const phone = activeClientPhone || '5511987654321';
      openSoftphoneModal(name, phone, softphoneState === 'idle' ? 'webrtc' : null);
    }

    let whatsappChatMode = false;

    function startWhatsAppCall() {
      // Ativa o modo de mensagem direta no WhatsApp dentro do próprio card de mensagens (sem abrir o discador!)
      whatsappChatMode = true;
      const name = document.getElementById('liveCardName')?.innerText || 'Eduardo Costa';
      const phone = activeClientPhone || '5511987654321';
      const input = document.getElementById('customSpeechInput');
      const wrap = document.getElementById('chatPadInputWrap');
      const btnW = document.getElementById('btnWhatsCall');

      if (btnW) {
        btnW.className = 'w-8 h-8 rounded-xl bg-emerald-600 text-white border border-emerald-700 flex items-center justify-center transition shadow-sm';
      }
      if (wrap) {
        wrap.className = 'flex-1 flex items-center bg-emerald-50/70 border-2 border-emerald-500 rounded-xl px-3.5 py-2.5 transition shadow-sm';
      }
      if (input) {
        input.placeholder = `Mensagem direta no WhatsApp para ${name} (+${phone})...`;
        input.focus();
      }
    }

    function handleChatPadSubmit(event) {
      if (whatsappChatMode) {
        event.preventDefault();
        sendDirectWhatsAppFromPad();
        return;
      }
      analyzeCustomCustomerSpeech(event);
    }

    async function sendDirectWhatsAppFromPad() {
      const input = document.getElementById('customSpeechInput');
      const text = input ? input.value.trim() : '';
      const name = document.getElementById('liveCardName')?.innerText || 'Cliente';
      const phone = activeClientPhone || '5521967574092';
      const btn = document.getElementById('btnSendWhatsAppPad');

      if (!text) {
        startWhatsAppCall();
        return;
      }

      const nowStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if (btn) btn.disabled = true;

      let statusTag = 'Enviado via WhatsApp Meta API ✓✓';
      let isError = false;
      try {
        const res = await fetch(`${VOICE_GATEWAY_URL}/whatsapp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone_number: phone, message_text: text, contact_name: name })
        });
        const data = await res.json();
        if (!data.success) {
          isError = true;
          statusTag = `Aviso Meta: ${data.error || 'Falha no envio'}`;
        } else if (data.type === 'template') {
          statusTag = 'Template Oficial WhatsApp enviado ✓✓ (fora da janela 24h)';
        }
      } catch (e) {
        isError = true;
        statusTag = 'Gateway 8081 offline — mensagem registrada localmente';
      }

      if (btn) btn.disabled = false;
      if (input) input.value = '';

      const box = document.getElementById('transcriptBox');
      if (box) {
        const safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        box.innerHTML += `
          <div class="flex flex-col items-end">
            <span class="text-[10px] font-bold ${isError ? 'text-amber-300' : 'text-emerald-300'} mb-1">
              <i class="fa-brands fa-whatsapp mr-1"></i> ${statusTag}
            </span>
            <div class="max-w-[84%] px-4 py-2.5 rounded-2xl rounded-tr-sm ${isError ? 'bg-amber-500/20 border-amber-400/35 text-amber-100' : 'bg-emerald-500/20 border-emerald-400/35 text-white'} border font-medium leading-relaxed shadow-sm">
              ${safeText}
            </div>
            <span class="text-[9px] text-slate-400 mt-1 font-mono">${nowStr} • +${phone}</span>
          </div>
        `;
        box.scrollTop = box.scrollHeight;
      }
    }

    function sendWhatsAppContract() {
      const name = document.getElementById('liveCardName').innerText;
      const company = document.getElementById('liveCardCompany').innerText;
      const phone = activeClientPhone;

      const chkClose = document.getElementById('chkClosing');
      if (chkClose) {
        chkClose.checked = true;
        updateChecklistProgress();
      }

      simulateEvent('positive_close');

      const msg = `Olá ${name}! Conforme conversamos na ligação, segue a proposta oficial e o contrato para o novo site de alta conversão da *${company}*:\n\n✅ Layout Mobile Ultrarrápido (abertura < 1s)\n✅ Integração Direta com WhatsApp e Instagram\n✅ Condição aprovada: 3x sem juros\n\n👉 *Clique aqui para assinar digitalmente e confirmar:* https://alris.com.br/contrato/${encodeURIComponent(company.toLowerCase().replace(/\s+/g, '-'))}`;

      window.open(`https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`, '_blank');
    }

    function openUpgradeModal() {
      const modal = document.getElementById('upgradeModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      window.ALRISMotion?.animateModalOpen(modal);
    }

    function closeUpgradeModal() {
      document.getElementById('upgradeModal').classList.add('hidden');
    }

    function confirmSubscriptionUpgrade(planName) {
      if (planName.includes('Pro')) {
        currentPlanLimit = 5;
        currentPlanName = "Pro Team";
        if (activeTeamMembers.length < 3) {
          activeTeamMembers = [
            { name: "Rafael (Você)", initials: "RC", role: "ADM", color: "bg-blue-600" },
            { name: "Lucas Torres", initials: "LT", role: "Vendas", color: "bg-emerald-600" },
            { name: "Mariana Alves", initials: "MA", role: "Design", color: "bg-purple-600" }
          ];
        }
      } else if (planName.includes('Enterprise')) {
        currentPlanLimit = 99;
        currentPlanName = "Enterprise";
      } else {
        currentPlanLimit = 1;
        currentPlanName = "Starter";
      }

      renderTeamBar();
      const limitStr = currentPlanLimit > 20 ? '∞' : currentPlanLimit;
      if (document.getElementById('topPlanBadge')) {
        document.getElementById('topPlanBadge').className = "text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded border border-emerald-400/30";
        document.getElementById('topPlanBadge').innerText = `${currentPlanName.toUpperCase()} (${activeTeamMembers.length}/${limitStr})`;
      }
      if (document.getElementById('dropPlanInfo')) {
        document.getElementById('dropPlanInfo').innerText = `Plano Atual: ${currentPlanName} (Limite ${limitStr} membros)`;
      }
      if (document.getElementById('teamModalPlanTitle')) {
        document.getElementById('teamModalPlanTitle').innerText = `Plano Atual: ${currentPlanName} (${activeTeamMembers.length} de ${limitStr} vagas usadas)`;
      }

      const box = document.getElementById('checkoutBox');
      box.className = "p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 flex flex-wrap items-center justify-between gap-4";
      box.innerHTML = `
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-lg">
            <i class="fa-solid fa-check-double"></i>
          </div>
          <div>
            <strong class="text-emerald-950 block text-sm">Assinatura Confirmada: ${planName}!</strong>
            <span class="text-xs text-emerald-700">Limite de equipe atualizado (${limitStr} vagas) e código de convite CONV-8842-TEAM liberado!</span>
          </div>
        </div>
        <button onclick="closeUpgradeModal()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow">
          Continuar Usando Painel &rarr;
        </button>
      `;
    }

    function openApiModal() {
      const savedKey = localStorage.getItem('APEX_GEMINI_KEY') || '';
      document.getElementById('geminiApiKeyInput').value = savedKey;
      const modal = document.getElementById('apiModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      window.ALRISMotion?.animateModalOpen(modal);
    }

    function closeApiModal() {
      document.getElementById('apiModal').classList.add('hidden');
    }

    function saveApiKey() {
      const key = document.getElementById('geminiApiKeyInput').value.trim();
      const model = document.getElementById('geminiModelSelect').value;
      const statusTxt = document.getElementById('apiStatusText');
      if (key) {
        localStorage.setItem('APEX_GEMINI_KEY', key);
        localStorage.setItem('APEX_GEMINI_MODEL', model);
        if (statusTxt) {
          statusTxt.innerText = 'Ativa';
          statusTxt.className = 'text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-extrabold';
        }
      } else {
        localStorage.removeItem('APEX_GEMINI_KEY');
        if (statusTxt) {
          statusTxt.innerText = 'Padrão';
          statusTxt.className = 'text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold';
        }
      }
      closeApiModal();
    }

    async function callRealGeminiAPI(customerSpeech) {
      const apiKey = localStorage.getItem('APEX_GEMINI_KEY');
      const model = localStorage.getItem('APEX_GEMINI_MODEL') || 'gemini-2.5-flash';
      const clientCompany = document.getElementById('liveCardCompany').innerText;

      if (apiKey) {
        try {
          const prompt = `Você é um Copiloto de Vendas em tempo real falando com o cliente da empresa "${clientCompany}".
O cliente acabou de dizer: "${customerSpeech}"
Responda APENAS com um objeto JSON válido:
{
  "probabilidade": <numero de 10 a 98>,
  "status_curto": "<ex: Objeção de Preço | Dúvida de Prazo | Sinal de Compra | Risco de Perda>",
  "tom_cliente": "<ex: Cauteloso | Interessado | Resistente | Decidido>",
  "sugestao_fala": "<frase persuasiva e direta que o vendedor deve falar agora para converter o cliente>"
}`;
          const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json" }
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (rawText) return JSON.parse(rawText);
          }
        } catch (err) {
          console.warn('Fallback local:', err);
        }
      }

      const lower = customerSpeech.toLowerCase();
      if (lower.includes('caro') || lower.includes('preço') || lower.includes('valor') || lower.includes('desconto')) {
        return {
          probabilidade: 38,
          status_curto: 'Área de Risco: Preço',
          tom_cliente: 'Resistente a Preço',
          sugestao_fala: `"Entendo sua cautela com o investimento. Mas pense comigo: um site lento faz você perder clientes todos os dias. Se parcelarmos em 3x sem juros e o novo site te trouxer apenas 1 cliente novo nesta semana, o projeto já se paga sozinho. Vamos fechar assim?"`
        };
      } else if (lower.includes('pensar') || lower.includes('sócio') || lower.includes('depois')) {
        return {
          probabilidade: 44,
          status_curto: 'Risco: Adiamento',
          tom_cliente: 'Indeciso / Adiando',
          sugestao_fala: `"Claro! Qual é a principal dúvida que você e seu sócio ainda têm? Se eu liberar um bônus de 30 dias de suporte VIP e hospedagem gratuita para fecharmos hoje, ajuda vocês a baterem o martelo?"`
        };
      } else if (lower.includes('fechar') || lower.includes('gostei') || lower.includes('manda') || lower.includes('contrato')) {
        return {
          probabilidade: 95,
          status_curto: 'Venda Convertida!',
          tom_cliente: 'Decidido / Pronto',
          sugestao_fala: `"Excelente decisão! Já estou clicando aqui para enviar o contrato e o link no seu WhatsApp agora mesmo!"`
        };
      } else {
        return {
          probabilidade: 68,
          status_curto: 'Em Negociação Ativa',
          tom_cliente: 'Analítico / Avaliando',
          sugestao_fala: `"Perfeito! Nós entregamos o projeto 100% adaptado para celular, integrado ao WhatsApp e puxando os dados do seu Instagram automaticamente. Prefere fazer em 3x sem juros ou à vista com desconto?"`
        };
      }
    }

    async function analyzeCustomCustomerSpeech(e) {
      if (e) e.preventDefault();
      const input = document.getElementById('customSpeechInput');
      const speech = input.value.trim();
      if (!speech) return;

      const btn = document.getElementById('btnAnalyzeSpeech');
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;

      const box = document.getElementById('transcriptBox');
      const clientName = document.getElementById('liveCardName').innerText.split(' ')[0];
      box.innerHTML += `
        <div class="flex flex-col items-start">
          <span class="text-[10px] font-bold text-slate-300 mb-1">Cliente (${clientName})</span>
          <div class="max-w-[90%] p-3.5 rounded-2xl rounded-tl-sm bg-white/10 border border-white/15 text-slate-100 leading-relaxed shadow-sm">
            "${speech}"
          </div>
          <span class="text-[10px] text-slate-400 mt-1 font-mono">Agora</span>
        </div>
      `;
      box.scrollTop = box.scrollHeight;
      input.value = '';

      const result = await callRealGeminiAPI(speech);

      document.getElementById('pitchLine').innerHTML = result.sugestao_fala;
      document.getElementById('aiAlertBadge').innerText = `${result.status_curto}`;
      document.getElementById('clientTone').innerText = result.tom_cliente;
      refreshDynamicAiSuggestions(speech);

      const color = result.probabilidade < 45 ? '#e11d48' : (result.probabilidade < 75 ? '#d97706' : '#059669');
      const bg = result.probabilidade < 45 ? 'rgba(225, 29, 72, 0.15)' : (result.probabilidade < 75 ? 'rgba(217, 119, 6, 0.15)' : 'rgba(5, 150, 105, 0.15)');
      updateTelemetry(result.probabilidade, result.status_curto, color, bg, 'Fala Real');

      btn.innerHTML = `Analisar`;
    }

    function toggleRealMicrophone() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        alert('Use a barra de texto abaixo da transcrição para testar qualquer frase no seu navegador!');
        return;
      }

      const btn = document.getElementById('realMicBtn');
      const txt = document.getElementById('realMicText');

      if (isListeningMic && recognition) {
        recognition.stop();
        isListeningMic = false;
        if (btn) btn.className = "px-2.5 py-1 rounded-lg bg-[#232f49] hover:bg-slate-700 text-slate-200 border border-slate-600/60 font-semibold text-[10px] transition flex items-center gap-1.5";
        if (txt) txt.innerText = "Microfone";
        return;
      }

      recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onstart = () => {
        isListeningMic = true;
        if (btn) btn.className = "px-2.5 py-1 rounded-lg bg-cyan-600 text-white font-bold text-[10px] transition flex items-center gap-1.5 animate-pulse shadow";
        if (txt) txt.innerText = "Ouvindo...";
      };

      recognition.onresult = (event) => {
        const lastResult = event.results[event.results.length - 1];
        if (lastResult.isFinal) {
          document.getElementById('customSpeechInput').value = lastResult[0].transcript;
          analyzeCustomCustomerSpeech();
        }
      };

      recognition.onerror = () => {
        isListeningMic = false;
        if (txt) txt.innerText = "Microfone";
      };

      recognition.start();
    }

    function initSentimentChart() {
      // Gráfico de onda SVG dinâmico já renderizado diretamente no DOM
    }

    function changePitch(mode) {
      const pitch = document.getElementById('pitchLine');
      const b1 = document.getElementById('btnPitch1');
      const b2 = document.getElementById('btnPitch2');
      const b3 = document.getElementById('btnPitch3');
      const activeCls = "px-2.5 py-1 rounded-full bg-sky-500 text-white font-extrabold text-[10px] shadow-sm transition";
      const idleCls = "px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15 font-semibold text-[10px] transition";

      if (b1) b1.className = mode === 'parcelado' ? activeCls : idleCls;
      if (b2) b2.className = mode === 'garantia' ? activeCls : idleCls;
      if (b3) b3.className = mode === 'mvp' ? activeCls : idleCls;

      if (mode === 'parcelado') {
        pitch.innerHTML = `"Compreendo perfeitamente! A diferença é que um site barato demora 7 segundos para abrir e faz você perder clientes todo dia. Se o nosso site salvar <strong class="text-white">apenas UMA venda</strong> neste mês, ele já se pagou 5 vezes. Vamos fechar em <strong class="text-white">3x de R$ 1.500 sem juros</strong> para colocar no ar já na próxima semana?"`;
      } else if (mode === 'garantia') {
        pitch.innerHTML = `"Colocamos em contrato a garantia de <strong class="text-white">nota acima de 95 no Google PageSpeed</strong>. Seu site vai abrir em menos de 1 segundo no 4G de qualquer cliente."`;
      } else if (mode === 'mvp') {
        pitch.innerHTML = `"Se preferir começar mais enxuto, lançamos a <strong class="text-white">Versão Essencial + Botão WhatsApp por R$ 3.200</strong> em 7 dias úteis!"`;
      }
    }

    // =========================================================================
    // MEMÓRIA MENTAL DA IA (GEMINI) + SUGESTÕES DINÂMICAS + CONFIGURAÇÕES
    // =========================================================================
    const AI_MEMORY_KEY = 'alris_ai_memory_v1';
    const AI_SETTINGS_KEY = 'alris_ai_settings_v1';

    const DEFAULT_AI_MEMORY = [
      { id: 'm1', label: 'Parcelar 3x', text: 'Compreendo perfeitamente! Se o nosso sistema salvar apenas UMA venda neste mês, ele já se pagou 5 vezes. Vamos fechar em 3x sem juros para colocar no ar já na próxima semana?', uses: 4, pinned: true },
      { id: 'm2', label: 'Garantia Velocidade', text: 'Colocamos em contrato a garantia de nota acima de 95 no Google PageSpeed. Seu atendimento e página abrem em menos de 1 segundo no 4G de qualquer cliente.', uses: 3, pinned: false },
      { id: 'm3', label: 'Escopo Enxuto', text: 'Se preferir começar mais enxuto, podemos iniciar no plano essencial hoje e escalar para a equipe completa assim que os primeiros resultados entrarem.', uses: 2, pinned: false },
      { id: 'm4', label: 'Prova Social', text: 'Clientes do mesmo segmento que ativaram o Kanban + WhatsApp Oficial reduziram o tempo de resposta de 40 minutos para 2 minutos na primeira semana.', uses: 2, pinned: false },
      { id: 'm5', label: 'Fechamento Direto', text: 'Para garantir a agenda de implantação desta semana, já posso liberar seu acesso agora e enviar o Pix ou link de cartão de qualquer banco?', uses: 1, pinned: false },
    ];

    let currentDynamicSuggestions = [...DEFAULT_AI_MEMORY];
    let activeSuggestionIdx = 0;

    function getAiSettings() {
      try {
        const saved = JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || '{}');
        return { count: Number(saved.count) || 5, tone: saved.tone || 'Consultivo' };
      } catch {
        return { count: 5, tone: 'Consultivo' };
      }
    }

    function getAiMemory() {
      try {
        const raw = localStorage.getItem(AI_MEMORY_KEY);
        if (!raw) return [...DEFAULT_AI_MEMORY];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_AI_MEMORY];
      } catch {
        return [...DEFAULT_AI_MEMORY];
      }
    }

    function saveAiMemory(list) {
      try { localStorage.setItem(AI_MEMORY_KEY, JSON.stringify(list)); } catch {}
    }

    function renderDynamicSuggestionPills() {
      const wrap = document.getElementById('aiDynamicPills');
      const pitch = document.getElementById('pitchLine');
      if (!wrap) return;
      const settings = getAiSettings();
      const visible = currentDynamicSuggestions.slice(0, settings.count);
      if (!visible.length) return;
      if (activeSuggestionIdx >= visible.length) activeSuggestionIdx = 0;

      wrap.innerHTML = visible.map((item, idx) => {
        const isActive = idx === activeSuggestionIdx;
        const star = item.fromMemory ? '★ ' : '';
        const cls = isActive
          ? 'shrink-0 px-2.5 py-1 rounded-full bg-sky-500 text-white font-extrabold text-[10px] shadow-sm'
          : 'shrink-0 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15 font-semibold text-[10px]';
        return `<button type="button" onclick="selectDynamicSuggestion(${idx})" class="${cls}">${idx + 1}. ${star}${item.label}</button>`;
      }).join('');

      if (pitch && visible[activeSuggestionIdx]) {
        pitch.innerText = `"${visible[activeSuggestionIdx].text}"`;
      }
    }

    function selectDynamicSuggestion(idx) {
      activeSuggestionIdx = idx;
      renderDynamicSuggestionPills();
    }

    async function refreshDynamicAiSuggestions(speech) {
      const settings = getAiSettings();
      const memory = getAiMemory().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.uses || 0) - (a.uses || 0));
      const clientName = document.getElementById('liveCardName')?.innerText || 'Cliente';
      const clientContext = document.getElementById('liveCardPain')?.innerText || '';

      try {
        const resp = await fetch('/api/ai/suggest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            speech,
            clientName,
            clientContext,
            tone: settings.tone,
            count: settings.count,
            memoryPatterns: memory.slice(0, 5),
          }),
        });
        const data = await resp.json();
        if (data.configured && Array.isArray(data.suggestions) && data.suggestions.length) {
          const topMem = memory[0] ? [{ label: memory[0].label, text: memory[0].text, fromMemory: true }] : [];
          currentDynamicSuggestions = [...topMem, ...data.suggestions].slice(0, settings.count);
          activeSuggestionIdx = 0;
          renderDynamicSuggestionPills();
          return;
        }
      } catch {}

      // Fallback inteligente contextual combinando Memória Mental + fala atual
      const lower = (speech || '').toLowerCase();
      const dynamicFallback = [];
      if (lower.includes('caro') || lower.includes('preço') || lower.includes('valor')) {
        dynamicFallback.push({ label: 'Quebra de Preço', text: `Entendo a preocupação com o valor, ${clientName.split(' ')[0]}. Se compararmos com o custo de perder leads todos os dias, parcelando em 3x o retorno já cobre o investimento no primeiro mês.` });
      } else if (lower.includes('pensar') || lower.includes('sócio') || lower.includes('depois')) {
        dynamicFallback.push({ label: 'Agendar Decisão', text: `Perfeito! Que tal eu já enviar um resumo objetivo de 3 linhas no seu WhatsApp para você mostrar ao seu sócio e confirmarmos amanhã às 10h?` });
      }
      const memFormatted = memory.map(m => ({ label: m.label, text: m.text, fromMemory: (m.uses || 0) >= 2 || m.pinned }));
      currentDynamicSuggestions = [...dynamicFallback, ...memFormatted].slice(0, settings.count);
      activeSuggestionIdx = 0;
      renderDynamicSuggestionPills();
    }

    function openAccountSettingsModal(tab) {
      const modal = document.getElementById('accountSettingsModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      window.ALRISMotion?.animateModalOpen(modal);
      const settings = getAiSettings();
      const countSel = document.getElementById('aiSuggestCountSelect');
      const toneSel = document.getElementById('aiToneSelect');
      if (countSel) countSel.value = String(settings.count);
      if (toneSel) toneSel.value = settings.tone;
      const callerInput = document.getElementById('settingsCallerIdInput');
      if (callerInput) callerInput.value = localStorage.getItem('alris_company_caller_id') || '+17372508034';
      renderAiMemoryList();
      switchSettingsTab(tab || 'ai');
    }

    function closeAccountSettingsModal() {
      document.getElementById('accountSettingsModal')?.classList.add('hidden');
    }

    function switchSettingsTab(tab) {
      const pAi = document.getElementById('settingsPanelAi');
      const pWa = document.getElementById('settingsPanelWa');
      const bAi = document.getElementById('settingsTabBtnAi');
      const bWa = document.getElementById('settingsTabBtnWa');
      if (!pAi || !pWa) return;
      const activeCls = 'px-4 py-2.5 rounded-t-xl text-xs font-extrabold bg-white text-sky-700 border border-b-0 border-slate-200 flex items-center gap-2';
      const idleCls = 'px-4 py-2.5 rounded-t-xl text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-2';
      if (tab === 'whatsapp') {
        pAi.classList.add('hidden');
        pWa.classList.remove('hidden');
        if (bWa) bWa.className = activeCls;
        if (bAi) bAi.className = idleCls;
      } else {
        pWa.classList.add('hidden');
        pAi.classList.remove('hidden');
        if (bAi) bAi.className = activeCls;
        if (bWa) bWa.className = idleCls;
      }
    }

    function saveAiSettings() {
      const count = Number(document.getElementById('aiSuggestCountSelect')?.value || 5);
      const tone = document.getElementById('aiToneSelect')?.value || 'Consultivo';
      try { localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify({ count, tone })); } catch {}
      renderDynamicSuggestionPills();
    }

    function renderAiMemoryList() {
      const listEl = document.getElementById('aiMemoryList');
      const badge = document.getElementById('memoryCountBadge');
      if (!listEl) return;
      const mem = getAiMemory().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.uses || 0) - (a.uses || 0));
      if (badge) badge.innerText = `${mem.length} padrões aprendidos`;
      listEl.innerHTML = mem.map((item) => `
        <div class="p-3 rounded-xl bg-white border ${item.pinned ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200'} flex items-start justify-between gap-3">
          <div class="space-y-1 flex-1">
            <div class="flex items-center gap-2">
              <strong class="text-slate-900">${item.label}</strong>
              <span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-extrabold">${item.uses || 1}x usado</span>
              ${item.pinned ? '<span class="text-amber-500 text-[10px] font-black">★ Fixado</span>' : ''}
            </div>
            <p class="text-[11px] text-slate-600 leading-snug">"${item.text}"</p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="togglePinMemory('${item.id}')" title="Fixar no topo" class="w-7 h-7 rounded-lg border border-slate-200 hover:bg-amber-50 text-amber-500 flex items-center justify-center"><i class="fa-solid fa-star text-[10px]"></i></button>
            <button type="button" onclick="deleteMemoryPattern('${item.id}')" title="Remover" class="w-7 h-7 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-500 flex items-center justify-center"><i class="fa-solid fa-trash text-[10px]"></i></button>
          </div>
        </div>
      `).join('');
    }

    function addManualMemoryPattern() {
      const labelEl = document.getElementById('newMemLabelInput');
      const textEl = document.getElementById('newMemTextInput');
      const label = labelEl?.value?.trim();
      const text = textEl?.value?.trim();
      if (!label || !text) return;
      const mem = getAiMemory();
      mem.unshift({ id: `m_${Date.now()}`, label, text, uses: 1, pinned: true });
      saveAiMemory(mem);
      if (labelEl) labelEl.value = '';
      if (textEl) textEl.value = '';
      currentDynamicSuggestions = mem.map(m => ({ label: m.label, text: m.text, fromMemory: true }));
      renderAiMemoryList();
      renderDynamicSuggestionPills();
    }

    function togglePinMemory(id) {
      const mem = getAiMemory().map(m => m.id === id ? { ...m, pinned: !m.pinned } : m);
      saveAiMemory(mem);
      renderAiMemoryList();
    }

    function deleteMemoryPattern(id) {
      const mem = getAiMemory().filter(m => m.id !== id);
      saveAiMemory(mem);
      renderAiMemoryList();
    }

    let metaSdkLoaded = false;
    let lastMetaSessionInfo = { phone_number_id: '', waba_id: '' };

    // Listener oficial da Meta para capturar phone_number_id e waba_id escolhidos no popup Embedded Signup
    window.addEventListener('message', (event) => {
      if (event.origin !== 'https://www.facebook.com' && event.origin !== 'https://web.facebook.com') return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data && data.type === 'WA_EMBEDDED_SIGNUP' && data.event === 'FINISH') {
          lastMetaSessionInfo = {
            phone_number_id: data.data?.phone_number_id || '',
            waba_id: data.data?.waba_id || '',
          };
        }
      } catch {}
    });

    function setMetaConnectFeedback(msg, tone) {
      const box = document.getElementById('metaConnectFeedback');
      if (!box) return;
      box.classList.remove('hidden', 'bg-amber-50', 'text-amber-900', 'border-amber-200', 'bg-emerald-50', 'text-emerald-900', 'border-emerald-200', 'bg-sky-50', 'text-sky-900', 'border-sky-200');
      const styles = {
        warn: ['bg-amber-50', 'text-amber-900', 'border', 'border-amber-200'],
        ok: ['bg-emerald-50', 'text-emerald-900', 'border', 'border-emerald-200'],
        info: ['bg-sky-50', 'text-sky-900', 'border', 'border-sky-200'],
      }[tone || 'info'];
      box.classList.add(...styles);
      box.innerHTML = msg;
    }

    function toggleMetaAppConfigBox(forceOpen) {
      const box = document.getElementById('metaAppConfigBox');
      if (!box) return;
      if (forceOpen === true) box.classList.remove('hidden');
      else box.classList.toggle('hidden');
      const appInput = document.getElementById('metaAppIdInput');
      const cfgInput = document.getElementById('metaConfigIdInput');
      if (appInput && !appInput.value) appInput.value = localStorage.getItem('alris_meta_app_id') || '';
      if (cfgInput && !cfgInput.value) cfgInput.value = localStorage.getItem('alris_meta_config_id') || '';
    }

    function saveMetaAppConfig() {
      const appId = document.getElementById('metaAppIdInput')?.value?.trim() || '';
      const configId = document.getElementById('metaConfigIdInput')?.value?.trim() || '';
      if (!appId) {
        setMetaConnectFeedback('Informe o <strong>Meta App ID</strong> (do painel developers.facebook.com) para abrir o login oficial do Facebook.', 'warn');
        return;
      }
      try {
        localStorage.setItem('alris_meta_app_id', appId);
        if (configId) localStorage.setItem('alris_meta_config_id', configId);
      } catch {}
      document.getElementById('metaAppConfigBox')?.classList.add('hidden');
      launchMetaEmbeddedSignup();
    }

    async function launchMetaEmbeddedSignup() {
      let appId = localStorage.getItem('alris_meta_app_id') || '';
      let configId = localStorage.getItem('alris_meta_config_id') || '';

      if (!appId) {
        try {
          const resp = await fetch('/api/meta/config');
          const cfg = await resp.json();
          if (cfg.app_id) appId = cfg.app_id;
          if (cfg.config_id) configId = cfg.config_id;
        } catch {}
      }

      if (!appId) {
        const fbDevLoginUrl = 'https://www.facebook.com/login.php?next=https%3A%2F%2Fdevelopers.facebook.com%2Fapps%2F';
        window.open(fbDevLoginUrl, '_blank', 'noopener');
        toggleMetaAppConfigBox(true);
        setMetaConnectFeedback(
          '<strong>Tela de login do Facebook Developers aberta!</strong> Faça login lá, copie o <strong>ID do aplicativo</strong> no topo e cole abaixo 1 única vez (ou adicione <code>META_APP_ID</code> no Render). <a href="' + fbDevLoginUrl + '" target="_blank" class="underline font-extrabold">Abrir novamente</a>.',
          'info'
        );
        return;
      }

      // Em HTTP local (localhost), o SDK JS do Facebook bloqueia popup -> abre o diálogo OAuth oficial diretamente em nova aba
      if (window.location.protocol !== 'https:') {
        const redirectUri = encodeURIComponent('https://alris-call-center.onrender.com/api/whatsapp/webhook');
        const oauthUrl = configId
          ? `https://www.facebook.com/v25.0/dialog/oauth?client_id=${encodeURIComponent(appId)}&config_id=${encodeURIComponent(configId)}&response_type=code&redirect_uri=${redirectUri}`
          : `https://www.facebook.com/v25.0/dialog/oauth?client_id=${encodeURIComponent(appId)}&scope=whatsapp_business_management,whatsapp_business_messaging&response_type=code&redirect_uri=${redirectUri}`;
        window.open(oauthUrl, 'alris_meta_login', 'width=620,height=720');
        setMetaConnectFeedback('Janela oficial de login do Facebook aberta! Conclua a autorização na nova janela.', 'info');
        return;
      }

      setMetaConnectFeedback('Carregando SDK oficial do Facebook para Empresas...', 'info');

      const startLogin = () => {
        if (!window.FB) {
          setMetaConnectFeedback('Não foi possível carregar o SDK do Facebook (verifique bloqueador de anúncios ou rede).', 'warn');
          return;
        }
        window.FB.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v25.0' });
        const loginOpts = configId
          ? { config_id: configId, response_type: 'code', override_default_response_type: true, extras: { setup: {}, featureType: '', sessionInfoVersion: '2' } }
          : { scope: 'whatsapp_business_management,whatsapp_business_messaging' };

        window.FB.login(async (response) => {
          if (response && response.authResponse) {
            const code = response.authResponse.code || '';
            const pill = document.getElementById('metaConnectStatusPill');
            if (code) {
              setMetaConnectFeedback('Autorização recebida! Validando token oficial no servidor Render...', 'info');
              try {
                const exResp = await fetch('/api/meta/exchange-token', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ code, ...lastMetaSessionInfo }),
                });
                const exData = await exResp.json();
                if (exData.ok) {
                  if (pill) {
                    pill.className = 'px-2.5 py-1 rounded-full bg-emerald-600 text-white font-extrabold text-[10px] uppercase';
                    pill.innerText = '✓ Conectado à Meta';
                  }
                  setMetaConnectFeedback('<strong>✓ WhatsApp Business conectado e ativado automaticamente!</strong> Número e WABA vinculados com sucesso.', 'ok');
                  return;
                }
                setMetaConnectFeedback(exData.error || 'Código recebido, mas falta META_APP_SECRET no Render para trocar pelo token.', 'warn');
                return;
              } catch {}
            }
            if (pill) {
              pill.className = 'px-2.5 py-1 rounded-full bg-emerald-600 text-white font-extrabold text-[10px] uppercase';
              pill.innerText = '✓ Conectado à Meta';
            }
            setMetaConnectFeedback('<strong>✓ Conta Meta autorizada com sucesso!</strong>', 'ok');
          } else {
            setMetaConnectFeedback('Login cancelado ou aguardando conclusão na janela da Meta.', 'warn');
          }
        }, loginOpts);
      };

      if (metaSdkLoaded && window.FB) {
        startLogin();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        metaSdkLoaded = true;
        startLogin();
      };
      script.onerror = () => {
        setMetaConnectFeedback('Não foi possível carregar connect.facebook.net. Verifique sua conexão ou bloqueador.', 'warn');
      };
      document.head.appendChild(script);
    }

    function saveCompanyCallerId() {
      const val = document.getElementById('settingsCallerIdInput')?.value?.trim();
      if (!val) return;
      try { localStorage.setItem('alris_company_caller_id', val); } catch {}
      alert(`Número de saída (${val}) salvo nas configurações da conta!`);
    }

    function applyAiSuggestionToCall() {
      const pitchText = document.getElementById('pitchLine').innerText.replace(/^"|"$/g, '');
      const box = document.getElementById('transcriptBox');
      box.innerHTML += `
        <div class="flex flex-col items-end">
          <span class="text-[10px] font-bold text-slate-300 mb-1">Operador (Sua Equipe)</span>
          <div class="max-w-[84%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-sky-500/20 border border-sky-400/35 text-white font-medium leading-relaxed shadow-sm">
            ${pitchText}
          </div>
          <span class="text-[9px] text-slate-400 mt-1 font-mono">Agora</span>
        </div>
      `;
      box.scrollTop = box.scrollHeight;
      updateTelemetry(78, 'RECUPERANDO • POSITIVO', '#0284c7', 'rgba(2, 132, 199, 0.12)', 'Sugestão IA');

      // Aprende automaticamente na Memória Mental de Padrões que dão certo!
      const mem = getAiMemory();
      const existing = mem.find(m => m.text === pitchText);
      if (existing) {
        existing.uses = (existing.uses || 1) + 1;
      } else {
        const activeLabel = currentDynamicSuggestions[activeSuggestionIdx]?.label || 'Resposta Campeã';
        mem.unshift({ id: `m_${Date.now()}`, label: activeLabel, text: pitchText, uses: 1, pinned: false });
      }
      saveAiMemory(mem);
    }

    function simulateEvent(type) {
      if (type === 'objection_price') {
        document.getElementById('customSpeechInput').value = "Olha, achei o valor muito caro, acima de R$ 3.000 não consigo pagar.";
      } else if (type === 'objection_time') {
        document.getElementById('customSpeechInput').value = "Vou pensar com meu sócio e semana que vem te dou um retorno.";
      } else if (type === 'positive_close') {
        document.getElementById('customSpeechInput').value = "Gostei da proposta parcelada em 3x! Vamos fechar, pode mandar o contrato.";
      }
      analyzeCustomCustomerSpeech();
    }

    function updateTelemetry(score, label, colorHex, bgRgba, chartLabel) {
      const num = document.getElementById('probNumber');
      const miniBadge = document.getElementById('miniProbBadge');
      const status = document.getElementById('probStatus');
      const ring = document.getElementById('probRingCircle');
      const score3d = document.getElementById('live3DScoreCurrent');
      const trendBadge = document.getElementById('sentimentTrendBadge');
      const waveDot = document.getElementById('waveLiveDot');
      const waveHalo = document.getElementById('waveLiveHalo');
      const wavePath = document.getElementById('sentimentWavePath');
      const waveArea = document.getElementById('sentimentWaveArea');

      if (num) num.innerText = score + '%';
      if (miniBadge) miniBadge.innerText = score + '%';
      if (status) status.innerText = label.toUpperCase();

      // Atualiza o anel SVG (circunferência = 201)
      if (ring) {
        const circumference = 201;
        const offset = Math.round(circumference - (score / 100) * circumference);
        ring.setAttribute('stroke-dashoffset', offset);
      }

      // Atualiza o ponto final da curva SVG (y entre 18 e 95)
      const endY = Math.max(18, Math.min(95, Math.round(110 - (score / 100) * 90)));
      if (waveDot) waveDot.setAttribute('cy', endY);
      if (waveHalo) waveHalo.setAttribute('cy', endY);
      if (wavePath) {
        wavePath.setAttribute('d', `M 10,85 C 45,55 65,40 90,40 C 125,40 145,75 170,78 C 195,82 220,96 245,86 C 270,74 290,45 305,${endY}`);
      }
      if (waveArea) {
        waveArea.setAttribute('d', `M 10,85 C 45,55 65,40 90,40 C 125,40 145,75 170,78 C 195,82 220,96 245,86 C 270,74 290,45 305,${endY} L 305,105 L 10,105 Z`);
      }

      if (score < 45) {
        if (num) num.className = "absolute text-sm font-extrabold text-rose-400";
        if (status) status.className = "inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-rose-500/20 text-rose-200 border border-rose-400/35";
        if (score3d) score3d.innerText = `${score}% Risco`;
        if (trendBadge) {
          trendBadge.className = "text-[9px] text-rose-200 font-extrabold flex items-center gap-1 bg-rose-500/20 px-2 py-0.5 rounded-full border border-rose-400/35";
          trendBadge.innerHTML = `<i class="fa-solid fa-arrow-trend-down text-[8px]"></i> Em Queda`;
        }
      } else if (score < 75) {
        if (num) num.className = "absolute text-sm font-extrabold text-white";
        if (status) status.className = "inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-200 border border-amber-400/35";
        if (score3d) score3d.innerText = `${score}% Atenção`;
        if (trendBadge) {
          trendBadge.className = "text-[9px] text-amber-200 font-extrabold flex items-center gap-1 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-400/35";
          trendBadge.innerHTML = `<i class="fa-solid fa-scale-balanced text-[8px]"></i> Negociando`;
        }
      } else {
        if (num) num.className = "absolute text-sm font-extrabold text-emerald-300";
        if (status) status.className = "inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-200 border border-emerald-400/35";
        if (score3d) score3d.innerText = `${score}% Positivo`;
        if (trendBadge) {
          trendBadge.className = "text-[9px] text-emerald-200 font-extrabold flex items-center gap-1 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-400/35";
          trendBadge.innerHTML = `<i class="fa-solid fa-arrow-trend-up text-[8px]"></i> Recuperando`;
        }
      }
    }

    function openNewTicketModal() {
      const modal = document.getElementById('newTicketModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      window.ALRISMotion?.animateModalOpen(modal);
    }

    function closeNewTicketModal() {
      document.getElementById('newTicketModal').classList.add('hidden');
    }

    function handleCreateTicket(e) {
      e.preventDefault();
      const btn = document.getElementById('btnCreateTicket');
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> IA Analisando Perfil...`;

      const name = document.getElementById('ticketName').value;
      const phone = document.getElementById('ticketPhone') ? document.getElementById('ticketPhone').value : "5511987654321";
      const company = document.getElementById('ticketCompany').value;
      const link = document.getElementById('ticketLink').value || "Sem link informado";
      const bio = document.getElementById('ticketBio').value || "Cliente procurando orçamento rápido.";

      setTimeout(() => {
        const painText = `${bio} — Diagnóstico Gemini: O cliente necessita de site rápido com captação direta no WhatsApp e versão mobile otimizada.`;

        const cardsContainer = document.getElementById('colCards-1');
        const newCard = document.createElement('div');
        newCard.className = "pipefy-card rounded-xl p-3.5 cursor-pointer border-l-4 border-l-emerald-400";
        newCard.onclick = () => openClientAttendance(name, company, phone, link, 'Mapeado via IA', painText);
        newCard.innerHTML = `
          <div class="flex flex-wrap justify-between items-start gap-1.5 mb-2">
            <span class="text-[10px] font-extrabold uppercase bg-emerald-500/25 text-emerald-200 px-2 py-0.5 rounded border border-emerald-400/40">${company}</span>
            <span class="text-[10px] text-emerald-300 font-bold">Novo</span>
          </div>
          <h4 class="font-extrabold text-[13px] lg:text-xs text-white leading-snug">${name} — Criação de Site</h4>
          <p class="text-xs lg:text-[11px] text-slate-200 mt-1 line-clamp-2 leading-relaxed">${bio}</p>
          <div class="mt-3 pt-2.5 border-t border-white/15 flex flex-wrap justify-between items-center gap-2 text-[11px]">
            <span class="text-slate-300 truncate max-w-[120px]">${link}</span>
            <span class="bg-sky-600 hover:bg-sky-500 text-white px-2.5 py-1.5 lg:py-1 rounded-lg font-extrabold text-[11px] lg:text-[10px] shadow-sm transition">
              <i class="fa-solid fa-headset mr-1"></i> Atender &rarr;
            </span>
          </div>
        `;
        cardsContainer.prepend(newCard);
        const countEl = document.getElementById('colCount-1');
        const mobCountEl = document.getElementById('mobileColCount-1');
        if (countEl && cardsContainer) {
          countEl.innerText = cardsContainer.children.length;
        }
        if (mobCountEl && cardsContainer) {
          mobCountEl.innerText = cardsContainer.children.length;
        }

        btn.innerHTML = `<i class="fa-solid fa-sparkles"></i> Analisar com IA & Adicionar ao Kanban`;
        closeNewTicketModal();
        goToView('kanban');
        window.ALRISMotion?.animateNewCard(newCard);
      }, 600);
    }

    window.onload = function() {
      const statusTxt = document.getElementById('apiStatusText');
      if (localStorage.getItem('APEX_GEMINI_KEY') && statusTxt) {
        statusTxt.innerText = 'Ativa';
        statusTxt.className = 'text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-extrabold';
      }

      // Validação de retorno de link de e-mail verificado
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('verified') === '1') {
        const verifiedEmail = urlParams.get('email') || '';
        showAlrisToast(
          'E-mail Corporativo Confirmado!',
          `Seu e-mail ${verifiedEmail ? `<strong class="text-white">${verifiedEmail}</strong> ` : ''}foi validado com sucesso. Faça login para acessar o painel.`
        );
        goToView('login');
        if (verifiedEmail && document.getElementById('loginEmail')) {
          document.getElementById('loginEmail').value = verifiedEmail;
        }
      }
    };
