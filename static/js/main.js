// ----------------------------------------------------
// AETHER DASHBOARD STATE
// ----------------------------------------------------
let usersState = [];
let deleteTargetId = null;

// DOM Elements
const userTableBody = document.getElementById('user-table-body');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');

// Stats Elements
const statTotalUsers = document.getElementById('stat-total-users');
const statAvgAge = document.getElementById('stat-avg-age');
const statDomains = document.getElementById('stat-domains');

// Modals & Forms
const userModal = document.getElementById('user-modal');
const modalTitle = document.getElementById('modal-title');
const userForm = document.getElementById('user-form');
const userIdInput = document.getElementById('user-id-input');
const userNameInput = document.getElementById('user-name');
const userEmailInput = document.getElementById('user-email');
const userAgeInput = document.getElementById('user-age');

const deleteModal = document.getElementById('delete-modal');
const deleteUserNameText = document.getElementById('delete-user-name');

// Buttons
const openAddModalBtn = document.getElementById('open-add-modal-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
const toastContainer = document.getElementById('toast-container');

// ----------------------------------------------------
// INITIAL LOAD & EVENT LISTENERS
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    fetchUsers();

    // Search events
    searchInput.addEventListener('input', handleSearch);
    clearSearchBtn.addEventListener('click', clearSearch);

    // Modal triggers
    openAddModalBtn.addEventListener('click', () => openModal());
    closeModalBtn.addEventListener('click', closeModal);
    cancelModalBtn.addEventListener('click', closeModal);

    // Form submit
    userForm.addEventListener('submit', handleFormSubmit);

    // Delete Modal triggers
    cancelDeleteBtn.addEventListener('click', closeDeleteModal);
    confirmDeleteBtn.addEventListener('click', handleUserDelete);
});

// ----------------------------------------------------
// API REQUESTS
// ----------------------------------------------------

// Fetch users
async function fetchUsers(query = '') {
    showTableLoading();
    try {
        const url = query ? `/api/users?q=${encodeURIComponent(query)}` : '/api/users';
        const response = await fetch(url);
        if (!response.ok) throw new Error('Could not fetch user list.');
        
        usersState = await response.json();
        renderUsers(usersState);
        updateStats(usersState);
    } catch (error) {
        showToast(error.message, 'error');
        showTableError();
    }
}

// ----------------------------------------------------
// RENDER & DOM OPERATIONS
// ----------------------------------------------------

