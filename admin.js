/**
 * Admin Dashboard Logic
 */

let guests = [];
let currentTab = 'all';

// DOM Elements
const statTotal = document.getElementById('stat-total');
const statChecked = document.getElementById('stat-checked');
const statAwaiting = document.getElementById('stat-awaiting');
const statNew = document.getElementById('stat-new');
const badgeChecked = document.getElementById('badge-checked');
const badgeAwaiting = document.getElementById('badge-awaiting');
const badgeNew = document.getElementById('badge-new');
const loadingState = document.getElementById('loading-state');
const toastContainer = document.getElementById('toast-container');

const viewAll = document.getElementById('view-all');
const allGuestsList = document.getElementById('all-guests-list');
const viewTables = document.getElementById('view-tables');
const tablesGrid = document.getElementById('tables-grid');
const tableFilter = document.getElementById('table-filter');
const viewCheckedIn = document.getElementById('view-checked-in');
const viewAwaiting = document.getElementById('view-awaiting');
const viewNew = document.getElementById('view-new');
const adminSearch = document.getElementById('admin-search');
const regTable = document.getElementById('reg-table');

// Search Listener
adminSearch.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();
    if (currentTab === 'all') {
        const filtered = guests.filter(g => g.searchString.includes(query));
        renderList(allGuestsList, filtered);
    }
});

// Filter Listener
tableFilter.addEventListener('change', (e) => {
    renderTables(tablesGrid, guests, e.target.value);
});

// Tab Navigation
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        currentTab = e.currentTarget.dataset.tab;
        renderCurrentTab();
    });
});

async function fetchGuests() {
    try {
        const res = await fetch('/api/guests');
        if (res.ok) {
            guests = await res.json();
            updateDashboard();
        }
    } catch (e) {
        console.error("Failed to fetch dashboard data", e);
        showToast("Connection error syncing dashboard.", "error");
    }
}

function updateDashboard() {
    // Hide loading
    loadingState.classList.add('hidden');
    
    // Calc stats
    const total = guests.length;
    const checked = guests.filter(g => g.isCheckedIn).length;
    const awaiting = total - checked;
    const newGuests = guests.filter(g => g.id && String(g.id).includes('guest-manual')).length;
    
    // Update DOM stats
    statTotal.innerText = total;
    statChecked.innerText = checked;
    statAwaiting.innerText = awaiting;
    statNew.innerText = newGuests;
    badgeChecked.innerText = checked;
    badgeAwaiting.innerText = awaiting;
    badgeNew.innerText = newGuests;
    
    // Populate select dropdowns once
    populateTableDropdowns();
    
    renderCurrentTab();
}

function populateTableDropdowns() {
    if (tableFilter.options.length > 1) return; // Already populated
    
    const uniqueTables = new Set();
    guests.forEach(g => {
        if (g.tableName && g.tableName !== 'Unassigned') {
            uniqueTables.add(g.tableName);
        }
    });
    
    const sortedTables = Array.from(uniqueTables).sort((a, b) => a.localeCompare(b));
    
    sortedTables.forEach(t => {
        const optFilter = document.createElement('option');
        optFilter.value = t;
        optFilter.textContent = t;
        tableFilter.appendChild(optFilter);
        
        const optReg = document.createElement('option');
        optReg.value = t;
        optReg.textContent = t;
        regTable.appendChild(optReg);
    });
}

function renderCurrentTab() {
    // Hide all views
    document.querySelectorAll('.view-panel').forEach(v => v.classList.add('hidden'));
    
    if (currentTab === 'all') {
        viewAll.classList.remove('hidden');
        const query = adminSearch.value.trim().toLowerCase();
        const filtered = query ? guests.filter(g => g.searchString.includes(query)) : guests;
        renderList(allGuestsList, filtered);
    } else if (currentTab === 'tables') {
        viewTables.classList.remove('hidden');
        renderTables(tablesGrid, guests, tableFilter.value);
    } else if (currentTab === 'checked-in') {
        viewCheckedIn.classList.remove('hidden');
        renderList(viewCheckedIn, guests.filter(g => g.isCheckedIn));
    } else if (currentTab === 'awaiting') {
        viewAwaiting.classList.remove('hidden');
        renderList(viewAwaiting, guests.filter(g => !g.isCheckedIn));
    } else if (currentTab === 'new') {
        viewNew.classList.remove('hidden');
        renderList(viewNew, guests.filter(g => g.id && String(g.id).includes('guest-manual')));
    }
}

