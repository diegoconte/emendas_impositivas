// 📁 MÓDULO 1: IMPORTS E CONFIGURAÇÕES DO FIREBASE
import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, updateDoc, doc, deleteDoc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

function gerarVersaoAuto() {
    try {
        const dataMod = new Date();
        const ano = dataMod.getFullYear().toString().slice(-2);
        const mes = String(dataMod.getMonth() + 1).padStart(2, '0');
        const dia = String(dataMod.getDate()).padStart(2, '0');
        const hora = String(dataMod.getHours()).padStart(2, '0');
        const min = String(dataMod.getMinutes()).padStart(2, '0');
        const versaoString = `Build: v${ano}.${mes}.${dia}.${hora}${min}`;
        const elAdmin = document.getElementById('app-version-admin');
        if (elAdmin) elAdmin.textContent = versaoString;
    } catch(e) {}
}
gerarVersaoAuto();
document.addEventListener('DOMContentLoaded', () => {
    const np = document.getElementById('num_processo');
    const ne = document.getElementById('num_emenda');
    if (np) np.placeholder = 'Ex: 339991/' + window.PrismaCiclo.anoExecucao;
    if (ne) ne.placeholder = 'Ex: 071/' + window.PrismaCiclo.anoIndicacao;
});

const firebaseConfig = {
    apiKey: "AIzaSyAdHnH9Q6c6GqE8mlhBxcNdcEB6n3G7QvU",
    authDomain: "emendas-b63d1.firebaseapp.com",
    projectId: "emendas-b63d1",
    storageBucket: "emendas-b63d1.firebasestorage.app",
    messagingSenderId: "819384266831",
    appId: "1:819384266831:web:d94187838a57bbe0f67a3a",
    measurementId: "G-YYGZRLDYQD"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const CICLO = window.PrismaCiclo;
const cacheKeyAtual = () => CICLO.chave("emendas_cache_v4");
let historicoAtualDaEdicao = [];
let emendaOriginalSendoEditada = null;
const ADMIN_EMAILS_EXCLUSAO = ["diegoconte@horizontina.rs.gov.br", "raquelcallegaro@horizontina.rs.gov.br", "muse@muse.com"];
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbw7XRWUrEjikqALcHdyhLE4TVgNtWKA6fejRbmRxsuyGRE5NCxIQ-4B081FMM_Xqd4/exec";

let dadosEmendasGlobais = [];
let currentSortColumn = 'progresso'; 
let currentSortDirection = 'asc';    
let selecionadasGlobais = new Set();
let filtradosGlobais = [];
let abaAtualTabela = 'ativas';
let welcomeModalJaExibidoNestaSessao = false;

let ETAPAS_DIRETA = [
    { id: 0, status: "Emenda CANCELADA", pct: 100, class: "bg-red-900/30 text-red-400 border-red-800/50" },
    { id: 1, status: "Recepção e Cadastro da Emenda", pct: 3, prazo: "2026-02-15", class: "bg-slate-800 text-slate-300 border-slate-700" },
    { id: 2, status: "Análise Técnica de Viabilidade", pct: 10, prazo: "2026-03-01", class: "bg-blue-900/30 text-blue-400 border-blue-800/50" },
    { id: 3, status: "Preenchimento do Formulário de Aceite", pct: 15, prazo: "2026-03-15", class: "bg-blue-900/30 text-blue-400 border-blue-800/50" },
    { id: 4, status: "Comunicação Oficial à Câmara", pct: 18, prazo: "2026-03-30", class: "bg-orange-900/30 text-orange-400 border-orange-800/50" },
    { id: 5, status: "Aguardando remanejamento", pct: 22, prazo: "2026-05-15", class: "bg-orange-900/30 text-orange-400 border-orange-800/50" },
    { id: 6, status: "Análise Após Remanejamento", pct: 25, prazo: "2026-05-30", class: "bg-blue-900/30 text-blue-400 border-blue-800/50" },
    { id: 7, status: "Pesquisa de Preços (Cotações)", pct: 30, prazo: "2026-06-30", class: "bg-indigo-900/30 text-indigo-400 border-indigo-800/50" },
    { id: 8, status: "Elaboração de PROJETO DE ENG/ETP/TR", pct: 35, prazo: "2026-07-15", class: "bg-indigo-900/30 text-indigo-400 border-indigo-800/50" },
    { id: 9, status: "Reserva de Dotação Orçamentária", pct: 40, prazo: "2026-07-30", class: "bg-yellow-900/30 text-yellow-400 border-yellow-800/50" },
    { id: 10, status: "Abertura de Processo Administrativo", pct: 45, prazo: "2026-08-15", class: "bg-emerald-900/30 text-emerald-400 border-emerald-800/50" },
    { id: 11, status: "Parecer Jurídico (se necessário)", pct: 55, prazo: "2026-08-30", class: "bg-slate-800 text-slate-300 border-slate-700" },
    { id: 12, status: "Emissão da Nota de Empenho", pct: 65, prazo: "2026-09-15", class: "bg-yellow-900/30 text-yellow-400 border-yellow-800/50" },
    { id: 13, status: "Assinatura de Contrato / Ordem Compra", pct: 72, prazo: "2026-09-30", class: "bg-emerald-900/30 text-emerald-400 border-emerald-800/50" },
    { id: 14, status: "Entrega do Bem ou Início da Obra", pct: 85, prazo: "2026-11-15", class: "bg-green-900/30 text-green-400 border-green-800/50" },
    { id: 15, status: "Ateste de Recebimento (Liquidação)", pct: 92, prazo: "2026-11-30", class: "bg-green-900/30 text-green-400 border-green-800/50" },
    { id: 16, status: "Processamento do Pagamento", pct: 98, prazo: "2026-12-15", class: "bg-green-800/40 text-green-300 border-green-700/50" },
    { id: 17, status: "Relatório Final e Arquivamento", pct: 100, prazo: "2026-12-30", class: "bg-slate-700/50 text-slate-300 border-slate-600" }
];

let ETAPAS_INDIRETA = [
    { id: 0, status: "Emenda CANCELADA", pct: 100, class: "bg-red-900/30 text-red-400 border-red-800/50" },
    { id: 1, status: "Recepção e Cadastro da Emenda", pct: 3, prazo: "2026-02-15", class: "bg-slate-800 text-slate-300 border-slate-700" },
    { id: 2, status: "Aguardando Plano de Trabalho (Entidade)", pct: 10, prazo: "2026-03-01", class: "bg-orange-900/30 text-orange-400 border-orange-800/50" },
    { id: 3, status: "Análise Técnica do Plano", pct: 15, prazo: "2026-03-15", class: "bg-blue-900/30 text-blue-400 border-blue-800/50" },
    { id: 4, status: "Comunicação Oficial de Impedimento", pct: 18, prazo: "2026-03-30", class: "bg-red-900/30 text-red-400 border-red-800/50" },
    { id: 5, status: "Aguardando remanejamento", pct: 22, prazo: "2026-05-15", class: "bg-orange-900/30 text-orange-400 border-orange-800/50" },
    { id: 6, status: "Análise Após Remanejamento", pct: 25, prazo: "2026-05-30", class: "bg-blue-900/30 text-blue-400 border-blue-800/50" },
    { id: 7, status: "Parecer da Comissão de Seleção", pct: 35, prazo: "2026-06-30", class: "bg-indigo-900/30 text-indigo-400 border-indigo-800/50" },
    { id: 8, status: "Reserva de Dotação Orçamentária", pct: 40, prazo: "2026-07-15", class: "bg-yellow-900/30 text-yellow-400 border-yellow-800/50" },
    { id: 9, status: "Abertura de Processo Fomento/Colaboração", pct: 45, prazo: "2026-07-30", class: "bg-emerald-900/30 text-emerald-400 border-emerald-800/50" },
    { id: 10, status: "Parecer Jurídico PGM", pct: 55, prazo: "2026-08-15", class: "bg-slate-800 text-slate-300 border-slate-700" },
    { id: 11, status: "Emissão da Nota de Empenho", pct: 65, prazo: "2026-08-30", class: "bg-yellow-900/30 text-yellow-400 border-yellow-800/50" },
    { id: 12, status: "Assinatura do Termo de Fomento/Colab.", pct: 72, prazo: "2026-09-15", class: "bg-emerald-900/30 text-emerald-400 border-emerald-800/50" },
    { id: 13, status: "Repasse Financeiro (Pagamento)", pct: 85, prazo: "2026-10-15", class: "bg-green-900/30 text-green-400 border-green-800/50" },
    { id: 14, status: "Acompanhamento da Execução (Parceria)", pct: 90, prazo: "2026-11-30", class: "bg-blue-900/30 text-blue-400 border-blue-800/50" },
    { id: 15, status: "Análise da Prestação de Contas", pct: 95, prazo: "2026-12-15", class: "bg-orange-900/30 text-orange-400 border-orange-800/50" },
    { id: 16, status: "Aprovação Final das Contas", pct: 100, prazo: "2026-12-30", class: "bg-green-800/40 text-green-300 border-green-700/50" }
];

function deslocarPrazosEtapas(lista) {
    const deslocamento = CICLO.anoExecucao - 2026;
    return lista.map(etapa => {
        if (!etapa.prazo || deslocamento === 0) return { ...etapa };
        const partes = etapa.prazo.split("-");
        partes[0] = String(Number(partes[0]) + deslocamento);
        return { ...etapa, prazo: partes.join("-") };
    });
}
ETAPAS_DIRETA = deslocarPrazosEtapas(ETAPAS_DIRETA);
ETAPAS_INDIRETA = deslocarPrazosEtapas(ETAPAS_INDIRETA);

async function carregarEtapasDoBanco() {
    try {
        const configRef = doc(db, "configuracoes", "etapas");
        const snap = await getDoc(configRef);
        if (snap.exists()) {
            const data = snap.data();
            const doCiclo = data.ciclos && data.ciclos[CICLO.atual];
            if (doCiclo) {
                if (doCiclo.direta && doCiclo.direta.length > 0) ETAPAS_DIRETA = doCiclo.direta;
                if (doCiclo.indireta && doCiclo.indireta.length > 0) ETAPAS_INDIRETA = doCiclo.indireta;
            } else if (CICLO.atual === CICLO.PADRAO) {
                // Legado: direta/indireta na raiz pertencem a 25/26.
                if (data.direta && data.direta.length > 0) ETAPAS_DIRETA = data.direta;
                if (data.indireta && data.indireta.length > 0) ETAPAS_INDIRETA = data.indireta;
            }
            // Em 26/27 sem slot próprio, mantém prazos deslocados para 2027;
            // nunca herda prazos de 2026 nem cria documento automaticamente.
        }
    } catch (e) {
        console.error("Usando etapas locais (falha ao ler Firebase):", e);
    }
}

async function enviarNotificacaoEmail(processo, emenda, autor, acaoRealizada, detalhes) {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === "") return;
    const payload = { 
        processo: processo || "N/A", 
        emenda: emenda || "N/A", 
        autor: autor || "N/A", 
        acaoRealizada: acaoRealizada || "Ação não especificada", 
        detalhes: detalhes || "Sem detalhes adicionais.", 
        ciclo: CICLO.atual,
        cicloRotulo: CICLO.rotulo,
        usuario: auth.currentUser ? auth.currentUser.email : "Administrador" 
    };
    try {
        await fetch(GOOGLE_SCRIPT_URL, { 
            method: "POST", 
            mode: "no-cors", 
            headers: { "Content-Type": "text/plain;charset=utf-8" }, 
            body: JSON.stringify(payload) 
        });
    } catch (error) { 
        console.error("[E-MAIL] Erro:", error); 
    }
}

const loginScreen = document.getElementById('login-screen');
const dashboardScreen = document.getElementById('dashboard-screen');
const tabelaCorpo = document.getElementById('tabela-corpo');
const linhaLoading = document.getElementById('linha-loading');

const modalEmenda = document.getElementById('modal-emenda');
const btnNovaEmenda = document.getElementById('btn-nova-emenda');
const btnFecharModal = document.getElementById('btn-fechar-modal');
const btnCancelarModal = document.getElementById('btn-cancelar-modal');
const btnSalvar = document.getElementById('btn-salvar');

const containerHistorico = document.getElementById('container-historico');
const timelineLista = document.getElementById('timeline-lista');
const btnAdicionarEtapa = document.getElementById('btn-adicionar-etapa');
const progressoText = document.getElementById('progresso-text');

const containerVersoesRemanejamento = document.getElementById('container-versoes-remanejamento');
const listaVersoesRemanejamento = document.getElementById('lista-versoes-remanejamento');
const selTipoExecucao = document.getElementById('tipo_execucao');
const selNovaEtapaStatus = document.getElementById('nova_etapa_status');

let indexEditandoEtapa = -1;

function getEtapaInfo(statusName, tipoExecucao) {
    const list = tipoExecucao === 'Indireta' ? ETAPAS_INDIRETA : ETAPAS_DIRETA;
    const found = list.find(e => e.status === statusName);
    if(found) return found;
    if(statusName.includes("Cancelada") || statusName.includes("CANCELADA")) return { pct: 100, class: "bg-red-900/30 text-red-400 border-red-800/50" };
    return { pct: 0, class: "bg-slate-800 text-slate-300 border-slate-700" };
}

