/* ==========================================================================
   GLOBAL SCOPE
   ========================================================================== */
let currentUser = null;
let cards = [];
let transactions = [];

let currentCardId = null;
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let dashMonth = new Date().getMonth();
let dashYear = new Date().getFullYear();
let saidasMonth = new Date().getMonth();
let saidasYear = new Date().getFullYear();

document.addEventListener("DOMContentLoaded", () => {
    // 1. TELA LOGIN
    if (document.getElementById('loginForm')) {
        initLoginSystem();
        return;
    }

    // 2. CHECK SESSION
    const session = localStorage.getItem('fin_session');
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    // 3. ADMIN
    if (session === 'admin') {
        if(document.getElementById('adminTableBody')) renderAdminPanel();
        else window.location.href = 'admin.html';
        return;
    }

    // 4. USER
    loadUserData(session);
    checkSubscription();
    
    // 5. INIT INTERFACE
    if (document.getElementById('view-dashboard')) {
        if(document.getElementById('transDate')) document.getElementById('transDate').valueAsDate = new Date();
        const now = new Date();
        if(document.getElementById('transTime')) document.getElementById('transTime').value = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        setupFormListeners();
        renderAll();
    }
});

/* ==========================================================================
   DADOS E SAVE
   ========================================================================== */
function loadUserData(userId) {
    const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
    currentUser = users.find(u => u.id == userId);
    if (currentUser) {
        cards = currentUser.cards || [];
        transactions = currentUser.transactions || [];
        const w = document.getElementById('userWelcome');
        if(w) w.innerText = `(${currentUser.username})`;
    } else {
        logout();
    }
}

function saveUserData() {
    if (!currentUser) return;
    const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
    const index = users.findIndex(u => u.id == currentUser.id);
    if (index > -1) {
        users[index].cards = cards;
        users[index].transactions = transactions;
        localStorage.setItem('fin_users', JSON.stringify(users));
        currentUser = users[index];
    }
}

function updateData() {
    saveUserData();
    renderAll();
}

function setupFormListeners() {
    const formTrans = document.getElementById('formTransaction');
    if (formTrans) {
        formTrans.addEventListener('submit', (e) => {
            e.preventDefault();
            const eid = document.getElementById('editTransId').value;
            if (eid) {
                const idx = transactions.findIndex(t => t.id == eid);
                if (idx > -1) transactions.splice(idx, 1);
            }
            
            const ty = document.getElementById('transType').value;
            let t = {
                id: eid ? Number(eid) : Date.now(),
                type: ty,
                desc: document.getElementById('transDesc').value,
                amount: Number(document.getElementById('transAmount').value),
                date: document.getElementById('transDate').value,
                time: document.getElementById('transTime').value
            };

            if (ty === 'saida') {
                t.method = document.getElementById('transMethod').value;
                if (['credito', 'debito'].includes(t.method)) t.cardId = document.getElementById('cardSelector').value;
                if (['credito', 'boleto'].includes(t.method)) t.installmentsTotal = Number(document.getElementById('numParcelas').value);
                if (t.method === 'credito' || t.method === 'boleto') t.installmentsPaid = 0;
            }

            transactions.push(t);
            updateData();
            window.closeModal('modalTransaction');
        });
    }

    const formCard = document.getElementById('formCard');
    if (formCard) {
        formCard.addEventListener('submit', (e) => {
            e.preventDefault();

            // 1. Pega o ID (se existir, é edição)
            const editId = document.getElementById('editCardId').value;

            // 2. Pega os valores dos campos
            const name = document.getElementById('cardName').value;
            const limit = Number(document.getElementById('cardLimit').value);
            const closing = Number(document.getElementById('cardClosingDay').value);
            const due = Number(document.getElementById('cardDueDay').value);
            const bank = document.getElementById('cardBank').value;

            if (editId) {
                // --- ATUALIZAR CARTÃO EXISTENTE ---
                // Procura o cartão pelo ID e atualiza os dados dele
                const index = cards.findIndex(c => c.id == editId);
                if (index > -1) {
                    cards[index].name = name;
                    cards[index].limit = limit;
                    cards[index].closingDay = closing;
                    cards[index].dueDay = due;
                    cards[index].bank = bank;
                }
            } else {
                // --- CRIAR NOVO CARTÃO ---
                cards.push({
                    id: Date.now(), // Gera um ID novo
                    name: name,
                    limit: limit,
                    closingDay: closing,
                    dueDay: due,
                    bank: bank
                });
            }

            updateData(); // Salva no banco e atualiza a tela
            window.closeModal('modalCard');
        });
    }
}