function renderList(container, list) {
    container.innerHTML = '';
    
    if (list.length === 0) {
        container.innerHTML = `<div class="text-center text-gray-500 py-10">No guests in this category.</div>`;
        return;
    }
    
    list.forEach(guest => {
        const div = document.createElement('div');
        div.className = 'p-4 flex flex-col sm:flex-row sm:items-center justify-between bg-white border border-gray-200 rounded-xl hover:border-gray-300 hover:shadow-sm transition-all';
        
        const isChecked = guest.isCheckedIn;
        const isNew = guest.id && String(guest.id).includes('guest-manual');
        
        const tableBadge = guest.tableName ? `<span class="px-2 py-1 bg-gray-100 rounded text-xs text-brand-primary font-semibold tracking-wide ml-3 border border-gray-200">${escapeHTML(guest.tableName)}</span>` : '';
        const newBadge = isNew ? `<span class="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-bold tracking-wide ml-2 border border-blue-200">NEW</span>` : '';
        
        div.innerHTML = `
            <div class="flex items-center">
                <div>
                    <div class="flex items-center">
                        <span class="text-lg tracking-wide ${isChecked ? 'text-gray-500' : 'text-black font-black'}">${escapeHTML(guest.fullName)}</span>
                        ${newBadge}
                        ${tableBadge}
                    </div>
                    ${isChecked 
                        ? `<span class="text-xs text-brand-success mt-1 flex items-center gap-1 font-semibold">
                             Checked In at ${formatTime(guest.checkInTime)}
                           </span>` 
                        : `<span class="text-xs text-gray-500 mt-1 block font-medium">Awaiting Check-in</span>`
                    }
                </div>
            </div>
            <div class="flex gap-2 mt-3 sm:mt-0">
                ${!isChecked ? `
                    <button onclick="checkInAdmin('${guest.id}')" class="px-4 py-2 bg-brand-primary hover:bg-[#8a0f18] text-white text-xs font-bold rounded-lg transition-colors shadow-sm">
                        Check In
                    </button>
                ` : ''}
                ${isChecked ? `
                    <button onclick="undoCheckIn('${guest.id}')" class="px-4 py-2 bg-white hover:bg-red-50 text-red-600 hover:text-red-700 text-xs font-bold rounded-lg transition-colors border border-gray-200 hover:border-red-200">
                        Undo
                    </button>
                ` : ''}
            </div>
        `;
        container.appendChild(div);
    });
}

function renderTables(container, list, filterValue = 'all') {
    container.innerHTML = '';
    
    // Group by table
    const groups = {};
    list.forEach(g => {
        const t = g.tableName || 'Unassigned';
        if (!groups[t]) groups[t] = [];
        groups[t].push(g);
    });
    
    const sortedTables = Object.keys(groups).sort((a, b) => a.localeCompare(b));
    
    sortedTables.forEach(tableName => {
        if (filterValue !== 'all' && tableName !== filterValue) return;
        
        const tableGuests = groups[tableName];
        const checked = tableGuests.filter(g => g.isCheckedIn).length;
        const total = tableGuests.length;
        const percent = total > 0 ? Math.round((checked / total) * 100) : 0;
        
        const card = document.createElement('div');
        card.className = 'bg-white border border-gray-200 rounded-2xl p-5 hover:border-gray-300 hover:shadow-md transition-all flex flex-col gap-4';
        
        card.innerHTML = `
            <div class="flex justify-between items-start">
                <h4 class="text-lg font-black text-black truncate pr-2">${escapeHTML(tableName)}</h4>
                <span class="text-sm font-black ${checked === total ? 'text-brand-success' : 'text-brand-primary'}">${checked}/${total}</span>
            </div>
            
            <!-- Progress bar -->
            <div class="w-full h-2 bg-gray-100 rounded-full overflow-hidden border border-gray-200">
                <div class="h-full ${checked === total ? 'bg-brand-success' : 'bg-brand-primary'} transition-all duration-500" style="width: ${percent}%"></div>
            </div>
            
            <!-- Guest preview -->
            <div class="flex flex-col gap-1.5 mt-2 overflow-y-auto max-h-48 pr-2 custom-scroll">
                ${tableGuests.map(g => {
                    const isNew = g.id && String(g.id).includes('guest-manual');
                    const newDot = isNew ? `<span class="w-1.5 h-1.5 rounded-full bg-blue-500 mr-2 flex-shrink-0" title="Newly Registered"></span>` : '';
                    return `
                    <div class="flex justify-between text-sm items-center py-1 border-b border-gray-100 last:border-0 group/item">
                        <div class="flex items-center overflow-hidden pr-2">
                            ${newDot}
                            <span class="${g.isCheckedIn ? 'text-[#888888] line-through' : 'text-black font-bold'} truncate">${escapeHTML(g.fullName)}</span>
                        </div>
                        ${g.isCheckedIn 
                            ? `<svg class="w-4 h-4 text-brand-success flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>`
                            : `<button onclick="checkInAdmin('${g.id}')" class="text-xs px-2 py-0.5 bg-gray-100 hover:bg-brand-primary hover:text-white text-gray-500 rounded border border-gray-200 transition-colors font-bold opacity-0 group-hover/item:opacity-100 flex-shrink-0">Check In</button>`
                        }
                    </div>
                `}).join('')}
            </div>
        `;
        container.appendChild(card);
    });
}