function showToast(mensagem, tipo = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    let bgClass = 'bg-green-600/90 border-green-500';
    let icon = '<svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>';
    if (tipo === 'error') { bgClass = 'bg-red-600/90 border-red-500'; icon = '<svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>'; }
    if (tipo === 'info') { bgClass = 'bg-blue-600/90 border-blue-500'; icon = '<svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>'; }
    if (tipo === 'warning') { bgClass = 'bg-orange-500/90 border-orange-400'; icon = '<svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>'; }

    toast.className = `flex items-center gap-3 ${bgClass} border backdrop-blur-md text-white px-4 py-3 rounded-lg shadow-lg transform transition-all duration-300 translate-y-10 opacity-0`;
    toast.innerHTML = `<span>${icon}</span> <span class="font-medium text-sm">${mensagem}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.classList.remove('translate-y-10', 'opacity-0'), 10);
    setTimeout(() => { toast.classList.add('opacity-0', 'translate-x-10'); setTimeout(() => toast.remove(), 300); }, 4000);
}

function showConfirm(mensagem, onConfirm) {
    const modal = document.getElementById('confirm-modal');
    const msgEl = document.getElementById('confirm-message');
    const btnOk = document.getElementById('btn-confirm-ok');
    const btnCancel = document.getElementById('btn-confirm-cancel');
    if (!modal || !msgEl || !btnOk || !btnCancel) return;
    msgEl.textContent = mensagem;
    modal.classList.remove('hidden');
    btnOk.onclick = null; btnCancel.onclick = null;
    btnCancel.onclick = () => modal.classList.add('hidden');
    btnOk.onclick = () => { modal.classList.add('hidden'); onConfirm(); };
}

function carregarOpcoesStatus(tipoExecucao) {
    if(!selNovaEtapaStatus) return;
    selNovaEtapaStatus.innerHTML = '';
    const list = tipoExecucao === 'Indireta' ? ETAPAS_INDIRETA : ETAPAS_DIRETA;
    list.forEach(etapa => {
        const opt = document.createElement('option');
        opt.value = etapa.status;
        opt.textContent = `[${etapa.pct}%] ${etapa.status}`;
        selNovaEtapaStatus.appendChild(opt);
    });
}

if(selTipoExecucao) {
    selTipoExecucao.addEventListener('change', (e) => {
        carregarOpcoesStatus(e.target.value);
    });
}

onAuthStateChanged(auth, async (user) => {
    if (user) {
        document.getElementById('user-email-display').textContent = user.email;
        loginScreen.classList.add('hidden');
        dashboardScreen.classList.remove('hidden');
        dashboardScreen.classList.add('flex');

        await window.PrismaCiclo.pronto;
        if (window.PrismaCiclo.emailAutorizado(user.email) !== window.PrismaCiclo.podeTrocar) return;
        await carregarEtapasDoBanco();
        carregarEmendasDaMemoriaOuBanco();
    } else {
        loginScreen.classList.remove('hidden');
        dashboardScreen.classList.add('hidden');
        dashboardScreen.classList.remove('flex');
    }
});

document.getElementById('form-login').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const senha = document.getElementById('senha').value;
    const btn = document.getElementById('btn-login');
    const originalText = btn.textContent;
    btn.innerHTML = `<svg class="animate-spin inline-block w-5 h-5 mr-2 text-white" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Verificando...`;
    btn.disabled = true;

    signInWithEmailAndPassword(auth, email, senha)
        .then(() => {
            document.getElementById('email').value = '';
            document.getElementById('senha').value = '';
            btn.textContent = originalText;
            btn.disabled = false;
            showToast("Login realizado com sucesso!", "success");
        })
        .catch((error) => {
            btn.textContent = originalText;
            btn.disabled = false;
            showToast("Erro ao entrar. Verifique e-mail e senha.", "error");
            console.error(error);
        });
});

document.getElementById('btn-logout').addEventListener('click', () => {
    welcomeModalJaExibidoNestaSessao = false;
    dadosEmendasGlobais = []; filtradosGlobais = []; selecionadasGlobais.clear();
    emendaOriginalSendoEditada = null; historicoAtualDaEdicao = [];
    signOut(auth).catch(() => showToast("Erro ao sair.", "error"));
});

async function carregarEmendasDaMemoriaOuBanco(forcarSincronizacao = false) {
    if(linhaLoading) linhaLoading.style.display = 'table-row';
    if(tabelaCorpo) tabelaCorpo.innerHTML = '';
    if(tabelaCorpo && linhaLoading) tabelaCorpo.appendChild(linhaLoading);

    try {
        if (forcarSincronizacao) await carregarEtapasDoBanco(); 

        const querySnapshot = await getDocs(collection(db, "emendas"));
        const emendasBaixadas = [];
        querySnapshot.forEach((doc) => { emendasBaixadas.push({ id: doc.id, ...doc.data() }); });

        dadosEmendasGlobais = CICLO.filtrarDoCiclo(emendasBaixadas);
        selecionadasGlobais = new Set([...selecionadasGlobais].filter(id => dadosEmendasGlobais.some(e => e.id === id)));
        localStorage.setItem(cacheKeyAtual(), JSON.stringify(dadosEmendasGlobais));
        if (forcarSincronizacao) showToast("Dados sincronizados com o servidor.", "success");
        
        const filtroBusca = localStorage.getItem(CICLO.chave('filtro_busca_pendente'));
        const filtroStatus = localStorage.getItem(CICLO.chave('filtro_status_pendente'));
        const filtroEnquadramentoPendente = localStorage.getItem(CICLO.chave('filtro_enquadramento_pendente'));
        
        if (filtroBusca) {
            document.getElementById('filtro-busca').value = filtroBusca;
            localStorage.removeItem(CICLO.chave('filtro_busca_pendente'));
        }
        if (filtroStatus) {
            document.getElementById('filtro-status').value = filtroStatus;
            localStorage.removeItem(CICLO.chave('filtro_status_pendente'));
        }
        if (filtroEnquadramentoPendente) {
            const selEnq = document.getElementById('filtro-enquadramento');
            if (selEnq) {
                if (!Array.from(selEnq.options).some(o => o.value === filtroEnquadramentoPendente)) {
                    const op = document.createElement('option');
                    op.value = filtroEnquadramentoPendente;
                    op.textContent = filtroEnquadramentoPendente;
                    selEnq.appendChild(op);
                }
                selEnq.value = filtroEnquadramentoPendente;
            }
            localStorage.removeItem(CICLO.chave('filtro_enquadramento_pendente'));
        }
        aplicarFiltrosEOrdenacao();
        verificarEExibirBoasVindas();
    } catch (error) {
        showToast("Erro ao buscar dados do servidor.", "error");
        console.error(error);
        const cache = localStorage.getItem(cacheKeyAtual());
        if (cache) { 
            dadosEmendasGlobais = CICLO.filtrarDoCiclo(JSON.parse(cache)); 
            aplicarFiltrosEOrdenacao(); 
            verificarEExibirBoasVindas();
        }
    }
}

document.getElementById('btn-sincronizar').addEventListener('click', () => carregarEmendasDaMemoriaOuBanco(true));

function calcularProgressoEsperado(tipoExecucao) {
    const list = tipoExecucao === 'Indireta' ? ETAPAS_INDIRETA : ETAPAS_DIRETA;
    let esperado = 0; 
    const hoje = new Date();
    for (let etapa of list) {
        if (etapa.prazo && etapa.prazo.trim() !== '') {
            const prazoData = new Date(etapa.prazo + "T23:59:59");
            if (hoje >= prazoData) esperado = Number(etapa.pct);
            else break; 
        }
    }
    return esperado;
}

function isAtrasada(emenda, etapaInfo) {
    if(etapaInfo.pct === 100) return false;
    let statusAtual = "Recepção e Cadastro da Emenda";
    if (emenda.historico_status && emenda.historico_status.length > 0) {
        statusAtual = emenda.historico_status[emenda.historico_status.length - 1].status;
    }
    if (statusAtual.includes("CANCELADA")) return false;
    const tipoExec = emenda.tipo_execucao || "Direta";
    const esperado = calcularProgressoEsperado(tipoExec);
    return etapaInfo.pct < esperado;
}

function atualizarVelocimetro(dadosParaAnalise) {
    let dadosAtivos = dadosParaAnalise.filter(e => {
        const status = e.historico_status && e.historico_status.length > 0 ? e.historico_status[e.historico_status.length - 1].status : "";
        return !status.includes("CANCELADA");
    });

    const infoSelecao = document.getElementById('vel-info-selecao');
    if (selecionadasGlobais.size > 0) {
        dadosAtivos = dadosAtivos.filter(e => selecionadasGlobais.has(e.id));
        if (infoSelecao) infoSelecao.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg> Analisando ${selecionadasGlobais.size} emenda(s) selecionada(s).`;
    } else {
        if (infoSelecao) infoSelecao.innerHTML = `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg> Analisando todas as ${dadosAtivos.length} emendas ativas da lista.`;
    }

    if (dadosAtivos.length === 0) {
        renderizarGauge(0, 0);
        return;
    }

    let somaAtual = 0; 
    let somaEsperado = 0;
    dadosAtivos.forEach(emenda => {
        const statusAtual = emenda.historico_status && emenda.historico_status.length > 0 ? emenda.historico_status[emenda.historico_status.length - 1].status : "Recepção e Cadastro da Emenda";
        const tipoExec = emenda.tipo_execucao || "Direta";
        const etapaInfo = getEtapaInfo(statusAtual, tipoExec);
        
        somaAtual += (etapaInfo.pct || 0);
        somaEsperado += calcularProgressoEsperado(tipoExec);
    });

    renderizarGauge(somaAtual / dadosAtivos.length, somaEsperado / dadosAtivos.length);
}

function renderizarGauge(atual, esperado) {
    const elAtualText = document.getElementById('vel-atual-text');
    const elEsperadoText = document.getElementById('vel-esperado-text');
    const elCenter = document.getElementById('vel-percent-center');
    const pathAtual = document.getElementById('svg-atual');
    const pathEsperado = document.getElementById('svg-esperado');
    const badge = document.getElementById('vel-status-badge');
    if (!elAtualText || !elEsperadoText || !elCenter || !pathAtual || !pathEsperado || !badge) return;

    elAtualText.textContent = atual.toFixed(1) + "%";
    elEsperadoText.textContent = esperado.toFixed(1) + "%";
    elCenter.textContent = atual.toFixed(0) + "%";

    const valAtual = Math.min(Math.max(atual, 0), 100);
    const valEsperado = Math.min(Math.max(esperado, 0), 100);
    
    pathAtual.style.strokeDashoffset = 251.2 - (valAtual / 100) * 251.2;
    pathEsperado.style.strokeDashoffset = 251.2 - (valEsperado / 100) * 251.2;

    if (valAtual >= valEsperado && valAtual > 0) {
        pathAtual.style.stroke = "#10b981"; 
        elAtualText.style.color = "#10b981";
        badge.textContent = "Adequado";
        badge.className = "px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-900/40 text-emerald-400 border border-emerald-800/50";
    } else if (valAtual < valEsperado) {
        pathAtual.style.stroke = "#ef4444"; 
        elAtualText.style.color = "#ef4444";
        badge.textContent = "Atrasado";
        badge.className = "px-2 py-0.5 rounded text-[10px] font-bold bg-red-900/40 text-red-400 border border-red-800/50";
    } else {
        pathAtual.style.stroke = "#3b82f6"; 
        elAtualText.style.color = "#3b82f6";
        badge.textContent = "Aguardando";
        badge.className = "px-2 py-0.5 rounded text-[10px] font-bold bg-slate-700 text-slate-300 border border-slate-600";
    }
}

