/*
 * Catálogo contábil compartilhado.
 * Fonte editável: enquadramentos-contabeis.json (MCASP como referência
 * principal; Lei 4.320/1964 e Portaria STN/SOF 163/2001 como base).
 * O fallback abaixo é apenas rede de segurança para abertura local/file://
 * ou falha de rede; ele não substitui o JSON canônico.
 */
(function () {
    'use strict';

    var FALLBACK = {
        schema_version: 'fallback-local',
        combinacoes_recomendadas_emendas: [
            ['3.3.90.30', 'Material de Consumo', 'Direta', 'corrente'],
            ['3.3.90.32', 'Material, Bem ou Serviço para Distribuição Gratuita', 'Direta', 'corrente'],
            ['3.3.90.36', 'Outros Serviços de Terceiros - Pessoa Física', 'Direta', 'corrente'],
            ['3.3.90.39', 'Outros Serviços de Terceiros - Pessoa Jurídica', 'Direta', 'corrente'],
            ['3.3.90.41', 'Contribuições', 'Direta', 'corrente'],
            ['3.3.90.48', 'Outros Auxílios Financeiros a Pessoas Físicas', 'Direta', 'corrente'],
            ['3.3.50.41', 'Contribuições', 'Indireta', 'corrente'],
            ['3.3.50.43', 'Subvenções Sociais', 'Indireta', 'corrente'],
            ['4.4.90.51', 'Obras e Instalações', 'Direta', 'capital'],
            ['4.4.90.52', 'Equipamentos e Material Permanente', 'Direta', 'capital'],
            ['4.4.50.42', 'Auxílios', 'Indireta', 'capital']
        ].map(function (item) {
            var partes = item[0].split('.');
            return {
                codigo_formatado: item[0],
                codigo_sem_pontos: item[0].replace(/\./g, ''),
                aliases: [item[0], item[0].replace(/\./g, '')],
                categoria_economica: partes[0], grupo: partes[1],
                modalidade_aplicacao: partes[2], elemento: partes[3],
                descricao_elemento: item[1], rotulo: item[0] + ' - ' + item[1],
                tipo_execucao_derivado: item[2], natureza: item[3],
                status_catalogo: item[0] === '3.3.90.41' ? 'cautela' : 'recomendada',
                orientacao_uso: 'Fallback local; conferir enquadramentos-contabeis.json.'
            };
        })
    };

    var catalogo = FALLBACK;
    var fonteCarregada = 'fallback-local';

    function normalizarCodigo(valor) {
        if (valor === null || valor === undefined) return '';
        var texto = String(valor).trim();
        var formatado = texto.match(/\b([34])\.([1-6])\.(\d{2})\.(\d{2})(?:\.(\d{2}))?\b/);
        if (formatado) return formatado.slice(1, 5).join('');
        var digitos = texto.replace(/\D/g, '');
        // Aceita código puro de 6 dígitos e códigos longos de dotação cujo
        // prefixo é a natureza da despesa (ex.: 3350410000000000000).
        if (/^[34][1-6]\d{4}/.test(digitos)) return digitos.slice(0, 6);
        return '';
    }

    function formatarCodigo(codigo) {
        var digitos = normalizarCodigo(codigo);
        if (!digitos) return '';
        return digitos[0] + '.' + digitos[1] + '.' + digitos.slice(2, 4) + '.' + digitos.slice(4, 6);
    }

    function combinacoes() {
        return (catalogo && catalogo.combinacoes_recomendadas_emendas) || [];
    }

    function buscar(valor) {
        var codigo = normalizarCodigo(valor);
        if (!codigo) return null;
        return combinacoes().find(function (item) {
            return item.codigo_sem_pontos === codigo ||
                (item.aliases || []).some(function (alias) { return normalizarCodigo(alias) === codigo; });
        }) || null;
    }

    function codigoDoRegistro(registro) {
        if (!registro) return '';
        return normalizarCodigo(
            registro.enquadramento_codigo || registro.natureza_despesa_codigo ||
            registro.enquadramento || registro.rubrica || ''
        );
    }

    function rotuloDoRegistro(registro) {
        var item = buscar(codigoDoRegistro(registro));
        if (item) return item.rotulo;
        var bruto = registro && (registro.enquadramento || registro.rubrica);
        return bruto ? String(bruto) : 'Não informado';
    }

    function camposParaSalvar(valor) {
        var item = buscar(valor);
        if (!item) {
            return {
                enquadramento: valor || '',
                enquadramento_codigo: normalizarCodigo(valor),
                enquadramento_formatado: formatarCodigo(valor),
                natureza_despesa: formatarCodigo(valor)
            };
        }
        return {
            enquadramento: item.rotulo,
            enquadramento_codigo: item.codigo_sem_pontos,
            enquadramento_formatado: item.codigo_formatado,
            natureza_despesa: item.codigo_formatado,
            natureza_despesa_categoria: item.categoria_economica,
            natureza_despesa_grupo: item.grupo,
            natureza_despesa_modalidade: item.modalidade_aplicacao,
            natureza_despesa_elemento: item.elemento,
            natureza_despesa_tipo: item.natureza
        };
    }

    function validar(valor, tipoExecucao) {
        var alertas = [];
        var item = buscar(valor);
        if (!valor) {
            alertas.push('Enquadramento contábil não informado.');
            return alertas;
        }
        if (!item) {
            alertas.push('Enquadramento fora do catálogo inicial de emendas; conferir no MCASP/contabilidade.');
            return alertas;
        }
        if (tipoExecucao && item.tipo_execucao_derivado && tipoExecucao !== item.tipo_execucao_derivado) {
            alertas.push(
                'Modalidade ' + item.modalidade_aplicacao + ' sugere execução ' +
                item.tipo_execucao_derivado + ', mas o formulário está como ' + tipoExecucao + '.'
            );
        }
        if (item.codigo_formatado === '3.3.90.41') {
            alertas.push('3.3.90.41 exige cautela: contribuição com aplicação direta; conferir objeto e contabilidade.');
        }
        return alertas;
    }

    function confirmarSeIncoerente(valor, tipoExecucao) {
        var alertas = validar(valor, tipoExecucao).filter(function (a) {
            return a.indexOf('não informado') === -1;
        });
        if (!alertas.length) return true;
        return window.confirm(
            'Conferência de enquadramento (MCASP):\n\n- ' + alertas.join('\n- ') +
            '\n\nO sistema orienta e o humano decide. Salvar mesmo assim?'
        );
    }

    function preencherSelect(select, opcoes) {
        if (!select) return;
        opcoes = opcoes || {};
        var valorAtual = select.value;
        var itens = combinacoes().filter(function (item) {
            return !opcoes.tipoExecucao || item.tipo_execucao_derivado === opcoes.tipoExecucao;
        });
        select.innerHTML = '';
        var vazio = document.createElement('option');
        vazio.value = '';
        vazio.textContent = opcoes.placeholder || 'Não informado / selecionar enquadramento (MCASP)';
        select.appendChild(vazio);
        itens.forEach(function (item) {
            var option = document.createElement('option');
            option.value = item.rotulo;
            option.textContent = item.rotulo + (item.status_catalogo === 'cautela' ? ' (cautela)' : '');
            option.title = item.orientacao_uso || '';
            option.dataset.codigo = item.codigo_sem_pontos;
            select.appendChild(option);
        });
        if (valorAtual && Array.from(select.options).some(function (o) { return o.value === valorAtual; })) {
            select.value = valorAtual;
        } else if (valorAtual) {
            var legado = document.createElement('option');
            legado.value = valorAtual;
            legado.textContent = valorAtual + ' (valor já cadastrado)';
            select.appendChild(legado);
            select.value = valorAtual;
        }
        select.title = 'Estrutura c.g.mm.ee.dd conforme MCASP; Lei 4.320/1964 e Portaria STN/SOF 163/2001.';
    }

    function preencherSelectsConhecidos() {
        preencherSelect(document.getElementById('enquadramento'));
        preencherSelect(document.getElementById('sel-enquadramento'));
        document.querySelectorAll('select[data-enquadramentos]').forEach(function (select) {
            preencherSelect(select, { placeholder: select.dataset.placeholder || undefined });
        });
        document.dispatchEvent(new CustomEvent('enquadramentos-carregados', {
            detail: { fonte: fonteCarregada, total: combinacoes().length }
        }));
    }

    var pronto = fetch('enquadramentos-contabeis.json', { cache: 'no-cache' })
        .then(function (resposta) {
            if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
            return resposta.json();
        })
        .then(function (json) {
            if (!json || !Array.isArray(json.combinacoes_recomendadas_emendas) || !json.combinacoes_recomendadas_emendas.length) {
                throw new Error('Catálogo vazio ou inválido');
            }
            catalogo = json;
            fonteCarregada = 'enquadramentos-contabeis.json';
            return catalogo;
        })
        .catch(function (erro) {
            console.warn('[Enquadramentos] JSON canônico indisponível; usando fallback local.', erro);
            catalogo = FALLBACK;
            fonteCarregada = 'fallback-local';
            return catalogo;
        })
        .then(function () {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', preencherSelectsConhecidos, { once: true });
            } else {
                preencherSelectsConhecidos();
            }
            return catalogo;
        });

    window.PrismaEnquadramentos = {
        pronto: pronto,
        get catalogo() { return catalogo; },
        get fonte() { return fonteCarregada; },
        combinacoes: combinacoes,
        buscar: buscar,
        normalizarCodigo: normalizarCodigo,
        formatarCodigo: formatarCodigo,
        codigoDoRegistro: codigoDoRegistro,
        rotuloDoRegistro: rotuloDoRegistro,
        camposParaSalvar: camposParaSalvar,
        validar: validar,
        confirmarSeIncoerente: confirmarSeIncoerente,
        preencherSelect: preencherSelect
    };
})();
