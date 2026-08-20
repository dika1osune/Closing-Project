/**
 * NutriPulse - Calorie & Macro Tracker JavaScript Engine
 * Handles State, Local Storage, Dynamic SVG calculations, UI Rendering, and Modals.
 */

// Application Constants & Key
const STORAGE_KEY = 'nutri_pulse_app_state_v1';
const SVG_CIRCUMFERENCE = 452.39; // 2 * PI * 72

// Default Preset Food Library
const PRESET_FOODS = [
    { name: 'Grilled Chicken Breast (150g)', calories: 248, protein: 46, carbs: 0, fat: 5, category: 'Lunch' },
    { name: 'Oatmeal with Honey & Berries', calories: 320, protein: 10, carbs: 58, fat: 5, category: 'Breakfast' },
    { name: 'Greek Yogurt Bowl (200g)', calories: 210, protein: 18, carbs: 24, fat: 4, category: 'Breakfast' },
    { name: 'Avocado Toast with Egg', calories: 340, protein: 14, carbs: 28, fat: 20, category: 'Breakfast' },
    { name: 'Salmon & Quinoa Bowl', calories: 520, protein: 42, carbs: 35, fat: 22, category: 'Dinner' },
    { name: 'Whey Protein Shake', calories: 160, protein: 30, carbs: 4, fat: 2, category: 'Snack' },
    { name: 'Sirloin Steak with Sweet Potato', calories: 580, protein: 48, carbs: 42, fat: 20, category: 'Dinner' },
    { name: 'Spinach & Feta Omelette (3 eggs)', calories: 310, protein: 22, carbs: 4, fat: 22, category: 'Breakfast' },
    { name: 'Apple & Raw Almonds (30g)', calories: 230, protein: 6, carbs: 28, fat: 12, category: 'Snack' },
    { name: 'Tuna & Avocado Wrap', calories: 410, protein: 34, carbs: 32, fat: 16, category: 'Lunch' },
    { name: 'Brown Rice & Ground Turkey', calories: 490, protein: 38, carbs: 50, fat: 14, category: 'Lunch' },
    { name: 'High-Protein Bar', calories: 210, protein: 20, carbs: 22, fat: 7, category: 'Snack' }
];

// App State Model
let state = {
    activeDate: getFormattedDate(new Date()),
    goals: {
        calories: 2000,
        protein: 150,
        carbs: 200,
        fat: 65,
        water: 2000
    },
    logs: {}, // Format: { 'YYYY-MM-DD': [ { id, name, calories, protein, carbs, fat, mealType, timestamp } ] }
    water: {} // Format: { 'YYYY-MM-DD': number }
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    loadState();
    setupEventListeners();
    renderApp();
    renderPresets();
});

// Helper: Format Date to YYYY-MM-DD
function getFormattedDate(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Helper: Format Readable Date String
function getReadableDate(dateString) {
    const todayStr = getFormattedDate(new Date());
    if (dateString === todayStr) return 'Today';

    const dateObj = new Date(dateString + 'T00:00:00');
    const options = { weekday: 'short', month: 'short', day: 'numeric' };
    return dateObj.toLocaleDateString('en-US', options);
}

// Load State from LocalStorage
function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            state = {
                ...state,
                ...parsed,
                activeDate: state.activeDate || getFormattedDate(new Date())
            };
        }
    } catch (e) {
        console.error('Failed to load state from localStorage:', e);
    }
}

// Save State to LocalStorage
function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.error('Failed to save state to localStorage:', e);
    }
}