function aplicarFiltrosEOrdenacao() {
    let filtrados = CICLO.filtrarDoCiclo(dadosEmendasGlobais);

    const busca = document.getElementById('filtro-busca').value.toLowerCase();
    const autor = document.getElementById('filtro-autor').value;
    const status = document.getElementById('filtro-status').value;
    const soRemanejadas = document.getElementById('filtro-remanejada').checked;
    const soEngenharia = document.getElementById('filtro-engenharia') ? document.getElementById('filtro-engenharia').checked : false;
    const filtroEnquadramento = document.getElementById('filtro-enquadramento') ? document.getElementById('filtro-enquadramento').value : '';

    filtrados = filtrados.filter(emenda => {
        let statusAtual = "Recepção e Cadastro da Emenda";
        if (emenda.historico_status && emenda.historico_status.length > 0) {
            statusAtual = emenda.historico_status[emenda.historico_status.length - 1].status;
        }
        const tipoExec = emenda.tipo_execucao || "Direta";
        const etapaInfo = getEtapaInfo(statusAtual, tipoExec);
        
        let passaAba = true;
        const isFinalizadaOuCancelada = (etapaInfo.pct === 100 || statusAtual.includes("CANCELADA"));
        if (abaAtualTabela === 'ativas') {
            passaAba = !isFinalizadaOuCancelada;
        } else if (abaAtualTabela === 'finalizadas') {
            passaAba = isFinalizadaOuCancelada;
        }

        let passaBusca = true;
        if (busca) {
            const textoBusca = `
                ${emenda.numero_processo || ''} ${emenda.link_processo_ipm || ''} ${emenda.requerente_processo || ''} ${emenda.cnpj_requerente_processo || ''} 
                ${emenda.numero_emenda || ''} 
                ${emenda.beneficiario || ''} 
                ${emenda.objeto || ''} 
                ${emenda.justificativa || ''} 
                ${emenda.objetivo_especifico || ''} 
                ${emenda.secretaria || ''} 
                ${emenda.bancada || ''} 
                ${emenda.vereador || ''} 
                ${emenda.acao || ''} 
                ${emenda.enquadramento || ''} ${emenda.enquadramento_codigo || ''} ${window.PrismaEnquadramentos ? window.PrismaEnquadramentos.rotuloDoRegistro(emenda) : ''}
                ${statusAtual}
                ${tipoExec}
                ${emenda.projeto_engenharia ? 'engenharia projeto' : ''}
                ${emenda.remanejada ? 'remanejada remanejamento' : ''}
                ${JSON.stringify(emenda.dados_formulario_pdf || {})}
                ${JSON.stringify(emenda.origem_coleta || {})}
            `.toLowerCase();
            
            const termosBusca = busca.split(' ').filter(t => t.trim() !== '');
            passaBusca = termosBusca.every(termo => textoBusca.includes(termo));
        }

        let passaAutor = true;
        if (autor === 'Bancada') passaAutor = (emenda.bancada && emenda.bancada.includes('Bancada'));
        if (autor === 'Individual') passaAutor = (emenda.bancada === 'Individual' || (emenda.bancada && !emenda.bancada.includes('Bancada')));

        let passaStatus = true;
        if (status === 'Cancelada') passaStatus = statusAtual.includes("CANCELADA");
        else if (status === 'Concluida') passaStatus = (etapaInfo.pct === 100 && !statusAtual.includes("CANCELADA"));
        else if (status === 'Em Andamento') passaStatus = (etapaInfo.pct < 100 && !statusAtual.includes("CANCELADA"));
        else if (status === 'Atrasada') passaStatus = isAtrasada(emenda, etapaInfo);

        let passaRemanejada = true;
        if (soRemanejadas) passaRemanejada = emenda.remanejada === true;
        
        let passaEngenharia = true;
        if (soEngenharia) passaEngenharia = emenda.projeto_engenharia === true;

        let passaEnquadramento = true;
        if (filtroEnquadramento === 'NAO_INFORMADO') {
            passaEnquadramento = !window.PrismaEnquadramentos.codigoDoRegistro(emenda);
        } else if (filtroEnquadramento) {
            passaEnquadramento = window.PrismaEnquadramentos.codigoDoRegistro(emenda) === filtroEnquadramento;
        }

        return passaAba && passaBusca && passaAutor && passaStatus && passaRemanejada && passaEngenharia && passaEnquadramento;
    });

    filtrados.sort((a, b) => {
        let valA, valB;
        let statusA = a.historico_status && a.historico_status.length > 0 ? a.historico_status[a.historico_status.length - 1].status : "";
        let statusB = b.historico_status && b.historico_status.length > 0 ? b.historico_status[b.historico_status.length - 1].status : "";
        let infoA = getEtapaInfo(statusA, a.tipo_execucao || "Direta");
        let infoB = getEtapaInfo(statusB, b.tipo_execucao || "Direta");

        if (currentSortColumn === 'progresso') {
            let isCanceladaA = statusA.includes("CANCELADA") ? 1 : 0;
            let isCanceladaB = statusB.includes("CANCELADA") ? 1 : 0;
            if (isCanceladaA !== isCanceladaB) return isCanceladaA - isCanceladaB;
            valA = infoA.pct; valB = infoB.pct;
        } else if (currentSortColumn === 'processo') {
            valA = parseInt((a.numero_processo || "0").replace(/\D/g, '')) || 0;
            valB = parseInt((b.numero_processo || "0").replace(/\D/g, '')) || 0;
        } else if (currentSortColumn === 'autor') {
            valA = (a.bancada || a.vereador || "").toLowerCase();
            valB = (b.bancada || b.vereador || "").toLowerCase();
        } else if (currentSortColumn === 'beneficiario') {
            valA = (a.beneficiario || "").toLowerCase();
            valB = (b.beneficiario || "").toLowerCase();
        } else if (currentSortColumn === 'valor') {
            valA = parseFloat(a.valor || 0);
            valB = parseFloat(b.valor || 0);
        }

        if (valA < valB) return currentSortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return currentSortDirection === 'asc' ? 1 : -1;
        return 0;
    });

    filtradosGlobais = filtrados;
    renderizarTabela(filtrados);
    atualizarVelocimetro(filtradosGlobais);
}

document.getElementById('filtro-busca').addEventListener('input', aplicarFiltrosEOrdenacao);
document.getElementById('filtro-autor').addEventListener('change', aplicarFiltrosEOrdenacao);
document.getElementById('filtro-status').addEventListener('change', aplicarFiltrosEOrdenacao);
document.getElementById('filtro-remanejada').addEventListener('change', aplicarFiltrosEOrdenacao);
document.getElementById('filtro-engenharia').addEventListener('change', aplicarFiltrosEOrdenacao);
const elFiltroEnquadramento = document.getElementById('filtro-enquadramento');
if (elFiltroEnquadramento) elFiltroEnquadramento.addEventListener('change', aplicarFiltrosEOrdenacao);

const btnAbaAtivas = document.getElementById('btn-aba-ativas');
const btnAbaFinalizadas = document.getElementById('btn-aba-finalizadas');

if (btnAbaAtivas && btnAbaFinalizadas) {
    btnAbaAtivas.addEventListener('click', () => {
        abaAtualTabela = 'ativas';
        btnAbaAtivas.className = "px-4 py-2 font-bold text-sm text-blue-400 border-b-2 border-blue-400 transition focus:outline-none";
        btnAbaFinalizadas.className = "px-4 py-2 font-bold text-sm text-slate-400 border-b-2 border-transparent hover:text-slate-200 transition focus:outline-none";
        document.getElementById('filtro-status').value = "";
        aplicarFiltrosEOrdenacao();
    });
    
    btnAbaFinalizadas.addEventListener('click', () => {
        abaAtualTabela = 'finalizadas';
        btnAbaFinalizadas.className = "px-4 py-2 font-bold text-sm text-blue-400 border-b-2 border-blue-400 transition focus:outline-none";
        btnAbaAtivas.className = "px-4 py-2 font-bold text-sm text-slate-400 border-b-2 border-transparent hover:text-slate-200 transition focus:outline-none";
        document.getElementById('filtro-status').value = "";
        aplicarFiltrosEOrdenacao();
    });
}

document.querySelectorAll('th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
        const column = th.getAttribute('data-sort');
        if (currentSortColumn === column) currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
        else { currentSortColumn = column; currentSortDirection = 'asc'; }
        
        document.querySelectorAll('th[data-sort] span').forEach(span => { span.textContent = '↕'; span.classList.remove('text-blue-400', 'opacity-100'); });
        const activeSpan = th.querySelector('span');
        activeSpan.textContent = currentSortDirection === 'asc' ? '↑' : '↓';
        activeSpan.classList.add('text-blue-400', 'opacity-100');
        aplicarFiltrosEOrdenacao();
    });
});

function renderizarTabela(dados) {
    if(!tabelaCorpo) return;
    tabelaCorpo.innerHTML = ''; 

    if (!dados || dados.length === 0) {
        tabelaCorpo.innerHTML = `<tr><td colspan="7" class="px-6 py-8 text-center text-slate-400">Nenhuma emenda encontrada.</td></tr>`;
        return;
    }

    const currentUserEmail = auth.currentUser ? auth.currentUser.email : "";
    const podeExcluir = ADMIN_EMAILS_EXCLUSAO.includes(currentUserEmail);

    dados.forEach(emenda => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-slate-700/30 transition border-b border-slate-700/50 last:border-0";
        
        const badgeRemanejada = emenda.remanejada ? `<span class="mt-1 px-2 py-0.5 inline-flex text-[10px] leading-4 font-bold rounded-md bg-purple-900/40 text-purple-400 border border-purple-800/50" title="Sofreu Remanejamento">🔄 Remanejada</span>` : '';
        const badgeEngenharia = emenda.projeto_engenharia ? `<span class="mt-1 ml-1 px-2 py-0.5 inline-flex text-[10px] leading-4 font-bold rounded-md bg-amber-900/40 text-amber-400 border border-amber-800/50" title="Exige Projeto de Engenharia">🏗️ Eng</span>` : '';
        const badgeGrupo = emenda.grupo_id ? `<span class="mt-1 ml-1 px-2 py-0.5 inline-flex text-[10px] leading-4 font-bold rounded-md bg-blue-900/40 text-blue-400 border border-blue-800/50" title="Unida com outras emendas">🔗 Unida</span>` : '';
        const prioridadeHtml = emenda.prioridade ? `<div class="text-xs font-semibold text-blue-400 mt-0.5" title="Ordem de Prioridade">⭐ ${emenda.prioridade}</div>` : '';

        const tipoExec = emenda.tipo_execucao || "Direta";
        
        let statusAtual = "Recepção e Cadastro da Emenda";
        if (emenda.historico_status && emenda.historico_status.length > 0) {
            statusAtual = emenda.historico_status[emenda.historico_status.length - 1].status;
        }

        const etapaInfo = getEtapaInfo(statusAtual, tipoExec);
        const validPct = etapaInfo && etapaInfo.pct !== undefined ? etapaInfo.pct : 0;
        const pctEsperado = calcularProgressoEsperado(tipoExec);
        
        const isCanceled = statusAtual.includes("CANCELADA");
        let progressBarColor = "bg-blue-500";
        if(isCanceled) progressBarColor = "bg-red-500";
        else if(validPct === 100) progressBarColor = "bg-green-500";
        else if(statusAtual.includes("Impedimento") || statusAtual.includes("Aguardando")) progressBarColor = "bg-orange-500";

        const atrasada = isAtrasada(emenda, etapaInfo);
        const badgeAtrasada = atrasada && !isCanceled && validPct < 100 ? `<span class="ml-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-900/40 text-red-400 border border-red-800/50" title="Emenda classificada como atrasada">❗ ATRASADA</span>` : '';

        if (isCanceled) tr.classList.add('opacity-60');

        const progressHtml = `
            <div class="flex items-center justify-between mb-1">
                <div class="flex items-center gap-2"><span class="text-[11px] font-bold text-slate-300">Atual: ${validPct}%</span>${!isCanceled ? `<span class="text-[10px] font-medium text-slate-500">Esp: ${pctEsperado}%</span>` : ''}</div>
                ${badgeAtrasada}
            </div>
            <div class="w-full bg-slate-700 rounded-full h-2.5 mb-1 border border-slate-600"><div class="${progressBarColor} h-2.5 rounded-full progress-bar-fill shadow-sm" style="width: ${validPct}%"></div></div>
            <div class="flex justify-between text-[10px] text-slate-400 mt-1"><span class="truncate max-w-full font-medium" title="${statusAtual}">${statusAtual}</span></div>
        `;

        const btnExcluirHtml = podeExcluir ? `<button type="button" class="btn-excluir flex items-center gap-1.5 px-3 py-1.5 bg-red-900/20 hover:bg-red-900/40 text-red-400 font-medium rounded-md transition text-xs shadow-sm border border-red-800/30" title="Excluir Emenda Definitivamente" data-id="${emenda.id}"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg> Excluir</button>` : '';

        tr.innerHTML = `
            <td class="px-6 py-4"><div class="text-sm font-bold text-slate-200">${emenda.numero_processo ? escaparHtmlAdmin(emenda.numero_processo) : 'Processo ainda não aberto'}</div>${emenda.numero_processo || emenda.link_processo_ipm ? `<a href="${escaparHtmlAdmin(emenda.link_processo_ipm && linkProcessoIpmValido(emenda.link_processo_ipm) ? emenda.link_processo_ipm : URL_CONSULTA_PROCESSO_IPM)}" target="_blank" rel="noopener noreferrer" data-copiar-consulta-processo="${escaparHtmlAdmin(dadosConsultaProcesso(emenda).texto)}" title="Abre a consulta oficial do IPM e copia processo + requerente para colar" class="text-[11px] text-blue-400 hover:underline">Processo digital IPM${emenda.numero_processo ? ' nº ' + escaparHtmlAdmin(emenda.numero_processo) : ''} — consultar trâmites e documentos</a><div class="text-[10px] text-slate-500">Requerente: ${escaparHtmlAdmin(dadosConsultaProcesso(emenda).requerente)}${dadosConsultaProcesso(emenda).numeroRequerente ? ' · CPF/CNPJ ' + escaparHtmlAdmin(dadosConsultaProcesso(emenda).numeroRequerente) : ''}</div>` : ''}<div class="text-xs text-slate-500">${emenda.numero_emenda || '-'}</div>${prioridadeHtml} ${badgeRemanejada} ${badgeEngenharia} ${badgeGrupo}</td>
            <td class="px-6 py-4"><div class="text-sm text-slate-200 font-medium">${emenda.bancada || '-'}</div><div class="text-xs text-slate-500">${emenda.vereador || '-'}</div></td>
            <td class="px-6 py-4"><div class="text-sm font-medium text-slate-300" title="${emenda.beneficiario}">${(emenda.beneficiario || '-').length > 25 ? (emenda.beneficiario || '-').substring(0,25) + '...' : (emenda.beneficiario || '-')}</div><div class="text-xs text-slate-500 font-mono mt-0.5">${tipoExec} • <span class="text-blue-400 font-bold">${emenda.secretaria || 'Sem Sec.'}</span><br><span class="text-[10px] text-slate-500">${window.PrismaEnquadramentos.rotuloDoRegistro(emenda)}</span></div></td>
            <td class="px-6 py-4 text-sm font-bold text-emerald-400 whitespace-nowrap">R$ ${(emenda.valor || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
            <td class="px-6 py-4 w-1/4">${progressHtml}</td>
            <td class="px-6 py-4 text-center"><div class="flex justify-center gap-2 flex-wrap">
                <button type="button" class="btn-visualizar flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-md transition text-xs shadow-sm border border-slate-600" title="Visualizar Detalhes" data-id="${emenda.id}"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg> Ver</button>
                <button type="button" class="btn-editar flex items-center gap-1.5 px-3 py-1.5 bg-blue-900/20 hover:bg-blue-900/40 text-blue-400 font-medium rounded-md transition text-xs shadow-sm border border-blue-800/30" title="Editar Emenda e Histórico" data-id="${emenda.id}"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg> Editar</button>
                <button type="button" class="btn-inativar flex items-center gap-1.5 px-3 py-1.5 bg-orange-900/20 hover:bg-orange-900/40 text-orange-400 font-medium rounded-md transition text-xs shadow-sm border border-orange-800/30" title="Cancelar Emenda (Manter Histórico)" data-id="${emenda.id}"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"></path></svg> Cancelar</button>
                ${btnExcluirHtml}
            </div></td>
        `;
        const isChecked = selecionadasGlobais.has(emenda.id) ? 'checked' : '';
        tr.innerHTML = `<td class="px-4 py-4 text-center"><input type="checkbox" class="check-emenda w-4 h-4 text-blue-600 bg-slate-800 border-slate-600 rounded focus:ring-blue-500 cursor-pointer" value="${emenda.id}" ${isChecked}></td>` + tr.innerHTML;
        tabelaCorpo.appendChild(tr);
    });

    document.querySelectorAll('.check-emenda').forEach(cb => { 
        cb.addEventListener('change', (e) => { 
            if(e.target.checked) selecionadasGlobais.add(e.target.value); 
            else selecionadasGlobais.delete(e.target.value); 
            verificarCheckTodos(); 
            atualizarVelocimetro(filtradosGlobais); 
        }); 
    });
    verificarCheckTodos();
}