/* ==========================================================================
   FUNÇÕES GLOBAIS (WINDOW)
   ========================================================================== */
window.showView = function(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`view-${viewId}`).classList.add('active');
    const btnMap = {'dashboard':0, 'entradas':1, 'saidas':2, 'boletos':3, 'cartoes':4, 'investimentos':5, 'sobre':6};
    if(btnMap[viewId] !== undefined) document.querySelectorAll('.nav-btn')[btnMap[viewId]].classList.add('active');
    renderAll();
}

window.renderAll = function() {
    if(!currentUser) return;
    renderDashboard();
    renderEntradas();
    renderSaidas();
    renderBoletos();
    renderCartoes();
    renderInvestimentos();
}

window.logout = function() {
    localStorage.removeItem('fin_session');
    window.location.href = 'login.html';
}

window.openTransactionModal = function(ed=false) {
    document.getElementById('modalTransaction').classList.remove('hidden');
    document.getElementById('modalTitle').innerText = ed ? 'Editar' : 'Nova';
    document.getElementById('btnSaveTrans').innerText = ed ? 'Salvar' : 'Adicionar';
    const s = document.getElementById('cardSelector');
    s.innerHTML = '';
    cards.forEach(c => s.innerHTML += `<option value="${c.id}">${c.name}</option>`);
    
    if(!ed) {
        document.getElementById('formTransaction').reset();
        document.getElementById('editTransId').value = '';
        document.getElementById('transDate').valueAsDate = new Date();
        toggleFormFields();
    }
}

// Função unificada: Abre o modal para CRIAR (sem ID) ou EDITAR (com ID)
window.openCardModal = function(cardId = null) {
    const modal = document.getElementById('modalCard');
    const form = document.getElementById('formCard');
    
    // Elementos visuais (Título e Botão)
    const title = modal.querySelector('h2'); 
    const btn = form.querySelector('button[type="submit"]');

    modal.classList.remove('hidden');

    if (cardId) {
        // --- MODO EDIÇÃO ---
        const card = cards.find(c => c.id == cardId);
        if (card) {
            // Preenche os campos com os dados existentes
            document.getElementById('editCardId').value = card.id; // O Pulo do Gato: ID no input hidden
            document.getElementById('cardName').value = card.name;
            document.getElementById('cardLimit').value = card.limit;
            document.getElementById('cardClosingDay').value = card.closingDay;
            document.getElementById('cardDueDay').value = card.dueDay;
            document.getElementById('cardBank').value = card.bank;

            // Muda textos para indicar edição
            if(title) title.innerText = "Editar Cartão";
            if(btn) btn.innerText = "Salvar Alterações";
        }
    } else {
        // --- MODO CRIAÇÃO ---
        form.reset(); 
        document.getElementById('editCardId').value = ''; // Limpa o ID para não confundir

        // Muda textos para indicar criação
        if(title) title.innerText = "Novo Cartão";
        if(btn) btn.innerText = "Criar Cartão";
    }
}

window.closeModal = (id) => document.getElementById(id).classList.add('hidden');
window.openModal = (id) => document.getElementById(id).classList.remove('hidden'); // Admin

window.toggleFormFields = () => { document.getElementById('areaSaida').classList.toggle('hidden', document.getElementById('transType').value !== 'saida'); }
window.togglePaymentDetails = () => {
    const m = document.getElementById('transMethod').value;
    const c = document.getElementById('areaCartao');
    const p = document.getElementById('areaParcelas');
    c.classList.add('hidden'); p.classList.add('hidden');
    if (m === 'debito') c.classList.remove('hidden');
    if (m === 'credito') { c.classList.remove('hidden'); p.classList.remove('hidden'); document.getElementById('labelParcelas').innerText="Vezes"; }
    if (m === 'boleto') { p.classList.remove('hidden'); document.getElementById('labelParcelas').innerText="Qtd"; }
}

window.deleteTransaction = function(id) {
    if(confirm("Apagar?")) {
        const i = transactions.findIndex(t => t.id == id);
        if(i > -1) { transactions.splice(i, 1); updateData(); }
    }
}

