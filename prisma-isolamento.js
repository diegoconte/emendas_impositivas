/*
 * Isolamento temporário dos módulos PRISMA em elaboração.
 *
 * Para retomar os módulos em um segundo momento, altere somente
 * PRISMA_MODULOS_ISOLADOS para false e restaure os pontos de entrada
 * na navegação. Nenhum arquivo, dado ou histórico é apagado por esta chave.
 */
(function () {
    'use strict';

    var PRISMA_MODULOS_ISOLADOS = true;
    var PAGINAS_ISOLADAS = [
        'gestao.html',       // M2 — Gestão de Parcerias e Comissões MROSC
        'entidades.html',    // M3 — Sociedade Civil / Entidades
        'legislativo.html',  // M4 — Portal do Legislativo
        'indicadores.html',  // M5 — Indicadores / COREDE
        'prisma.html'        // Manifesto PRISMA
    ];

    window.PRISMA_MODULOS_ISOLADOS = PRISMA_MODULOS_ISOLADOS;
    window.PRISMA_PAGINAS_ISOLADAS = PAGINAS_ISOLADAS.slice();

    if (!PRISMA_MODULOS_ISOLADOS) return;

    var pagina = window.location.pathname.split('/').pop() || '';
    if (PAGINAS_ISOLADAS.indexOf(pagina) !== -1) {
        window.location.replace('prisma-isolado.html?modulo=' + encodeURIComponent(pagina));
    }
})();