function verificarCheckTodos() {
    const checkTodos = document.getElementById('check-todos');
    const checkboxes = document.querySelectorAll('.check-emenda');
    if(!checkTodos || checkboxes.length === 0) return;
    const totalVisiveis = checkboxes.length;
    const totalChecadas = document.querySelectorAll('.check-emenda:checked').length;
    checkTodos.checked = (totalVisiveis === totalChecadas && totalVisiveis > 0);
    checkTodos.indeterminate = (totalChecadas > 0 && totalChecadas < totalVisiveis);
}

const elCheckTodos = document.getElementById('check-todos');
if (elCheckTodos) {
    elCheckTodos.addEventListener('change', (e) => {
        const checkboxes = document.querySelectorAll('.check-emenda');
        const isChecked = e.target.checked;
        checkboxes.forEach(cb => { 
            cb.checked = isChecked; 
            if(isChecked) selecionadasGlobais.add(cb.value); 
            else selecionadasGlobais.delete(cb.value); 
        });
        atualizarVelocimetro(filtradosGlobais);
    });
}

function limparEFecharModal() {
    // --- DESTRAVAR EMENDA CONCORRENTE ---
    const elIdAtivo = document.getElementById('emenda_id');
    const btnSalvarAtivo = document.getElementById('btn-salvar');
    if (elIdAtivo && elIdAtivo.value && emendaOriginalSendoEditada && CICLO.pertenceAoCiclo(emendaOriginalSendoEditada) && btnSalvarAtivo && !btnSalvarAtivo.classList.contains('hidden')) {
        updateDoc(doc(db, "emendas", elIdAtivo.value), { lockedBy: null, lockedAt: null }).catch(()=>{});
    }

    if(modalEmenda) modalEmenda.classList.add('hidden');
    document.body.style.overflow = 'auto';
    const form = document.getElementById('form-emenda');
    if(form) form.reset();
    const elId = document.getElementById('emenda_id');
    if(elId) elId.value = '';
    historicoAtualDaEdicao = [];
    emendaOriginalSendoEditada = null;
    const inputDataOrigem = document.getElementById('nova_etapa_data_original');
    if(inputDataOrigem) inputDataOrigem.value = '';
    const inputUserOrigem = document.getElementById('nova_etapa_usuario_original');
    if(inputUserOrigem) inputUserOrigem.value = '';
    if(containerHistorico) containerHistorico.classList.add('hidden');
    renderizarDadosFormulario(null);
    atualizarVisibilidadeObjetoControle(null);
    if(containerVersoesRemanejamento) containerVersoesRemanejamento.classList.add('hidden');
    if(timelineLista) timelineLista.innerHTML = '';
    if(listaVersoesRemanejamento) listaVersoesRemanejamento.innerHTML = '';
    if(progressoText) { progressoText.textContent = "0% Concluído"; progressoText.classList.add('hidden'); }
    const formElements = document.querySelectorAll('#form-emenda input, #form-emenda select, #form-emenda textarea');
    formElements.forEach(el => el.disabled = false);
    if(btnSalvar) btnSalvar.classList.remove('hidden');
    const boxAdicionarEtapa = document.getElementById('box-adicionar-etapa');
    if(boxAdicionarEtapa) boxAdicionarEtapa.classList.remove('hidden');
    
    indexEditandoEtapa = -1;
    if(btnAdicionarEtapa) {
        btnAdicionarEtapa.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg> Atualizar Progresso`;
        btnAdicionarEtapa.classList.replace("bg-blue-600", "bg-indigo-600");
        btnAdicionarEtapa.classList.replace("border-blue-500", "border-indigo-500");
    }
}

if(btnFecharModal) btnFecharModal.addEventListener('click', limparEFecharModal);
if(btnCancelarModal) btnCancelarModal.addEventListener('click', limparEFecharModal);

if(btnNovaEmenda) {
    btnNovaEmenda.addEventListener('click', () => {
        limparEFecharModal(); 
        document.getElementById('modal-titulo').textContent = "Cadastrar Nova Emenda";
        if(selTipoExecucao) selTipoExecucao.value = "Direta";
        carregarOpcoesStatus("Direta");
        const dateInput = document.getElementById('nova_etapa_data');
        if(dateInput) dateInput.valueAsDate = new Date();
        
        const bannerGrupo = document.getElementById('banner-grupo');
        if(bannerGrupo) bannerGrupo.classList.add('hidden');
        
        if(modalEmenda) modalEmenda.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    });
}


// Regra Objeto × Objetivo (22/12/2026): o formulário só tem Justificativa e
// Objetivo Específico. O campo legado "objeto" é resumo do controle: quando
// igual ao objetivo, é derivado (some da tela e sincroniza ao salvar); quando
// diferente da justificativa e do objetivo, é histórico e continua visível
// como "Objeto resumido (controle)", sem ser sobrescrito pelo objetivo.
function normalizarTextoEmenda(v) { return String(v ?? '').trim().replace(/\s+/g, ' '); }
function objetoEhResumoHistorico(emenda) {
    const objeto = normalizarTextoEmenda(emenda?.objeto);
    if (!objeto) return false;
    return objeto !== normalizarTextoEmenda(emenda?.objetivo_especifico)
        && objeto !== normalizarTextoEmenda(emenda?.justificativa);
}
function objetoParaSalvar(original, objetoDigitado, objetivoDigitado) {
    // Novo cadastro ou objeto que era cópia do objetivo: deriva do objetivo.
    // Objeto histórico diferente: preserva o texto do campo de controle.
    if (!original || !objetoEhResumoHistorico(original)) return objetivoDigitado;
    return objetoDigitado;
}
function atualizarVisibilidadeObjetoControle(emenda) {
    const container = document.getElementById('container-objeto-controle');
    if (container) container.classList.toggle('hidden', !objetoEhResumoHistorico(emenda));
}

const URL_CONSULTA_PROCESSO_IPM = 'https://horizontina.atende.net/autoatendimento/servicos/consulta-de-processo-digital/detalhar/1';
const REQUERENTE_PADRAO_PROCESSO = 'Câmara Municipal de Vereadores';
const CNPJ_REQUERENTE_PADRAO_PROCESSO = '04.972.843/0001-00'; // Câmara de Horizontina, fonte PNCP
function dadosConsultaProcesso(emenda) {
    const processo = String(emenda?.numero_processo || '').trim();
    const requerente = String(emenda?.requerente_processo || REQUERENTE_PADRAO_PROCESSO).trim();
    const numeroRequerente = String(emenda?.cnpj_requerente_processo || emenda?.numero_requerente_processo || CNPJ_REQUERENTE_PADRAO_PROCESSO).trim();
    return { processo, requerente, numeroRequerente, texto: [processo && ('Número/ano: ' + processo), requerente && ('Requerente: ' + requerente), numeroRequerente && ('CPF/CNPJ do Requerente: ' + numeroRequerente)].filter(Boolean).join(' | ') };
}
function linkProcessoIpmValido(valor) {
    const v = String(valor ?? '').trim();
    if (!v) return true;
    try { return new URL(v).protocol === 'https:'; } catch (e) { return false; }
}
document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('[data-copiar-consulta-processo]');
    if (!a) return;
    const texto = a.getAttribute('data-copiar-consulta-processo');
    if (texto && navigator.clipboard) navigator.clipboard.writeText(texto).catch(() => {});
});
function escaparHtmlAdmin(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function valorFormulario(valor) {
    if (valor === null || valor === undefined || valor === '' || (Array.isArray(valor) && valor.length === 0)) {
        return '<span class="text-slate-500 italic">não consta no formulário</span>';
    }
    if (Array.isArray(valor)) return escaparHtmlAdmin(valor.join(', '));
    return escaparHtmlAdmin(valor);
}

function linhaFormulario(rotulo, valor) {
    return `<div class="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-1 sm:gap-3 py-1.5 border-b border-[#333537]/60 last:border-0"><dt class="text-[11px] font-semibold text-[#9aa0a6]">${escaparHtmlAdmin(rotulo)}</dt><dd class="text-xs text-[#e3e3e3] leading-relaxed break-words">${valorFormulario(valor)}</dd></div>`;
}

function secaoFormulario(titulo, linhas) {
    return `<div class="bg-[#17181a] border border-[#333537] rounded-2xl p-4"><h5 class="text-xs font-bold text-white mb-2">${escaparHtmlAdmin(titulo)}</h5><dl>${linhas.join('')}</dl></div>`;
}

function secaoCreditoFormulario(titulo, credito) {
    const c = credito || {};
    const codigoNome = (codigo, nome) => [codigo, nome].filter(Boolean).join(' — ');
    return secaoFormulario(titulo, [
        linhaFormulario('Órgão', codigoNome(c.orgao_codigo, c.orgao_nome)),
        linhaFormulario('Unidade orçamentária', codigoNome(c.unidade_codigo, c.unidade_nome)),
        linhaFormulario('Função', codigoNome(c.funcao_codigo, c.funcao_nome)),
        linhaFormulario('Subfunção', codigoNome(c.subfuncao_codigo, c.subfuncao_nome)),
        linhaFormulario('Programa', codigoNome(c.programa_codigo, c.programa_nome)),
        linhaFormulario('Ação', codigoNome(c.acao_codigo, c.acao_nome)),
        linhaFormulario('Elemento bruto no formulário', c.elemento_bruto),
        linhaFormulario('Elemento normalizado', codigoNome(c.elemento_formatado || c.elemento_codigo, c.elemento_nome)),
        linhaFormulario('Dotação / referência', c.referencia_dotacao),
        linhaFormulario('Vínculo / fonte', c.vinculo),
        linhaFormulario('Valor inicial da dotação', c.valor_inicial_formatado || (c.valor_inicial !== undefined && c.valor_inicial !== null && c.valor_inicial !== '' ? 'R$ ' + Number(c.valor_inicial).toLocaleString('pt-BR', {minimumFractionDigits: 2}) : ''))
    ]);
}

function renderizarDadosFormulario(emenda) {
    const container = document.getElementById('container-dados-formulario');
    const conteudo = document.getElementById('conteudo-dados-formulario');
    if (!container || !conteudo) return;
    if (!emenda) { container.classList.add('hidden'); conteudo.innerHTML = ''; return; }
    const dados = emenda.dados_formulario_pdf || {};
    const origem = emenda.origem_coleta || {};
    const signatarios = Array.isArray(dados.signatarios)
        ? dados.signatarios.map(item => {
            const texto = typeof item === 'string' ? item : (item && (item.nome || item.signatario || item.name)) || '';
            return String(texto).replace(/\b\d{3}\.?\*{3}\.?\*{3}-?\d{2}\b/g, '').replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '').trim();
        }).filter(Boolean)
        : [];
    const linkOrigem = typeof origem.url === 'string' && origem.url.startsWith('https://')
        ? `<a class="text-[#8ab4f8] underline break-all" href="${escaparHtmlAdmin(origem.url)}" target="_blank" rel="noopener noreferrer">Abrir arquivo de origem</a>`
        : '';
    const valorEmenda = emenda.valor !== undefined && emenda.valor !== null && emenda.valor !== ''
        ? 'R$ ' + Number(emenda.valor).toLocaleString('pt-BR', {minimumFractionDigits: 2}) : '';
    conteudo.innerHTML = [
        secaoFormulario('Identificação da emenda', [
            linhaFormulario('Número da emenda', emenda.numero_emenda),
            linhaFormulario('Projeto de lei', dados.projeto_lei),
            linhaFormulario('Tipo da emenda', dados.tipo_emenda),
            linhaFormulario('Autoria no formulário', dados.autoria_bruta),
            linhaFormulario('Vereador(a) no controle', emenda.vereador),
            linhaFormulario('Bancada no controle', emenda.bancada),
            linhaFormulario('Prioridade no formulário', dados.prioridade_bruta),
            linhaFormulario('Prioridade no controle', emenda.prioridade),
            linhaFormulario('Beneficiário', emenda.beneficiario),
            linhaFormulario('CNPJ(s) no formulário', dados.cnpjs),
            linhaFormulario('Secretaria executora/gestora', emenda.secretaria),
            linhaFormulario('Tipo de execução', emenda.tipo_execucao),
            linhaFormulario('Enquadramento no controle', window.PrismaEnquadramentos ? window.PrismaEnquadramentos.rotuloDoRegistro(emenda) : emenda.enquadramento),
            linhaFormulario('Valor da emenda', valorEmenda),
            linhaFormulario('Tipo de crédito', dados.credito_tipo),
            linhaFormulario('Data do documento', dados.data_documento)
        ]),
        secaoCreditoFormulario('Crédito orçamentário suplementado', dados.credito_suplementado),
        secaoCreditoFormulario('Crédito orçamentário reduzido', dados.credito_reduzido),
        secaoFormulario('Documento e origem da coleta', [
            linhaFormulario('Protocolo da Câmara (origem, não é processo no IPM)', origem.protocolo),
            linhaFormulario('Signatários (sem CPF)', signatarios),
            linhaFormulario('Código de autenticidade', dados.codigo_autenticidade || origem.codigo_autenticidade),
            linhaFormulario('Código de rodapé sem rótulo', origem.codigo_rodape_sem_rotulo),
            linhaFormulario('Chave de verificação da assinatura', origem.chave_verificacao),
            linhaFormulario('Hash da assinatura', origem.hash_assinatura),
            linhaFormulario('SHA-256 do arquivo coletado', origem.sha256),
            linhaFormulario('Diário Oficial', origem.diario),
            linhaFormulario('Página do Diário', origem.pagina_diario),
            linhaFormulario('Reapresentada', origem.reapresentada === true ? 'Sim' : (origem.reapresentada === false ? 'Não' : '')),
            linhaFormulario('Arquivo de origem', origem.arquivo_enviado || origem.arquivo),
            linhaFormulario('Fonte da coleta', origem.fonte),
            linhaFormulario('Histórico da coleta', origem.historico_diario),
            `<div class="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-1 sm:gap-3 py-1.5"><dt class="text-[11px] font-semibold text-[#9aa0a6]">Link do arquivo de origem</dt><dd class="text-xs text-[#e3e3e3] leading-relaxed break-words">${linkOrigem || valorFormulario('')}</dd></div>`
        ])
    ].join('');
    container.classList.remove('hidden');
}

function renderizarHistoricoNoModal() {
    if (!timelineLista) return;
    timelineLista.innerHTML = '';
    const tipoExec = selTipoExecucao ? selTipoExecucao.value : "Direta";
    if(!historicoAtualDaEdicao || historicoAtualDaEdicao.length === 0) {
        timelineLista.innerHTML = '<li class="text-sm text-slate-500 italic ml-4">Nenhum histórico registrado.</li>';
        if (progressoText) { progressoText.textContent = "0% Concluído"; progressoText.classList.remove('hidden'); }
        return;
    }
    
    const getDataReal = (et) => et.data_original ? new Date(et.data_original + "T00:00:00") : new Date(et.data + "T00:00:00");
    const historicoOrdenado = [...historicoAtualDaEdicao].sort((a, b) => getDataReal(a) - getDataReal(b));
    
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    historicoOrdenado.forEach((etapa, index) => {
        if (index === historicoOrdenado.length - 1) {
            try {
                const dataEtapa = getDataReal(etapa);
                dataEtapa.setHours(0, 0, 0, 0);
                const diffTime = Math.abs(hoje - dataEtapa);
                etapa.diasDesdeAnterior = Math.floor(diffTime / (1000 * 60 * 60 * 24));
            } catch(e) { etapa.diasDesdeAnterior = 0; }
        } else if (index === 0) { 
            etapa.diasDesdeAnterior = 0; 
        } else { 
            try { 
                const diffTime = Math.abs(getDataReal(etapa) - getDataReal(historicoOrdenado[index-1])); 
                etapa.diasDesdeAnterior = Math.floor(diffTime / (1000 * 60 * 60 * 24)); 
            } catch(e) { etapa.diasDesdeAnterior = 0; } 
        }
    });

    if (progressoText) {
        const ultimoStatus = historicoOrdenado[historicoOrdenado.length - 1].status;
        const etapaInfoAtual = getEtapaInfo(ultimoStatus, tipoExec);
        progressoText.textContent = `${etapaInfoAtual ? etapaInfoAtual.pct : 0}% Concluído`;
        progressoText.classList.remove('hidden');
    }
    
    const historicoReverso = [...historicoOrdenado].reverse();
    historicoReverso.forEach((etapa, index) => {
        let dataFormatada = etapa.data;
        try { const partes = etapa.data.split('-'); if(partes.length === 3) dataFormatada = `${partes[2]}/${partes[1]}/${partes[0]}`; } catch(e){}
        
        let dataChecagemStr = dataFormatada; 
        if (etapa.data_checagem) {
            try { const partes = etapa.data_checagem.split('-'); if(partes.length === 3) dataChecagemStr = `${partes[2]}/${partes[1]}/${partes[0]}`; } catch(e){}
        }

        let dataOriginalStr = dataFormatada;
        if (etapa.data_original) {
            try { const partes = etapa.data_original.split('-'); if(partes.length === 3) dataOriginalStr = `${partes[2]}/${partes[1]}/${partes[0]}`; } catch(e){}
        }

        const etapaInfo = getEtapaInfo(etapa.status, tipoExec);
        const validPct = etapaInfo ? etapaInfo.pct : 0;
        
        const isEtapaAtual = (index === 0); 
        let badgeDiasClass = isEtapaAtual 
            ? "text-[11px] font-bold text-red-400 bg-red-900/30 px-2 py-0.5 rounded-full shadow-sm border border-red-800/50" 
            : "text-[11px] font-bold text-orange-400 bg-orange-900/30 px-2 py-0.5 rounded-full shadow-sm border border-orange-800/50";
        
        let badgeDiasTexto = isEtapaAtual 
            ? `⏳ Parada há ${etapa.diasDesdeAnterior} dias`
            : `⏳ +${etapa.diasDesdeAnterior} dias`;

        const badgeDias = etapa.diasDesdeAnterior > 0 ? `<span class="ml-2 ${badgeDiasClass}" title="${isEtapaAtual ? 'Tempo na etapa atual até hoje' : 'Tempo gasto na etapa anterior'}">${badgeDiasTexto}</span>` : '';
        
        const infoUsuario = etapa.usuario ? `<span class="ml-2 text-[10px] text-slate-500 font-medium" title="Usuário do Sistema">👤 ${etapa.usuario}</span>` : '';
        const infoResponsavel = etapa.responsavel_etapa ? `<div class="text-xs text-slate-400 mt-1"><span class="font-semibold text-slate-300">Responsável:</span> ${etapa.responsavel_etapa}</div>` : '';
        const tagOrigem = etapa.usuario_original ? `<div class="text-[10px] text-emerald-400/90 font-medium mt-1.5 flex items-center gap-1"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"></path></svg> Origem: ${etapa.usuario_original} (${dataOriginalStr})</div>` : '';
        const tagChecagem = etapa.usuario_checagem ? `<div class="text-[10px] text-purple-400/90 font-medium mt-0.5 flex items-center gap-1"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg> Checado por: ${etapa.usuario_checagem} (${dataChecagemStr})</div>` : '';

        const indexReal = historicoAtualDaEdicao.indexOf(etapa);
        const isSomenteLeitura = document.getElementById('btn-salvar').classList.contains('hidden');
        
        const botoesAcaoHtml = isSomenteLeitura ? '' : `
            <div class="mt-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button type="button" class="btn-editar-etapa flex items-center gap-1 px-2 py-1 bg-slate-700 hover:bg-blue-600 text-white text-[10px] font-bold rounded shadow-sm transition" data-index="${indexReal}">✏️ Editar</button>
                <button type="button" class="btn-excluir-etapa flex items-center gap-1 px-2 py-1 bg-slate-700 hover:bg-red-600 text-white text-[10px] font-bold rounded shadow-sm transition" data-index="${indexReal}">🗑️ Excluir</button>
            </div>
        `;

        const li = document.createElement('li');
        li.className = "relative pl-6 timeline-item group";
        li.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-1">
                <div><span class="text-sm font-bold text-slate-200">${etapa.status}</span><span class="ml-2 text-[10px] font-bold text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">${validPct}%</span>${infoUsuario}</div>
                <div class="flex flex-wrap items-center mt-1 sm:mt-0 gap-2">
                    <div class="flex items-center"><span class="text-xs font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 shadow-sm">${dataFormatada}</span>${badgeDias}</div>
                    <div class="flex items-center"><span class="text-xs font-medium text-emerald-400 bg-emerald-900/20 px-2 py-0.5 rounded border border-emerald-800/50 shadow-sm whitespace-nowrap">Ação: ${dataOriginalStr}</span></div>
                </div>
            </div>
            ${infoResponsavel} ${tagOrigem} ${tagChecagem}
            <p class="text-sm text-slate-400 mt-1 bg-slate-900/50 p-2 rounded border border-slate-700/50">${etapa.observacao || '<i>Nenhuma observação adicional.</i>'}</p>
            ${botoesAcaoHtml}
        `;
        timelineLista.appendChild(li);
    });
}

if(timelineLista) {
    timelineLista.addEventListener('click', (e) => {
        const btnEdit = e.target.closest('.btn-editar-etapa');
        const btnDel = e.target.closest('.btn-excluir-etapa');
        
        if (btnDel) {
            const idx = btnDel.dataset.index;
            showConfirm("Deseja realmente remover esta etapa do histórico?", () => {
                historicoAtualDaEdicao.splice(idx, 1);
                renderizarHistoricoNoModal();
                showToast("Etapa removida temporariamente. Salve a emenda para confirmar.", "info");
            });
        }
        
        if (btnEdit) {
            const idx = btnEdit.dataset.index;
            const et = historicoAtualDaEdicao[idx];
            document.getElementById('nova_etapa_data').value = et.data || '';
            document.getElementById('nova_etapa_status').value = et.status || '';
            document.getElementById('nova_etapa_obs').value = et.observacao || '';
            document.getElementById('nova_etapa_responsavel').value = et.responsavel_etapa || '';
            document.getElementById('nova_etapa_data_original').value = et.data_original || '';
            document.getElementById('nova_etapa_usuario_original').value = et.usuario_original || '';
            
            indexEditandoEtapa = idx;
            if(btnAdicionarEtapa) {
                btnAdicionarEtapa.innerHTML = `💾 Salvar Alteração na Etapa`;
                btnAdicionarEtapa.classList.replace("bg-indigo-600", "bg-blue-600");
                btnAdicionarEtapa.classList.replace("border-indigo-500", "border-blue-500");
            }
            document.getElementById('nova_etapa_data').focus();
        }
    });
}

if(btnAdicionarEtapa) {
    btnAdicionarEtapa.addEventListener('click', () => {
        const dataEtapa = document.getElementById('nova_etapa_data').value;
        const statusEtapa = document.getElementById('nova_etapa_status').value;
        const obsEtapa = document.getElementById('nova_etapa_obs').value;
        const responsavelEtapa = document.getElementById('nova_etapa_responsavel').value;
        const dataOriginal = document.getElementById('nova_etapa_data_original').value;
        const usuarioOriginal = document.getElementById('nova_etapa_usuario_original').value;
        const dataChecagem = new Date().toISOString().split('T')[0];
        const usuarioLogado = auth.currentUser ? auth.currentUser.email.split('@')[0] : 'Administrador';

        if(!dataEtapa || !statusEtapa) { showToast("Preencha a data e o status para adicionar a etapa.", "warning"); return; }

        if (indexEditandoEtapa !== -1) {
            historicoAtualDaEdicao[indexEditandoEtapa] = {
                ...historicoAtualDaEdicao[indexEditandoEtapa],
                data: dataEtapa, status: statusEtapa, observacao: obsEtapa, responsavel_etapa: responsavelEtapa,
                data_original: dataOriginal, usuario_original: usuarioOriginal, data_checagem: dataChecagem, usuario_checagem: usuarioLogado
            };
            indexEditandoEtapa = -1;
            btnAdicionarEtapa.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg> Atualizar Progresso`;
            btnAdicionarEtapa.classList.replace("bg-blue-600", "bg-indigo-600");
            btnAdicionarEtapa.classList.replace("border-blue-500", "border-indigo-500");
            showToast("Etapa atualizada! Salve a emenda para confirmar.", "success");
        } else {
            historicoAtualDaEdicao.push({
                data: dataEtapa, status: statusEtapa, observacao: obsEtapa, responsavel_etapa: responsavelEtapa, usuario: auth.currentUser ? auth.currentUser.email : 'Administrador',
                data_original: dataOriginal, usuario_original: usuarioOriginal, data_checagem: dataChecagem, usuario_checagem: usuarioLogado
            });
            showToast("Etapa adicionada! Salve a emenda para confirmar.", "success");
        }

        document.getElementById('nova_etapa_obs').value = ''; 
        document.getElementById('nova_etapa_responsavel').value = ''; 
        document.getElementById('nova_etapa_data_original').value = ''; 
        document.getElementById('nova_etapa_usuario_original').value = '';
        renderizarHistoricoNoModal();
    });
}