// NOVA FUNÇÃO: DELETAR CARTÃO
window.deleteCard = function(id, event) {
    if(event) event.stopPropagation(); // Impede que o clique no lixo abra os detalhes do cartão
    if(confirm("Tem certeza que deseja apagar este cartão?")) {
        cards = cards.filter(c => c.id !== id);
        updateData();
    }
}

// NOVA FUNÇÃO: EDITAR CARTÃO (CHAMA O MODAL)
window.editCard = function(id, event) {
    if(event) event.stopPropagation(); // Impede abrir a fatura ao clicar no lápis
    window.openCardModal(id);
}

window.editTransaction = function(id) {
    const t = transactions.find(x => x.id == id);
    openTransactionModal(true);
    document.getElementById('editTransId').value = t.id;
    document.getElementById('transType').value = t.type;
    document.getElementById('transDesc').value = t.desc;
    document.getElementById('transAmount').value = t.amount;
    document.getElementById('transDate').value = t.date;
    document.getElementById('transTime').value = t.time;
    toggleFormFields();
    if(t.type === 'saida') {
        document.getElementById('transMethod').value = t.method;
        togglePaymentDetails();
        if(t.cardId) document.getElementById('cardSelector').value = t.cardId;
        if(t.installmentsTotal) document.getElementById('numParcelas').value = t.installmentsTotal;
    }
}

/* ==========================================================================
   RENDERIZADORES
   ========================================================================== */