function renderUsers(users) {
    userTableBody.innerHTML = '';
    
    if (users.length === 0) {
        userTableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">
                        <div class="empty-state-icon"><i class="fa-regular fa-folder-open"></i></div>
                        <h3>No users found</h3>
                        <p>Try refining your search query or add a new user record.</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    users.forEach(user => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>#${user.id}</strong></td>
            <td>
                <div style="font-weight: 600; color: var(--text-light);">${escapeHTML(user.name)}</div>
            </td>
            <td><span style="opacity: 0.85;">${escapeHTML(user.email)}</span></td>
            <td>
                <span class="user-age-badge" style="background: rgba(255,255,255,0.06); padding: 4px 10px; border-radius: 20px; font-size: 13px;">
                    ${user.age !== null ? user.age : '<em style="color:var(--text-muted)">N/A</em>'}
                </span>
            </td>
            <td>
                <div class="actions-cell">
                    <button class="btn-icon btn-edit" title="Edit User" onclick="openModal(${user.id})">
                        <i class="fa-regular fa-pen-to-square"></i>
                    </button>
                    <button class="btn-icon btn-delete" title="Delete User" onclick="openDeleteConfirm(${user.id}, '${escapeQuote(user.name)}')">
                        <i class="fa-regular fa-trash-can"></i>
                    </button>
                </div>
            </td>
        `;
        userTableBody.appendChild(tr);
    });
}

function updateStats(users) {
    // Total users count
    statTotalUsers.innerText = users.length;

    // Average age calculation
    const usersWithAge = users.filter(u => u.age !== null && u.age !== undefined);
    if (usersWithAge.length > 0) {
        const sumAge = usersWithAge.reduce((sum, u) => sum + u.age, 0);
        statAvgAge.innerText = (sumAge / usersWithAge.length).toFixed(1);
    } else {
        statAvgAge.innerText = 'N/A';
    }

    // Unique domains count
    const domains = new Set();
    users.forEach(u => {
        if (u.email && u.email.includes('@')) {
            const domain = u.email.split('@')[1];
            if (domain) domains.add(domain.toLowerCase());
        }
    });
    statDomains.innerText = domains.size;
}

// ----------------------------------------------------
// SEARCH & FILTER LOGIC (Real-time & Debounced)
// ----------------------------------------------------
let searchTimeout;
function handleSearch(e) {
    const query = e.target.value.trim();
    
    // Toggle clear search button visibility
    clearSearchBtn.style.display = query ? 'block' : 'none';

    // Debounce database request to avoid spamming SQLite during typing
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        fetchUsers(query);
    }, 250);
}

function clearSearch() {
    searchInput.value = '';
    clearSearchBtn.style.display = 'none';
    fetchUsers();
}

// ----------------------------------------------------
// ADD & EDIT MODAL SYSTEM
// ----------------------------------------------------
function openModal(id = null) {
    userForm.reset();
    
    if (id) {
        // Edit Mode
        const user = usersState.find(u => u.id === id);
        if (!user) return;
        
        modalTitle.innerText = "Edit User Details";
        userIdInput.value = user.id;
        userNameInput.value = user.name;
        userEmailInput.value = user.email;
        userAgeInput.value = user.age !== null ? user.age : '';
    } else {
        // Create Mode
        modalTitle.innerText = "Add New User";
        userIdInput.value = '';
    }

    userModal.classList.add('active');
}

function closeModal() {
    userModal.classList.remove('active');
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const id = userIdInput.value;
    const userData = {
        name: userNameInput.value.trim(),
        email: userEmailInput.value.trim(),
        age: userAgeInput.value ? parseInt(userAgeInput.value) : null
    };

    const isEdit = !!id;
    const url = isEdit ? `/api/users/${id}` : '/api/users';
    const method = isEdit ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Server returned an error.');
        }

        showToast(
            isEdit ? `User details updated successfully!` : `User added successfully!`,
            'success'
        );
        
        closeModal();
        fetchUsers(searchInput.value.trim()); // Refresh current list with current query
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// ----------------------------------------------------
// DELETE USER MODAL SYSTEM
// ----------------------------------------------------
function openDeleteConfirm(id, name) {
    deleteTargetId = id;
    deleteUserNameText.innerText = name;
    deleteModal.classList.add('active');
}

function closeDeleteModal() {
    deleteModal.classList.remove('active');
    deleteTargetId = null;
}

async function handleUserDelete() {
    if (!deleteTargetId) return;

    try {
        const response = await fetch(`/api/users/${deleteTargetId}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Could not delete user.');
        }

        showToast(`User successfully deleted!`, 'info');
        closeDeleteModal();
        fetchUsers(searchInput.value.trim()); // Refresh current list
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// ----------------------------------------------------
// UTILITY FUNCTIONS
// ----------------------------------------------------

function showTableLoading() {
    userTableBody.innerHTML = `
        <tr class="table-loading">
            <td colspan="5">
                <div class="spinner-container">
                    <div class="spinner"></div>
                    <p>Updating view...</p>
                </div>
            </td>
        </tr>
    `;
}

function showTableError() {
    userTableBody.innerHTML = `
        <tr>
            <td colspan="5">
                <div class="empty-state" style="color: var(--danger-color)">
                    <div class="empty-state-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
                    <h3>Connection Error</h3>
                    <p>Failed to query database. Ensure the Flask server is running properly.</p>
                </div>
            </td>
        </tr>
    `;
}

// Custom Toast notification system
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-circle-xmark';
    if (type === 'info') iconClass = 'fa-solid fa-circle-info';

    toast.innerHTML = `
        <i class="${iconClass}"></i>
        <span>${message}</span>
    `;

    toastContainer.appendChild(toast);
    
    // Animate display
    setTimeout(() => toast.classList.add('show'), 50);

    // Auto-remove
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// Prevent HTML injections
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

// Prevent double quote breakages in onclick tags
function escapeQuote(str) {
    return str.replace(/'/g, "\\'");
}