if(tabelaCorpo) {
    tabelaCorpo.addEventListener('click', (e) => {
        const btnVisualizar = e.target.closest('.btn-visualizar');
        const btnEditar = e.target.closest('.btn-editar');
        const btnInativar = e.target.closest('.btn-inativar');
        const btnExcluir = e.target.closest('.btn-excluir');
        if (btnVisualizar) preencherModalEdicao(btnVisualizar.dataset.id, true);
        if (btnEditar) preencherModalEdicao(btnEditar.dataset.id, false);
        if (btnInativar) inativarEmenda(btnInativar.dataset.id);
        if (btnExcluir) excluirEmendaDefinitivamente(btnExcluir.dataset.id);
    });
}

function garantirOpcaoSelect(select, valor, rotulo) {
    if (!select || valor === null || valor === undefined || valor === '') return;
    const texto = String(valor);
    if (!Array.from(select.options).some(op => op.value === texto)) {
        const op = document.createElement('option');
        op.value = texto;
        op.textContent = (rotulo || texto) + ' (valor já cadastrado)';
        select.appendChild(op);
    }
    select.value = texto;
}

async function preencherModalEdicao(id, somenteLeitura = false) {
    const registroLocal = dadosEmendasGlobais.find(e => e.id === id);
    if (!registroLocal || !CICLO.pertenceAoCiclo(registroLocal)) {
        showToast("Registro fora do ciclo selecionado (" + CICLO.rotulo + "). Troque o ciclo para acessá-lo.", "error");
        return;
    }
    if (!somenteLeitura) {
        try {
            const docSnap = await getDoc(doc(db, "emendas", id));
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (!CICLO.pertenceAoCiclo(data)) {
                    showToast("Registro fora do ciclo selecionado (" + CICLO.rotulo + ").", "error");
                    return;
                }
                const usuarioAtual = auth.currentUser ? auth.currentUser.email : 'Admin';
                
                if (data.lockedBy && data.lockedBy !== usuarioAtual) {
                    const minutosPassados = (new Date().getTime() - new Date(data.lockedAt).getTime()) / 60000;
                    if (minutosPassados < 15) { 
                        showToast(`⚠️ EM USO: O usuário [${data.lockedBy}] está editando esta emenda agora. Aguarde.`, "error");
                        return;
                    }
                }
                
                await updateDoc(doc(db, "emendas", id), { lockedBy: usuarioAtual, lockedAt: new Date().toISOString() });
            }
        } catch (e) { 
            console.error("Erro ao checar trava", e); 
        }
    }

    limparEFecharModal(); 
    const emenda = dadosEmendasGlobais.find(e => e.id === id);
    if(!emenda) return;
    emendaOriginalSendoEditada = emenda; 

    const formElements = document.querySelectorAll('#form-emenda input, #form-emenda select, #form-emenda textarea');
    formElements.forEach(el => el.disabled = somenteLeitura);
    const boxAdicionarEtapa = document.getElementById('box-adicionar-etapa');

    if (somenteLeitura) { 
        document.getElementById('modal-titulo').textContent = "Detalhes da Emenda"; 
        if(btnSalvar) btnSalvar.classList.add('hidden'); 
        if(boxAdicionarEtapa) boxAdicionarEtapa.classList.add('hidden'); 
    } else { 
        document.getElementById('modal-titulo').textContent = "Editar Emenda e Histórico"; 
        if(btnSalvar) btnSalvar.classList.remove('hidden'); 
        if(boxAdicionarEtapa) boxAdicionarEtapa.classList.remove('hidden'); 
    }
    if (containerHistorico) containerHistorico.classList.remove('hidden');

    const bannerGrupo = document.getElementById('banner-grupo');
    if (bannerGrupo) {
        if (emenda.grupo_id) bannerGrupo.classList.remove('hidden');
        else bannerGrupo.classList.add('hidden');
    }

    document.getElementById('emenda_id').value = emenda.id;
    document.getElementById('num_processo').value = emenda.numero_processo || '';
    document.getElementById('link_processo_ipm').value = emenda.link_processo_ipm || '';
    document.getElementById('requerente_processo').value = emenda.requerente_processo || REQUERENTE_PADRAO_PROCESSO;
    document.getElementById('cnpj_requerente_processo').value = emenda.cnpj_requerente_processo || emenda.numero_requerente_processo || CNPJ_REQUERENTE_PADRAO_PROCESSO;
    document.getElementById('num_emenda').value = emenda.numero_emenda || '';
    let pri = emenda.prioridade || '';
    if (pri === '1º Primeiro') pri = '1º Primeira';
    garantirOpcaoSelect(document.getElementById('prioridade'), pri);

    garantirOpcaoSelect(document.getElementById('bancada'), emenda.bancada);
    garantirOpcaoSelect(document.getElementById('vereador'), emenda.vereador);

    const tipoExec = emenda.tipo_execucao || 'Direta';
    garantirOpcaoSelect(selTipoExecucao, tipoExec);
    carregarOpcoesStatus(tipoExec);

    garantirOpcaoSelect(document.getElementById('sec_executora'), emenda.secretaria);
    document.getElementById('beneficiario').value = emenda.beneficiario || '';
    window.PrismaEnquadramentos.preencherSelect(document.getElementById('enquadramento'));
    document.getElementById('enquadramento').value = emenda.enquadramento || '';
    if (emenda.enquadramento && document.getElementById('enquadramento').value !== emenda.enquadramento) { const op=document.createElement('option'); op.value=emenda.enquadramento; op.textContent=emenda.enquadramento+' (valor já cadastrado)'; document.getElementById('enquadramento').appendChild(op); document.getElementById('enquadramento').value=emenda.enquadramento; }
    document.getElementById('acao').value = emenda.acao || '';
    document.getElementById('dotacao').value = emenda.dotacao || '';
    document.getElementById('valor').value = emenda.valor || '';
    document.getElementById('objeto').value = emenda.objeto || '';
    document.getElementById('justificativa').value = emenda.justificativa || '';
    document.getElementById('objetivo_especifico').value = emenda.objetivo_especifico || '';
    atualizarVisibilidadeObjetoControle(emenda);
    renderizarDadosFormulario(emenda);
    
    const cbRemanejada = document.getElementById('remanejada'); if(cbRemanejada) cbRemanejada.checked = emenda.remanejada || false;
    const cbEng = document.getElementById('projeto_engenharia'); if(cbEng) cbEng.checked = emenda.projeto_engenharia || false;

    if (emenda.versoes_remanejamento && emenda.versoes_remanejamento.length > 0) {
        if(containerVersoesRemanejamento) containerVersoesRemanejamento.classList.remove('hidden');
        if(listaVersoesRemanejamento) {
            listaVersoesRemanejamento.innerHTML = '';
            emenda.versoes_remanejamento.forEach(v => {
                let dataF = new Date(v.data_alteracao).toLocaleDateString('pt-BR');
                listaVersoesRemanejamento.innerHTML += `
                    <div class="bg-indigo-900/20 border border-indigo-800/30 p-4 rounded-lg text-sm shadow-sm">
                        <div class="flex justify-between items-center mb-3 border-b border-indigo-800/30 pb-2">
                            <span class="font-bold text-indigo-400">Registrado em ${dataF}</span>
                            <span class="text-[10px] text-indigo-300 bg-indigo-900/50 border border-indigo-800/50 px-2 py-1 rounded font-medium">👤 ${v.usuario}</span>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div class="bg-slate-900/50 p-3 rounded border border-slate-700 opacity-75">
                                <h6 class="text-xs font-black text-red-400 uppercase mb-2">🔙 Como era antes:</h6>
                                <p class="mb-1 text-slate-300"><span class="font-medium text-slate-400">Beneficiário:</span> ${v.anterior.beneficiario}</p>
                                <p class="mb-1 text-slate-300"><span class="font-medium text-slate-400">Ação/Dotação:</span> ${v.anterior.acao} / ${v.anterior.dotacao}</p>
                                <p class="text-xs mt-2 text-slate-500 italic">${v.anterior.objeto}</p>
                            </div>
                            <div class="bg-slate-800 p-3 rounded border border-slate-600">
                                <h6 class="text-xs font-black text-green-400 uppercase mb-2">🆕 Como ficou:</h6>
                                <p class="mb-1 text-slate-200"><span class="font-medium text-slate-400">Beneficiário:</span> ${v.novo.beneficiario}</p>
                                <p class="mb-1 text-slate-200"><span class="font-medium text-slate-400">Ação/Dotação:</span> ${v.novo.acao} / ${v.novo.dotacao}</p>
                                <p class="text-xs mt-2 text-slate-300">${v.novo.objeto}</p>
                            </div>
                        </div>
                    </div>
                `;
            });
        }
    } else { 
        if(containerVersoesRemanejamento) containerVersoesRemanejamento.classList.add('hidden'); 
    }

    historicoAtualDaEdicao = emenda.historico_status ? [...emenda.historico_status] : [];
    const dateInput = document.getElementById('nova_etapa_data'); 
    if(dateInput) dateInput.valueAsDate = new Date();
    renderizarHistoricoNoModal();
    if(modalEmenda) modalEmenda.classList.remove('hidden'); 
    document.body.style.overflow = 'hidden';
}