function formatCurrency(val) { return Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function formatDateTime(d, t) { return `${new Date(d).toLocaleDateString('pt-BR')} <br><small style="color:var(--text-muted)">${t}</small>`; }
function checkInstallmentInMonth(t, viewMonth, viewYear, closingDay) {
    let [y, m, d] = t.date.split('-').map(Number);
    let pDate = new Date(y, m - 1, d);
    let sMonth = pDate.getMonth();
    let sYear = pDate.getFullYear();
    if (closingDay && pDate.getDate() > closingDay) { sMonth++; if (startMonth > 11) { sMonth = 0; sYear++; } }
    let diff = (viewYear - sYear) * 12 + (viewMonth - sMonth);
    if (diff >= 0 && diff < t.installmentsTotal) return { isMatch: true, parcelNumber: diff + 1, value: t.amount / t.installmentsTotal };
    return { isMatch: false };
}
function getCardUsage(cid) {
    let used = 0;
    transactions.forEach(t => {
        if (t.type === 'saida' && t.method === 'credito' && t.cardId == cid) {
            used += (t.amount / t.installmentsTotal) * (t.installmentsTotal - (t.installmentsPaid || 0));
        }
    }); return used;
}

// 1. Dashboard
window.changeDashboardMonth = (d) => { dashMonth += d; if(dashMonth>11){dashMonth=0;dashYear++} if(dashMonth<0){dashMonth=11;dashYear--} renderDashboard(); }
function renderDashboard() {
    const months = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
    document.getElementById('dashMonthLabel').innerText = `${months[dashMonth]} ${dashYear}`;
    let totIn=0, totOut=0, totInv=0;
    const tbody = document.getElementById('dashTable'); tbody.innerHTML='';
    let items = [];

    transactions.forEach(t => {
        const d = new Date(t.date);
        if (t.type === 'entrada') {
            if (d.getMonth() === dashMonth && d.getFullYear() === dashYear) { totIn += t.amount; items.push({...t, val: t.amount}); }
        } else if (t.type === 'investimento') {
            if (d.getMonth() === dashMonth && d.getFullYear() === dashYear) { totInv += t.amount; items.push({...t, val: t.amount}); }
        } else if (t.type === 'saida') {
            let check = false, cDay = 31;
            if (t.method === 'credito') { const c = cards.find(x => x.id == t.cardId); if(c) cDay = c.closingDay; check = true; }
            else if (t.method === 'boleto') { check = true; }

            if (check) {
                const match = checkInstallmentInMonth(t, dashMonth, dashYear, cDay);
                if (match.isMatch && (t.installmentsPaid || 0) >= match.parcelNumber) {
                    totOut += match.value;
                    items.push({...t, val: match.value, desc: `${t.desc} (${match.parcelNumber}/${t.installmentsTotal})`});
                }
            } else {
                if (d.getMonth() === dashMonth && d.getFullYear() === dashYear) { totOut += t.amount; items.push({...t, val: t.amount}); }
            }
        }
    });

    document.getElementById('dashEntradas').innerText = formatCurrency(totIn);
    document.getElementById('dashSaidas').innerText = formatCurrency(totOut);
    document.getElementById('dashInvest').innerText = formatCurrency(totInv);
    document.getElementById('dashSaldo').innerText = formatCurrency(totIn - totOut - totInv);
    
    if(items.length===0) tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px">Sem dados pagos.</td></tr>';
    else {
        items.forEach(i => {
            let color = i.type==='entrada'?'var(--green)':(i.type==='investimento'?'var(--primary)':'var(--red)');
            tbody.innerHTML += `<tr><td>${formatDateTime(i.date, i.time)}</td><td>${i.desc || i.description}</td><td>${i.type}</td><td style="color:${color}">${formatCurrency(i.val)}</td></tr>`;
        });
    }
}

// 2. Saídas
window.changeSaidasMonth = (d) => { saidasMonth += d; if(saidasMonth>11){saidasMonth=0;saidasYear++} if(saidasMonth<0){saidasMonth=11;saidasYear--} renderSaidas(); }
function renderSaidas() {
    const months = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
    document.getElementById('saidasMonthLabel').innerText = `${months[saidasMonth]} ${saidasYear}`;
    document.getElementById('lblTotalSaidasMes').innerText = months[saidasMonth];
    const tbody = document.getElementById('saidasTableBody'); tbody.innerHTML='';
    let tot=0;

    transactions.filter(t => t.type === 'saida').forEach(t => {
        const d = new Date(t.date);
        
        // Informativo
        if ((t.method==='credito'||t.method==='boleto') && d.getMonth()===saidasMonth && d.getFullYear()===saidasYear) {
            tbody.innerHTML += `<tr class="row-info"><td>${formatDateTime(t.date, t.time)}</td><td>${t.desc}</td><td><span class="badge-info">Registro</span></td><td>(${formatCurrency(t.amount)})</td><td><button class="action-btn btn-edit" onclick="editTransaction(${t.id})"><i class="ph ph-pencil-simple"></i></button></td></tr>`;
        }

        // Real
        let show = false, val = 0, det = t.method.toUpperCase();
        let cDay = 31;
        if(t.method === 'credito') { const c = cards.find(x => x.id == t.cardId); if(c) { cDay = c.closingDay; det = c.name; } }
        
        if (t.method === 'credito' || t.method === 'boleto') {
            const m = checkInstallmentInMonth(t, saidasMonth, saidasYear, cDay);
            if (m.isMatch && (t.installmentsPaid||0) >= m.parcelNumber) { show=true; val=m.value; det+=` (${m.parcelNumber}/${t.installmentsTotal})`; }
        } else {
            if (d.getMonth()===saidasMonth && d.getFullYear()===saidasYear) { show=true; val=t.amount; }
        }

        if (show) {
            tot+=val;
            tbody.innerHTML += `<tr><td>${formatDateTime(t.date, t.time)}</td><td>${t.desc}</td><td><small>${det}</small></td><td style="color:var(--red)">${formatCurrency(val)}</td><td>-</td></tr>`;
        }
    });
    document.getElementById('totalSaidasView').innerText = formatCurrency(tot);
}

// 3. Entradas, Investimentos, Boletos
function renderEntradas() {
    const tb = document.getElementById('entradasTableBody'); tb.innerHTML=''; let tot=0;
    transactions.filter(t=>t.type==='entrada').forEach(t=>{ tot+=t.amount; tb.innerHTML+=`<tr><td>${formatDateTime(t.date,t.time)}</td><td>${t.desc}</td><td style="color:var(--green)">${formatCurrency(t.amount)}</td><td><button class="action-btn btn-delete" onclick="deleteTransaction(${t.id})"><i class="ph ph-trash"></i></button></td></tr>`; });
    document.getElementById('totalEntradasView').innerText=formatCurrency(tot);
}
function renderInvestimentos() {
    const tb = document.getElementById('investimentosTableBody'); tb.innerHTML=''; let tot=0;
    transactions.filter(t=>t.type==='investimento').forEach(t=>{ tot+=t.amount; tb.innerHTML+=`<tr><td>${formatDateTime(t.date,t.time)}</td><td>${t.desc}</td><td style="color:var(--primary)">${formatCurrency(t.amount)}</td><td><button class="action-btn btn-delete" onclick="deleteTransaction(${t.id})"><i class="ph ph-trash"></i></button></td></tr>`; });
    document.getElementById('totalInvestido').innerText=formatCurrency(tot);
}
 function renderBoletos() { 
    const tb = document.getElementById('boletosTableBody'); 
    tb.innerHTML=''; 
    let totD=0, totP=0; 
    
    transactions.filter(t=>t.type==='saida'&&t.method==='boleto').forEach(t=>{ 
        const valP=t.amount/t.installmentsTotal; 
        const jp=valP*(t.installmentsPaid||0); 
        totD+=t.amount; totP+=jp; 
        
        let c=`<div class="checkbox-group">`; 
        for(let i=1;i<=t.installmentsTotal;i++){ 
            const pd=i<=(t.installmentsPaid||0); 
            c+=`<div class="boleto-check ${pd?'paid':''}" onclick="toggleBoleto(${t.id},${i})">${i}</div>`; 
        } 
        c+=`</div>`; 
        
        // Adicionada a coluna com o botão de deletar na linha abaixo
        tb.innerHTML+=`
        <tr>
            <td>${t.desc}</td>
            <td>${new Date(t.date).toLocaleDateString('pt-BR')}</td>
            <td>${c}</td>
            <td>${formatCurrency(valP)}</td>
            <td style="color:var(--red)">${formatCurrency(t.amount-jp)}</td>
            <td>
                <button class="action-btn btn-delete" onclick="deleteTransaction(${t.id})" title="Apagar Boleto">
                    <i class="ph ph-trash"></i>
                </button>
            </td>
        </tr>`; 
    }); 
    
    document.getElementById('boletoTotal').innerText=formatCurrency(totD); 
    document.getElementById('boletoPago').innerText=formatCurrency(totP); 
    document.getElementById('boletoRestante').innerText=formatCurrency(totD-totP); 
}
window.toggleBoleto = (id, idx) => { const t=transactions.find(x=>x.id===id); t.installmentsPaid=(t.installmentsPaid===idx)?idx-1:idx; updateData(); }

// 4. Cartões (COM BOTÕES DE EDITAR E DELETAR)
function renderCartoes() { 
    const ctn = document.getElementById('cardsContainer'); ctn.innerHTML=''; 
    cards.forEach(c=>{ 
        const u=getCardUsage(c.id); const a=c.limit-u; const p=Math.min((u/c.limit)*100,100); 
        ctn.innerHTML+=`
        <div class="credit-card bg-${c.bank}" onclick="openCardDetails(${c.id})">
            <div class="card-actions">
                <button class="card-btn-small btn-edit" onclick="editCard(${c.id}, event)" title="Editar">
                    <i class="ph ph-pencil-simple"></i>
                </button>
                <button class="card-btn-small btn-del" onclick="deleteCard(${c.id}, event)" title="Excluir">
                    <i class="ph ph-trash"></i>
                </button>
            </div>

            <div class="card-top"><span>${c.name}</span><i class="ph ph-list-magnifying-glass"></i></div>
            <div class="card-chip"></div>
            <div class="card-details">
                <h4>Limite: ${formatCurrency(c.limit)}</h4>
                <p>Uso: ${formatCurrency(u)}</p>
                <p>Disp: ${formatCurrency(a)}</p>
                <div class="limit-bar"><div class="limit-fill" style="width:${100-p}%"></div></div>
                <p style="margin-top:5px;font-size:0.7rem">Fecha ${c.closingDay}</p>
            </div>
        </div>`; 
    }); 
}
window.openCardDetails = (id) => { currentCardId=id; document.getElementById('modalCardDetails').classList.remove('hidden'); renderCardStatement(); }
window.changeCardMonth = (d) => { currentMonth+=d; if(currentMonth>11){currentMonth=0;currentYear++} if(currentMonth<0){currentMonth=11;currentYear--} renderCardStatement(); }
function renderCardStatement(){
    const c=cards.find(x=>x.id===currentCardId); const m=["Jan","Fev","Mar","Abr","Maio","Jun","Jul","Ago","Set","Out","Nov","Dez"];
    document.getElementById('currentMonthLabel').innerText=`${m[currentMonth]} ${currentYear}`; document.getElementById('cardDetailsHeader').innerHTML=`<h2>${c.name}</h2>`;
    const tb=document.getElementById('invoiceTableBody'); tb.innerHTML=''; let tot=0; let vis=[];
    transactions.forEach(t=>{ if(t.type==='saida'&&t.method==='credito'&&t.cardId==currentCardId) { const mat=checkInstallmentInMonth(t,currentMonth,currentYear,c.closingDay); if(mat.isMatch){ vis.push({t,...mat}); tot+=mat.value; } } });
    vis.forEach(v=>{ const isPaid = (v.t.installmentsPaid || 0) >= v.parcelNumber; const st = isPaid ? '<span style="color:var(--green)">Pago</span>' : 'Aberto'; tb.innerHTML+=`<tr><td>${new Date(v.t.date).toLocaleDateString('pt-BR')}</td><td>${v.t.desc}</td><td>${v.parcelNumber}/${v.t.installmentsTotal}</td><td style="color:var(--red)">${formatCurrency(v.value)}</td><td>${st}</td></tr>`; });
    document.getElementById('invoiceTotal').innerText=formatCurrency(tot);
    const btn=document.getElementById('btnPayInvoice'); const pen=vis.some(v=>(v.t.installmentsPaid||0)<v.parcelNumber);
    if(vis.length===0) btn.style.display='none'; else { btn.style.display='block'; if(!pen){btn.innerText="Fatura Paga";btn.classList.add('paid');btn.onclick=null;} else {btn.innerText="Pagar";btn.classList.remove('paid');btn.onclick=()=>payMonthInvoice(vis);} }
}
window.payCurrentInvoice = () => { const c = cards.find(x => x.id === currentCardId); let vis = []; transactions.forEach(t=>{ if(t.type==='saida'&&t.method==='credito'&&t.cardId==currentCardId) { const mat=checkInstallmentInMonth(t,currentMonth,currentYear,c.closingDay); if(mat.isMatch){ vis.push({t,...mat}); } } }); payMonthInvoice(vis); }
function payMonthInvoice(its){ if(!confirm("Pagar?"))return; its.forEach(i=>{if((i.t.installmentsPaid||0)<i.parcelNumber)i.t.installmentsPaid=i.parcelNumber}); updateData(); renderCardStatement(); }

// ==========================================================================
// 3. ADMINISTRAÇÃO E LOGIN (COM EDIÇÃO DE USUÁRIO)
// ==========================================================================

function initLoginSystem() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const u = document.getElementById('username').value;
            const p = document.getElementById('password').value;
            
            // Login Admin
            if (u === 'neguedri' && p === '@Vinte81219') { 
                localStorage.setItem('fin_session', 'admin'); 
                window.location.href = 'admin.html'; 
                return; 
            }
            
            // Login Usuário
            const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
            const user = users.find(usr => usr.username === u && usr.password === p);
            
            if (user) { 
                if (user.blocked) {
                    alert("Esta conta está bloqueada. Entre em contato com o administrador.");
                } else { 
                    localStorage.setItem('fin_session', user.id); 
                    window.location.href = 'index.html'; 
                } 
            } else { 
                alert("Usuário ou senha incorretos."); 
            }
        });
    }
}