// Global App Render Engine
function renderApp() {
    // 1. Update Date Navigation UI
    const datePicker = document.getElementById('date-picker');
    const dateLabel = document.getElementById('date-label-formatted');
    datePicker.value = state.activeDate;
    dateLabel.textContent = getReadableDate(state.activeDate);

    // 2. Get Daily Logs & Calculate Totals
    const currentLogs = state.logs[state.activeDate] || [];
    const totals = currentLogs.reduce((acc, item) => {
        acc.calories += Number(item.calories) || 0;
        acc.protein += Number(item.protein) || 0;
        acc.carbs += Number(item.carbs) || 0;
        acc.fat += Number(item.fat) || 0;
        return acc;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

    // 3. Render Calorie Dashboard & SVG Gauge Ring
    const targetCal = state.goals.calories;
    const consumedCal = totals.calories;
    const remainingCal = Math.max(0, targetCal - consumedCal);

    document.getElementById('calorie-consumed-val').textContent = consumedCal.toLocaleString();
    document.getElementById('calorie-remaining-val').textContent = remainingCal.toLocaleString();
    document.getElementById('target-calorie-val').textContent = targetCal.toLocaleString();
    document.getElementById('consumed-calorie-val').textContent = consumedCal.toLocaleString();
    document.getElementById('remaining-calorie-stat').textContent = (targetCal - consumedCal).toLocaleString();

    // SVG Ring Stroke Offset Calculation
    const ring = document.getElementById('calorie-progress-ring');
    const percentCal = Math.min(1, consumedCal / targetCal);
    const strokeOffset = SVG_CIRCUMFERENCE - (percentCal * SVG_CIRCUMFERENCE);
    ring.style.strokeDashoffset = strokeOffset;
    ring.style.stroke = consumedCal > targetCal ? '#ef4444' : '#38bdf8';

    // 4. Render Macronutrient Progress Bars
    updateMacroBar('protein', totals.protein, state.goals.protein);
    updateMacroBar('carbs', totals.carbs, state.goals.carbs);
    updateMacroBar('fat', totals.fat, state.goals.fat);

    // 5. Render Water Intake Progress
    const currentWater = state.water[state.activeDate] || 0;
    const targetWater = state.goals.water;
    document.getElementById('water-val').textContent = `${currentWater} / ${targetWater} ml`;
    const waterPercent = Math.min(100, Math.round((currentWater / targetWater) * 100));
    document.getElementById('water-fill-level').style.height = `${waterPercent}%`;

    // 6. Render Meal Log Lists
    renderMealSection('Breakfast', currentLogs.filter(i => i.mealType === 'Breakfast'));
    renderMealSection('Lunch', currentLogs.filter(i => i.mealType === 'Lunch'));
    renderMealSection('Dinner', currentLogs.filter(i => i.mealType === 'Dinner'));
    renderMealSection('Snack', currentLogs.filter(i => i.mealType === 'Snack'));
}

// Helper: Update Single Macro Bar UI
function updateMacroBar(macroName, consumed, target) {
    document.getElementById(`${macroName}-consumed`).textContent = Math.round(consumed);
    document.getElementById(`${macroName}-target`).textContent = target;
    const percent = Math.min(100, Math.round((consumed / target) * 100));
    const bar = document.getElementById(`${macroName}-progress-bar`);
    bar.style.width = `${percent}%`;
}

// Render Meal Section Category
function renderMealSection(mealType, items) {
    const listContainerId = `${mealType.toLowerCase()}-items-list`;
    const calContainerId = `${mealType.toLowerCase()}-total-cal`;
    const container = document.getElementById(listContainerId);
    const calBadge = document.getElementById(calContainerId);

    const totalSectionCal = items.reduce((sum, i) => sum + Number(i.calories), 0);
    calBadge.textContent = `${totalSectionCal} kcal`;

    if (items.length === 0) {
        container.innerHTML = `<div class="empty-meal-state">No items logged for ${mealType}</div>`;
        return;
    }

    container.innerHTML = items.map(item => `
        <div class="food-item-row" data-id="${item.id}">
            <div class="food-item-main">
                <span class="food-item-name">${escapeHtml(item.name)}</span>
                <span class="food-item-macros">
                    <span>P: ${item.protein || 0}g</span> &bull; 
                    <span>C: ${item.carbs || 0}g</span> &bull; 
                    <span>F: ${item.fat || 0}g</span>
                </span>
            </div>
            <div class="food-item-actions">
                <span class="food-item-calories">${item.calories} kcal</span>
                <button class="btn-delete-item" onclick="deleteFoodEntry('${item.id}')" title="Delete entry" aria-label="Delete entry">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </div>
        </div>
    `).join('');
}

// Add Food Entry Handler
function addFoodEntry(entryData) {
    if (!state.logs[state.activeDate]) {
        state.logs[state.activeDate] = [];
    }

    const newEntry = {
        id: 'food_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        name: entryData.name,
        mealType: entryData.mealType,
        calories: Number(entryData.calories),
        protein: Number(entryData.protein) || 0,
        carbs: Number(entryData.carbs) || 0,
        fat: Number(entryData.fat) || 0,
        timestamp: Date.now()
    };

    state.logs[state.activeDate].push(newEntry);
    saveState();
    renderApp();
    showToast(`Added "${newEntry.name}" (${newEntry.calories} kcal)`);
}

// Delete Food Entry Handler
function deleteFoodEntry(entryId) {
    if (!state.logs[state.activeDate]) return;
    const itemToDelete = state.logs[state.activeDate].find(i => i.id === entryId);
    state.logs[state.activeDate] = state.logs[state.activeDate].filter(i => i.id !== entryId);
    saveState();
    renderApp();
    if (itemToDelete) {
        showToast(`Removed "${itemToDelete.name}"`);
    }
}

// Update Water Intake
function addWater(amount) {
    const current = state.water[state.activeDate] || 0;
    state.water[state.activeDate] = current + amount;
    saveState();
    renderApp();
    showToast(`+${amount}ml water logged`);
}

function resetWater() {
    state.water[state.activeDate] = 0;
    saveState();
    renderApp();
    showToast('Water tracker reset');
}

// Render Presets Grid
function renderPresets(filterQuery = '') {
    const container = document.getElementById('presets-grid-container');
    const query = filterQuery.toLowerCase().trim();
    
    const filtered = PRESET_FOODS.filter(p => p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query));

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-meal-state" style="grid-column: 1/-1; text-align: center; padding: 20px;">No preset foods found matching "${escapeHtml(filterQuery)}"</div>`;
        return;
    }

    container.innerHTML = filtered.map(preset => `
        <div class="preset-card" onclick="addPresetItem('${escapeHtml(preset.name)}')">
            <div class="preset-title">${escapeHtml(preset.name)}</div>
            <div class="preset-cal">${preset.calories} kcal</div>
            <div class="preset-macros-meta">
                <span>P: ${preset.protein}g</span>
                <span>C: ${preset.carbs}g</span>
                <span>F: ${preset.fat}g</span>
            </div>
            <span class="btn btn-ghost-sm" style="align-self: flex-start; margin-top: 4px;">+ Log Food</span>
        </div>
    `).join('');
}