function inativarEmenda(id) {
    showConfirm("Tem certeza que deseja marcar esta emenda como Cancelada?", async () => {
        const emenda = dadosEmendasGlobais.find(e => e.id === id);
        if(!emenda || !CICLO.pertenceAoCiclo(emenda)) { showToast("Registro fora do ciclo selecionado.", "error"); return; }
        const historico = emenda.historico_status || [];
        historico.push({ data: new Date().toISOString().split('T')[0], status: "Emenda CANCELADA", observacao: "Cancelada diretamente pelo painel", usuario: auth.currentUser ? auth.currentUser.email : 'Administrador' });

        try {
            const docRef = doc(db, "emendas", id);
            await updateDoc(docRef, { historico_status: historico, data_atualizacao: new Date().toISOString() });
            const index = dadosEmendasGlobais.findIndex(e => e.id === id);
            if(index !== -1) dadosEmendasGlobais[index].historico_status = historico;
            localStorage.setItem(cacheKeyAtual(), JSON.stringify(dadosEmendasGlobais));
            showToast("Emenda cancelada com sucesso.", "success");
            aplicarFiltrosEOrdenacao();
            const autorParaEmail = emenda.vereador !== "Nenhum (Emenda de Bancada)" ? emenda.vereador : emenda.bancada;
            enviarNotificacaoEmail(emenda.numero_processo, emenda.numero_emenda, autorParaEmail, "CANCELOU A EMENDA", "A emenda foi marcada como cancelada no sistema.");
        } catch (error) { showToast("Erro ao inativar.", "error"); }
    });
}

function excluirEmendaDefinitivamente(id) {
    showConfirm("EXCLUSÃO DEFINITIVA: Tem certeza que deseja apagar esta emenda e todo o seu histórico do banco de dados? Esta ação não pode ser desfeita.", async () => {
        try {
            const emendaExcluida = dadosEmendasGlobais.find(e => e.id === id);
            if (!emendaExcluida || !CICLO.pertenceAoCiclo(emendaExcluida)) { showToast("Registro fora do ciclo selecionado.", "error"); return; }
            await deleteDoc(doc(db, "emendas", id));
            dadosEmendasGlobais = dadosEmendasGlobais.filter(e => e.id !== id);
            localStorage.setItem(cacheKeyAtual(), JSON.stringify(dadosEmendasGlobais));
            showToast("Emenda excluída com sucesso do sistema.", "success");
            aplicarFiltrosEOrdenacao();
            if (emendaExcluida) {
                const autorParaEmail = emendaExcluida.vereador !== "Nenhum (Emenda de Bancada)" ? emendaExcluida.vereador : emendaExcluida.bancada;
                enviarNotificacaoEmail(emendaExcluida.numero_processo, emendaExcluida.numero_emenda, autorParaEmail, "EXCLUIU A EMENDA DEFINITIVAMENTE", "A emenda e todo o seu histórico foram apagados do banco de dados.");
            }
        } catch (error) { 
            console.error("Erro ao excluir documento: ", error); 
            showToast("Erro ao tentar excluir a emenda.", "error"); 
        }
    });
}