function renderAdminPanel() {
    const tbody = document.getElementById('adminTableBody');
    if (!tbody) return; // Segurança caso não esteja na tela de admin

    const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
    tbody.innerHTML = '';

    users.forEach(u => {
        const exp = new Date(u.expiryDate);
        const isExpired = new Date() > exp;
        
        let statusLabel = '<span style="color:var(--green)">Ativo</span>';
        if (u.blocked) statusLabel = '<span style="color:var(--red)">Bloqueado</span>';
        else if (isExpired) statusLabel = '<span style="color:orange">Vencido</span>';

        tbody.innerHTML += `
            <tr>
                <td>${u.username}</td>
                <td>${u.password}</td>
                <td>${exp.toLocaleDateString('pt-BR')}</td>
                <td>${statusLabel}</td>
                <td>
                    <button class="action-btn" onclick="window.admEdit(${u.id})" title="Editar Dados">
                        <i class="ph ph-pencil-simple"></i>
                    </button>
                    <button class="action-btn" onclick="window.admRenew(${u.id})" title="Renovar (Pagou)">
                        <i class="ph ph-currency-dollar"></i>
                    </button>
                    <button class="action-btn" onclick="window.admBlock(${u.id})" title="Bloquear/Desbloquear">
                        <i class="ph ph-lock-key"></i>
                    </button>
                    <button class="action-btn btn-delete" onclick="window.admDel(${u.id})" title="Excluir">
                        <i class="ph ph-trash"></i>
                    </button>
                </td>
            </tr>`;
    });
}

