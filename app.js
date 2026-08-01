/**
 * Wedding Guest Check-in App Logic (Auto-Preload / No Local Import)
 */

// State
let guests = [];
let totalGuests = 0;
let checkedInCount = 0;

// DOM Elements
const searchInput = document.getElementById('search-input');
const guestList = document.getElementById('guest-list');
const emptyState = document.getElementById('empty-state');
const initialState = document.getElementById('initial-state');
const statsCounter = document.getElementById('stats-counter');
const toastContainer = document.getElementById('toast-container');
const initialText = document.getElementById('initial-text');

// DB Fetch Logic
async function loadFromDB() {
    try {
        const res = await fetch('/api/guests');
        if (res.ok) {
            const data = await res.json();
            if (data && data.length > 0) {
                guests = data;
                totalGuests = guests.length;
                checkedInCount = guests.filter(g => g.isCheckedIn).length;
                
                updateStats();
                
                // Render if there is an active search query (or initial state)
                renderList(searchInput.value.trim().toLowerCase());
                return true;
            } else {
                initialText.innerText = "No guests found. Please add wedding-guests.csv and reload.";
            }
        }
    } catch (e) {
        console.error("Failed to fetch from DB", e);
    }
    return false;
}

// Check for data on load and start polling
document.addEventListener('DOMContentLoaded', () => {
    initialText.innerText = "Loading guests...";
    loadFromDB().then(() => {
        initialText.innerText = "Start typing to search for a guest.";
    });
    
    // Poll every 10 seconds to sync with other iPads/laptops
    setInterval(() => {
        loadFromDB();
    }, 10000);
});

// Search Listener
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();
    renderList(query);
});

// Rendering Logic
function renderList(query) {
    guestList.innerHTML = '';
    
    if (!query) {
        initialState.classList.remove('hidden');
        emptyState.classList.add('hidden');
        return;
    }
    
    initialState.classList.add('hidden');

    const results = guests.filter(g => 
        g.searchString.includes(query)
    ).slice(0, 10);

    if (results.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        results.forEach(guest => {
            const li = document.createElement('li');
            li.className = 'p-5 flex flex-col md:flex-row md:items-center justify-between bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 transition-all duration-300 hover:shadow-[0_4px_20px_rgba(114,12,20,0.15)] group';
            
            const isChecked = guest.isCheckedIn;
            
            li.innerHTML = `
                <div class="flex flex-col">
                    <span class="text-2xl tracking-wide ${isChecked ? 'text-gray-400 font-medium' : 'text-brand-white font-semibold'}">${escapeHTML(guest.fullName)}</span>
                    ${guest.tableName ? `<span class="text-sm font-medium text-brand-primary mt-1 opacity-90 tracking-wide">${escapeHTML(guest.tableName)}</span>` : ''}
                    ${isChecked 
                        ? `<span class="text-sm text-brand-success mt-1.5 flex items-center gap-1.5 font-medium">
                             <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                             </svg> Checked In at ${formatTime(guest.checkInTime)}
                           </span>` 
                        : `<span class="text-sm text-gray-400 mt-1.5">Awaiting Check-in</span>`
                    }
                </div>
                <button 
                    onclick="checkIn('${guest.id}')" 
                    ${isChecked ? 'disabled' : ''}
                    class="mt-4 md:mt-0 px-8 py-3.5 rounded-xl font-bold tracking-wide transition-all duration-300 transform active:scale-95 
                           ${isChecked 
                               ? 'bg-white/5 text-gray-500 cursor-not-allowed border border-white/5 flex items-center justify-center gap-2' 
                               : 'bg-brand-primary hover:bg-[#a3141f] text-white shadow-[0_4px_20px_rgba(114,12,20,0.4)] hover:shadow-[0_4px_30px_rgba(114,12,20,0.7)] hover:-translate-y-0.5'
                           }">
                    ${isChecked ? `
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                        </svg> Checked In
                    ` : 'Check In Now'}
                </button>
            `;
            guestList.appendChild(li);
        });
    }
}

// Action Logic
window.checkIn = async function(id) {
    const guest = guests.find(g => g.id === id);
    if (!guest) return;

    if (guest.isCheckedIn) {
        showToast(`${guest.fullName} is already checked in.`, "error");
        return;
    }

    // Optimistic UI Update (feel instantaneous)
    guest.isCheckedIn = true;
    guest.checkInTime = new Date().toISOString();
    checkedInCount++;
    updateStats();
    renderList(searchInput.value.trim().toLowerCase());

    try {
        const res = await fetch('/api/checkin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        
        const data = await res.json();
        
        if (res.ok && data.success) {
            showToast(`${guest.fullName} checked in successfully!`, "success");
        } else {
            showToast(data.error || "Failed to check in.", "error");
            // If another device already checked them in, reload list and revert optimistic update if needed
            loadFromDB();
        }
    } catch (e) {
        console.error(e);
        showToast("Error connecting to database.", "error");
        loadFromDB(); // Sync back with DB
    }
};

function updateStats() {
    statsCounter.innerText = `${checkedInCount} / ${totalGuests}`;
}

// UI Utilities
function showToast(message, type = "success") {
    const toast = document.createElement('div');
    toast.style.pointerEvents = 'auto';
    
    const bgClass = type === 'success' ? 'bg-black/80 backdrop-blur-md border-brand-success' : 'bg-black/80 backdrop-blur-md border-brand-error';
    const textClass = type === 'success' ? 'text-brand-success' : 'text-brand-error';
    const icon = type === 'success' 
        ? `<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;

    toast.className = `toast-enter flex items-center gap-4 px-6 py-4 rounded-xl border-l-4 shadow-2xl ${bgClass} text-white`;
    toast.innerHTML = `
        <span class="${textClass}">${icon}</span>
        <span class="font-medium tracking-wide">${escapeHTML(message)}</span>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('toast-enter');
        toast.classList.add('toast-exit');
        toast.addEventListener('animationend', () => toast.remove());
    }, 4000);
}

function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag])
    );
}

function formatTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
