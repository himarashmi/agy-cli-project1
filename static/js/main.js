// State Management
let allReleaseNotes = [];
let filteredReleaseNotes = [];
let selectedUpdateId = null;
let currentFilter = 'all';
let currentSearch = '';

// DOM Elements
const feedContainer = document.getElementById('feed-container');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const noResultsState = document.getElementById('no-results-state');

const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filterBadges = document.querySelectorAll('.filter-badge');

const refreshBtn = document.getElementById('refresh-btn');
const retryBtn = document.getElementById('retry-btn');
const resetSearchBtn = document.getElementById('reset-search-btn');

// Composer DOM Elements
const composerEmptyState = document.getElementById('composer-empty-state');
const composerActiveState = document.getElementById('composer-active-state');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountText = document.getElementById('char-count-text');
const progressRingCircle = document.getElementById('progress-ring-circle');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const copyBtnText = document.getElementById('copy-btn-text');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const tweetPanel = document.querySelector('.tweet-panel');
const closeComposerBtn = document.getElementById('close-composer-btn');

// Constants
const TWEET_LIMIT = 280;
// X (Twitter) wraps URLs to 23 characters
const TWITTER_URL_LEN = 23; 

// Initial Progress Ring Setup
const radius = 10;
const circumference = 2 * Math.PI * radius;
if (progressRingCircle) {
    progressRingCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    progressRingCircle.style.strokeDashoffset = circumference;
}

/* Event Listeners */
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    
    // Refresh button
    refreshBtn.addEventListener('click', () => {
        animateRefreshButton(true);
        fetchReleaseNotes(true);
    });
    
    // Retry button on error
    retryBtn.addEventListener('click', () => {
        fetchReleaseNotes();
    });
    
    // Reset search
    resetSearchBtn.addEventListener('click', resetSearch);
    
    // Search input
    searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = currentSearch.length > 0 ? 'block' : 'none';
        applyFiltersAndSearch();
    });
    
    clearSearchBtn.addEventListener('click', resetSearch);
    
    // Filter badges
    filterBadges.forEach(badge => {
        badge.addEventListener('click', (e) => {
            filterBadges.forEach(b => b.classList.remove('active'));
            badge.classList.add('active');
            currentFilter = badge.getAttribute('data-filter');
            applyFiltersAndSearch();
        });
    });
    
    // Textarea character limit and progress ring update
    tweetTextarea.addEventListener('input', updateCharCount);
    
    // Copy Tweet button
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    
    // Tweet Now button
    publishTweetBtn.addEventListener('click', publishTweet);

    // Mobile Close Composer Button
    if (closeComposerBtn) {
        closeComposerBtn.addEventListener('click', () => {
            tweetPanel.classList.remove('active');
        });
    }
});

/* Fetch Release Notes */
async function fetchReleaseNotes(forceRefresh = false) {
    showState('loading');
    
    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || 'Server returned an error');
        }
        
        const data = await response.json();
        allReleaseNotes = data;
        
        // Calculate statistics
        calculateStats(allReleaseNotes);
        
        applyFiltersAndSearch();
        
    } catch (err) {
        console.error('Error fetching release notes:', err);
        errorMessage.textContent = err.message || 'Could not load release notes. Please check connection and try again.';
        showState('error');
    } finally {
        animateRefreshButton(false);
    }
}

/* Statistics Calculation */
function calculateStats(notes) {
    let total = 0;
    let features = 0;
    let changes = 0;
    let breakingAndIssues = 0;
    
    notes.forEach(day => {
        day.updates.forEach(upd => {
            total++;
            const cat = upd.category.toLowerCase();
            if (cat === 'feature') features++;
            else if (cat === 'change') changes++;
            else if (cat === 'breaking' || cat === 'issue') breakingAndIssues++;
        });
    });
    
    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-features').textContent = features;
    document.getElementById('stat-changes').textContent = changes;
    document.getElementById('stat-breaking').textContent = breakingAndIssues;
}

/* Filtering & Search Logic */
function applyFiltersAndSearch() {
    filteredReleaseNotes = [];
    
    allReleaseNotes.forEach(day => {
        const matchingUpdates = day.updates.filter(upd => {
            // Check Category filter
            const matchCategory = currentFilter === 'all' || upd.category === currentFilter;
            
            // Check Search query
            const matchSearch = currentSearch === '' || 
                                upd.text.toLowerCase().includes(currentSearch) || 
                                upd.category.toLowerCase().includes(currentSearch) ||
                                day.date.toLowerCase().includes(currentSearch);
                                
            return matchCategory && matchSearch;
        });
        
        if (matchingUpdates.length > 0) {
            filteredReleaseNotes.push({
                ...day,
                updates: matchingUpdates
            });
        }
    });
    
    renderFeed();
}