// Funções Globais do Admin (Window)

// 1. EDITAR USUÁRIO (NOVO)
window.admEdit = function(id) {
    const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
    const user = users.find(u => u.id == id);
    if (user) {
        document.getElementById('editUserId').value = user.id;
        document.getElementById('editUsername').value = user.username;
        document.getElementById('editPassword').value = user.password;
        window.openModal('modalEditUser');
    }
};

// Listener do Formulário de Edição
const formEditUser = document.getElementById('formEditUser');
if (formEditUser) {
    formEditUser.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('editUserId').value;
        const newName = document.getElementById('editUsername').value;
        const newPass = document.getElementById('editPassword').value;

        const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
        const index = users.findIndex(u => u.id == id);

        if (index > -1) {
            users[index].username = newName;
            users[index].password = newPass;
            localStorage.setItem('fin_users', JSON.stringify(users));
            alert('Dados atualizados com sucesso!');
            window.closeModal('modalEditUser');
            renderAdminPanel();
        }
    });
}

// 2. RENOVAR
window.admRenew = function(id) { 
    const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
    const index = users.findIndex(x => x.id == id);
    
    if (index > -1) {
        if(confirm(`Confirmar pagamento do usuário ${users[index].username}?`)) {
            const currentExp = new Date(users[index].expiryDate);
            const now = new Date();
            const baseDate = (currentExp < now) ? now : currentExp;
            baseDate.setDate(baseDate.getDate() + 30);
            
            users[index].expiryDate = baseDate.toISOString();
            users[index].blocked = false;
            
            localStorage.setItem('fin_users', JSON.stringify(users));
            renderAdminPanel();
        }
    }
};

