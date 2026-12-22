/*
 * Contexto global de ciclo do Portal de Emendas.
 *
 * Ciclo canônico: "2025-2026" (indicação/execução) e "2026-2027".
 * Sem parâmetro na URL, o portal abre 2025-2026 para preservar links antigos.
 * Registros legados sem campo de ciclo pertencem a 2025-2026, salvo quando
 * campos inequívocos (ciclo, exercicio de execução ou número /2026 de
 * proposição) apontam para 2026-2027.
 */
(function () {
    'use strict';

    var CICLOS = [
        { id: '2025-2026', rotulo: '25/26', indicacao: 2025, execucao: 2026 },
        { id: '2026-2027', rotulo: '26/27', indicacao: 2026, execucao: 2027 }
    ];
    var PADRAO = CICLOS[0].id;
    var EMAILS_TROCA_CICLO = ['diegoconte@horizontina.rs.gov.br', 'raquelcallegaro@horizontina.rs.gov.br'];
    // A página pública (index.html e raiz) nunca recebe seletor, mesmo com
    // sessão persistida de Diego/Raquel. Troca só em página interna permitida.
    var PAGINAS_CONTROLE_SELETOR = [
        'admin.html', 'dashboard.html', 'relatorio.html',
        'legislativosimplificado.html', 'cadastros.html'
    ];
    var PAGINAS_INTERNAS_SELETOR = window.PRISMA_MODULOS_ISOLADOS === false
        ? PAGINAS_CONTROLE_SELETOR.concat(window.PRISMA_PAGINAS_ISOLADAS || [])
        : PAGINAS_CONTROLE_SELETOR;
    var FIREBASE_CONFIG = {
    apiKey: "AIzaSyAdHnH9Q6c6GqE8mlhBxcNdcEB6n3G7QvU",
    authDomain: "emendas-b63d1.firebaseapp.com",
    projectId: "emendas-b63d1",
    storageBucket: "emendas-b63d1.firebasestorage.app",
    messagingSenderId: "819384266831",
    appId: "1:819384266831:web:d94187838a57bbe0f67a3a",
    measurementId: "G-YYGZRLDYQD"
};
    var publico = PADRAO;
    var podeTrocar = false;
    var usuarioEmail = null;
    var decisaoConcluida = false;
    var configPortalExiste = false;
    var authAtual = null;
    var resolverPronto;
    var pronto = new Promise(function (resolve) { resolverPronto = resolve; });
    try {
        if (document.documentElement) {
            document.documentElement.style = document.documentElement.style || {};
            document.documentElement.style.visibility = 'hidden';
            document.documentElement.dataset.cicloAguardandoAutorizacao = 'true';
        }
    } catch (e) {}

    function cicloPorId(id) {
        return CICLOS.find(function (c) { return c.id === id; }) || null;
    }

    function emailAutorizado(email) {
        return EMAILS_TROCA_CICLO.indexOf(String(email || '').trim().toLowerCase()) !== -1;
    }

    function nomePagina(valor) {
        var texto = String(valor || '').trim().toLowerCase();
        if (!texto) {
            try { texto = String(window.location.pathname || '').toLowerCase(); } catch (e) { texto = ''; }
        }
        texto = texto.split('?')[0].split('#')[0];
        var nome = texto.split('/').pop();
        return nome || 'index.html';
    }

    function paginaInternaPermitida(valor) {
        return PAGINAS_INTERNAS_SELETOR.indexOf(nomePagina(valor)) !== -1;
    }

    function decidirAcesso(entrada) {
        entrada = entrada || {};
        var solicitadoValido = cicloPorId(normalizarId(entrada.solicitado)) ? normalizarId(entrada.solicitado) : null;
        var publicoValido = cicloPorId(normalizarId(entrada.publico)) ? normalizarId(entrada.publico) : PADRAO;
        var paginaInterna = paginaInternaPermitida(entrada.pagina);
        var autorizado = emailAutorizado(entrada.email) && paginaInterna;
        var atualDecidido = autorizado ? (solicitadoValido || publicoValido) : publicoValido;
        return {
            paginaInterna: paginaInterna,
            podeMostrarSeletor: autorizado,
            podeTrocar: autorizado,
            publico: publicoValido,
            atual: atualDecidido,
            redirecionarPara: atualDecidido !== (solicitadoValido || PADRAO) ? atualDecidido : null
        };
    }

    function payloadConfigPortal(email, cicloId, agoraIso, pagina) {
        if (!emailAutorizado(email)) throw new Error('Somente Diego e Raquel podem definir o ano visível para todos.');
        if (pagina !== undefined && !paginaInternaPermitida(pagina)) throw new Error('O ano visível para todos só pode ser definido em página interna.');
        var alvo = normalizarId(cicloId);
        if (!cicloPorId(alvo)) throw new Error('Ciclo inválido.');
        return {
            ciclo_publico: alvo,
            atualizado_por: String(email).trim().toLowerCase(),
            atualizado_em: agoraIso || new Date().toISOString()
        };
    }

    async function definirComGravador(email, cicloId, gravador, agoraIso, pagina) {
        var payload = payloadConfigPortal(email, cicloId, agoraIso, pagina);
        await gravador(payload);
        return payload;
    }

    function normalizarId(valor) {
        if (valor === null || valor === undefined) return null;
        var texto = String(valor).trim();
        var m = texto.match(/^(20\d{2})\s*[-/]\s*(20\d{2})$/);
        if (m) {
            var id = m[1] + '-' + m[2];
            return cicloPorId(id) ? id : id;
        }
        m = texto.match(/^(\d{2})\s*\/\s*(\d{2})$/);
        if (m) {
            var idCurto = '20' + m[1] + '-20' + m[2];
            return cicloPorId(idCurto) ? idCurto : idCurto;
        }
        return null;
    }

    function anoNumero(valor) {
        var n = parseInt(String(valor === null || valor === undefined ? '' : valor).replace(/\D/g, ''), 10);
        return Number.isFinite(n) && n >= 2000 && n <= 2099 ? n : null;
    }

    function cicloDeExecucao(anoExecucao) {
        var ano = anoNumero(anoExecucao);
        return ano ? String(ano - 1) + '-' + String(ano) : null;
    }

    function cicloDeIndicacao(anoIndicacao) {
        var ano = anoNumero(anoIndicacao);
        return ano ? String(ano) + '-' + String(ano + 1) : null;
    }

    /*
     * Determina o ciclo de um registro sem alterar o registro.
     * Precedência deliberada:
     * 1. ciclo explícito;
     * 2. ano_indicacao/ano_execucao explícitos;
     * 3. exercicio (ano de execução, como já usado em cadastros/legislativo);
     * 4. ano isolado, com desambiguação de 2026 por sinais de proposição;
     * 5. ano no número da emenda (ano de indicação);
     * 6. legado sem marca: 2025-2026.
     */
    function cicloDoRegistro(registro) {
        if (!registro || typeof registro !== 'object') return PADRAO;

        var explicito = normalizarId(registro.ciclo || registro.ciclo_emenda || registro.cicloEmenda);
        if (explicito) return explicito;

        if (registro.ano_execucao || registro.anoExecucao) {
            return cicloDeExecucao(registro.ano_execucao || registro.anoExecucao) || PADRAO;
        }
        if (registro.ano_indicacao || registro.anoIndicacao) {
            return cicloDeIndicacao(registro.ano_indicacao || registro.anoIndicacao) || PADRAO;
        }
        if (registro.exercicio) {
            return cicloDeExecucao(registro.exercicio) || PADRAO;
        }

        var ano = anoNumero(registro.ano);
        if (ano) {
            if (ano <= 2025) return cicloDeIndicacao(ano);
            if (ano >= 2027) return cicloDeExecucao(ano);
            // ano === 2026 é ambíguo no legado: pode ser execução de 25/26
            // ou indicação de 26/27. Proposições do módulo simplificado têm
            // projeto_lei/PLOA e número /2026; execução legada não tem.
            var numero = String(registro.numero_emenda || '');
            var processo = String(registro.numero_processo || '');
            if (registro.projeto_lei || processo.indexOf('PLOA_') === 0 || /\/2026\b/.test(numero)) {
                return '2026-2027';
            }
            return PADRAO;
        }

        var matchNumero = String(registro.numero_emenda || '').match(/\/(20\d{2})\b/);
        if (matchNumero) return cicloDeIndicacao(matchNumero[1]);

        return PADRAO;
    }

    function pertenceAoCiclo(registro, cicloId) {
        return cicloDoRegistro(registro) === (normalizarId(cicloId) || atual);
    }

    function filtrarDoCiclo(registros, cicloId) {
        if (!Array.isArray(registros)) return [];
        var alvo = normalizarId(cicloId) || atual;
        return registros.filter(function (registro) {
            return cicloDoRegistro(registro) === alvo;
        });
    }

    function catalogoPertenceAoCiclo(item) {
        if (!item || typeof item !== 'object') return false;
        if (item.ciclo) return normalizarId(item.ciclo) === atual;
        if (item.exercicio) return cicloDeExecucao(item.exercicio) === atual;
        if (item.ano_execucao) return cicloDeExecucao(item.ano_execucao) === atual;
        // Item orçamentário legado sem marca pertence ao ciclo inicial.
        return atual === PADRAO;
    }

    function filtrarCatalogoDoCiclo(itens) {
        return Array.isArray(itens) ? itens.filter(catalogoPertenceAoCiclo) : [];
    }

    function carimbar(payload, registroExistente) {
        var base = Object.assign({}, payload || {});
        // Em edição, nunca move o registro de ciclo silenciosamente: mantém o
        // ciclo do registro existente. Em criação, usa o ciclo selecionado.
        var cicloId = registroExistente ? cicloDoRegistro(registroExistente) : atual;
        var info = cicloPorId(cicloId) || CICLOS[0];
        base.ciclo = info.id;
        base.ano_indicacao = info.indicacao;
        base.ano_execucao = info.execucao;
        base.exercicio = String(info.execucao);
        // Compatibilidade com o módulo legislativo atual, que usa `ano`
        // como exercício de execução.
        base.ano = String(info.execucao);
        return base;
    }

    var params = new URLSearchParams(window.location.search);
    var solicitado = normalizarId(params.get('ciclo'));
    var atual = cicloPorId(solicitado) ? solicitado : PADRAO;
    var infoAtual = cicloPorId(atual);

    function chave(base) {
        return String(base) + '_' + atual;
    }

    function urlPara(destino, cicloId) {
        var url = new URL(destino, window.location.href);
        url.searchParams.set('ciclo', normalizarId(cicloId) || atual);
        return url.pathname.split('/').pop() + url.search + url.hash;
    }

    function limparEstadoTransitorio() {
        try {
            CICLOS.forEach(function (c) {
                localStorage.removeItem('filtro_busca_pendente_' + c.id);
                localStorage.removeItem('filtro_status_pendente_' + c.id);
                localStorage.removeItem('filtro_enquadramento_pendente_' + c.id);
            });
            localStorage.removeItem('filtro_busca_pendente');
            localStorage.removeItem('filtro_status_pendente');
            localStorage.removeItem('filtro_enquadramento_pendente');
        } catch (e) { /* armazenamento indisponível: a troca por URL continua válida */ }
    }

    function trocar(novoCiclo) {
        if (!decisaoConcluida || !podeTrocar || !paginaInternaPermitida()) return false;
        var alvo = normalizarId(novoCiclo);
        if (!cicloPorId(alvo) || alvo === atual) return;
        limparEstadoTransitorio();
        var url = new URL(window.location.href);
        url.searchParams.set('ciclo', alvo);
        // Recarregar é parte do isolamento: filtros, busca, seleção,
        // paginação e arrays globais do ciclo anterior são descartados.
        window.location.assign(url.toString());
        return true;
    }

    function reescreverLinks(raiz) {
        var escopo = raiz && raiz.querySelectorAll ? raiz : document;
        escopo.querySelectorAll('a[href]').forEach(function (link) {
            var href = link.getAttribute('href') || '';
            if (!/^[a-z0-9_-]+\.html(?:[?#].*)?$/i.test(href)) return;
            link.setAttribute('href', urlPara(href));
        });
    }

    function revelarPagina() {
        try {
            if (document.documentElement) {
                document.documentElement.style.visibility = '';
                delete document.documentElement.dataset.cicloAguardandoAutorizacao;
                document.documentElement.dataset.cicloEmendas = atual;
                document.documentElement.dataset.cicloPublico = publico;
            }
        } catch (e) {}
    }

    function montarSeletor() {
        var existente = document.getElementById('seletor-ciclo-global');
        if (existente) existente.remove();
        if (!decisaoConcluida || !podeTrocar || !paginaInternaPermitida() || !document.body) return false;
        var caixa = document.createElement('section');
        caixa.id = 'seletor-ciclo-global';
        caixa.setAttribute('role', 'group');
        caixa.setAttribute('aria-label', 'Troca de ano das emendas');
        caixa.dataset.posicao = 'fim-da-pagina';
        // Bloco comum no fim do documento: sem fixed/sticky, sem overlay e
        // sem cobrir cabeçalho, conteúdo, botões ou rodapé da página.
        caixa.style.cssText = [
            'position:static', 'clear:both', 'box-sizing:border-box',
            'width:min(1100px,calc(100% - 32px))', 'margin:32px auto 24px',
            'display:flex', 'align-items:center', 'gap:8px', 'flex-wrap:wrap', 'justify-content:center',
            'padding:14px 16px', 'border-radius:14px', 'background:rgba(15,23,42,.96)',
            'color:#e2e8f0', 'border:1px solid rgba(148,163,184,.45)',
            'font:600 13px system-ui,sans-serif', 'line-height:1.35', 'text-align:center'
        ].join(';');

        var titulo = document.createElement('strong');
        titulo.textContent = 'Troca de ano';
        caixa.appendChild(titulo);

        var rotulo = document.createElement('span');
        rotulo.id = 'ciclo-atual-estado';
        rotulo.textContent = 'Você vê: ' + infoAtual.rotulo;
        caixa.appendChild(rotulo);

        CICLOS.forEach(function (c) {
            var botao = document.createElement('button');
            botao.type = 'button';
            botao.textContent = c.rotulo;
            botao.title = 'Indicação ' + c.indicacao + ' • execução ' + c.execucao;
            botao.dataset.ciclo = c.id;
            botao.setAttribute('aria-pressed', c.id === atual ? 'true' : 'false');
            botao.style.cssText = [
                'border:0', 'border-radius:999px', 'padding:7px 14px', 'cursor:pointer',
                'font:700 13px system-ui,sans-serif',
                c.id === atual ? 'background:#059669;color:#fff' : 'background:#1e293b;color:#cbd5e1'
            ].join(';');
            botao.addEventListener('click', function () { trocar(c.id); });
            caixa.appendChild(botao);
        });

        var infoPublico = cicloPorId(publico);
        var estado = document.createElement('span');
        estado.id = 'ciclo-publico-estado';
        estado.textContent = 'Todos veem: ' + (infoPublico ? infoPublico.rotulo : publico);
        estado.style.cssText = 'color:#fbbf24;font-weight:700';
        caixa.appendChild(estado);

        if (atual !== publico) {
            var publicar = document.createElement('button');
            publicar.type = 'button';
            publicar.id = 'btn-tornar-ciclo-publico';
            publicar.textContent = 'Tornar este o ano visível para todos';
            publicar.style.cssText = 'border:0;border-radius:999px;padding:7px 14px;cursor:pointer;font:700 13px system-ui,sans-serif;background:#d97706;color:#fff';
            publicar.addEventListener('click', function () { definirCicloPublico(atual); });
            caixa.appendChild(publicar);
        } else {
            var jaPublico = document.createElement('span');
            jaPublico.id = 'ciclo-ja-publico-estado';
            jaPublico.textContent = 'Este já é o ano visível para todos.';
            jaPublico.style.cssText = 'color:#86efac;font-weight:700';
            caixa.appendChild(jaPublico);
        }

        document.body.appendChild(caixa);
        if (document.title && document.title.indexOf(infoAtual.rotulo) === -1) {
            document.title += ' • Ciclo ' + infoAtual.rotulo;
        }
        return true;
    }

    function iniciarInterface() {
        if (!decisaoConcluida) return;
        montarSeletor();
        reescreverLinks(document);
        if (window.MutationObserver && document.body) {
            var observador = new MutationObserver(function (mutacoes) {
                mutacoes.forEach(function (m) {
                    m.addedNodes.forEach(function (no) {
                        if (no.nodeType === 1) reescreverLinks(no);
                    });
                });
            });
            observador.observe(document.body, { childList: true, subtree: true });
        }
    }

    function urlConfigPortal() {
        return 'https://firestore.googleapis.com/v1/projects/' + FIREBASE_CONFIG.projectId +
            '/databases/(default)/documents/configuracoes/portal';
    }

    async function lerConfigPortal() {
        var resposta = await fetch(urlConfigPortal(), { cache: 'no-store' });
        if (resposta.status === 404) return { existe: false, publico: PADRAO };
        if (!resposta.ok) throw new Error('configuracoes/portal HTTP ' + resposta.status);
        var dados = await resposta.json();
        var campo = dados && dados.fields && dados.fields.ciclo_publico;
        var valor = campo && campo.stringValue;
        return { existe: true, publico: cicloPorId(normalizarId(valor)) ? normalizarId(valor) : PADRAO };
    }

    async function gravarConfigPortal(payload) {
        if (!authAtual || !authAtual.currentUser) throw new Error('Sessão não encontrada. Entre novamente.');
        var token = await authAtual.currentUser.getIdToken();
        var mascara = ['ciclo_publico', 'atualizado_por', 'atualizado_em']
            .map(function (campo) { return 'updateMask.fieldPaths=' + encodeURIComponent(campo); }).join('&');
        var resposta = await fetch(urlConfigPortal() + '?' + mascara, {
            method: 'PATCH',
            headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ fields: {
                ciclo_publico: { stringValue: payload.ciclo_publico },
                atualizado_por: { stringValue: payload.atualizado_por },
                atualizado_em: { timestampValue: payload.atualizado_em }
            } })
        });
        if (!resposta.ok) throw new Error('Firestore recusou a gravação (HTTP ' + resposta.status + ').');
    }

    async function definirCicloPublico(cicloId) {
        var alvo = normalizarId(cicloId) || atual;
        var info = cicloPorId(alvo);
        if (!decisaoConcluida || !podeTrocar || !paginaInternaPermitida() || !info) return false;
        if (!window.confirm('Tornar o ciclo ' + info.rotulo + ' o ano visível para todos? Os demais membros passarão a ver somente esse ciclo.')) return;
        try {
            var payload = await definirComGravador(usuarioEmail, alvo, gravarConfigPortal, undefined, nomePagina());
            publico = payload.ciclo_publico;
            configPortalExiste = true;
            revelarPagina();
            montarSeletor();
            window.alert('Ano visível para todos definido: ' + info.rotulo + '.');
        } catch (e) {
            console.error('Falha ao definir ciclo público:', e);
            window.alert('Não foi possível definir o ano visível para todos. ' + (e && e.message ? e.message : ''));
        }
    }

    function normalizarUrlSemRecarregar(cicloId) {
        try {
            var url = new URL(window.location.href);
            url.searchParams.set('ciclo', cicloId);
            window.history.replaceState(null, '', url.toString());
            solicitado = cicloId;
        } catch (e) { /* ambiente de teste sem histórico */ }
    }

    function redirecionarParaCiclo(cicloId) {
        try {
            var url = new URL(window.location.href);
            url.searchParams.set('ciclo', cicloId);
            window.location.replace(url.toString());
        } catch (e) { /* ambiente de teste sem navegação */ }
    }

    function comTimeout(promessa, ms, rotulo) {
        return Promise.race([
            promessa,
            new Promise(function (_, reject) { setTimeout(function () { reject(new Error(rotulo + ' excedeu o tempo')); }, ms); })
        ]);
    }

    async function resolverGate() {
        var email = null;
        var config = { existe: false, publico: PADRAO };
        var primeiroAuth = true;
        var emailInicial = undefined;
        try {
          if (!paginaInternaPermitida()) {
            // Página pública não depende de login/sessão: nunca mostra seletor
            // e só lê o ciclo público, com fallback rápido para 25/26.
            config = await comTimeout(lerConfigPortal(), 3500, 'configuração do portal');
          } else {
            var modulos = await comTimeout(Promise.all([
                import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
                import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')
            ]), 5000, 'Firebase Auth');
            var appMod = modulos[0];
            var authMod = modulos[1];
            var app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
            authAtual = authMod.getAuth(app);
            var authPronto = new Promise(function (resolve) {
                authMod.onAuthStateChanged(authAtual, function (user) {
                    var novoEmail = user && user.email ? String(user.email).toLowerCase() : null;
                    if (primeiroAuth) {
                        primeiroAuth = false;
                        emailInicial = novoEmail;
                        resolve(novoEmail);
                    } else if (decisaoConcluida && novoEmail !== emailInicial) {
                        // Login/logout depois da decisão exige reavaliar a trava.
                        window.location.reload();
                    }
                }, function () {
                    if (primeiroAuth) { primeiroAuth = false; emailInicial = null; resolve(null); }
                });
            });
            var resultados = await Promise.allSettled([
                comTimeout(authPronto, 5000, 'sessão'),
                comTimeout(lerConfigPortal(), 5000, 'configuração do portal')
            ]);
            if (resultados[0].status === 'fulfilled') email = resultados[0].value;
            if (resultados[1].status === 'fulfilled') config = resultados[1].value;
            else console.warn('Ciclo público não lido; usando padrão seguro 25/26.', resultados[1].reason);
          }
        } catch (e) {
            console.warn('Gate de ciclo sem Firebase; usando padrão seguro 25/26.', e);
        }

        var decisao = decidirAcesso({ email: email, solicitado: solicitado, publico: config.publico, pagina: nomePagina() });
        usuarioEmail = email;
        publico = decisao.publico;
        podeTrocar = decisao.podeTrocar;
        configPortalExiste = !!config.existe;

        if (decisao.redirecionarPara && !decisao.paginaInterna) {
            // Público: normaliza a URL e carrega o ciclo público sem reload,
            // sem seletor e sem depender de login.
            normalizarUrlSemRecarregar(decisao.redirecionarPara);
        } else if (decisao.redirecionarPara) {
            redirecionarParaCiclo(decisao.redirecionarPara);
            // Fallback anti-tela-oculta: se o navegador bloquear/atrasar o
            // redirect, normaliza para o ciclo público e resolve o gate.
            setTimeout(function () {
                if (decisaoConcluida) return;
                normalizarUrlSemRecarregar(decisao.publico);
                atual = decisao.publico;
                infoAtual = cicloPorId(atual);
                decisaoConcluida = true;
                revelarPagina();
                iniciarInterface();
                resolverPronto(decisao);
            }, 2500);
            return;
        }

        atual = decisao.atual;
        infoAtual = cicloPorId(atual);
        decisaoConcluida = true;
        revelarPagina();
        iniciarInterface();
        resolverPronto(decisao);

        // Primeira entrada de Diego/Raquel cria a configuração inicial sem tocar em emendas.
        if (podeTrocar && paginaInternaPermitida() && !configPortalExiste) {
            definirComGravador(usuarioEmail, PADRAO, gravarConfigPortal, undefined, nomePagina()).then(function () {
                configPortalExiste = true;
            }).catch(function (e) {
                console.warn('Configuração inicial do ciclo público ainda não gravada.', e);
            });
        }

        // Se Diego/Raquel mudarem o ano público, abas dos demais acompanham.
        setInterval(function () {
            lerConfigPortal().then(function (nova) {
                if (!nova.existe || nova.publico === publico) return;
                publico = nova.publico;
                configPortalExiste = true;
                revelarPagina();
                if (!podeTrocar && atual !== publico) redirecionarParaCiclo(publico);
                else montarSeletor();
            }).catch(function () {});
        }, 15000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciarInterface);
    } else {
        iniciarInterface();
    }

    window.PrismaCiclo = {
        CICLOS: CICLOS,
        PADRAO: PADRAO,
        normalizarId: normalizarId,
        cicloDoRegistro: cicloDoRegistro,
        pertenceAoCiclo: pertenceAoCiclo,
        filtrarDoCiclo: filtrarDoCiclo,
        catalogoPertenceAoCiclo: catalogoPertenceAoCiclo,
        filtrarCatalogoDoCiclo: filtrarCatalogoDoCiclo,
        carimbar: carimbar,
        chave: chave,
        urlPara: urlPara,
        trocar: trocar,
        reescreverLinks: reescreverLinks,
        pronto: pronto,
        emailAutorizado: emailAutorizado,
        nomePagina: nomePagina,
        paginaInternaPermitida: paginaInternaPermitida,
        montarSeletor: montarSeletor,
        decidirAcesso: decidirAcesso,
        definirCicloPublico: definirCicloPublico,
        _definirComGravador: definirComGravador,
        _payloadConfigPortal: payloadConfigPortal
    };
    Object.defineProperties(window.PrismaCiclo, {
        atual: { enumerable: true, get: function () { return atual; } },
        rotulo: { enumerable: true, get: function () { return infoAtual.rotulo; } },
        anoIndicacao: { enumerable: true, get: function () { return infoAtual.indicacao; } },
        anoExecucao: { enumerable: true, get: function () { return infoAtual.execucao; } },
        paginaInterna: { enumerable: true, get: function () { return paginaInternaPermitida(); } },
        podeMostrarSeletor: { enumerable: true, get: function () { return decisaoConcluida && podeTrocar && paginaInternaPermitida(); } },
        publico: { enumerable: true, get: function () { return publico; } },
        podeTrocar: { enumerable: true, get: function () { return podeTrocar; } },
        usuarioEmail: { enumerable: true, get: function () { return usuarioEmail; } },
        decisaoConcluida: { enumerable: true, get: function () { return decisaoConcluida; } }
    });
    resolverGate();
})();