/* Render Feed in DOM */
function renderFeed() {
    feedContainer.innerHTML = '';
    
    if (filteredReleaseNotes.length === 0) {
        showState('no-results');
        return;
    }
    
    showState('feed');
    
    filteredReleaseNotes.forEach(day => {
        const dateGroup = document.createElement('div');
        dateGroup.className = 'date-group';
        
        // Date Header
        const dateHeader = document.createElement('h2');
        dateHeader.className = 'date-header';
        dateHeader.textContent = day.date;
        dateGroup.appendChild(dateHeader);
        
        // Update Cards
        day.updates.forEach(upd => {
            const card = document.createElement('article');
            card.className = 'update-card';
            card.id = `card-${upd.id}`;
            if (selectedUpdateId === upd.id) {
                card.classList.add('selected');
            }
            
            // Card header (Top bar with Badge and Tweet action)
            const cardTop = document.createElement('div');
            cardTop.className = 'card-top';
            
            const badge = document.createElement('span');
            badge.className = `badge ${upd.category.toLowerCase()}`;
            badge.textContent = upd.category;
            cardTop.appendChild(badge);
            
            const cardActions = document.createElement('div');
            cardActions.className = 'card-actions';
            
            // Checkbox for selection
            const checkboxLabel = document.createElement('label');
            checkboxLabel.className = 'checkbox-container';
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = selectedUpdateId === upd.id;
            checkbox.addEventListener('change', () => selectUpdate(upd, day));
            
            const checkmark = document.createElement('span');
            checkmark.className = 'checkmark';
            
            checkboxLabel.appendChild(checkbox);
            checkboxLabel.appendChild(checkmark);
            cardActions.appendChild(checkboxLabel);
            
            // "Tweet this" button
            const tweetBtn = document.createElement('button');
            tweetBtn.className = 'card-tweet-btn';
            tweetBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>Tweet</span>
            `;
            tweetBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                selectUpdate(upd, day, true); // True to auto scroll/activate panel
            });
            
            cardActions.appendChild(tweetBtn);
            cardTop.appendChild(cardActions);
            card.appendChild(cardTop);
            
            // Card Content (HTML)
            const cardContent = document.createElement('div');
            cardContent.className = 'card-content';
            cardContent.innerHTML = upd.html;
            
            // Make links in release notes open in new tab
            const links = cardContent.querySelectorAll('a');
            links.forEach(l => {
                l.setAttribute('target', '_blank');
                l.setAttribute('rel', 'noopener noreferrer');
            });
            
            card.appendChild(cardContent);
            
            // Click card to select
            card.addEventListener('click', (e) => {
                // Prevent trigger if clicking on link/checkbox/button
                if (e.target.tagName !== 'A' && e.target.closest('.card-actions') === null) {
                    selectUpdate(upd, day);
                }
            });
            
            dateGroup.appendChild(card);
        });
        
        feedContainer.appendChild(dateGroup);
    });
}

/* Select Update for Tweeting */
function selectUpdate(update, day, forceShowComposer = false) {
    // Remove previous selection styling
    if (selectedUpdateId) {
        const prevCard = document.getElementById(`card-${selectedUpdateId}`);
        if (prevCard) prevCard.classList.remove('selected');
    }
    
    // Toggle logic: click same update to unselect
    if (selectedUpdateId === update.id && !forceShowComposer) {
        selectedUpdateId = null;
        composerActiveState.style.display = 'none';
        composerEmptyState.style.display = 'flex';
        tweetPanel.classList.remove('active');
        
        // Uncheck all checkboxes
        document.querySelectorAll('.checkbox-container input').forEach(cb => cb.checked = false);
        return;
    }
    
    selectedUpdateId = update.id;
    
    // Update active checkboxes/card border
    const card = document.getElementById(`card-${update.id}`);
    if (card) {
        card.classList.add('selected');
        const cb = card.querySelector('.checkbox-container input');
        if (cb) cb.checked = true;
    }
    
    // Update other checkboxes in feed to uncheck
    document.querySelectorAll('.checkbox-container input').forEach(input => {
        const cardParent = input.closest('.update-card');
        if (cardParent && cardParent.id !== `card-${update.id}`) {
            input.checked = false;
        }
    });
    
    // Build Tweet Content
    const tweetText = buildSmartTweetText(update, day);
    
    // Load into composer
    composerEmptyState.style.display = 'none';
    composerActiveState.style.display = 'block';
    
    tweetTextarea.value = tweetText;
    updateCharCount();
    
    // Mobile responsive show panel
    if (forceShowComposer || window.innerWidth <= 1024) {
        tweetPanel.classList.add('active');
        // Scroll composer into view if on mobile
        if (window.innerWidth <= 1024) {
            tweetPanel.scrollIntoView({ behavior: 'smooth' });
        }
    }
}

/* Build Smart Tweet text respecting Twitter limits and wrapping */
function buildSmartTweetText(update, day) {
    const category = update.category;
    let emoji = "📢";
    if (category === "Feature") emoji = "🚀";
    else if (category === "Change") emoji = "🔄";
    else if (category === "Breaking") emoji = "⚠️";
    else if (category === "Issue") emoji = "🐞";
    
    // Construct tweet blocks
    const header = `${emoji} BigQuery ${category} (${day.date}):\n\n`;
    const hashtags = "\n\n#BigQuery #GoogleCloud #DataEngineering";
    const linkText = day.link ? `\n\nDoc: ${day.link}` : '';
    
    // Compute total characters taken by constant elements.
    // Twitter counts any URL as exactly 23 characters.
    const urlLength = day.link ? TWITTER_URL_LEN + 6 : 0; // "Doc: " + 23
    const staticTextLen = header.length + hashtags.length + urlLength;
    const maxTextLen = TWEET_LIMIT - staticTextLen;
    
    let mainBody = update.text;
    
    // Truncate mainBody if it exceeds budget
    if (mainBody.length > maxTextLen) {
        mainBody = mainBody.slice(0, maxTextLen - 4).trim() + "...";
    }
    
    return `${header}${mainBody}${linkText}${hashtags}`;
}

/* Update Character Count and Progress Ring */
function updateCharCount() {
    const text = tweetTextarea.value;
    
    // Parse length with Twitter URL logic:
    // Any URL is represented as 23 characters
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    let parsedLength = text.length;
    const urls = text.match(urlRegex);
    
    if (urls) {
        urls.forEach(url => {
            parsedLength = parsedLength - url.length + TWITTER_URL_LEN;
        });
    }
    
    const remaining = TWEET_LIMIT - parsedLength;
    charCountText.textContent = remaining;
    
    // Stylize character count based on limits
    charCountText.className = 'char-count-text';
    let progressColor = '#1d9bf0'; // Twitter Blue
    
    if (remaining <= 20 && remaining > 0) {
        charCountText.classList.add('warning');
        progressColor = '#ffd400'; // Warning Yellow
    } else if (remaining <= 0) {
        charCountText.classList.add('danger');
        progressColor = '#f4212e'; // Over limit Red
    }
    
    // Enable/Disable Tweet Button
    if (parsedLength > TWEET_LIMIT || parsedLength === 0) {
        publishTweetBtn.disabled = true;
        publishTweetBtn.style.opacity = 0.5;
        publishTweetBtn.style.cursor = 'not-allowed';
    } else {
        publishTweetBtn.disabled = false;
        publishTweetBtn.style.opacity = 1;
        publishTweetBtn.style.cursor = 'pointer';
    }
    
    // Update progress ring
    if (progressRingCircle) {
        const percentage = Math.min(parsedLength / TWEET_LIMIT, 1);
        const offset = circumference - (percentage * circumference);
        progressRingCircle.style.strokeDashoffset = offset;
        progressRingCircle.style.stroke = progressColor;
    }
}

/* Copy Tweet to Clipboard */
function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    navigator.clipboard.writeText(text).then(() => {
        copyBtnText.textContent = 'Copied!';
        copyTweetBtn.style.borderColor = '#10b981';
        copyTweetBtn.style.color = '#10b981';
        
        setTimeout(() => {
            copyBtnText.textContent = 'Copy Text';
            copyTweetBtn.style.borderColor = '';
            copyTweetBtn.style.color = '';
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

/* Open Twitter intent to tweet */
function publishTweet() {
    const text = tweetTextarea.value;
    if (text.length === 0 || text.length > TWEET_LIMIT) return;
    
    const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'width=550,height=420,toolbar=0,status=0');
}

/* Reset Search & Filters */
function resetSearch() {
    searchInput.value = '';
    currentSearch = '';
    clearSearchBtn.style.display = 'none';
    applyFiltersAndSearch();
}

/* State Management View Helpers */
function showState(state) {
    loadingState.style.display = state === 'loading' ? 'flex' : 'none';
    errorState.style.display = state === 'error' ? 'flex' : 'none';
    noResultsState.style.display = state === 'no-results' ? 'flex' : 'none';
    feedContainer.style.display = state === 'feed' ? 'flex' : 'none';
}

/* Spinner & Button Animations */
function animateRefreshButton(isLoading) {
    if (isLoading) {
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;
        const icon = refreshBtn.querySelector('.icon');
        if (icon) icon.style.animation = 'rotate 1s linear infinite';
    } else {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
        const icon = refreshBtn.querySelector('.icon');
        if (icon) icon.style.animation = '';
    }
}
