/**
 * Wedding Guest Check-in App Logic (Database Integrated for Vercel/Neon)
 */

// State
let guests = [];
let totalGuests = 0;
let checkedInCount = 0;

// DOM Elements
const uploadSection = document.getElementById('upload-section');
const fileInput = document.getElementById('file-upload');
const appSection = document.getElementById('app-section');
const searchInput = document.getElementById('search-input');
const guestList = document.getElementById('guest-list');
const emptyState = document.getElementById('empty-state');
const initialState = document.getElementById('initial-state');
const statsCounter = document.getElementById('stats-counter');
const toastContainer = document.getElementById('toast-container');
const resetBtn = document.getElementById('reset-btn');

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
                
                // Switch UI
                uploadSection.classList.add('hidden');
                appSection.classList.remove('hidden');
                appSection.classList.add('flex');
                
                // Render if there is an active search query (or initial state)
                renderList(searchInput.value.trim().toLowerCase());
                return true;
            } else {
                // DB is empty
                uploadSection.classList.remove('hidden');
                appSection.classList.add('hidden');
                appSection.classList.remove('flex');
            }
        }
    } catch (e) {
        console.error("Failed to fetch from DB", e);
    }
    return false;
}

// Check for data on load and start polling
document.addEventListener('DOMContentLoaded', () => {
    loadFromDB();
    // Poll every 10 seconds to sync with other iPads/laptops
    setInterval(() => {
        if (!uploadSection.classList.contains('hidden')) return; // Don't poll if uploading
        loadFromDB();
    }, 10000);
});

// Event Listeners for Reset
resetBtn.addEventListener('click', async () => {
    if (confirm("Are you sure you want to reset the database? This will erase all check-in data for EVERY device.")) {
        try {
            const res = await fetch('/api/reset', { method: 'POST' });
            if (res.ok) {
                guests = [];
                totalGuests = 0;
                checkedInCount = 0;
                
                uploadSection.classList.remove('hidden');
                appSection.classList.add('hidden');
                appSection.classList.remove('flex');
                
                fileInput.value = ""; // Reset file input
                searchInput.value = ""; // Reset search
                
                showToast("Database cleared.", "success");
            } else {
                showToast("Failed to reset DB.", "error");
            }
        } catch (e) {
            console.error(e);
            showToast("Error connecting to database.", "error");
        }
    }
});

// Event Listeners for Upload
uploadSection.addEventListener('click', () => fileInput.click());

uploadSection.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadSection.classList.add('border-brand-primary', 'bg-black/60');
});

uploadSection.addEventListener('dragleave', () => {
    uploadSection.classList.remove('border-brand-primary', 'bg-black/60');
});

uploadSection.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadSection.classList.remove('border-brand-primary', 'bg-black/60');
    if (e.dataTransfer.files.length) {
        handleFile(e.dataTransfer.files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) {
        handleFile(e.target.files[0]);
    }
});

// Search Listener
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();
    renderList(query);
});

// File Handling & Parsing using SheetJS
function handleFile(file) {
    // UI Loading state
    uploadSection.style.pointerEvents = 'none';
    uploadSection.style.opacity = '0.5';

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            
            // Assume first sheet
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            
            // Convert to JSON
            const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            await processData(json);
        } catch (error) {
            console.error(error);
            showToast("Failed to read file. Please ensure it is a valid Excel or CSV file.", "error");
            uploadSection.style.pointerEvents = 'auto';
            uploadSection.style.opacity = '1';
        }
    };
    reader.readAsArrayBuffer(file);
}

async function processData(rows) {
    if (rows.length < 2) {
        showToast("The file appears to be empty.", "error");
        uploadSection.style.pointerEvents = 'auto';
        uploadSection.style.opacity = '1';
        return;
    }

    // Attempt to identify columns based on headers (row 0)
    const headers = rows[0].map(h => String(h || "").toLowerCase().trim());
    
    let firstIdx = headers.findIndex(h => h.includes('first'));
    let lastIdx = headers.findIndex(h => h.includes('last'));
    let fullIdx = headers.findIndex(h => h.includes('full') || h.includes('name'));

    if (firstIdx === -1 && lastIdx === -1 && fullIdx !== -1) {
        // Only a full name column exists
    } else if (firstIdx === -1 && lastIdx === -1 && fullIdx === -1) {
        firstIdx = 0;
        lastIdx = 1;
    }

    let parsedGuests = [];
    
    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0 || row.every(cell => !cell)) continue;

        let firstName = firstIdx !== -1 ? (row[firstIdx] || "").toString().trim() : "";
        let lastName = lastIdx !== -1 ? (row[lastIdx] || "").toString().trim() : "";
        let fullName = fullIdx !== -1 ? (row[fullIdx] || "").toString().trim() : "";

        if (!fullName && (firstName || lastName)) {
            fullName = `${firstName} ${lastName}`.trim();
        }

        if (fullName) {
            fullName = fullName.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
            fullName = fullName.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');

            parsedGuests.push({
                id: `guest-${i}`,
                firstName,
                lastName,
                fullName,
                searchString: fullName.toLowerCase(),
                isCheckedIn: false,
                checkInTime: null
            });
        }
    }

    if (parsedGuests.length === 0) {
        showToast("No valid guests found in the file.", "error");
        uploadSection.style.pointerEvents = 'auto';
        uploadSection.style.opacity = '1';
        return;
    }

    try {
        const res = await fetch('/api/guests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(parsedGuests)
        });

        if (res.ok) {
            guests = parsedGuests;
            totalGuests = guests.length;
            checkedInCount = 0;
            updateStats();
            
            showToast(`Successfully saved ${totalGuests} guests to database!`, "success");
            
            uploadSection.classList.add('hidden');
            appSection.classList.remove('hidden');
            appSection.classList.add('flex');
            searchInput.focus();
        } else {
            showToast("Failed to save guests to DB.", "error");
        }
    } catch (e) {
        console.error(e);
        showToast("Error connecting to database.", "error");
    } finally {
        uploadSection.style.pointerEvents = 'auto';
        uploadSection.style.opacity = '1';
    }
}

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

    try {
        const res = await fetch('/api/checkin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        
        const data = await res.json();
        
        if (res.ok && data.success) {
            guest.isCheckedIn = true;
            guest.checkInTime = data.checkInTime;
            checkedInCount++;
            updateStats();
            showToast(`${guest.fullName} checked in successfully!`, "success");
            renderList(searchInput.value.trim().toLowerCase());
        } else {
            showToast(data.error || "Failed to check in.", "error");
            // If another device already checked them in, reload list
            if (res.status === 400) {
                loadFromDB();
            }
        }
    } catch (e) {
        console.error(e);
        showToast("Error connecting to database.", "error");
    }
};

function updateStats() {
    statsCounter.innerText = `${checkedInCount} / ${totalGuests}`;
}

// UI Utilities
function showToast(message, type = "success") {
    const toast = document.createElement('div');
    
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