window.checkInAdmin = async function(id) {
    try {
        const res = await fetch('/api/checkin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        
        if (res.ok) {
            showToast("Successfully checked in.", "success");
            fetchGuests();
        } else {
            showToast("Failed to check in.", "error");
        }
    } catch (e) {
        showToast("Network error.", "error");
    }
};

window.undoCheckIn = async function(id) {
    if (!confirm("Are you sure you want to undo this check-in?")) return;
    
    try {
        const res = await fetch('/api/undo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        
        if (res.ok) {
            showToast("Check-in undone.", "success");
            fetchGuests(); // Refresh instantly
        } else {
            showToast("Failed to undo check-in.", "error");
        }
    } catch (e) {
        showToast("Network error.", "error");
    }
};

// UI Utils
function showToast(message, type = "success") {
    const toast = document.createElement('div');
    const bgClass = type === 'success' ? 'bg-white border-brand-success' : 'bg-white border-brand-error';
    const textClass = type === 'success' ? 'text-brand-success' : 'text-brand-error';
    
    toast.className = `toast-enter flex items-center gap-3 px-5 py-3 rounded-xl border-l-4 shadow-xl ${bgClass} text-gray-900`;
    toast.innerHTML = `<span class="font-bold tracking-wide text-sm">${escapeHTML(message)}</span>`;
    
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.classList.remove('toast-enter');
        toast.classList.add('toast-exit');
        toast.addEventListener('animationend', () => toast.remove());
    }, 3000);
}

function escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag]));
}

function formatTime(dateString) {
    if (!dateString) return '';
    return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Modal Logic
window.openRegisterModal = function() {
    const modal = document.getElementById('register-modal');
    const content = document.getElementById('register-modal-content');
    modal.classList.remove('hidden');
    // slight delay for animation
    setTimeout(() => {
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
    }, 10);
    document.getElementById('reg-name').focus();
};

window.closeRegisterModal = function() {
    const modal = document.getElementById('register-modal');
    const content = document.getElementById('register-modal-content');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.getElementById('register-form').reset();
    }, 200);
};

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('reg-submit-btn');
    const name = document.getElementById('reg-name').value;
    const table = document.getElementById('reg-table').value;
    const autoCheckIn = document.getElementById('reg-checkin').checked;
    
    btn.disabled = true;
    btn.innerHTML = 'Saving...';
    
    try {
        const res = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fullName: name, tableName: table, autoCheckIn })
        });
        
        if (res.ok) {
            showToast("Guest registered successfully!", "success");
            closeRegisterModal();
            fetchGuests(); // Refresh instantly
        } else {
            showToast("Failed to register guest.", "error");
        }
    } catch (e) {
        showToast("Network error.", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Guest';
    }
});

// Close modal when clicking outside
document.getElementById('register-modal').addEventListener('click', (e) => {
    if (e.target.id === 'register-modal') closeRegisterModal();
});

// Init & Polling
document.addEventListener('DOMContentLoaded', () => {
    fetchGuests();
    setInterval(fetchGuests, 10000); // 10s polling
});