if(btnSalvar) {
    btnSalvar.addEventListener('click', async () => {
        const form = document.getElementById('form-emenda');
        if(!form.checkValidity()) { form.reportValidity(); return; }

        const idEdicao = document.getElementById('emenda_id').value;
        const tipoExec = selTipoExecucao ? selTipoExecucao.value : "Direta";
        if (idEdicao && (!emendaOriginalSendoEditada || !CICLO.pertenceAoCiclo(emendaOriginalSendoEditada))) {
            showToast("Edição bloqueada: registro fora do ciclo selecionado.", "error"); return;
        }
        if (!window.PrismaEnquadramentos.confirmarSeIncoerente(document.getElementById('enquadramento').value, tipoExec)) return;
        
        if (!linkProcessoIpmValido(document.getElementById('link_processo_ipm').value)) {
            showToast("Link do processo IPM inválido: cole uma URL https completa ou deixe em branco.", "error"); return;
        }
        const novaEmendaData = {
            numero_processo: document.getElementById('num_processo').value,
            link_processo_ipm: document.getElementById('link_processo_ipm').value.trim(),
            requerente_processo: document.getElementById('requerente_processo').value.trim() || REQUERENTE_PADRAO_PROCESSO,
            cnpj_requerente_processo: document.getElementById('cnpj_requerente_processo').value.trim() || CNPJ_REQUERENTE_PADRAO_PROCESSO,
            numero_emenda: document.getElementById('num_emenda').value,
            prioridade: document.getElementById('prioridade').value, 
            bancada: document.getElementById('bancada').value,
            vereador: document.getElementById('vereador').value, 
            secretaria: document.getElementById('sec_executora') ? document.getElementById('sec_executora').value : "",
            tipo_execucao: tipoExec, 
            beneficiario: document.getElementById('beneficiario').value, 
            enquadramento: document.getElementById('enquadramento').value,
            valor: parseFloat(document.getElementById('valor').value), 
            acao: document.getElementById('acao').value,
            dotacao: document.getElementById('dotacao').value, 
            objeto: objetoParaSalvar(idEdicao ? emendaOriginalSendoEditada : null, document.getElementById('objeto').value, document.getElementById('objetivo_especifico').value),
            justificativa: document.getElementById('justificativa').value,
            objetivo_especifico: document.getElementById('objetivo_especifico').value,
            remanejada: document.getElementById('remanejada').checked, 
            projeto_engenharia: document.getElementById('projeto_engenharia').checked,
            data_atualizacao: new Date().toISOString(),
            lockedBy: null,
            lockedAt: null,
            ...window.PrismaEnquadramentos.camposParaSalvar(document.getElementById('enquadramento').value)
        };
        Object.assign(novaEmendaData, CICLO.carimbar({}, idEdicao ? emendaOriginalSendoEditada : null));
        if (idEdicao && emendaOriginalSendoEditada) {
            // O formulário não edita estes campos importados. Reenviá-los no
            // update parcial impede que uma edição comum apague a origem do
            // PDF ou o protocolo da Câmara. Justificativa e objetivo são editáveis acima.
            ['dados_formulario_pdf', 'origem_coleta',
             '_chave_deduplicacao', '_origem', '_revisao_pendente', 'importado_em', 'importado_por']
                .forEach(campo => {
                    if (Object.prototype.hasOwnProperty.call(emendaOriginalSendoEditada, campo)) {
                        novaEmendaData[campo] = emendaOriginalSendoEditada[campo];
                    }
                });
        }

        const btnNormalText = btnSalvar.innerHTML;
        btnSalvar.innerHTML = `<svg class="animate-spin inline-block w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Salvando...`;
        btnSalvar.disabled = true;

        try {
            let emailAcao = ""; 
            let emailDetalhes = "";

            if (idEdicao && idEdicao.trim() !== '') {
                novaEmendaData.historico_status = historicoAtualDaEdicao;
                let versoesRemanejamento = emendaOriginalSendoEditada && emendaOriginalSendoEditada.versoes_remanejamento ? [...emendaOriginalSendoEditada.versoes_remanejamento] : [];
                emailAcao = "ATUALIZOU A EMENDA"; 
                emailDetalhes = `O histórico/dados básicos foram atualizados. Novo status atual: ${historicoAtualDaEdicao.length > 0 ? historicoAtualDaEdicao[historicoAtualDaEdicao.length-1].status : 'Desconhecido'}`;

                if (novaEmendaData.remanejada && emendaOriginalSendoEditada) {
                    const mudouEstrutura = (novaEmendaData.beneficiario !== emendaOriginalSendoEditada.beneficiario || novaEmendaData.acao !== emendaOriginalSendoEditada.acao || novaEmendaData.dotacao !== emendaOriginalSendoEditada.dotacao || novaEmendaData.objeto !== emendaOriginalSendoEditada.objeto);
                    if (mudouEstrutura) {
                        emailAcao = "REMANEJOU A EMENDA"; 
                        emailDetalhes = `Houve alteração na estrutura da emenda.<br><b>Era:</b> ${emendaOriginalSendoEditada.beneficiario} | Obj: ${emendaOriginalSendoEditada.objeto}<br><b>Ficou:</b> ${novaEmendaData.beneficiario} | Obj: ${novaEmendaData.objeto}`;
                        versoesRemanejamento.push({
                            data_alteracao: new Date().toISOString(), 
                            usuario: auth.currentUser ? auth.currentUser.email : 'Administrador',
                            anterior: { beneficiario: emendaOriginalSendoEditada.beneficiario || '-', acao: emendaOriginalSendoEditada.acao || '-', dotacao: emendaOriginalSendoEditada.dotacao || '-', objeto: emendaOriginalSendoEditada.objeto || '-' },
                            novo: { beneficiario: novaEmendaData.beneficiario || '-', acao: novaEmendaData.acao || '-', dotacao: novaEmendaData.dotacao || '-', objeto: novaEmendaData.objeto || '-' }
                        });
                    }
                }
                novaEmendaData.versoes_remanejamento = versoesRemanejamento;
                const docRef = doc(db, "emendas", idEdicao);
                await updateDoc(docRef, novaEmendaData);
                const index = dadosEmendasGlobais.findIndex(e => e.id === idEdicao);
                if(index !== -1) dadosEmendasGlobais[index] = { id: idEdicao, ...dadosEmendasGlobais[index], ...novaEmendaData };
                showToast("Emenda atualizada com sucesso!");
            } else {
                novaEmendaData.data_cadastro = new Date().toISOString();
                emailAcao = "CADASTROU NOVA EMENDA"; 
                emailDetalhes = `Beneficiário inicial: ${novaEmendaData.beneficiario}. Valor: R$ ${novaEmendaData.valor}`;
                novaEmendaData.historico_status = [{ data: new Date().toISOString().split('T')[0], status: "Recepção e Cadastro da Emenda", observacao: "Cadastro Inicial do Processo", usuario: auth.currentUser ? auth.currentUser.email : 'Administrador' }];
                const docRef = await addDoc(collection(db, "emendas"), novaEmendaData);
                dadosEmendasGlobais.push({ id: docRef.id, ...novaEmendaData });
                showToast("Nova emenda cadastrada com sucesso!");
            }

            // REPLICAR PARA GRUPO SE HOUVER
            if (emendaOriginalSendoEditada && emendaOriginalSendoEditada.grupo_id) {
                const grupoId = emendaOriginalSendoEditada.grupo_id;
                const siblings = CICLO.filtrarDoCiclo(dadosEmendasGlobais).filter(e => e.grupo_id === grupoId && e.id !== idEdicao);
                if (siblings.length > 0) {
                    const siblingPromises = siblings.map(sib => {
                        const updates = {
                            historico_status: novaEmendaData.historico_status,
                            beneficiario: novaEmendaData.beneficiario,
                            secretaria: novaEmendaData.secretaria,
                            tipo_execucao: novaEmendaData.tipo_execucao,
                            projeto_engenharia: novaEmendaData.projeto_engenharia,
                            data_atualizacao: new Date().toISOString()
                        };
                        return updateDoc(doc(db, "emendas", sib.id), updates);
                    });
                    await Promise.all(siblingPromises);
                    
                    siblings.forEach(sib => {
                        Object.assign(sib, {
                            historico_status: novaEmendaData.historico_status,
                            beneficiario: novaEmendaData.beneficiario,
                            secretaria: novaEmendaData.secretaria,
                            tipo_execucao: novaEmendaData.tipo_execucao,
                            projeto_engenharia: novaEmendaData.projeto_engenharia
                        });
                    });
                    showToast("Atualizações replicadas para as outras emendas do grupo!", "info");
                }
            }

            localStorage.setItem(cacheKeyAtual(), JSON.stringify(dadosEmendasGlobais));
            aplicarFiltrosEOrdenacao();
            const autorParaEmail = novaEmendaData.vereador !== "Nenhum (Emenda de Bancada)" ? novaEmendaData.vereador : novaEmendaData.bancada;
            enviarNotificacaoEmail(novaEmendaData.numero_processo, novaEmendaData.numero_emenda, autorParaEmail, emailAcao, emailDetalhes);
            limparEFecharModal(); 
        } catch (error) { 
            console.error(error); 
            showToast("Erro de conexão ao salvar.", "error"); 
        } finally { 
            btnSalvar.innerHTML = btnNormalText; 
            btnSalvar.disabled = false; 
        }
    });
}

let etapaConfigTipoAtual = 'Direta';
const modalEtapas = document.getElementById('modal-etapas-config');
const btnAbrirEtapas = document.getElementById('btn-abrir-config-etapas');
const btnFecharEtapas = document.getElementById('btn-fechar-etapas');
const btnCancelarEtapas = document.getElementById('btn-cancelar-etapas');
const btnSalvarEtapas = document.getElementById('btn-salvar-etapas');
const tbodyEtapas = document.getElementById('tbody-config-etapas');
const tabDireta = document.getElementById('tab-direta');
const tabIndireta = document.getElementById('tab-indireta');

function renderizarTabelaEtapasConfig() {
    if (!tbodyEtapas) return;
    tbodyEtapas.innerHTML = '';
    const lista = etapaConfigTipoAtual === 'Direta' ? ETAPAS_DIRETA : ETAPAS_INDIRETA;
    
    lista.forEach((etapa, idx) => {
        const disabledName = (idx === 0) ? 'readonly class="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-sm text-slate-500 cursor-not-allowed"' : 'class="w-full bg-slate-900 border border-slate-600 rounded p-1.5 text-sm text-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition"';
        
        tbodyEtapas.innerHTML += `
            <tr class="border-b border-slate-700/50 hover:bg-slate-800/30 transition">
                <td class="py-2 px-1 text-center font-bold text-slate-500">${etapa.id}</td>
                <td class="py-2 px-1"><input type="text" id="cfg_nome_${idx}" value="${etapa.status}" ${disabledName}></td>
                <td class="py-2 px-1"><input type="number" id="cfg_pct_${idx}" value="${etapa.pct}" min="0" max="100" class="w-full bg-slate-900 border border-slate-600 rounded p-1.5 text-sm text-center text-blue-400 font-bold focus:ring-1 focus:ring-blue-500 outline-none transition"></td>
                <td class="py-2 px-1"><input type="date" id="cfg_prazo_${idx}" value="${etapa.prazo || ''}" class="w-full bg-slate-900 border border-slate-600 rounded p-1.5 text-sm text-center text-slate-300 focus:ring-1 focus:ring-blue-500 outline-none transition [color-scheme:dark]"></td>
            </tr>
        `;
    });
}

function coletarDadosTabelaConfig() {
    const lista = etapaConfigTipoAtual === 'Direta' ? ETAPAS_DIRETA : ETAPAS_INDIRETA;
    lista.forEach((etapa, idx) => {
        const inputNome = document.getElementById(`cfg_nome_${idx}`);
        const inputPct = document.getElementById(`cfg_pct_${idx}`);
        const inputPrazo = document.getElementById(`cfg_prazo_${idx}`);
        
        if(inputNome) etapa.status = inputNome.value;
        if(inputPct) etapa.pct = Number(inputPct.value);
        if(inputPrazo) etapa.prazo = inputPrazo.value;
    });
}

if (btnAbrirEtapas && modalEtapas) {
    btnAbrirEtapas.addEventListener('click', () => {
        etapaConfigTipoAtual = 'Direta';
        if (tabDireta) tabDireta.className = "px-4 py-2 font-bold text-sm text-blue-400 border-b-2 border-blue-400 focus:outline-none";
        if (tabIndireta) tabIndireta.className = "px-4 py-2 font-bold text-sm text-slate-400 border-b-2 border-transparent hover:text-slate-200 focus:outline-none transition";
        renderizarTabelaEtapasConfig();
        modalEtapas.classList.remove('hidden');
    });
}

const fecharModalEtapas = () => {
    if (modalEtapas) modalEtapas.classList.add('hidden');
    carregarOpcoesStatus(selTipoExecucao ? selTipoExecucao.value : "Direta");
};

if (btnFecharEtapas) btnFecharEtapas.addEventListener('click', fecharModalEtapas);
if (btnCancelarEtapas) btnCancelarEtapas.addEventListener('click', fecharModalEtapas);

if (tabDireta) {
    tabDireta.addEventListener('click', () => {
        coletarDadosTabelaConfig();
        etapaConfigTipoAtual = 'Direta';
        tabDireta.className = "px-4 py-2 font-bold text-sm text-blue-400 border-b-2 border-blue-400 focus:outline-none";
        if (tabIndireta) tabIndireta.className = "px-4 py-2 font-bold text-sm text-slate-400 border-b-2 border-transparent hover:text-slate-200 focus:outline-none transition";
        renderizarTabelaEtapasConfig();
    });
}

if (tabIndireta) {
    tabIndireta.addEventListener('click', () => {
        coletarDadosTabelaConfig();
        etapaConfigTipoAtual = 'Indireta';
        tabIndireta.className = "px-4 py-2 font-bold text-sm text-blue-400 border-b-2 border-blue-400 focus:outline-none";
        if (tabDireta) tabDireta.className = "px-4 py-2 font-bold text-sm text-slate-400 border-b-2 border-transparent hover:text-slate-200 focus:outline-none transition";
        renderizarTabelaEtapasConfig();
    });
}

if (btnSalvarEtapas) {
    btnSalvarEtapas.addEventListener('click', async () => {
        coletarDadosTabelaConfig();
        const btnOriginal = btnSalvarEtapas.innerHTML;
        btnSalvarEtapas.innerHTML = 'Salvando...';
        btnSalvarEtapas.disabled = true;

        try {
            const configRef = doc(db, "configuracoes", "etapas");
            const payloadEtapas = {
                ciclos: { [CICLO.atual]: { direta: ETAPAS_DIRETA, indireta: ETAPAS_INDIRETA } },
                data_ultima_alteracao: new Date().toISOString(),
                usuario: auth.currentUser ? auth.currentUser.email : 'Administrador'
            };
            if (CICLO.atual === CICLO.PADRAO) {
                payloadEtapas.direta = ETAPAS_DIRETA;
                payloadEtapas.indireta = ETAPAS_INDIRETA;
            }
            await setDoc(configRef, payloadEtapas, { merge: true });
            
            showToast("Prazos e etapas atualizados com sucesso!", "success");
            fecharModalEtapas();
            
            if(filtradosGlobais.length > 0) {
                atualizarVelocimetro(filtradosGlobais);
                renderizarTabela(filtradosGlobais);
            }
        } catch (e) {
            console.error("Erro ao salvar etapas:", e);
            showToast("Erro de conexão ao salvar as etapas.", "error");
        } finally {
            btnSalvarEtapas.innerHTML = btnOriginal;
            btnSalvarEtapas.disabled = false;
        }
    });
}