// Add Item from Preset Library
function addPresetItem(presetName) {
    const preset = PRESET_FOODS.find(p => p.name === presetName);
    if (!preset) return;

    // Open Add Food modal pre-filled with preset data
    document.getElementById('input-food-name').value = preset.name;
    document.getElementById('select-meal-type').value = preset.category;
    document.getElementById('input-calories').value = preset.calories;
    document.getElementById('input-protein').value = preset.protein;
    document.getElementById('input-carbs').value = preset.carbs;
    document.getElementById('input-fat').value = preset.fat;

    closeModal('modal-presets');
    openModal('modal-add-food');
}

// Event Listeners Setup
function setupEventListeners() {
    // Date Navigation
    document.getElementById('btn-prev-day').addEventListener('click', () => changeDate(-1));
    document.getElementById('btn-next-day').addEventListener('click', () => changeDate(1));
    document.getElementById('btn-today-shortcut').addEventListener('click', () => {
        state.activeDate = getFormattedDate(new Date());
        renderApp();
    });

    document.getElementById('date-picker').addEventListener('change', (e) => {
        if (e.target.value) {
            state.activeDate = e.target.value;
            renderApp();
        }
    });

    // Water Buttons
    document.getElementById('btn-add-water-250').addEventListener('click', () => addWater(250));
    document.getElementById('btn-add-water-500').addEventListener('click', () => addWater(500));
    document.getElementById('btn-reset-water').addEventListener('click', resetWater);

    // Modal Trigger Buttons
    document.getElementById('btn-open-add-food').addEventListener('click', () => {
        resetAddFoodForm();
        openModal('modal-add-food');
    });

    document.querySelectorAll('.btn-quick-add-meal').forEach(btn => {
        btn.addEventListener('click', (e) => {
            resetAddFoodForm();
            const mealType = e.currentTarget.getAttribute('data-meal-type');
            document.getElementById('select-meal-type').value = mealType;
            openModal('modal-add-food');
        });
    });

    document.getElementById('btn-open-presets').addEventListener('click', () => {
        openModal('modal-presets');
    });

    document.getElementById('btn-open-settings').addEventListener('click', () => {
        // Pre-fill Settings Inputs
        document.getElementById('input-target-calories').value = state.goals.calories;
        document.getElementById('input-target-protein').value = state.goals.protein;
        document.getElementById('input-target-carbs').value = state.goals.carbs;
        document.getElementById('input-target-fat').value = state.goals.fat;
        document.getElementById('input-target-water').value = state.goals.water;
        openModal('modal-settings');
    });

    // Close Modal Event Listeners
    document.getElementById('btn-close-add-modal').addEventListener('click', () => closeModal('modal-add-food'));
    document.getElementById('btn-cancel-add-food').addEventListener('click', () => closeModal('modal-add-food'));
    
    document.getElementById('btn-close-presets-modal').addEventListener('click', () => closeModal('modal-presets'));
    
    document.getElementById('btn-close-settings-modal').addEventListener('click', () => closeModal('modal-settings'));
    document.getElementById('btn-cancel-settings').addEventListener('click', () => closeModal('modal-settings'));

    // Backdrop Click & Esc Key to Close
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                closeModal(backdrop.id);
            }
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-backdrop.active').forEach(modal => {
                closeModal(modal.id);
            });
        }
    });

    // Forms Submission
    document.getElementById('form-add-food').addEventListener('submit', (e) => {
        e.preventDefault();
        const entryData = {
            name: document.getElementById('input-food-name').value.trim(),
            mealType: document.getElementById('select-meal-type').value,
            calories: document.getElementById('input-calories').value,
            protein: document.getElementById('input-protein').value,
            carbs: document.getElementById('input-carbs').value,
            fat: document.getElementById('input-fat').value
        };

        if (!entryData.name || !entryData.calories) return;

        addFoodEntry(entryData);
        closeModal('modal-add-food');
    });

    document.getElementById('form-settings').addEventListener('submit', (e) => {
        e.preventDefault();
        state.goals = {
            calories: Number(document.getElementById('input-target-calories').value) || 2000,
            protein: Number(document.getElementById('input-target-protein').value) || 150,
            carbs: Number(document.getElementById('input-target-carbs').value) || 200,
            fat: Number(document.getElementById('input-target-fat').value) || 65,
            water: Number(document.getElementById('input-target-water').value) || 2000
        };
        saveState();
        renderApp();
        closeModal('modal-settings');
        showToast('Daily goals updated successfully');
    });

    // Search Preset Food Library
    document.getElementById('preset-search-input').addEventListener('input', (e) => {
        renderPresets(e.target.value);
    });

    // Data Export & Import Handlers
    document.getElementById('btn-export-data').addEventListener('click', exportDataJSON);
    document.getElementById('file-import-data').addEventListener('change', importDataJSON);
    document.getElementById('btn-clear-all').addEventListener('click', clearAllLogs);
}