// 3. BLOQUEAR
window.admBlock = function(id) { 
    const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
    const index = users.findIndex(x => x.id == id);
    
    if (index > -1) {
        users[index].blocked = !users[index].blocked;
        localStorage.setItem('fin_users', JSON.stringify(users));
        renderAdminPanel();
    }
};

// 4. DELETAR
window.admDel = function(id) { 
    if (confirm('Tem certeza? Isso apagará todos os dados deste cliente permanentemente.')) {
        let users = JSON.parse(localStorage.getItem('fin_users') || '[]');
        users = users.filter(x => x.id != id);
        localStorage.setItem('fin_users', JSON.stringify(users));
        renderAdminPanel();
    }
};

// 5. CRIAR NOVO (Mantido)
const formNewUser = document.getElementById('formNewUser');
if (formNewUser) {
    formNewUser.addEventListener('submit', (e) => { 
        e.preventDefault(); 
        const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
        const exp = new Date(); 
        exp.setDate(exp.getDate() + 30);
        
        users.push({
            id: Date.now(), 
            username: document.getElementById('newUsername').value, 
            password: document.getElementById('newPassword').value, 
            expiryDate: exp.toISOString(), 
            blocked: false, 
            cards: [], 
            transactions: []
        });
        
        localStorage.setItem('fin_users', JSON.stringify(users));
        window.closeModal('modalNewUser');
        renderAdminPanel(); 
        formNewUser.reset();
    });
}

// Verificação de Assinatura
function checkSubscription() { 
    if (!currentUser) return; 
    
    const now = new Date().getTime(); 
    const exp = new Date(currentUser.expiryDate).getTime(); 
    const tolerance = 10 * 24 * 60 * 60 * 1000; 

    if (now > exp) { 
        if (now < (exp + tolerance)) { 
            if (!sessionStorage.getItem('msg_shown')) {
                alert('Olá,\nIdentificamos que o pagamento referente ao mês atual encontra-se vencido.\nPara continuar utilizando nossos serviços, regularize sua conta.\n\nAtenciosamente, Paulo Henrique F. Paula'); 
                sessionStorage.setItem('msg_shown', '1'); 
            } 
        } else { 
            alert('Sua conta está vencida há mais de 10 dias e foi bloqueada. Contate o suporte.'); 
            const users = JSON.parse(localStorage.getItem('fin_users') || '[]');
            const idx = users.findIndex(u => u.id == currentUser.id);
            if(idx > -1) {
                users[idx].blocked = true;
                localStorage.setItem('fin_users', JSON.stringify(users));
            }
            logout(); 
        } 
    } 
}