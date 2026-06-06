// BigQuery Release Notes Explorer JS

document.addEventListener('DOMContentLoaded', () => {
    // App State
    let releaseNotes = [];
    let activeTag = 'all';
    let searchQuery = '';

    // DOM Elements
    const notesGrid = document.getElementById('notesGrid');
    const loadingState = document.getElementById('loadingState');
    const emptyState = document.getElementById('emptyState');
    const searchInput = document.getElementById('searchInput');
    const filterTagsContainer = document.getElementById('filterTags');
    const refreshBtn = document.getElementById('refreshBtn');
    const refreshIcon = refreshBtn.querySelector('svg');
    const lastSyncText = document.getElementById('lastSyncText');
    const toastContainer = document.getElementById('toastContainer');

    // Tweet Modal Elements
    const tweetModal = document.getElementById('tweetModal');
    const tweetContent = document.getElementById('tweetContent');
    const charCount = document.getElementById('charCount');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelTweetBtn = document.getElementById('cancelTweetBtn');
    const confirmTweetBtn = document.getElementById('confirmTweetBtn');

    // Fetch Release Notes
    async function fetchReleaseNotes(forceRefresh = false) {
        setLoading(true);
        try {
            const url = `/api/release-notes${forceRefresh ? '?force_refresh=true' : ''}`;
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to fetch: ${response.statusText}`);
            }
            const data = await response.json();
            if (data.status === 'success') {
                releaseNotes = data.data;
                updateLastSyncTime(data.last_updated);
                renderReleaseNotes();
                
                if (forceRefresh) {
                    showToast('Release notes synced successfully!', 'success');
                }
            } else {
                throw new Error(data.message || 'Unknown error occurred');
            }
        } catch (error) {
            console.error('Error:', error);
            showToast(`Sync failed: ${error.message}`, 'error');
        } finally {
            setLoading(false);
        }
    }

    // Set Loading State
    function setLoading(isLoading) {
        if (isLoading) {
            loadingState.classList.remove('hidden');
            notesGrid.classList.add('hidden');
            emptyState.classList.add('hidden');
            refreshBtn.disabled = true;
            refreshIcon.classList.add('spinning');
            lastSyncText.textContent = 'Syncing...';
        } else {
            loadingState.classList.add('hidden');
            notesGrid.classList.remove('hidden');
            refreshBtn.disabled = false;
            refreshIcon.classList.remove('spinning');
        }
    }

    // Update Last Sync Time Text
    function updateLastSyncTime(timestamp) {
        if (!timestamp) {
            lastSyncText.textContent = 'Never synced';
            return;
        }
        const date = new Date(timestamp * 1000);
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        lastSyncText.textContent = `Last synced today at ${hours}:${minutes}`;
    }

    // Calculate Relative Time
    function getRelativeTime(isoString) {
        if (!isoString) return '';
        try {
            const date = new Date(isoString);
            const now = new Date();
            const diffMs = now - date;
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
            
            if (diffDays === 0) return 'Today';
            if (diffDays === 1) return 'Yesterday';
            if (diffDays < 7) return `${diffDays} days ago`;
            
            // Return readable short date if older
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch (e) {
            return '';
        }
    }

    // Render Release Notes to Grid
    function renderReleaseNotes() {
        notesGrid.innerHTML = '';
        
        // Filter Notes
        const filteredNotes = releaseNotes.filter(note => {
            const matchesTag = activeTag === 'all' || note.tags.includes(activeTag);
            
            const query = searchQuery.toLowerCase().trim();
            const matchesSearch = !query || 
                note.title.toLowerCase().includes(query) || 
                note.content.toLowerCase().includes(query) ||
                note.tags.some(t => t.toLowerCase().includes(query));
                
            return matchesTag && matchesSearch;
        });

        // Show empty state if no results
        if (filteredNotes.length === 0) {
            emptyState.classList.remove('hidden');
            notesGrid.classList.add('hidden');
            return;
        }

        emptyState.classList.add('hidden');
        notesGrid.classList.remove('hidden');

        filteredNotes.forEach((note, index) => {
            const card = document.createElement('div');
            card.className = 'note-card';
            // Subtle entrance animation delay
            card.style.animation = `toast-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.05}s both`;
            
            // Build tags badges
            const tagsHtml = note.tags.map(tag => {
                const normalized = tag.toLowerCase();
                let tagClass = 'tag-general';
                if (normalized.includes('feature')) tagClass = 'tag-feature';
                else if (normalized.includes('changed') || normalized.includes('change')) tagClass = 'tag-changed';
                else if (normalized.includes('deprecated') || normalized.includes('deprecation')) tagClass = 'tag-deprecated';
                else if (normalized.includes('fixed') || normalized.includes('fix')) tagClass = 'tag-fixed';
                
                return `<span class="badge-tag ${tagClass}">${tag}</span>`;
            }).join('');

            const relativeTime = getRelativeTime(note.updated);
            const timeDisplay = relativeTime ? ` &bull; ${relativeTime}` : '';

            card.innerHTML = `
                <div class="note-header">
                    <div class="note-date-area">
                        <span class="note-date">${note.title}</span>
                        <span class="note-time-ago">BigQuery Release${timeDisplay}</span>
                    </div>
                    <div class="note-tags">${tagsHtml}</div>
                </div>
                <div class="note-body">
                    ${note.content}
                </div>
                <div class="note-footer">
                    <button class="btn btn-card btn-copy-link" data-link="${note.link}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                        </svg>
                        <span>Copy Link</span>
                    </button>
                    <button class="btn btn-card btn-tweet-action" data-index="${releaseNotes.indexOf(note)}">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            `;
            
            notesGrid.appendChild(card);
        });

        // Attach Card Button Event Listeners
        notesGrid.querySelectorAll('.btn-copy-link').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const link = btn.getAttribute('data-link');
                copyToClipboard(link);
            });
        });

        notesGrid.querySelectorAll('.btn-tweet-action').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-index'), 10);
                openTweetComposer(releaseNotes[idx]);
            });
        });
    }

    // Copy to Clipboard
    async function copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            showToast('Link copied to clipboard!', 'success');
        } catch (err) {
            console.error('Failed to copy: ', err);
            // Fallback for older browsers or insecure contexts
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                showToast('Link copied to clipboard!', 'success');
            } catch (fallbackErr) {
                showToast('Failed to copy link.', 'error');
            }
            document.body.removeChild(textArea);
        }
    }

    // Show Custom Toast Notification
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconHtml = '';
        if (type === 'success') {
            iconHtml = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            `;
        } else if (type === 'error') {
            iconHtml = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
            `;
        } else {
            iconHtml = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="16" x2="12" y2="12"></line>
                    <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
            `;
        }

        toast.innerHTML = `
            ${iconHtml}
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        
        // Remove toast after 3.5s (3s visible + 0.5s fade out)
        setTimeout(() => {
            toast.classList.add('removing');
            toast.addEventListener('animationend', () => {
                toast.remove();
            });
        }, 3000);
    }

    // Helper to calculate Twitter-compliant length (URLs count as 23 characters)
    function getTwitterLength(text) {
        const urlRegex = /https?:\/\/[^\s]+/g;
        const processed = text.replace(urlRegex, 'x'.repeat(23));
        return processed.length;
    }

    // Helper to format and update live preview text
    function updatePreviewText(text) {
        const previewBody = document.getElementById('twPreviewBody');
        if (!previewBody) return;
        
        // Escape HTML
        let escaped = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
            
        // Style URLs in preview body
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        escaped = escaped.replace(urlRegex, '<span style="color: #1d9bf0; cursor: pointer; hover: underline;">$1</span>');
        
        // Convert newlines to breaks
        escaped = escaped.replace(/\n/g, '<br>');
        
        previewBody.innerHTML = escaped || '<span style="color: #71717a; font-style: italic;">Post text will appear here...</span>';
    }

    // Modal Control: Tweet Composer
    function openTweetComposer(note) {
        // Format a beautiful tweet
        const title = `BigQuery Release (${note.title})`;
        const hashtags = ' #BigQuery #GoogleCloud #DataEngineering';
        
        // Compute lengths (accounting for 23-char URL length)
        const urlPlaceholder = 'https://t.co/xxxxxxxxxx'; // 23 chars
        const header = `📢 ${title}:\n`;
        const footer = `\n\nRead more: ${urlPlaceholder}${hashtags}`;
        
        const remainingForSummary = 280 - header.length - footer.length;
        
        let summary = note.summary;
        if (summary.length > remainingForSummary) {
            summary = summary.substring(0, remainingForSummary - 3) + '...';
        }
        
        // Assemble actual text (with real link)
        const tweetText = `📢 ${title}:\n${summary}\n\nRead more: ${note.link}${hashtags}`;
        
        tweetContent.value = tweetText;
        
        // Update Rich Card Preview fields dynamically
        const cardTitle = document.getElementById('twCardTitle');
        const cardDesc = document.querySelector('#twRichCard .tw-card-desc');
        const richCard = document.getElementById('twRichCard');
        
        if (cardTitle) {
            cardTitle.textContent = `BigQuery release notes (${note.title}) | Google Cloud`;
        }
        if (cardDesc) {
            cardDesc.textContent = note.summary;
        }
        if (richCard) {
            richCard.onclick = () => window.open(note.link, '_blank');
        }
        
        updateCharCount();
        
        // Open Modal
        tweetModal.classList.remove('hidden');
        tweetContent.focus();
    }

    function closeTweetComposer() {
        tweetModal.classList.add('hidden');
    }

    function updateCharCount() {
        const text = tweetContent.value;
        const len = getTwitterLength(text);
        charCount.textContent = `${len} / 280`;
        
        if (len > 280) {
            charCount.style.color = 'var(--gcp-red)';
            confirmTweetBtn.disabled = true;
        } else {
            charCount.style.color = 'var(--text-muted)';
            confirmTweetBtn.disabled = false;
        }
        
        updatePreviewText(text);
    }

    // Listeners
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderReleaseNotes();
    });

    filterTagsContainer.querySelectorAll('.filter-tag-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active from others
            filterTagsContainer.querySelectorAll('.filter-tag-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            activeTag = btn.getAttribute('data-tag');
            renderReleaseNotes();
        });
    });

    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Tweet modal close triggers
    closeModalBtn.addEventListener('click', closeTweetComposer);
    cancelTweetBtn.addEventListener('click', closeTweetComposer);
    
    // Close modal on clicking backdrop
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });

    // Character counting
    tweetContent.addEventListener('input', updateCharCount);

    // Click to Tweet action
    confirmTweetBtn.addEventListener('click', () => {
        const text = tweetContent.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank');
        closeTweetComposer();
        showToast('Redirected to Twitter Composer!', 'info');
    });

    // Initial load
    fetchReleaseNotes(false);
});