// Date offset navigator
function changeDate(daysOffset) {
    const dateObj = new Date(state.activeDate + 'T00:00:00');
    dateObj.setDate(dateObj.getDate() + daysOffset);
    state.activeDate = getFormattedDate(dateObj);
    renderApp();
}

// Reset Add Food Form
function resetAddFoodForm() {
    document.getElementById('form-add-food').reset();
    document.getElementById('food-entry-id').value = '';
}

// Modal Helpers
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
    }
}

// Notification Toast
function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        <span>${escapeHtml(message)}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 2800);
}

// Escape HTML Helper
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, function(m) {
        return {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        }[m];
    });
}

// Export JSON
function exportDataJSON() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `nutripulse_backup_${getFormattedDate(new Date())}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Data exported as JSON file');
}

// Import JSON
function importDataJSON(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedState = JSON.parse(e.target.result);
            if (importedState && typeof importedState === 'object' && importedState.goals) {
                state = { ...state, ...importedState };
                saveState();
                renderApp();
                closeModal('modal-settings');
                showToast('Data successfully imported!');
            } else {
                alert('Invalid JSON data format.');
            }
        } catch (err) {
            alert('Failed to parse JSON file.');
        }
    };
    reader.readAsText(file);
}

// Clear All Data
function clearAllLogs() {
    if (confirm('Are you sure you want to clear all logged food items and water data? Goals will be preserved.')) {
        state.logs = {};
        state.water = {};
        saveState();
        renderApp();
        closeModal('modal-settings');
        showToast('All logs cleared');
    }
}