function formatarNomeUsuario(email) {
    if (!email) return "Usuário";
    const parteAntesArroba = email.split('@')[0];
    const partes = parteAntesArroba.split(/[._-]/).filter(Boolean);
    if (partes.length > 0) {
        return partes.map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
    }
    return parteAntesArroba.charAt(0).toUpperCase() + parteAntesArroba.slice(1);
}

function verificarEExibirBoasVindas() {
    if (welcomeModalJaExibidoNestaSessao) return;
    const user = auth.currentUser;
    if (!user || !user.email) return;

    const modal = document.getElementById('welcome-modal');
    const elNome = document.getElementById('welcome-nome-usuario');
    const elListaEquipe = document.getElementById('welcome-lista-equipe');
    const elListaUsuario = document.getElementById('welcome-lista-usuario');
    const btnContinuar = document.getElementById('btn-welcome-continuar');
    if (!modal || !elNome || !elListaEquipe || !elListaUsuario) return;

    const emailAtual = user.email.toLowerCase();
    const loginUser = emailAtual.split('@')[0];
    const nomeFormatado = formatarNomeUsuario(user.email);
    elNome.textContent = nomeFormatado;

    let atividadesDoUsuario = [];
    let atividadesGerais = [];

    CICLO.filtrarDoCiclo(dadosEmendasGlobais).forEach(emenda => {
        const proc = emenda.numero_processo || emenda.numero_emenda || "Emenda";
        const ben = emenda.beneficiario || emenda.secretaria || "";

        if (emenda.historico_status && Array.isArray(emenda.historico_status)) {
            emenda.historico_status.forEach(et => {
                const autorAcao = (et.usuario_original || et.usuario_checagem || et.usuario || "").toLowerCase();
                const dataRaw = et.data_checagem || et.data_original || et.data || "";
                const autorFormatado = et.usuario_original || et.usuario_checagem || (et.usuario ? et.usuario.split('@')[0] : "Sistema");
                
                const item = {
                    processo: proc,
                    beneficiario: ben,
                    status: et.status || "Atualização",
                    obs: et.observacao || "",
                    data: dataRaw,
                    autor: autorFormatado,
                    ehDoUsuario: autorAcao.includes(loginUser) || autorAcao.includes(emailAtual)
                };

                if (item.ehDoUsuario) atividadesDoUsuario.push(item);
                atividadesGerais.push(item);
            });
        }

        if (emenda.versoes_remanejamento && Array.isArray(emenda.versoes_remanejamento)) {
            emenda.versoes_remanejamento.forEach(v => {
                const autorAcao = (v.usuario || "").toLowerCase();
                const dataRaw = v.data_alteracao ? v.data_alteracao.split('T')[0] : "";
                const autorFormatado = v.usuario ? v.usuario.split('@')[0] : "Administrador";
                
                const item = {
                    processo: proc,
                    beneficiario: ben,
                    status: "🔄 Remanejamento de Estrutura",
                    obs: `Para: ${v.novo?.beneficiario || 'Novo beneficiário'}`,
                    data: dataRaw,
                    autor: autorFormatado,
                    ehDoUsuario: autorAcao.includes(loginUser) || autorAcao.includes(emailAtual)
                };

                if (item.ehDoUsuario) atividadesDoUsuario.push(item);
                atividadesGerais.push(item);
            });
        }
    });

    const ordenarPorData = (a, b) => new Date(b.data || 0) - new Date(a.data || 0);
    atividadesDoUsuario.sort(ordenarPorData);
    atividadesGerais.sort(ordenarPorData);

    const formatarDataBR = (dataStr) => {
        if (!dataStr) return "-";
        try {
            const partes = dataStr.split('-');
            if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
        } catch(e) {}
        return dataStr;
    };

    // 1. Renderiza Últimas Movimentações da Equipe (Geral)
    const equipeParaExibir = atividadesGerais.slice(0, 3);
    elListaEquipe.innerHTML = '';
    if (equipeParaExibir.length === 0) {
        elListaEquipe.innerHTML = '<li class="text-slate-500 italic py-1.5">Nenhuma atividade recente registrada na equipe.</li>';
    } else {
        equipeParaExibir.forEach(act => {
            elListaEquipe.innerHTML += `
                <li class="bg-slate-800/80 p-2 rounded-lg border border-slate-700/70 hover:border-slate-600 transition">
                    <div class="flex justify-between items-center mb-1">
                        <span class="font-bold text-slate-200 text-xs truncate max-w-[240px]">${act.processo} <span class="font-normal text-slate-400 text-[11px]">(${act.beneficiario})</span></span>
                        <div class="flex items-center gap-1.5">
                            <span class="text-[10px] text-blue-300 bg-blue-900/40 border border-blue-800/50 px-1.5 py-0.5 rounded font-medium">👤 ${act.autor}</span>
                            <span class="text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded font-mono border border-slate-700">${formatarDataBR(act.data)}</span>
                        </div>
                    </div>
                    <div class="text-[11px] text-blue-400 font-medium truncate">${act.status}</div>
                    ${act.obs ? `<div class="text-[10px] text-slate-500 italic truncate mt-0.5">"${act.obs}"</div>` : ''}
                </li>
            `;
        });
    }

    // 2. Renderiza Últimas Movimentações do Usuário Logado (Pessoal)
    const usuarioParaExibir = atividadesDoUsuario.slice(0, 3);
    elListaUsuario.innerHTML = '';
    if (usuarioParaExibir.length === 0) {
        elListaUsuario.innerHTML = '<li class="text-slate-500 italic py-1.5">Você ainda não realizou alterações registradas nesta base.</li>';
    } else {
        usuarioParaExibir.forEach(act => {
            elListaUsuario.innerHTML += `
                <li class="bg-slate-800/80 p-2 rounded-lg border border-slate-700/70 hover:border-slate-600 transition">
                    <div class="flex justify-between items-center mb-1">
                        <span class="font-bold text-slate-200 text-xs truncate max-w-[240px]">${act.processo} <span class="font-normal text-slate-400 text-[11px]">(${act.beneficiario})</span></span>
                        <span class="text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded font-mono border border-slate-700">${formatarDataBR(act.data)}</span>
                    </div>
                    <div class="text-[11px] text-emerald-400 font-medium truncate">${act.status}</div>
                    ${act.obs ? `<div class="text-[10px] text-slate-500 italic truncate mt-0.5">"${act.obs}"</div>` : ''}
                </li>
            `;
        });
    }

    modal.classList.remove('hidden');
    welcomeModalJaExibidoNestaSessao = true;

    const fecharWelcomeModal = () => {
        modal.classList.add('hidden');
    };

    if (btnContinuar) btnContinuar.onclick = fecharWelcomeModal;
    modal.onclick = (e) => {
        if (e.target === modal) fecharWelcomeModal();
    };
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const modalWelcome = document.getElementById('welcome-modal');
        const modalEmend = document.getElementById('modal-emenda');
        const modalAviso = document.getElementById('confirm-modal');
        const modalConfig = document.getElementById('modal-etapas-config'); 
        
        if (modalWelcome && !modalWelcome.classList.contains('hidden')) modalWelcome.classList.add('hidden');
        if (modalEmend && !modalEmend.classList.contains('hidden')) limparEFecharModal();
        if (modalAviso && !modalAviso.classList.contains('hidden')) modalAviso.classList.add('hidden');
        if (modalConfig && !modalConfig.classList.contains('hidden')) {
             modalConfig.classList.add('hidden');
             document.body.style.overflow = 'auto';
        }
    }
});

const btnExportar = document.getElementById('btn-exportar-csv');
if (btnExportar) {
    btnExportar.addEventListener('click', () => {
        if (filtradosGlobais.length === 0) {
            showToast("Não há dados para exportar. A tabela está vazia.", "warning");
            return;
        }
        
        const celulaCsv = valor => '"' + String(valor ?? '').replace(/"/g, '""') + '"';
        const cabecalhoCsv = ["Ciclo","Processo","Requerente Processo","CPF/CNPJ Requerente","Link Processo IPM","Emenda","Prioridade","Autor","Secretaria","Beneficiario","EnquadramentoCodigo","Enquadramento","Valor (R$)","Progresso Atual","Status Atual","Objeto resumido (controle)","Justificativa","Objetivo Específico"];
        let csv = cabecalhoCsv.map(celulaCsv).join(";") + "\n";
        
        CICLO.filtrarDoCiclo(filtradosGlobais).forEach(e => {
            const tipoExec = e.tipo_execucao || "Direta";
            const status = e.historico_status && e.historico_status.length > 0 ? e.historico_status[e.historico_status.length - 1].status : "Aguardando Início";
            const pct = getEtapaInfo(status, tipoExec).pct || 0;
            const autor = e.vereador !== "Nenhum (Emenda de Bancada)" ? e.vereador : (e.bancada || '');
            const linhaCsv = [
                CICLO.atual, e.numero_processo || '', e.requerente_processo || REQUERENTE_PADRAO_PROCESSO, e.cnpj_requerente_processo || e.numero_requerente_processo || CNPJ_REQUERENTE_PADRAO_PROCESSO, e.link_processo_ipm || '', e.numero_emenda || '', e.prioridade || '',
                autor || '', e.secretaria || '', e.beneficiario || '',
                window.PrismaEnquadramentos.codigoDoRegistro(e) || "NAO_INFORMADO",
                window.PrismaEnquadramentos.rotuloDoRegistro(e),
                (e.valor || 0).toString().replace('.', ','), pct + '%', status,
                objetoEhResumoHistorico(e) ? e.objeto : '', e.justificativa || '', e.objetivo_especifico || ''
            ];
            csv += linhaCsv.map(celulaCsv).join(";") + "\n";
        });

        const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        const dataHoje = new Date().toISOString().split('T')[0];
        link.setAttribute("download", `Emendas_${CICLO.atual}_${dataHoje}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast("Planilha gerada com sucesso!", "success");
    });
}

const btnUnirEmendas = document.getElementById('btn-unir-emendas');
if(btnUnirEmendas) {
    btnUnirEmendas.addEventListener('click', () => {
        if(selecionadasGlobais.size < 2) {
            showToast("Selecione pelo menos 2 emendas na tabela para poder uni-las.", "warning");
            return;
        }
        
        showConfirm(`Deseja unir estas ${selecionadasGlobais.size} emendas? Elas passarão a compartilhar o mesmo Histórico e Situação a partir de agora.`, async () => {
            const arrayIds = Array.from(selecionadasGlobais).filter(id => dadosEmendasGlobais.some(e => e.id === id && CICLO.pertenceAoCiclo(e)));
            if (arrayIds.length < 2) { showToast("Seleção fora do ciclo selecionado.", "error"); return; }
            const grupoId = "GRP_" + CICLO.atual + "_" + new Date().getTime();
            const btnNormal = btnUnirEmendas.innerHTML;
            btnUnirEmendas.innerHTML = "Unindo..."; btnUnirEmendas.disabled = true;

            try {
                const batchPromises = arrayIds.map(id => updateDoc(doc(db, "emendas", id), { grupo_id: grupoId }));
                await Promise.all(batchPromises);

                arrayIds.forEach(id => {
                    const em = dadosEmendasGlobais.find(e => e.id === id);
                    if(em) em.grupo_id = grupoId;
                });

                localStorage.setItem(cacheKeyAtual(), JSON.stringify(dadosEmendasGlobais));
                aplicarFiltrosEOrdenacao();
                
                document.querySelectorAll('.check-emenda').forEach(cb => cb.checked = false);
                selecionadasGlobais.clear();
                verificarCheckTodos();

                showToast("Emendas unidas com sucesso! Edite qualquer uma delas para atualizar o grupo.", "success");
            } catch(e) {
                console.error(e);
                showToast("Erro ao tentar unir emendas.", "error");
            } finally {
                btnUnirEmendas.innerHTML = btnNormal; 
                btnUnirEmendas.disabled = false;
            }
        });
    });
}

const btnDesunir = document.getElementById('btn-desunir');
if(btnDesunir) {
    btnDesunir.addEventListener('click', () => {
        showConfirm("Deseja separar esta emenda do grupo? Ela voltará a ter atualizações independentes.", async () => {
            const idEdicao = document.getElementById('emenda_id').value;
            if(!idEdicao || !emendaOriginalSendoEditada || !CICLO.pertenceAoCiclo(emendaOriginalSendoEditada)) return;
            
            try {
                btnDesunir.disabled = true; 
                btnDesunir.textContent = "Separando...";
                await updateDoc(doc(db, "emendas", idEdicao), { grupo_id: null });
                
                const em = dadosEmendasGlobais.find(e => e.id === idEdicao);
                if(em) em.grupo_id = null;
                if(emendaOriginalSendoEditada) emendaOriginalSendoEditada.grupo_id = null;
                
                const bannerGrupo = document.getElementById('banner-grupo');
                if(bannerGrupo) bannerGrupo.classList.add('hidden');
                
                localStorage.setItem(cacheKeyAtual(), JSON.stringify(dadosEmendasGlobais));
                aplicarFiltrosEOrdenacao();
                showToast("Emenda desvinculada do grupo com sucesso.", "success");
            } catch(e) {
                console.error(e); 
                showToast("Erro ao separar emenda.", "error");
            } finally {
                btnDesunir.disabled = false; 
                btnDesunir.innerHTML = `<svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg> Desfazer União`;
            }
        });
    });
}