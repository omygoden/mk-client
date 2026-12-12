// Core Editor State
let currentFilePath = null;
let originalContent = '';
let isModified = false;
let currentViewMode = 'live'; // 'edit', 'split', 'preview', 'live'
let openDirectories = new Set(); // To keep track of expanded directories in sidebar
let sidebarFilesData = [];

// DOM element references - lazily initialized on DOMContentLoaded to avoid
// blocking script parse with 30+ synchronous getElementById calls
let bodyElement, themeDropdown, btnZoomIn, btnZoomOut, btnZoomReset, zoomLevel;
let markdownTextarea, previewContainer, previewContent, editorContainer;
let liveScrollControls, liveHeadingNav, btnScrollTop, btnScrollBottom;
let currentFilename, unsavedIndicator, dirTree, outlineView, currentFilepathStatus, paneSortContainer, sortDropdown, btnRefreshSidebar;
let appSidebar, sidebarExpandHandle, sidebarResizer, btnToggleSidebar, tabFiles, tabOutline, paneFiles, paneOutline;
let btnNewFile, btnOpenFile, btnSaveFile, btnModeEdit, btnModeSplit, btnModePreview, btnModeLive, btnExportPdf, btnExportHtml;
let btnRecent, recentMenu, recentList, btnClearRecent;
let contextMenu, ctxRefreshSidebar, ctxOpenItem, ctxShowInFolder, ctxCopyPath, ctxCreateMarkdownFile, ctxCreateFolder, ctxRenameItem, ctxDeleteItem;
let selectedPathForContextMenu = null;
let selectedIsDir = false;
let selectedFileTreePaths = new Set();
let lastSelectedFilePath = null;
let visibleFilePaths = [];
let inputModal, modalInputFilename, btnModalCancel, btnModalConfirm;
let unsavedModal, btnUnsavedCancel, btnUnsavedDiscard, btnUnsavedSave;
let formatBold, formatItalic, formatHeading, formatCode, formatLink, formatImage, formatTable;
let wordCountSpan, chineseCharCountSpan, charNoSpacesCountSpan, charCountSpan, readTimeSpan;
let btnMinimize, btnMaximize, btnClose;

// Find/Replace Bar
let findBar, findInput, replaceInput, findCountSpan, findCaseSensitive, findUseRegex;
let findPrevBtn, findNextBtn, findReplaceOneBtn, findReplaceAllBtn, findReplaceGroup, findCloseBtn;
let findMatches = [];  // Array of {start, end} for each match
let findCurrentIndex = -1;  // Current highlighted match index
let findSearchTerm = '';    // Last searched term
let findLiveRanges = [];
let findStartOffset = 0;
let savedTextareaSelection = null;
let savedLiveSelection = null;
let tableContextCell = null;

// Cross-mode edit history. Native textarea history does not include changes
// made through toolbar/context-menu actions, so keep one document-level stack.
// Each open tab owns its own stack; editorHistory always points at the active one.
const MAX_HISTORY_ENTRIES = 200;
const MAX_HISTORY_CHARS = 8_000_000;
const MAX_HISTORY_STATE_CHARS = 4_000_000;
function createDocumentHistory() {
  return window.EditorHistory.createEditorHistory({
    maxEntries: MAX_HISTORY_ENTRIES,
    maxChars: MAX_HISTORY_CHARS,
    maxStateChars: MAX_HISTORY_STATE_CHARS
  });
}
let editorHistory = createDocumentHistory();

// Open document tabs. The editor DOM is shared: the active tab's document lives
// in the globals above (currentFilePath / originalContent / isModified and the
// textarea), and every other tab keeps a snapshot until it is activated again.
let docTabs = [];
let activeDocTabId = null;
let nextDocTabId = 1;
let docTabsContainer, btnNewTab, tabContextMenu;
let tabContextMenuTabId = null;
let isRestoringHistory = false;
const APP_ZOOM_STORAGE_KEY = 'app-zoom-percent';
const APP_ZOOM_STEP = 10;
const APP_ZOOM_MIN = 50;
const APP_ZOOM_MAX = 200;
let appZoomPercent = 100;
const SIDEBAR_WIDTH_STORAGE_KEY = 'sidebar-width';
const SIDEBAR_WIDTH_DEFAULT = 260;
const SIDEBAR_WIDTH_MIN = 160;
const SIDEBAR_WIDTH_MAX = 640;
// However wide the window is, the editor keeps at least this much room, so a
// drag (or a width restored on a smaller screen) can never swallow the document.
const WORKSPACE_MIN_WIDTH = 320;
const RECENT_ITEMS_STORAGE_KEY = 'recent-open-items';
const MAX_RECENT_ITEMS = 12;
const EMPTY_LINE_MARKDOWN = '<p><br></p>';

// Editor right-click context menu
let editorContextMenu;

// Batch-initialize all DOM references in one pass
function initDOMReferences() {
  bodyElement = document.body;
  themeDropdown = document.getElementById('theme-dropdown');
  btnZoomIn = document.getElementById('btn-zoom-in');
  btnZoomOut = document.getElementById('btn-zoom-out');
  btnZoomReset = document.getElementById('btn-zoom-reset');
  zoomLevel = document.getElementById('zoom-level');
  markdownTextarea = document.getElementById('markdown-textarea');
  previewContainer = document.getElementById('preview-container');
  previewContent = document.getElementById('preview-content');
  liveScrollControls = document.getElementById('live-scroll-controls');
  liveHeadingNav = document.getElementById('live-heading-nav');
  btnScrollTop = document.getElementById('btn-scroll-top');
  btnScrollBottom = document.getElementById('btn-scroll-bottom');
  editorContainer = document.getElementById('editor-container');
  currentFilename = document.getElementById('current-filename');
  unsavedIndicator = document.getElementById('unsaved-indicator');
  dirTree = document.getElementById('dir-tree');
  outlineView = document.getElementById('outline-view');
  currentFilepathStatus = document.getElementById('current-filepath-status');
  paneSortContainer = document.getElementById('pane-sort-container');
  sortDropdown = document.getElementById('sort-dropdown');
  btnRefreshSidebar = document.getElementById('btn-refresh-sidebar');
  appSidebar = document.getElementById('app-sidebar');
  sidebarExpandHandle = document.getElementById('sidebar-expand-handle');
  sidebarResizer = document.getElementById('sidebar-resizer');
  btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
  tabFiles = document.getElementById('tab-files');
  tabOutline = document.getElementById('tab-outline');
  paneFiles = document.getElementById('pane-files');
  paneOutline = document.getElementById('pane-outline');
  btnNewFile = document.getElementById('btn-new-file');
  btnOpenFile = document.getElementById('btn-open-file');
  btnRecent = document.getElementById('btn-recent');
  recentMenu = document.getElementById('recent-menu');
  recentList = document.getElementById('recent-list');
  btnClearRecent = document.getElementById('btn-clear-recent');
  btnSaveFile = document.getElementById('btn-save-file');
  btnModeEdit = document.getElementById('btn-mode-edit');
  btnModeSplit = document.getElementById('btn-mode-split');
  btnModePreview = document.getElementById('btn-mode-preview');
  btnModeLive = document.getElementById('btn-mode-live');
  btnExportPdf = document.getElementById('btn-export-pdf');
  btnExportHtml = document.getElementById('btn-export-html');
  contextMenu = document.getElementById('context-menu');
  ctxRefreshSidebar = document.getElementById('ctx-refresh-sidebar');
  ctxOpenItem = document.getElementById('ctx-open-item');
  ctxShowInFolder = document.getElementById('ctx-show-in-folder');
  ctxCopyPath = document.getElementById('ctx-copy-path');
  ctxCreateMarkdownFile = document.getElementById('ctx-create-markdown-file');
  ctxCreateFolder = document.getElementById('ctx-create-folder');
  ctxRenameItem = document.getElementById('ctx-rename-item');
  ctxDeleteItem = document.getElementById('ctx-delete-item');
  inputModal = document.getElementById('input-modal');
  modalInputFilename = document.getElementById('modal-input-filename');
  btnModalCancel = document.getElementById('btn-modal-cancel');
  btnModalConfirm = document.getElementById('btn-modal-confirm');
  unsavedModal = document.getElementById('unsaved-modal');
  btnUnsavedCancel = document.getElementById('btn-unsaved-cancel');
  btnUnsavedDiscard = document.getElementById('btn-unsaved-discard');
  btnUnsavedSave = document.getElementById('btn-unsaved-save');
  formatBold = document.getElementById('format-bold');
  formatItalic = document.getElementById('format-italic');
  formatHeading = document.getElementById('format-heading');
  formatCode = document.getElementById('format-code');
  formatLink = document.getElementById('format-link');
  formatImage = document.getElementById('format-image');
  formatTable = document.getElementById('format-table');
  wordCountSpan = document.getElementById('word-count');
  chineseCharCountSpan = document.getElementById('chinese-char-count');
  charNoSpacesCountSpan = document.getElementById('char-no-spaces-count');
  charCountSpan = document.getElementById('char-count');
  readTimeSpan = document.getElementById('read-time');
  btnMinimize = document.getElementById('btn-minimize');
  btnMaximize = document.getElementById('btn-maximize');
  btnClose = document.getElementById('btn-close');
  // Find bar
  findBar = document.getElementById('find-bar');
  findInput = document.getElementById('find-input');
  replaceInput = document.getElementById('replace-input');
  findCountSpan = document.getElementById('find-count');
  findCaseSensitive = document.getElementById('find-case-sensitive');
  findUseRegex = document.getElementById('find-use-regex');
  findPrevBtn = document.getElementById('find-prev');
  findNextBtn = document.getElementById('find-next');
  findReplaceOneBtn = document.getElementById('find-replace-one');
  findReplaceAllBtn = document.getElementById('find-replace-all');
  findReplaceGroup = document.getElementById('find-replace-group');
  findCloseBtn = document.getElementById('find-close');
  // Editor context menu
  editorContextMenu = document.getElementById('editor-context-menu');
  // Document tabs
  docTabsContainer = document.getElementById('doc-tabs');
  tabContextMenu = document.getElementById('tab-context-menu');
  btnNewTab = document.getElementById('btn-new-tab');
}

const CONTEXT_MENU_VIEWPORT_PADDING = 8;
const NEW_FILE_EXTENSIONS = ['.md', '.markdown', '.txt'];
const DEFAULT_NEW_FILE_EXTENSION = '.md';

function positionContextMenu(menu, clientX, clientY) {
  const padding = CONTEXT_MENU_VIEWPORT_PADDING;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const availableHeight = Math.max(0, viewportHeight - padding * 2);

  // Drop any limit left over from a previous open so the natural height is measured
  menu.style.maxHeight = '';
  const { width: menuWidth, height: naturalHeight } = menu.getBoundingClientRect();
  if (naturalHeight > availableHeight) {
    menu.style.maxHeight = `${availableHeight}px`;
  }
  const menuHeight = Math.min(naturalHeight, availableHeight);

  // Flip above the cursor when there is not enough room below, then clamp to the viewport
  const spaceBelow = viewportHeight - clientY - padding;
  const spaceAbove = clientY - padding;
  let y = clientY;
  if (menuHeight > spaceBelow) {
    y = menuHeight <= spaceAbove ? clientY - menuHeight : padding;
  }
  const maxY = Math.max(padding, viewportHeight - menuHeight - padding);
  y = Math.min(Math.max(y, padding), maxY);

  const maxX = Math.max(padding, viewportWidth - menuWidth - padding);
  const x = Math.min(Math.max(clientX, padding), maxX);

  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
}

function showContextMenuAt(menu, clientX, clientY) {
  menu.style.display = 'block';
  positionContextMenu(menu, clientX, clientY);
  requestAnimationFrame(() => positionContextMenu(menu, clientX, clientY));
}

function getNewFileName(fileName, defaultExtension) {
  const trimmedName = fileName.trim();
  const lowerCaseName = trimmedName.toLowerCase();
  const hasSupportedExtension = NEW_FILE_EXTENSIONS.some(extension => lowerCaseName.endsWith(extension));
  return hasSupportedExtension ? trimmedName : `${trimmedName}${defaultExtension}`;
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  // Batch-resolve all DOM references first
  initDOMReferences();
  configureMarkdownRenderer();

  // 1. Detect OS and set appropriate titlebar class
  if (navigator.userAgent.indexOf('Mac') !== -1) {
    bodyElement.classList.add('darwin');
  }

  // 3. Load Saved Theme dropdown state (body class is already initialized by inline script)
  const savedTheme = localStorage.getItem('markdown-theme') || 'theme-dark';
  themeDropdown.value = savedTheme;

  // Load Saved Sort dropdown state
  const savedSort = localStorage.getItem('sidebar-sort-by') || 'name';
  if (sortDropdown) {
    sortDropdown.value = savedSort;
  }

  // Load saved app-wide zoom before wiring events so the UI starts at the user's preferred scale.
  applySavedAppZoom();
  applySavedSidebarWidth();
  renderRecentItems();

  // 4. Setup Event Listeners
  setupEventListeners();
  setupSidebarResizer();
  setupExternalFileOpenListener();
  setupDocTabs();
  setViewMode('live');

  // Defer Lucide icon rendering and initial markdown parse to allow layout to paint instantly
  requestAnimationFrame(() => {
    lucide.createIcons();
    // Enable CSS transitions now that first paint is done (prevents theme flicker)
    bodyElement.classList.add('loaded');
    // Defer non-critical initial work to idle time
    const idleCb = window.requestIdleCallback || ((cb) => setTimeout(cb, 1));
    idleCb(() => {
      updateStats();
      if (currentViewMode !== 'live') {
        renderMarkdown();
      }
      generateOutline();
    });
  });
});

function applySavedAppZoom() {
  const savedZoom = Number.parseInt(localStorage.getItem(APP_ZOOM_STORAGE_KEY), 10);
  setAppZoom(Number.isFinite(savedZoom) ? savedZoom : 100, { persist: false });
}

function changeAppZoom(delta) {
  setAppZoom(appZoomPercent + delta);
}

function setAppZoom(percent, options = {}) {
  const { persist = true } = options;
  const normalizedPercent = Math.min(APP_ZOOM_MAX, Math.max(APP_ZOOM_MIN, Math.round(percent / APP_ZOOM_STEP) * APP_ZOOM_STEP));

  appZoomPercent = normalizedPercent;
  if (window.electronAPI && typeof window.electronAPI.setZoomFactor === 'function') {
    window.electronAPI.setZoomFactor(normalizedPercent / 100);
  }
  if (zoomLevel) {
    zoomLevel.textContent = `${normalizedPercent}%`;
  }
  if (btnZoomOut) {
    btnZoomOut.disabled = normalizedPercent <= APP_ZOOM_MIN;
  }
  if (btnZoomIn) {
    btnZoomIn.disabled = normalizedPercent >= APP_ZOOM_MAX;
  }
  if (persist) {
    localStorage.setItem(APP_ZOOM_STORAGE_KEY, String(normalizedPercent));
  }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  // --- Theme Switcher ---
  themeDropdown.addEventListener('change', (e) => {
    const chosenTheme = e.target.value;
    bodyElement.className = 'loaded';
    if (navigator.userAgent.indexOf('Mac') !== -1) {
      bodyElement.classList.add('darwin');
    }
    bodyElement.classList.add(chosenTheme);
    localStorage.setItem('markdown-theme', chosenTheme);
    syncMermaidDiagrams();
  });

  // --- Window Controls ---
  if (btnMinimize) btnMinimize.addEventListener('click', () => window.electronAPI.minimize());
  if (btnMaximize) btnMaximize.addEventListener('click', () => window.electronAPI.maximize());
  if (btnClose) btnClose.addEventListener('click', () => window.electronAPI.close());

  // --- App Zoom Controls ---
  if (btnZoomOut) btnZoomOut.addEventListener('click', () => changeAppZoom(-APP_ZOOM_STEP));
  if (btnZoomIn) btnZoomIn.addEventListener('click', () => changeAppZoom(APP_ZOOM_STEP));
  if (btnZoomReset) btnZoomReset.addEventListener('click', () => setAppZoom(100));

  // --- Live Edit Scroll Controls ---
  [btnScrollTop, btnScrollBottom].forEach(button => {
    if (button) button.addEventListener('mousedown', e => e.preventDefault());
  });
  if (btnScrollTop) {
    btnScrollTop.addEventListener('click', () => scrollLiveDocumentToEdge('top'));
  }
  if (btnScrollBottom) {
    btnScrollBottom.addEventListener('click', () => scrollLiveDocumentToEdge('bottom'));
  }
  previewContainer.addEventListener('scroll', scheduleLiveViewportUpdate, { passive: true });
  window.addEventListener('resize', () => {
    updateLiveScrollControls();
    updateLiveHeadingNavPosition();
  });
  previewContainer.addEventListener('mousedown', handleEmptyLiveAreaMouseDown);

  // Debounced render for input performance
  let renderTimer = null;
  markdownTextarea.addEventListener('beforeinput', (e) => {
    if (!isRestoringHistory && !(e.inputType || '').startsWith('history')) {
      recordEditorState(e.inputType, e.data);
    }
  });
  markdownTextarea.addEventListener('input', () => {
    setModified(true);
    updateStats();
    // Debounce markdown rendering to avoid blocking on rapid typing
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      renderMarkdown();
      generateOutline();
    }, 80);
  });

  // Force plain-text paste to prevent rich HTML clipboard content from
  // corrupting textarea state (causing cursor loss / uneditable bug)
  markdownTextarea.addEventListener('paste', (e) => {
    e.preventDefault();
    recordEditorState();
    const plainText = (e.clipboardData || window.clipboardData).getData('text/plain');
    const start = markdownTextarea.selectionStart;
    const end = markdownTextarea.selectionEnd;
    const before = markdownTextarea.value.substring(0, start);
    const after = markdownTextarea.value.substring(end);
    markdownTextarea.value = before + plainText + after;
    // Restore cursor position after paste
    const newPos = start + plainText.length;
    markdownTextarea.selectionStart = newPos;
    markdownTextarea.selectionEnd = newPos;
    markdownTextarea.focus();
    // Trigger update
    setModified(true);
    updateStats();
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      renderMarkdown();
      generateOutline();
    }, 80);
  });

  // Sidebar Tabs
  tabFiles.addEventListener('click', showSidebarFilesPane);

  tabOutline.addEventListener('click', () => {
    tabOutline.classList.add('active');
    tabFiles.classList.remove('active');
    paneOutline.classList.add('active');
    paneFiles.classList.remove('active');
    generateOutline();
  });

  // Sidebar Collapse/Expand
  btnToggleSidebar.addEventListener('click', toggleSidebar);
  sidebarExpandHandle.addEventListener('click', toggleSidebar);

  // File Controls
  btnNewFile.addEventListener('click', newFile);
  btnOpenFile.addEventListener('click', openFile);
  btnSaveFile.addEventListener('click', saveFile);
  if (btnRecent) {
    btnRecent.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = recentMenu.classList.toggle('open');
      btnRecent.setAttribute('aria-expanded', String(isOpen));
      if (isOpen) renderRecentItems();
    });
  }
  if (btnClearRecent) {
    btnClearRecent.addEventListener('click', (e) => {
      e.stopPropagation();
      saveRecentItems([]);
      closeRecentMenu();
    });
  }
  document.addEventListener('click', (e) => {
    if (recentMenu && !e.target.closest('.recent-dropdown')) {
      closeRecentMenu();
    }
  });

  const btnOpenFolder = document.getElementById('btn-open-folder');
  const btnOpenFolderPlaceholder = document.getElementById('btn-open-folder-placeholder');

  if (btnOpenFolder) btnOpenFolder.addEventListener('click', openFolder);
  if (btnOpenFolderPlaceholder) btnOpenFolderPlaceholder.addEventListener('click', openFolder);
  if (btnRefreshSidebar) btnRefreshSidebar.addEventListener('click', refreshSidebarDirectory);

  // Formatting Helpers — keep the caret in the rendered editor so live mode can
  // format the real selection instead of the hidden textarea's stale one.
  [formatBold, formatItalic, formatHeading, formatCode, formatLink, formatImage, formatTable]
    .forEach(button => button.addEventListener('mousedown', (e) => e.preventDefault()));

  formatBold.addEventListener('click', () => applyFormattingShortcut('**', '**'));
  formatItalic.addEventListener('click', () => applyFormattingShortcut('*', '*'));
  formatCode.addEventListener('click', () => applyFormattingShortcut('\n```\n', '\n```\n'));
  formatLink.addEventListener('click', () => applyFormattingShortcut('[', '](url)'));
  formatHeading.addEventListener('click', () => {
    if (currentViewMode === 'live') {
      applyLinePrefixShortcut('## ');
      return;
    }
    insertFormatting('\n## ', '\n');
  });
  formatImage.addEventListener('click', () => {
    if (currentViewMode === 'live') {
      applyFormattingShortcut('![', '](image-url)');
      return;
    }
    insertFormatting('![alt text](', ' "image title")');
  });
  formatTable.addEventListener('click', () => {
    if (currentViewMode === 'live') {
      applyFormattingShortcut('\n| Header 1 | Header 2 |\n| --- | --- |\n| Cell 1 | Cell 2 |\n', '');
      return;
    }
    const tableTemplate = '\n| Header 1 | Header 2 |\n| -------- | -------- |\n| Cell 1   | Cell 2   |\n| Cell 3   | Cell 4   |\n';
    insertFormatting(tableTemplate, '');
  });

  // View Mode Selectors
  btnModeEdit.addEventListener('click', () => setViewMode('edit'));
  btnModeSplit.addEventListener('click', () => setViewMode('split'));
  btnModePreview.addEventListener('click', () => setViewMode('preview'));
  btnModeLive.addEventListener('click', () => setViewMode('live'));

  // Double click preview to edit
  previewContainer.addEventListener('dblclick', () => {
    if (currentViewMode === 'preview') {
      setViewMode('edit');
    }
  });

  // Custom Context Menu on Files Pane (nodes & empty space)
  paneFiles.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const node = e.target.closest('.tree-node');
    if (node) {
      selectedPathForContextMenu = node.getAttribute('data-path');
      selectedIsDir = node.classList.contains('directory');
      if (!selectedIsDir && !selectedFileTreePaths.has(selectedPathForContextMenu)) {
        selectedFileTreePaths = new Set([selectedPathForContextMenu]);
        lastSelectedFilePath = selectedPathForContextMenu;
        updateTreeSelectionClasses();
      }
    } else {
      if (currentSidebarDir) {
        selectedPathForContextMenu = currentSidebarDir;
        selectedIsDir = true;
      } else {
        contextMenu.style.display = 'none';
        return;
      }
    }

    updateFileContextMenuState(Boolean(node));
    lucide.createIcons();
    showContextMenuAt(contextMenu, e.clientX, e.clientY);
  });

  // Hide context menu when clicking elsewhere (using capturing phase to bypass child stopPropagation)
  document.addEventListener('click', (e) => {
    if (!contextMenu.contains(e.target)) {
      contextMenu.style.display = 'none';
    }
  }, true);

  // Refresh sidebar from context menu
  ctxRefreshSidebar.addEventListener('click', async () => {
    contextMenu.style.display = 'none';
    await refreshSidebarDirectory();
  });

  // Open item from context menu
  ctxOpenItem.addEventListener('click', async () => {
    contextMenu.style.display = 'none';
    await openContextMenuItem();
  });

  // Reveal item in OS file manager
  ctxShowInFolder.addEventListener('click', async () => {
    contextMenu.style.display = 'none';
    const targetPath = selectedPathForContextMenu;
    if (!targetPath) return;
    const result = await window.electronAPI.showItemInFolder(targetPath);
    if (!result.success) {
      await showAlert(`Error showing item: ${result.error}`);
    }
  });

  // Copy one or more paths to the clipboard
  ctxCopyPath.addEventListener('click', async () => {
    contextMenu.style.display = 'none';
    const paths = getContextTargetPaths();
    if (paths.length === 0) return;
    try {
      const text = paths.join('\n');
      if (window.electronAPI.copyText) {
        window.electronAPI.copyText(text);
      } else {
        await navigator.clipboard.writeText(text);
      }
    } catch (error) {
      await showAlert(`Error copying path: ${error.message}`);
    }
  });

  // Create a Markdown file from the context menu. Typing a bare name is enough —
  // the .md extension is appended unless the user spells one out.
  function createContextFile() {
    contextMenu.style.display = 'none';
    const parentDir = getContextCreationDirectory();
    if (!parentDir) {
      showAlert('Please select a folder before creating a file.');
      return;
    }
    showInputDialog('Create New File', 'Untitled', 'Enter filename', async (val) => {
      if (!val) return false;
      const formattedName = getNewFileName(val, DEFAULT_NEW_FILE_EXTENSION);
      const result = await window.electronAPI.createInDir(parentDir, formattedName);
      if (result.success) {
        if (currentSidebarDir) await loadSidebarDirectory(currentSidebarDir);
        loadFile(result.filePath, '', result.fileName);
        return true;
      } else {
        await showAlert(`Error creating file: ${result.error}`);
        return false;
      }
    });
  }

  ctxCreateMarkdownFile.addEventListener('click', createContextFile);

  // Create folder from context menu
  ctxCreateFolder.addEventListener('click', () => {
    contextMenu.style.display = 'none';
    const parentDir = getContextCreationDirectory();
    if (!parentDir) {
      showAlert('Please select a folder before creating a folder.');
      return;
    }
    showInputDialog('Create New Folder', 'New Folder', 'Enter folder name', async (val) => {
      if (!val) return false;
      const result = await window.electronAPI.createDir(parentDir, val);
      if (result.success) {
        if (currentSidebarDir) await loadSidebarDirectory(currentSidebarDir);
        return true;
      } else {
        await showAlert(`Error creating folder: ${result.error}`);
        return false;
      }
    });
  });

  // Rename item from context menu
  ctxRenameItem.addEventListener('click', () => {
    contextMenu.style.display = 'none';
    const targetPath = selectedPathForContextMenu;
    if (!targetPath) return;
    const basename = targetPath.split(/[/\\]/).pop();
    showInputDialog('Rename Item', basename, 'Enter new name', async (val) => {
      if (!val) return false;
      if (val === basename) return true;
      const result = await window.electronAPI.renameItem(targetPath, val);
      if (result.success) {
        remapDocTabPaths(targetPath, result.newPath);
        if (currentSidebarDir) await loadSidebarDirectory(currentSidebarDir);
        return true;
      } else {
        await showAlert(`Error renaming: ${result.error}`);
        return false;
      }
    });
  });

  // Delete item from context menu
  ctxDeleteItem.addEventListener('click', async () => {
    contextMenu.style.display = 'none';
    const targetPaths = getContextTargetPaths();
    if (targetPaths.length === 0) return;
    const label = targetPaths.length === 1
      ? `"${targetPaths[0].split(/[/\\]/).pop()}"`
      : `${targetPaths.length} selected items`;
    // Not window.confirm(): once that closes, Electron leaves the page without
    // keyboard focus, and every file opened afterwards refuses typing.
    const confirmDelete = await window.electronAPI.confirm(`Are you sure you want to delete ${label}?`);
    if (confirmDelete) {
      const errors = [];
      const deletedPaths = [];
      for (const targetPath of targetPaths) {
        const result = await window.electronAPI.deleteItem(targetPath);
        if (result.success) {
          deletedPaths.push(targetPath);
        } else {
          errors.push(`${targetPath}: ${result.error}`);
        }
      }
      // Tabs showing a deleted file (or a file inside a deleted folder) close
      // without asking: the file is gone and the delete cannot be taken back, so
      // an unsaved-changes prompt would only offer a Save As the user did not
      // ask for. Untitled tabs never match, so unrelated drafts are untouched.
      getDocTabsInsidePaths(deletedPaths).forEach(tab => removeDocTab(tab.id));
      if (errors.length > 0) {
        await showAlert(`Some items could not be deleted:\n${errors.join('\n')}`);
      }
      selectedFileTreePaths.clear();
      selectedPathForContextMenu = null;
      selectedIsDir = false;
      if (currentSidebarDir) {
        await loadSidebarDirectory(currentSidebarDir);
      }
    }
  });

  // Modal Cancel
  btnModalCancel.addEventListener('click', () => {
    closeInputDialog();
  });

  // Modal Confirm
  btnModalConfirm.addEventListener('click', submitInputDialog);

  // Modal Input enter/escape keys
  modalInputFilename.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitInputDialog();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeInputDialog();
    }
  });

  // Unsaved changes modal actions
  unsavedModal.addEventListener('click', (e) => {
    const actionButton = e.target.closest('[data-unsaved-action]');
    if (!actionButton) return;
    e.preventDefault();
    e.stopPropagation();
    resolveUnsavedPrompt(actionButton.dataset.unsavedAction);
  });
  unsavedModal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      resolveUnsavedPrompt('cancel');
    }
  });

  // Export File Options
  btnExportPdf.addEventListener('click', exportPdf);
  btnExportHtml.addEventListener('click', exportHtml);

  // Global Keyboard Shortcuts
  window.addEventListener('keydown', handleGlobalShortcuts);

  // ---------- Find / Replace Bar ----------
  findCloseBtn.addEventListener('click', hideFindBar);

  // Options change re-runs search if already active
  findCaseSensitive.addEventListener('change', () => { if (findMatches.length > 0 || findInput.value) performFind(); });
  findUseRegex.addEventListener('change',        () => { if (findMatches.length > 0 || findInput.value) performFind(); });
  findInput.addEventListener('input', performFind);

  // Navigation buttons
  findNextBtn.addEventListener('click', findNext);
  findPrevBtn.addEventListener('click', findPrev);

  // Replace buttons
  findReplaceOneBtn.addEventListener('click', replaceOne);
  findReplaceAllBtn.addEventListener('click', replaceAll);

  // Keyboard inside find input: Enter = search/navigate, Esc = close
  findInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // If matches already exist navigate; otherwise run first search
      if (findMatches.length > 0) {
        if (e.shiftKey) findPrev(); else findNext();
      } else {
        performFind();
      }
    }
    if (e.key === 'Escape') { e.preventDefault(); hideFindBar(); }
  });
  replaceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) replaceAll(); else replaceOne();
    }
    if (e.key === 'Escape') { e.preventDefault(); hideFindBar(); }
  });

  // ---------- Editor Right-Click Context Menu ----------
  // Shared handler for both textarea and live-edit previewContent
  function showEditorContextMenu(e) {
    e.preventDefault();
    // The rendered pane is only editable in live mode. In split/preview a formatting
    // action there would run the whole rendered document back through turndown and
    // overwrite the source, so offer no editor menu at all.
    if (e.currentTarget === previewContent && currentViewMode !== 'live') return;
    let currentHeadingLevel = 0;
    let currentTableCell = null;
    if (e.currentTarget === markdownTextarea) {
      savedTextareaSelection = {
        start: markdownTextarea.selectionStart,
        end: markdownTextarea.selectionEnd
      };
      currentHeadingLevel = getTextareaHeadingLevel(savedTextareaSelection.start);
      savedLiveSelection = null;
    } else {
      currentTableCell = currentViewMode === 'live'
        ? e.target.closest('td, th')
        : null;
      if (currentTableCell && !previewContent.contains(currentTableCell)) {
        currentTableCell = null;
      }
      const selection = window.getSelection();
      savedLiveSelection = selection.rangeCount && previewContent.contains(selection.anchorNode)
        ? selection.getRangeAt(0).cloneRange()
        : null;
      currentHeadingLevel = getRenderedHeadingLevel(savedLiveSelection);
      savedTextareaSelection = null;
    }
    updateContextHeadingState(currentHeadingLevel);
    updateTableContextMenuState(currentTableCell);
    contextMenu.style.display = 'none';
    lucide.createIcons();
    showContextMenuAt(editorContextMenu, e.clientX, e.clientY);
  }
  markdownTextarea.addEventListener('contextmenu', showEditorContextMenu);
  previewContent.addEventListener('contextmenu', showEditorContextMenu);
  previewContent.addEventListener('mousedown', handleTaskCheckboxMouseDown);
  previewContent.addEventListener('mousedown', handleMermaidHostMouseDown);
  document.addEventListener('selectionchange', updateMermaidEditingState);
  previewContent.addEventListener('click', handleTaskCheckboxClick);

  // Keep the caret where the user right-clicked: without this the mousedown moves
  // focus off the editor, live mode re-renders on blur, and the saved selection
  // the menu action needs points at detached nodes.
  editorContextMenu.addEventListener('mousedown', (e) => e.preventDefault());

  // Hide editor context menu on any click outside
  document.addEventListener('click', (e) => {
    if (!editorContextMenu.contains(e.target)) {
      editorContextMenu.style.display = 'none';
      tableContextCell = null;
    }
  }, true);

  // Editor context menu actions
  const ecmActions = [
    ['ectx-bold',          () => insertFormattingUniversal('**', '**')],
    ['ectx-italic',        () => insertFormattingUniversal('*', '*')],
    ['ectx-strikethrough', () => insertFormattingUniversal('~~', '~~')],
    ['ectx-inline-code',   () => insertFormattingUniversal('`', '`')],
    ['ectx-highlight',     () => insertFormattingUniversal('==', '==')],
    ['ectx-h1',            () => insertLinePrefixUniversal('# ')],
    ['ectx-h2',            () => insertLinePrefixUniversal('## ')],
    ['ectx-h3',            () => insertLinePrefixUniversal('### ')],
    ['ectx-h4',            () => insertLinePrefixUniversal('#### ')],
    ['ectx-h5',            () => insertLinePrefixUniversal('##### ')],
    ['ectx-h6',            () => insertLinePrefixUniversal('###### ')],
    ['ectx-clear-format',  clearFormattingUniversal],
    ['ectx-link',          () => insertFormattingUniversal('[', '](url)')],
    ['ectx-image',         () => insertFormattingUniversal('![', '](image-url)')],
    ['ectx-codeblock',     () => insertFormattingUniversal('\n```\n', '\n```\n')],
    ['ectx-blockquote',    () => insertLinePrefixUniversal('> ')],
    ['ectx-table',         () => insertFormattingUniversal('\n| Header 1 | Header 2 |\n| --- | --- |\n| Cell 1 | Cell 2 |\n', '')],
    ['ectx-ul',            () => insertLinePrefixUniversal('- ')],
    ['ectx-ol',            () => insertLinePrefixUniversal('1. ')],
    ['ectx-task',          insertTaskListUniversal],
    ['ectx-hr',            () => insertFormattingUniversal('\n\n---\n\n', '')],
    ['ectx-table-row-above', () => editTableAtContext('insert-row-above')],
    ['ectx-table-row-below', () => editTableAtContext('insert-row-below')],
    ['ectx-table-col-left',  () => editTableAtContext('insert-col-left')],
    ['ectx-table-col-right', () => editTableAtContext('insert-col-right')],
    ['ectx-table-delete-row', () => editTableAtContext('delete-row')],
    ['ectx-table-delete-col', () => editTableAtContext('delete-col')],
    ['ectx-find',          () => showFindBar()],
  ];
  ecmActions.forEach(([id, fn]) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', () => { editorContextMenu.style.display = 'none'; fn(); });
  });

  // Sync scroll in split mode
  markdownTextarea.addEventListener(
    'scroll',
    () => scheduleSplitScrollSync(markdownTextarea, previewContainer),
    { passive: true }
  );

  previewContainer.addEventListener(
    'scroll',
    () => scheduleSplitScrollSync(previewContainer, markdownTextarea),
    { passive: true }
  );

  // Sort Dropdown
  if (sortDropdown) {
    sortDropdown.addEventListener('change', (e) => {
      const chosenSort = e.target.value;
      localStorage.setItem('sidebar-sort-by', chosenSort);
      if (sidebarFilesData && sidebarFilesData.length > 0) {
        const sortedTree = sortFiles(sidebarFilesData, chosenSort);
        visibleFilePaths = collectVisibleFilePaths(sortedTree);
        pruneSelectedFileTreePaths();
        renderDirectoryTree(sortedTree, dirTree);
      }
    });
  }
}

function setupExternalFileOpenListener() {
  if (!window.electronAPI || typeof window.electronAPI.onOpenFile !== 'function') return;

  window.electronAPI.onOpenFile(async (fileData) => {
    if (!fileData || !fileData.filePath || typeof fileData.content !== 'string') return;

    loadFile(fileData.filePath, fileData.content, fileData.fileName || fileData.filePath.split(/[/\\]/).pop());
    addRecentItem('file', fileData.filePath);
  });
}

let splitScrollSyncFrame = null;
let ignoredProgrammaticScrollElement = null;

function clearSplitScrollSync() {
  if (splitScrollSyncFrame !== null) {
    cancelAnimationFrame(splitScrollSyncFrame);
    splitScrollSyncFrame = null;
  }
  ignoredProgrammaticScrollElement = null;
}

function scheduleSplitScrollSync(sourceElement, targetElement) {
  if (currentViewMode !== 'split') {
    clearSplitScrollSync();
    return;
  }

  if (ignoredProgrammaticScrollElement === sourceElement) {
    ignoredProgrammaticScrollElement = null;
    return;
  }

  if (splitScrollSyncFrame !== null) {
    cancelAnimationFrame(splitScrollSyncFrame);
  }

  splitScrollSyncFrame = requestAnimationFrame(() => {
    splitScrollSyncFrame = null;
    if (currentViewMode !== 'split') return;

    const sourceScrollableHeight = sourceElement.scrollHeight - sourceElement.clientHeight;
    if (sourceScrollableHeight <= 0) return;

    const targetScrollableHeight = Math.max(0, targetElement.scrollHeight - targetElement.clientHeight);
    const scrollPercent = sourceElement.scrollTop / sourceScrollableHeight;
    const nextScrollTop = scrollPercent * targetScrollableHeight;

    if (Math.abs(targetElement.scrollTop - nextScrollTop) < 1) return;

    ignoredProgrammaticScrollElement = targetElement;
    targetElement.scrollTop = nextScrollTop;

    requestAnimationFrame(() => {
      if (ignoredProgrammaticScrollElement === targetElement) {
        ignoredProgrammaticScrollElement = null;
      }
    });
  });
}

// --- Keyboard Shortcuts ---
// Shortcuts share the context-menu formatting path. In live mode the textarea is
// hidden and its selection is stale, so the current DOM selection must be captured
// first — otherwise Ctrl+B/I/K silently edits invisible text.
function captureFormattingSelection() {
  if (currentViewMode === 'live') {
    const selection = window.getSelection();
    if (!selection.rangeCount || !previewContent.contains(selection.anchorNode)) return false;
    savedLiveSelection = selection.getRangeAt(0).cloneRange();
    savedTextareaSelection = null;
    return true;
  }
  savedLiveSelection = null;
  savedTextareaSelection = null;
  return true;
}

function applyFormattingShortcut(prefix, suffix) {
  if (!captureFormattingSelection()) return;
  insertFormattingUniversal(prefix, suffix);
}

function applyLinePrefixShortcut(prefix) {
  if (!captureFormattingSelection()) return;
  insertLinePrefixUniversal(prefix);
}

function handleGlobalShortcuts(e) {
  const key = e.key.toLowerCase();
  const isEditorTarget = e.target === markdownTextarea || previewContent.contains(e.target);
  // Filename/find inputs must keep their own typing behaviour
  const targetTag = e.target && e.target.tagName;
  const isFormFieldTarget = e.target !== markdownTextarea && (targetTag === 'INPUT' || targetTag === 'TEXTAREA');

  if (e.ctrlKey || e.metaKey) {
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
      e.preventDefault();
      changeAppZoom(APP_ZOOM_STEP);
      return;
    }
    if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
      e.preventDefault();
      changeAppZoom(-APP_ZOOM_STEP);
      return;
    }
    if (e.key === '0' || e.code === 'Numpad0') {
      e.preventDefault();
      setAppZoom(100);
      return;
    }
  }

  // Tab switching: Ctrl+Tab / Ctrl+Shift+Tab and Ctrl+PageDown / Ctrl+PageUp.
  // Ctrl/Cmd+W is intercepted in the main process (the app menu would otherwise
  // close the whole window) and arrives through onCloseActiveTab.
  if (e.ctrlKey && !e.altKey && (e.key === 'Tab' || e.key === 'PageDown' || e.key === 'PageUp')) {
    if (isModalOpen()) return;
    e.preventDefault();
    const backwards = e.key === 'PageUp' || (e.key === 'Tab' && e.shiftKey);
    cycleDocTab(backwards ? -1 : 1);
    return;
  }

  if ((e.ctrlKey || e.metaKey) && isEditorTarget && key === 'z') {
    e.preventDefault();
    if (e.shiftKey) redoEditorChange(); else undoEditorChange();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && isEditorTarget && key === 'y') {
    e.preventDefault();
    redoEditorChange();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && key === 's') {
    e.preventDefault();
    saveFile();
  }
  if ((e.ctrlKey || e.metaKey) && key === 'n') {
    e.preventDefault();
    newFile();
  }
  if ((e.ctrlKey || e.metaKey) && key === 'o') {
    e.preventDefault();
    openFile();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === '1') {
    e.preventDefault();
    setViewMode('edit');
  }
  if ((e.ctrlKey || e.metaKey) && e.key === '2') {
    e.preventDefault();
    setViewMode('split');
  }
  if ((e.ctrlKey || e.metaKey) && e.key === '3') {
    e.preventDefault();
    setViewMode('preview');
  }
  if ((e.ctrlKey || e.metaKey) && e.key === '4') {
    e.preventDefault();
    setViewMode('live');
  }
  if ((e.ctrlKey || e.metaKey) && !isFormFieldTarget && key === 'b') {
    e.preventDefault();
    applyFormattingShortcut('**', '**');
  }
  if ((e.ctrlKey || e.metaKey) && !isFormFieldTarget && key === 'i') {
    e.preventDefault();
    applyFormattingShortcut('*', '*');
  }
  if ((e.ctrlKey || e.metaKey) && !isFormFieldTarget && key === 'k') {
    e.preventDefault();
    applyFormattingShortcut('[', '](url)');
  }
  // Ctrl+F — open find bar (all modes that have an editor)
  if ((e.ctrlKey || e.metaKey) && key === 'f') {
    e.preventDefault();
    showFindBar();
  }
  // Ctrl+H — heading shortcut already handled in toolbar; also open find bar
  if (e.key === 'Escape') {
    if (findBar && findBar.style.display !== 'none') {
      e.preventDefault();
      hideFindBar();
    }
  }
}

// ============================================================
// Find / Replace Bar Logic
// ============================================================

// Preview is read-only: replacing there would serialize the whole rendered
// document back through turndown and rewrite the user's Markdown source.
function canReplaceInCurrentMode() {
  return currentViewMode !== 'preview';
}

function updateFindReplaceAvailability() {
  const display = canReplaceInCurrentMode() ? '' : 'none';
  if (findReplaceGroup) findReplaceGroup.style.display = display;
  if (findReplaceOneBtn) findReplaceOneBtn.style.display = display;
  if (findReplaceAllBtn) findReplaceAllBtn.style.display = display;
}

function showFindBar() {
  if (!findBar) return;
  updateFindReplaceAvailability();
  if (findBar.style.display !== 'none') {
    findInput.focus({ preventScroll: true });
    findInput.select();
    return;
  }

  if (currentViewMode === 'live' || currentViewMode === 'preview') {
    findStartOffset = Math.max(0, getCaretCharOffset(previewContent));
  } else {
    findStartOffset = markdownTextarea.selectionStart;
  }

  findBar.style.display = 'block';
  lucide.createIcons();
  // Pre-fill with selected text
  const selection = window.getSelection();
  const liveSelection = (currentViewMode === 'live' || currentViewMode === 'preview') &&
    selection.rangeCount && previewContent.contains(selection.anchorNode)
    ? selection.toString()
    : '';
  const sel = liveSelection || markdownTextarea.value.substring(
    markdownTextarea.selectionStart,
    markdownTextarea.selectionEnd
  );
  if (sel && sel.length < 200) {
    findInput.value = sel;
  }
  findInput.focus();
  findInput.select();
  performFind();
}

function hideFindBar() {
  if (!findBar) return;
  findBar.style.display = 'none';
  findMatches = [];
  findCurrentIndex = -1;
  findCountSpan.textContent = '';
  findCountSpan.className = 'find-count';
  clearFindHighlight();
  if (currentViewMode === 'live') {
    previewContent.focus();
  } else if (currentViewMode !== 'preview') {
    markdownTextarea.focus();
  }
}

// ============================================================
// Editor focus and cross-mode undo/redo
// ============================================================
function getSelectionRangeRect() {
  const selection = window.getSelection();
  if (!selection.rangeCount || !previewContent.contains(selection.anchorNode)) return null;

  const range = selection.getRangeAt(0).cloneRange();
  let rect = range.getBoundingClientRect();
  if (rect && (rect.width || rect.height)) return rect;

  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  range.insertNode(marker);
  rect = marker.getBoundingClientRect();
  marker.remove();
  return rect;
}

function scrollLiveEditorToCaret() {
  const rect = getSelectionRangeRect();
  if (!rect) return;

  const containerRect = previewContainer.getBoundingClientRect();
  const topPadding = Math.max(24, previewContainer.clientHeight * 0.18);
  const bottomPadding = Math.max(24, previewContainer.clientHeight * 0.18);

  if (rect.top < containerRect.top + topPadding) {
    previewContainer.scrollTop -= (containerRect.top + topPadding) - rect.top;
  } else if (rect.bottom > containerRect.bottom - bottomPadding) {
    previewContainer.scrollTop += rect.bottom - (containerRect.bottom - bottomPadding);
  }

  updateActiveLiveHeading();
}

function scrollTextareaToCaret(offset) {
  if (offset === null || offset === undefined) return;

  const textBeforeCaret = markdownTextarea.value.substring(0, offset);
  const lineIndex = textBeforeCaret.split('\n').length - 1;
  const computedStyle = window.getComputedStyle(markdownTextarea);
  const lineHeight = Number.parseFloat(computedStyle.lineHeight) || 25.5;
  const targetTop = Math.max(0, (lineIndex * lineHeight) - (markdownTextarea.clientHeight * 0.35));
  markdownTextarea.scrollTop = targetTop;
}

function scrollActiveEditorToCaret(offset = null) {
  if (currentViewMode === 'live') {
    scrollLiveEditorToCaret();
  } else if (currentViewMode !== 'preview') {
    scrollTextareaToCaret(offset);
  }
}

function restoreEditorScrollTop(scrollTop) {
  if (!Number.isFinite(scrollTop)) return false;

  if (currentViewMode === 'live') {
    previewContainer.scrollTop = Math.max(0, scrollTop);
    updateLiveHeadingNavPosition();
    updateActiveLiveHeading();
    updateLiveScrollControls();
    return true;
  }

  if (currentViewMode !== 'preview') {
    markdownTextarea.scrollTop = Math.max(0, scrollTop);
    return true;
  }

  return false;
}

function isModalOpen() {
  return (inputModal && inputModal.style.display !== 'none') ||
    (unsavedModal && unsavedModal.style.display !== 'none');
}

// The find bar takes the caret deliberately. A retry queued by an earlier edit
// must not steal it back, or the search term ends up typed into the document.
function isFindBarFocused() {
  if (!findBar || findBar.style.display === 'none') return false;
  const focused = document.activeElement;
  return focused === findInput || focused === replaceInput;
}

// Each focus restore invalidates the pending retries queued by the previous one.
// Without this, the 50ms/150ms retries of an earlier restore fire *after* a newer
// one (a second Ctrl+Z, a click elsewhere) and drag the caret and scroll position
// back to the older state — the "cursor jumps around" symptom.
let focusRestoreToken = 0;

function focusActiveEditor(offset = null, options = {}) {
  const { scrollToCaret = false, scrollTop = null, retry = true, immediate = false } = options;
  const token = ++focusRestoreToken;
  const restoreFocus = () => {
    if (token !== focusRestoreToken) return;
    if (isModalOpen() || isFindBarFocused()) return;

    if (currentViewMode === 'live') {
      previewContent.focus({ preventScroll: true });
      if (offset === null) {
        const currentOffset = getCaretCharOffset(previewContent);
        setCaretCharOffset(previewContent, currentOffset >= 0 ? currentOffset : 0);
      } else {
        setCaretCharOffset(previewContent, offset);
      }
    } else if (currentViewMode !== 'preview') {
      markdownTextarea.focus({ preventScroll: true });
      if (offset !== null) {
        const safeOffset = Math.max(0, Math.min(offset, markdownTextarea.value.length));
        markdownTextarea.setSelectionRange(safeOffset, safeOffset);
      }
    }
    const restoredScrollTop = restoreEditorScrollTop(scrollTop);
    if (scrollToCaret && !restoredScrollTop) {
      scrollActiveEditorToCaret(offset);
    }
  };

  // Undo/redo already owns the focus, so it restores synchronously and only needs
  // one post-layout pass to settle the scroll position. Everything else may be
  // waiting on a native dialog to hand focus back, which in Electron can land
  // later than the next animation frame — those keep the delayed retries.
  if (immediate) restoreFocus();
  requestAnimationFrame(() => requestAnimationFrame(restoreFocus));
  if (!retry) return;
  setTimeout(restoreFocus, 50);
  setTimeout(restoreFocus, 150);
}

function getActiveEditorOffset() {
  if (currentViewMode === 'live') {
    const offset = getCaretCharOffset(previewContent);
    return offset >= 0 ? offset : 0;
  }
  return markdownTextarea.selectionStart;
}

// Caret offsets in the two editors are not interchangeable: the textarea counts
// Markdown source characters, live mode counts rendered text characters. Keeping
// them in separate fields stops a Markdown offset being applied to the rendered
// document (and vice versa), which used to drop the caret at an unrelated spot.
// A toolbar or context-menu action can leave the caret outside previewContent, so
// the live offset is unreadable at that moment. Falling back to the last known
// position keeps undo from dumping the caret at the top of the document.
let lastKnownLiveCaretOffset = 0;

function captureEditorState() {
  let liveOffset = -1;
  if (currentViewMode === 'live') {
    const measured = getCaretCharOffset(previewContent);
    if (measured >= 0) lastKnownLiveCaretOffset = measured;
    liveOffset = measured >= 0 ? measured : lastKnownLiveCaretOffset;
  }

  return {
    content: markdownTextarea.value,
    selectionStart: markdownTextarea.selectionStart,
    selectionEnd: markdownTextarea.selectionEnd,
    liveOffset,
    liveScrollTop: previewContainer ? previewContainer.scrollTop : 0,
    textareaScrollTop: markdownTextarea ? markdownTextarea.scrollTop : 0
  };
}

// Typing a run of characters is one undo step, not one step per keystroke. Beyond
// matching what users expect from Ctrl+Z, this keeps the history from snapshotting
// the whole document on every key press, which is what made large files unusable.
const HISTORY_COALESCE_MS = 600;
const COALESCABLE_INPUT_TYPES = new Set([
  'insertText',
  'insertCompositionText',
  'deleteContentBackward',
  'deleteContentForward'
]);
let lastHistoryRecordAt = 0;
let lastHistoryInputType = '';
// Where the previous keystroke left the caret. A run only continues while the
// next edit starts exactly there: without this, typing a character, clicking
// somewhere else and typing again within the coalescing window collapsed both
// edits into one undo step, so a single Ctrl+Z reverted two unrelated places.
let lastHistoryAnchorNode = null;
let lastHistoryAnchorOffset = -1;

function breakHistoryCoalescing() {
  lastHistoryRecordAt = 0;
  lastHistoryInputType = '';
  lastHistoryAnchorNode = null;
  lastHistoryAnchorOffset = -1;
}

// The edit position as a (node, offset) pair rather than a document offset:
// comparing nodes costs nothing on a large document, and a structural edit —
// splitting or joining paragraphs — changes the node, which is exactly where a
// typing run has to end.
function getEditAnchor() {
  if (currentViewMode === 'live') {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return null;
    if (!selection.anchorNode || !previewContent.contains(selection.anchorNode)) return null;
    return { node: selection.anchorNode, offset: selection.anchorOffset };
  }
  if (markdownTextarea.selectionStart !== markdownTextarea.selectionEnd) return null;
  return { node: markdownTextarea, offset: markdownTextarea.selectionStart };
}

// beforeinput reports e.data as null for deletions, so the character that ends
// the undo group has to be read out of the document. An empty result means the
// deletion crosses a node or document boundary — joining two lines or two
// blocks — which always ends the group.
function getDeletedText(inputType, anchor) {
  if (!anchor) return '';
  const text = anchor.node === markdownTextarea
    ? markdownTextarea.value
    : (anchor.node.textContent || '');
  if (inputType === 'deleteContentBackward') {
    return anchor.offset > 0 ? text.charAt(anchor.offset - 1) : '';
  }
  if (inputType === 'deleteContentForward') {
    return anchor.offset < text.length ? text.charAt(anchor.offset) : '';
  }
  return '';
}

// Where this edit will leave the caret, so the next keystroke can tell "kept
// typing here" from "moved and typed somewhere else".
function projectAnchorAfterEdit(anchor, inputType, data) {
  if (!anchor) return { node: null, offset: -1 };
  if (inputType === 'deleteContentBackward') {
    return { node: anchor.node, offset: Math.max(0, anchor.offset - 1) };
  }
  if (inputType === 'deleteContentForward') return anchor;
  const insertedLength = typeof data === 'string' ? data.length : 0;
  return { node: anchor.node, offset: anchor.offset + insertedLength };
}

function shouldCoalesceHistory(inputType, data, anchor) {
  if (!inputType || !COALESCABLE_INPUT_TYPES.has(inputType)) return false;
  if (inputType !== lastHistoryInputType) return false;
  if (Date.now() - lastHistoryRecordAt >= HISTORY_COALESCE_MS) return false;

  // A space or newline ends the current word, so it also ends the undo group.
  const edited = inputType.startsWith('delete') ? getDeletedText(inputType, anchor) : data;
  if (typeof edited === 'string' && (edited === '' || /\s/.test(edited))) return false;

  if (!anchor || anchor.node !== lastHistoryAnchorNode) return false;
  // Composition offsets move in ways only the IME knows, so a composing run only
  // has to stay inside the same node.
  if (inputType === 'insertCompositionText') return true;
  return anchor.offset === lastHistoryAnchorOffset;
}

function recordEditorState(inputType = '', data = null) {
  if (isRestoringHistory) return;

  const anchor = getEditAnchor();
  const projected = COALESCABLE_INPUT_TYPES.has(inputType)
    ? projectAnchorAfterEdit(anchor, inputType, data)
    : { node: null, offset: -1 };

  if (shouldCoalesceHistory(inputType, data, anchor)) {
    lastHistoryRecordAt = Date.now();
    lastHistoryAnchorNode = projected.node;
    lastHistoryAnchorOffset = projected.offset;
    return;
  }
  lastHistoryInputType = COALESCABLE_INPUT_TYPES.has(inputType) ? inputType : '';
  lastHistoryRecordAt = Date.now();
  lastHistoryAnchorNode = projected.node;
  lastHistoryAnchorOffset = projected.offset;

  const state = captureEditorState();
  const previous = editorHistory.peekUndo();
  if (previous && previous.content === state.content &&
      previous.selectionStart === state.selectionStart &&
      previous.selectionEnd === state.selectionEnd &&
      previous.liveOffset === state.liveOffset) {
    return;
  }
  editorHistory.pushUndo(state);
}

function resetEditorHistory() {
  editorHistory.reset();
  breakHistoryCoalescing();
  lastKnownLiveCaretOffset = 0;
}

function restoreEditorState(state) {
  if (!state) return;
  isRestoringHistory = true;
  markdownTextarea.value = state.content;
  setModified(state.content !== originalContent);
  updateStats();
  generateOutline();

  if (currentViewMode === 'live') {
    renderLiveEditMode();
  } else {
    renderMarkdown();
  }

  // In live mode the DOM was just rebuilt from Markdown, so any recorded node
  // path is stale — only the rendered character offset still means anything.
  const isLive = currentViewMode === 'live';
  const offset = isLive
    ? (state.liveOffset >= 0 ? state.liveOffset : null)
    : Math.max(0, Math.min(state.selectionStart, state.content.length));
  const scrollTop = isLive ? state.liveScrollTop : state.textareaScrollTop;
  focusActiveEditor(offset, { scrollToCaret: true, scrollTop, retry: false, immediate: true });
  isRestoringHistory = false;
}

function undoEditorChange() {
  if (editorHistory.undoLength === 0) return;
  breakHistoryCoalescing();
  flushPendingLiveDerivedUpdates();
  editorHistory.pushRedo(captureEditorState());
  restoreEditorState(editorHistory.popUndo());
}

function redoEditorChange() {
  if (editorHistory.redoLength === 0) return;
  breakHistoryCoalescing();
  flushPendingLiveDerivedUpdates();
  editorHistory.pushUndo(captureEditorState(), { preserveRedo: true });
  restoreEditorState(editorHistory.popRedo());
}

function getTextareaHeadingLevel(position) {
  const text = markdownTextarea.value;
  const lineStart = text.lastIndexOf('\n', Math.max(0, position - 1)) + 1;
  const lineEndIndex = text.indexOf('\n', position);
  const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
  const match = text.substring(lineStart, lineEnd).match(/^(#{1,6})\s+/);
  return match ? match[1].length : 0;
}

function getRenderedHeadingLevel(range) {
  if (!range) return 0;
  let node = range.commonAncestorContainer;
  if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
  const heading = node?.closest?.('h1, h2, h3, h4, h5, h6');
  return heading && previewContent.contains(heading)
    ? Number(heading.tagName.substring(1))
    : 0;
}

function updateContextHeadingState(level) {
  for (let headingLevel = 1; headingLevel <= 6; headingLevel++) {
    const button = document.getElementById(`ectx-h${headingLevel}`);
    if (!button) continue;
    const isCurrent = headingLevel === level;
    button.classList.toggle('current-heading', isCurrent);
    if (isCurrent) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
}

function getTableRows(table) {
  return Array.from(table.querySelectorAll('tr'));
}

function getTableCells(row) {
  return Array.from(row?.children || []).filter((cell) => cell.matches('th, td'));
}

function getTableColumnCount(table) {
  return Math.max(0, ...getTableRows(table).map((row) => getTableCells(row).length));
}

function getTableCellColumnIndex(cell) {
  return getTableCells(cell?.closest('tr')).indexOf(cell);
}

function updateTableContextMenuState(cell) {
  tableContextCell = cell || null;
  const hasTableContext = Boolean(tableContextCell);
  editorContextMenu.classList.toggle('has-table-context', hasTableContext);

  const deleteRowButton = document.getElementById('ectx-table-delete-row');
  const deleteColButton = document.getElementById('ectx-table-delete-col');
  if (!deleteRowButton || !deleteColButton) return;

  const table = tableContextCell?.closest('table');
  deleteRowButton.disabled = !table || getTableRows(table).length <= 1;
  deleteColButton.disabled = !table || getTableColumnCount(table) <= 1;
}

function createEmptyTableCell(referenceCell) {
  const cell = document.createElement(referenceCell?.tagName === 'TH' ? 'th' : 'td');
  cell.appendChild(document.createElement('br'));
  return cell;
}

function placeCaretInTableCell(cell) {
  if (!cell || !previewContent.contains(cell)) return;
  previewContent.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(cell);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function commitTableContextEdit(focusCell) {
  initTurndown();
  syncLiveContentToTextarea();
  setModified(true);
  updateStats();
  generateOutline();
  tableContextCell = focusCell || null;
  requestAnimationFrame(updateLiveScrollControls);
  requestAnimationFrame(() => placeCaretInTableCell(focusCell));
}

function insertTableRowAtContext(position) {
  const currentCell = tableContextCell;
  const currentRow = currentCell?.closest('tr');
  if (!currentCell || !currentRow) return;

  const isHeaderRow = currentRow.closest('thead') !== null ||
    getTableCells(currentRow).some((cell) => cell.tagName === 'TH');
  // A Markdown table cannot hold a row above its header: inserting one there made
  // the new empty row the header and demoted the real header to a data row. The
  // closest thing the format can express is the first body row.
  const insertAboveHeader = position === 'above' && isHeaderRow;

  recordEditorState();
  const newRow = document.createElement('tr');
  getTableCells(currentRow).forEach((cell) => {
    newRow.appendChild(createEmptyTableCell(insertAboveHeader ? null : cell));
  });

  if (insertAboveHeader) {
    const table = currentRow.closest('table');
    let tableBody = table?.querySelector('tbody');
    if (table && !tableBody) {
      tableBody = document.createElement('tbody');
      table.appendChild(tableBody);
    }
    if (tableBody) tableBody.insertBefore(newRow, tableBody.firstChild);
    else currentRow.parentNode.insertBefore(newRow, currentRow.nextSibling);
  } else if (position === 'above') {
    currentRow.parentNode.insertBefore(newRow, currentRow);
  } else {
    currentRow.parentNode.insertBefore(newRow, currentRow.nextSibling);
  }

  const columnIndex = Math.max(0, getTableCellColumnIndex(currentCell));
  commitTableContextEdit(getTableCells(newRow)[columnIndex] || newRow.firstElementChild);
}

function insertTableColumnAtContext(position) {
  const currentCell = tableContextCell;
  const table = currentCell?.closest('table');
  const currentColumnIndex = getTableCellColumnIndex(currentCell);
  if (!currentCell || !table || currentColumnIndex < 0) return;

  recordEditorState();
  let focusCell = null;
  getTableRows(table).forEach((row) => {
    const cells = getTableCells(row);
    const referenceIndex = Math.min(currentColumnIndex, Math.max(0, cells.length - 1));
    const referenceCell = cells[referenceIndex] || currentCell;
    const newCell = createEmptyTableCell(referenceCell);
    const insertBeforeIndex = position === 'left' ? currentColumnIndex : currentColumnIndex + 1;
    row.insertBefore(newCell, cells[insertBeforeIndex] || null);
    if (row === currentCell.closest('tr')) {
      focusCell = newCell;
    }
  });

  commitTableContextEdit(focusCell);
}

function deleteTableRowAtContext() {
  const currentCell = tableContextCell;
  const currentRow = currentCell?.closest('tr');
  const table = currentCell?.closest('table');
  if (!currentCell || !currentRow || !table || getTableRows(table).length <= 1) return;

  recordEditorState();
  const rows = getTableRows(table);
  const rowIndex = rows.indexOf(currentRow);
  const columnIndex = Math.max(0, getTableCellColumnIndex(currentCell));
  const nextFocusRow = rows[rowIndex + 1] || rows[rowIndex - 1] || null;
  currentRow.remove();
  const focusCell = nextFocusRow
    ? getTableCells(nextFocusRow)[Math.min(columnIndex, getTableCells(nextFocusRow).length - 1)]
    : null;
  commitTableContextEdit(focusCell);
}

function deleteTableColumnAtContext() {
  const currentCell = tableContextCell;
  const table = currentCell?.closest('table');
  const columnIndex = getTableCellColumnIndex(currentCell);
  if (!currentCell || !table || columnIndex < 0 || getTableColumnCount(table) <= 1) return;

  recordEditorState();
  let focusCell = null;
  const currentRow = currentCell.closest('tr');
  getTableRows(table).forEach((row) => {
    const cells = getTableCells(row);
    const cellToRemove = cells[columnIndex];
    if (!cellToRemove) return;
    const fallbackCell = cells[columnIndex + 1] || cells[columnIndex - 1] || null;
    if (row === currentRow) {
      focusCell = fallbackCell;
    }
    cellToRemove.remove();
  });

  commitTableContextEdit(focusCell);
}

function editTableAtContext(action) {
  if (currentViewMode !== 'live' || !tableContextCell || !previewContent.contains(tableContextCell)) return;

  if (action === 'insert-row-above') insertTableRowAtContext('above');
  else if (action === 'insert-row-below') insertTableRowAtContext('below');
  else if (action === 'insert-col-left') insertTableColumnAtContext('left');
  else if (action === 'insert-col-right') insertTableColumnAtContext('right');
  else if (action === 'delete-row') deleteTableRowAtContext();
  else if (action === 'delete-col') deleteTableColumnAtContext();
}

/**
 * Core search: builds findMatches array from current textarea content.
 * Uses native string or regex matching depending on options.
 */
function performFind() {
  const term = findInput.value;
  findSearchTerm = term;
  findMatches = [];
  findLiveRanges = [];
  findCurrentIndex = -1;
  clearFindHighlight();

  if (!term) {
    findCountSpan.textContent = '';
    findCountSpan.className = 'find-count';
    return;
  }

  const isRenderedMode = currentViewMode === 'live' || currentViewMode === 'preview';
  const renderedTextData = isRenderedMode ? collectRenderedText(previewContent) : null;
  const text = isRenderedMode ? renderedTextData.text : markdownTextarea.value;
  const caseSensitive = findCaseSensitive.checked;
  const useRegex = findUseRegex.checked;

  try {
    let pattern;
    if (useRegex) {
      pattern = new RegExp(term, caseSensitive ? 'g' : 'gi');
    } else {
      // Escape special regex chars for literal search
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      pattern = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    }

    let match;
    while ((match = pattern.exec(text)) !== null) {
      const foundMatch = { start: match.index, end: match.index + match[0].length };
      findMatches.push(foundMatch);
      if (isRenderedMode) {
        findLiveRanges.push(createRangeFromTextOffsets(renderedTextData.nodes, foundMatch.start, foundMatch.end));
      }
      // Safety: avoid infinite loop on zero-length match
      if (match[0].length === 0) pattern.lastIndex++;
    }
  } catch (err) {
    // Invalid regex — show error state
    findCountSpan.textContent = '无效的正则表达式';
    findCountSpan.className = 'find-count no-match';
    return;
  }

  if (findMatches.length === 0) {
    findCountSpan.textContent = term ? '无匹配' : '';
    findCountSpan.className = 'find-count no-match';
    return;
  }

  // Jump to first match closest to cursor
  const cursorPos = findStartOffset;
  findCurrentIndex = findMatches.findIndex(m => m.start >= cursorPos);
  if (findCurrentIndex === -1) findCurrentIndex = 0;

  updateFindCount();
  scrollToMatch(findCurrentIndex);
}

function updateFindCount() {
  if (findMatches.length === 0) return;
  findCountSpan.textContent = `${findCurrentIndex + 1} / ${findMatches.length}`;
  findCountSpan.className = 'find-count';
}

/**
 * Scroll the textarea to the match at the given index and select it.
 */
function scrollToMatch(index) {
  if (index < 0 || index >= findMatches.length) return;
  const m = findMatches[index];

  if (currentViewMode === 'live' || currentViewMode === 'preview') {
    const range = findLiveRanges[index];
    if (range) {
      highlightRenderedRange(range);
      const target = range.startContainer.parentElement || previewContent;
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    focusFindInput();
    return;
  }

  // Scroll to the matching line without moving focus/caret away from search.
  const textBefore = markdownTextarea.value.substring(0, m.start);
  const linesBeforeMatch = textBefore.split('\n').length;
  const lineHeight = 25.5; // 15px * 1.7
  const viewableLines = markdownTextarea.clientHeight / lineHeight;
  markdownTextarea.scrollTop = Math.max(0, (linesBeforeMatch - Math.floor(viewableLines / 2)) * lineHeight);
  focusFindInput();
}

function findNext() {
  if (findMatches.length === 0) { performFind(); return; }
  findCurrentIndex = (findCurrentIndex + 1) % findMatches.length;
  updateFindCount();
  scrollToMatch(findCurrentIndex);
}

function findPrev() {
  if (findMatches.length === 0) { performFind(); return; }
  findCurrentIndex = (findCurrentIndex - 1 + findMatches.length) % findMatches.length;
  updateFindCount();
  scrollToMatch(findCurrentIndex);
}

function focusFindInput() {
  if (findBar && findBar.style.display !== 'none') {
    findInput.focus({ preventScroll: true });
  }
}

function clearFindHighlight() {
  if (window.CSS && CSS.highlights) {
    CSS.highlights.delete('markdown-find-current');
  }
  previewContent?.querySelectorAll('.find-scroll-target').forEach(el => el.classList.remove('find-scroll-target'));
}

function collectRenderedText(container) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });

  const nodes = [];
  let text = '';
  let node;
  while ((node = walker.nextNode())) {
    nodes.push({ node, start: text.length, end: text.length + node.nodeValue.length });
    text += node.nodeValue;
  }
  return { text, nodes };
}

function createRangeFromTextOffsets(nodes, start, end) {
  const startEntry = nodes.find(entry => start >= entry.start && start <= entry.end);
  const endEntry = nodes.find(entry => end >= entry.start && end <= entry.end);
  if (!startEntry || !endEntry) return null;
  const range = document.createRange();
  range.setStart(startEntry.node, Math.min(start - startEntry.start, startEntry.node.nodeValue.length));
  range.setEnd(endEntry.node, Math.min(end - endEntry.start, endEntry.node.nodeValue.length));
  return range;
}

function highlightRenderedRange(range) {
  clearFindHighlight();
  if (window.CSS && CSS.highlights && typeof Highlight !== 'undefined') {
    CSS.highlights.set('markdown-find-current', new Highlight(range));
  } else {
    const target = range.startContainer.parentElement;
    if (target) target.classList.add('find-scroll-target');
  }
}

function replaceOne() {
  if (!canReplaceInCurrentMode()) return;
  if (findMatches.length === 0 || findCurrentIndex === -1) return;
  recordEditorState();

  if (currentViewMode === 'live' || currentViewMode === 'preview') {
    const range = findLiveRanges[findCurrentIndex];
    if (!range) return;
    range.deleteContents();
    range.insertNode(document.createTextNode(replaceInput.value));
    initTurndown();
    syncLiveContentToTextarea();
    if (currentViewMode === 'preview') renderMarkdown();
    performFind();
    focusFindInput();
    return;
  }

  const m = findMatches[findCurrentIndex];
  const replaceWith = replaceInput.value;
  const text = markdownTextarea.value;

  markdownTextarea.value = text.substring(0, m.start) + replaceWith + text.substring(m.end);

  // Trigger standard update
  setModified(true);
  updateStats();
  clearTimeout(window._renderTimer);
  window._renderTimer = setTimeout(() => { renderMarkdown(); generateOutline(); }, 80);

  // Re-search from same position
  const nextStart = m.start + replaceWith.length;
  performFind();
  // Advance to the match at or after the replaced position
  const nextIdx = findMatches.findIndex(mm => mm.start >= nextStart);
  findCurrentIndex = nextIdx !== -1 ? nextIdx : 0;
  if (findMatches.length > 0) {
    updateFindCount();
    scrollToMatch(findCurrentIndex);
  }
}

function replaceAll() {
  if (!canReplaceInCurrentMode()) return;
  if (findMatches.length === 0) return;
  const replaceWith = replaceInput.value;
  const term = findInput.value;
  if (!term) return;
  recordEditorState();

  if (currentViewMode === 'live' || currentViewMode === 'preview') {
    [...findLiveRanges].reverse().forEach(range => {
      if (!range) return;
      range.deleteContents();
      range.insertNode(document.createTextNode(replaceWith));
    });
    const count = findMatches.length;
    initTurndown();
    syncLiveContentToTextarea();
    if (currentViewMode === 'preview') renderMarkdown();
    findMatches = [];
    findLiveRanges = [];
    findCurrentIndex = -1;
    clearFindHighlight();
    findCountSpan.textContent = `已替换 ${count} 处`;
    findCountSpan.className = 'find-count';
    focusFindInput();
    return;
  }

  const caseSensitive = findCaseSensitive.checked;
  const useRegex = findUseRegex.checked;

  let pattern;
  try {
    if (useRegex) {
      pattern = new RegExp(term, caseSensitive ? 'g' : 'gi');
    } else {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      pattern = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    }
  } catch (err) { return; }

  const count = findMatches.length;
  markdownTextarea.value = markdownTextarea.value.replace(pattern, replaceWith);

  setModified(true);
  updateStats();
  clearTimeout(window._renderTimer);
  window._renderTimer = setTimeout(() => { renderMarkdown(); generateOutline(); }, 80);

  findMatches = [];
  findCurrentIndex = -1;
  findCountSpan.textContent = `已替换 ${count} 处`;
  findCountSpan.className = 'find-count';
}

// ============================================================
// Formatting shared by the plain-text and live editors.
// ============================================================
function restoreSavedTextareaSelection() {
  if (!savedTextareaSelection) return;
  markdownTextarea.selectionStart = savedTextareaSelection.start;
  markdownTextarea.selectionEnd = savedTextareaSelection.end;
}

function restoreSavedLiveSelection() {
  if (!savedLiveSelection) return null;
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(savedLiveSelection.cloneRange());
  return selection.getRangeAt(0);
}

function commitLiveFormatting() {
  const caretOffset = getCaretCharOffset(previewContent);
  initTurndown();
  syncLiveContentToTextarea();
  setModified(true);
  updateStats();
  generateOutline();
  if (currentViewMode !== 'live') renderMarkdown();
  savedLiveSelection = null;
  if (currentViewMode === 'live') focusActiveEditor(Math.max(0, caretOffset));
}

function insertFormattingUniversal(prefix, suffix) {
  if (!savedLiveSelection) {
    restoreSavedTextareaSelection();
    insertFormatting(prefix, suffix);
    savedTextareaSelection = null;
    return;
  }

  const range = restoreSavedLiveSelection();
  if (!range) return;
  recordEditorState();
  const selectedText = range.toString();
  let node;

  if (prefix === '**') node = document.createElement('strong');
  else if (prefix === '*') node = document.createElement('em');
  else if (prefix === '~~') node = document.createElement('del');
  else if (prefix === '`') node = document.createElement('code');
  else if (prefix === '==') node = document.createElement('mark');
  else if (prefix === '[') {
    node = document.createElement('a');
    node.href = suffix === '](url)' ? 'url' : 'image-url';
  } else if (prefix === '![') {
    node = document.createElement('img');
    node.alt = selectedText || 'image';
    node.src = 'image-url';
  } else if (prefix.includes('```')) {
    node = document.createElement('pre');
    const code = document.createElement('code');
    code.textContent = selectedText;
    node.appendChild(code);
  } else if (prefix.includes('| Header 1')) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = '<table><thead><tr><th>Header 1</th><th>Header 2</th></tr></thead><tbody><tr><td>Cell 1</td><td>Cell 2</td></tr></tbody></table>';
    node = wrapper.firstElementChild;
  } else if (prefix.includes('---')) {
    node = document.createElement('hr');
  } else {
    node = document.createTextNode(prefix + selectedText + suffix);
  }

  range.deleteContents();
  if (node.nodeType === Node.ELEMENT_NODE && !['IMG', 'HR', 'TABLE', 'PRE'].includes(node.tagName)) {
    node.textContent = selectedText;
  }
  range.insertNode(node);
  commitLiveFormatting();
}

function getLiveSelectionBlock(range) {
  let node = range.commonAncestorContainer;
  if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
  while (node && node.parentElement !== previewContent) {
    node = node.parentElement;
  }
  return node && node.parentElement === previewContent ? node : null;
}

function replaceElementTag(element, tagName) {
  const replacement = document.createElement(tagName);
  replacement.innerHTML = element.innerHTML;
  element.replaceWith(replacement);
  return replacement;
}

function insertLinePrefixUniversal(prefix) {
  if (!savedLiveSelection) {
    restoreSavedTextareaSelection();
    insertLinePrefix(prefix);
    savedTextareaSelection = null;
    return;
  }

  const range = restoreSavedLiveSelection();
  const block = range && getLiveSelectionBlock(range);
  if (!block) return;
  recordEditorState();

  const headingMatch = prefix.match(/^(#{1,6})\s$/);
  if (headingMatch) {
    replaceElementTag(block, `h${headingMatch[1].length}`);
  } else if (prefix === '> ') {
    replaceElementTag(block, 'blockquote');
  } else if (prefix === '- ' || prefix === '1. ') {
    const list = document.createElement(prefix === '- ' ? 'ul' : 'ol');
    const item = document.createElement('li');
    item.innerHTML = block.innerHTML;
    list.appendChild(item);
    block.replaceWith(list);
  }

  commitLiveFormatting();
}

// ============================================================
// Task lists (to-dos)
// ============================================================
// Quote markers and indentation stay in front of the inserted "- [ ] ", and an
// existing list or heading marker is replaced rather than nested inside it.
const TASK_SOURCE_LINE = /^([ \t]*(?:>[ \t]?)*[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]+)\[([ xX])\](?=[ \t]|$)/;
const TASK_SOURCE_LINE_WITH_GAP = /^([ \t]*(?:>[ \t]?)*[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]+)\[[ xX]\](?:[ \t]+|$)/;
const LINE_BLOCK_MARKER = /^([ \t]*(?:>[ \t]?)*[ \t]*)(?:#{1,6}[ \t]+|(?:[-+*]|\d{1,9}[.)])[ \t]+)?/;
const TASK_SOURCE_FENCE = /^[ \t]*(?:>[ \t]?)*[ \t]*(`{3,}|~{3,})/;

// Where each to-do's state character sits in the source, in document order.
// Fenced code is skipped: a "- [ ]" there is shown as code, not as a box.
function findTaskMarkersInSource(text) {
  const markers = [];
  let openFence = null;
  let offset = 0;
  for (const line of text.split('\n')) {
    const fence = TASK_SOURCE_FENCE.exec(line);
    if (fence) {
      const marker = fence[1][0];
      if (openFence === null) openFence = marker;
      else if (openFence === marker) openFence = null;
    } else if (openFence === null) {
      const match = TASK_SOURCE_LINE.exec(line);
      if (match) markers.push({ index: offset + match[1].length + 1, checked: match[2] !== ' ' });
    }
    offset += line.length + 1;
  }
  return markers;
}

function getTaskCheckboxFromTarget(target) {
  const box = target && typeof target.closest === 'function'
    ? target.closest('input[type="checkbox"]')
    : null;
  return box && previewContent.contains(box) && box.closest('li') ? box : null;
}

// The box sits inside the editable document in live mode. Letting the press
// through would move the caret (and focus) before the click lands, and leaving
// the previous block re-renders it under the pointer.
function handleTaskCheckboxMouseDown(e) {
  if (e.button !== 0 || !getTaskCheckboxFromTarget(e.target)) return;
  e.preventDefault();
}

// The Markdown source is the document, so a click edits the source and the box
// follows it. The browser's own toggle is cancelled either way: in preview it
// would only change the screen, and in live mode a box whose state the user has
// changed stops following its checked attribute, which is what gets saved.
function handleTaskCheckboxClick(e) {
  const box = getTaskCheckboxFromTarget(e.target);
  if (!box) return;
  e.preventDefault();
  if (currentViewMode === 'live') toggleLiveTaskCheckbox(box);
  else toggleRenderedTaskCheckbox(box);
}

function createTaskCheckbox(checked = false) {
  const box = document.createElement('input');
  box.setAttribute('type', 'checkbox');
  box.className = 'task-list-checkbox';
  if (checked) box.setAttribute('checked', '');
  return box;
}

function toggleLiveTaskCheckbox(box) {
  breakHistoryCoalescing();
  recordEditorState();
  // A new element rather than the old one with its attribute flipped: the
  // cancelled click restores the old box's state after this handler returns.
  const replacement = createTaskCheckbox(!box.hasAttribute('checked'));
  box.replaceWith(replacement);
  syncLiveContentToTextarea();
  breakHistoryCoalescing();
}

// Preview and split render the source read-only, so the Nth box is mapped onto
// the Nth to-do in the source. That holds only while both agree on how many
// there are; when they do not (a box written as raw HTML, say) the click is
// ignored rather than ticking some other line.
function toggleRenderedTaskCheckbox(box) {
  const boxes = Array.from(previewContent.querySelectorAll('li input[type="checkbox"]'));
  const markers = findTaskMarkersInSource(markdownTextarea.value);
  const position = boxes.indexOf(box);
  if (position < 0 || boxes.length !== markers.length) return;
  const marker = markers[position];
  if (marker.checked !== box.hasAttribute('checked')) return;

  breakHistoryCoalescing();
  recordEditorState();
  const ta = markdownTextarea;
  const { selectionStart, selectionEnd, value } = ta;
  ta.value = value.slice(0, marker.index) + (marker.checked ? ' ' : 'x') + value.slice(marker.index + 1);
  ta.selectionStart = selectionStart;
  ta.selectionEnd = selectionEnd;
  breakHistoryCoalescing();

  const scrollTop = previewContainer.scrollTop;
  setModified(true);
  updateStats();
  renderMarkdown();
  generateOutline();
  previewContainer.scrollTop = scrollTop;
}

function insertTaskListUniversal() {
  if (!savedLiveSelection) {
    restoreSavedTextareaSelection();
    insertTaskList();
    savedTextareaSelection = null;
    return;
  }
  const range = restoreSavedLiveSelection();
  if (range) insertLiveTaskList(range);
}

// Every selected line becomes a to-do; when they all already are, the boxes are
// taken off again and the lines stay a plain list, like the other line toggles.
function insertTaskList() {
  const ta = markdownTextarea;
  recordEditorState();
  const { selectionStart: start, selectionEnd: end, value: text } = ta;
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  // A selection that ends at the start of a line does not take that line in.
  const lastLineEnd = end > start && text[end - 1] === '\n' ? end - 1 : end;
  let lineEnd = text.indexOf('\n', lastLineEnd);
  if (lineEnd === -1) lineEnd = text.length;

  const lines = text.substring(lineStart, lineEnd).split('\n');
  const contentLines = lines.filter((line) => line.trim() !== '');
  const allTasks = contentLines.length > 0 && contentLines.every((line) => TASK_SOURCE_LINE.test(line));

  const newLines = lines.map((line) => {
    if (allTasks) return line.replace(TASK_SOURCE_LINE_WITH_GAP, '$1');
    // Blank lines inside a multi-line selection separate things; only a lone
    // blank line is turned into a to-do waiting to be filled in.
    if (line.trim() === '' && lines.length > 1) return line;
    if (TASK_SOURCE_LINE.test(line)) return line;
    return line.replace(LINE_BLOCK_MARKER, '$1- [ ] ');
  });

  const replacement = newLines.join('\n');
  ta.value = text.substring(0, lineStart) + replacement + text.substring(lineEnd);
  if (lines.length === 1 && lines[0].trim() === '' && !allTasks) {
    ta.selectionStart = ta.selectionEnd = lineStart + replacement.length;
  } else {
    ta.selectionStart = lineStart;
    ta.selectionEnd = lineStart + replacement.length;
  }

  ta.focus();
  setModified(true);
  updateStats();
  clearTimeout(window._renderTimer);
  window._renderTimer = setTimeout(() => { renderMarkdown(); generateOutline(); }, 80);
}

// The box of a to-do item, or null for a plain item. In a loose list marked
// puts the box inside the item's first paragraph.
function getTaskItemCheckbox(item) {
  for (const child of item.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && !child.nodeValue.trim()) continue;
    if (child.nodeName === 'INPUT') {
      return String(child.getAttribute('type') || '').toLowerCase() === 'checkbox' ? child : null;
    }
    if (child.nodeName === 'P' && item.nodeName === 'LI') return getTaskItemCheckbox(child);
    return null;
  }
  return null;
}

function addTaskCheckboxToItem(item) {
  const first = item.firstElementChild;
  const host = first && first.nodeName === 'P' && first === item.firstChild ? first : item;
  host.insertBefore(document.createTextNode(' '), host.firstChild);
  host.insertBefore(createTaskCheckbox(), host.firstChild);
  if (!(host.textContent || '').trim() && !host.querySelector('br, img')) {
    host.appendChild(document.createElement('br'));
  }
}

function removeTaskCheckboxFromItem(item) {
  const box = getTaskItemCheckbox(item);
  if (!box) return;
  const next = box.nextSibling;
  if (next && next.nodeType === Node.TEXT_NODE) {
    next.nodeValue = next.nodeValue.replace(/^\s+/, '');
    if (!next.nodeValue) next.remove();
  }
  box.remove();
}

// A paragraph shows each soft line break as its own line, so each of those
// lines becomes a to-do of its own. A quote is split by its paragraphs.
function splitLiveBlockIntoLines(block) {
  if (block.nodeName === 'BLOCKQUOTE') {
    return Array.from(block.children).flatMap(splitLiveBlockIntoLines);
  }
  const lines = [[]];
  Array.from(block.childNodes).forEach((node) => {
    if (node.nodeName === 'BR') lines.push([]);
    else lines[lines.length - 1].push(node);
  });
  return lines;
}

function isBlankLiveLine(nodes) {
  return nodes.every((node) => node.nodeType === Node.TEXT_NODE
    ? !node.nodeValue.replace(/ /g, ' ').trim()
    : false);
}

function createLiveTaskItem(nodes) {
  const item = document.createElement('li');
  nodes.forEach((node) => item.appendChild(node));
  // Leading whitespace from the source line would otherwise sit between the box
  // and the text, doubling the gap.
  const first = item.firstChild;
  if (first && first.nodeType === Node.TEXT_NODE) {
    first.nodeValue = first.nodeValue.replace(/^[\s ]+/, '');
    if (!first.nodeValue) first.remove();
  }
  addTaskCheckboxToItem(item);
  return item;
}

const LIVE_TASK_CONVERTIBLE = /^(?:P|DIV|H[1-6]|BLOCKQUOTE|UL|OL)$/;

function insertLiveTaskList(range) {
  let blocks = Array.from(previewContent.children).filter((block) => range.intersectsNode(block));
  // A selection that ends at the very start of a block does not take it in.
  if (blocks.length > 1 && !range.collapsed && range.endOffset === 0) {
    const last = blocks[blocks.length - 1];
    if (last.contains(range.endContainer) && !last.contains(range.startContainer)) blocks.pop();
  }
  if (blocks.length === 0) {
    const block = getLiveSelectionBlock(range);
    if (block) blocks = [block];
  }
  blocks = blocks.filter((block) => LIVE_TASK_CONVERTIBLE.test(block.nodeName));
  if (blocks.length === 0) return;

  recordEditorState();
  const isList = (block) => block.nodeName === 'UL' || block.nodeName === 'OL';
  const itemsOf = (list) => Array.from(list.children).filter((child) => child.nodeName === 'LI');
  const allTasks = blocks.every((block) => isList(block) &&
    itemsOf(block).every((item) => getTaskItemCheckbox(item)));

  let caretItem = null;
  if (allTasks) {
    blocks.forEach((list) => itemsOf(list).forEach(removeTaskCheckboxFromItem));
  } else {
    // Lines converted from neighbouring blocks share one list, so a run of
    // paragraphs becomes a single to-do list rather than one list per line.
    let pendingList = null;
    const multipleBlocks = blocks.length > 1;
    blocks.forEach((block) => {
      if (isList(block)) {
        itemsOf(block).forEach((item) => {
          if (!getTaskItemCheckbox(item)) addTaskCheckboxToItem(item);
          caretItem = item;
        });
        pendingList = null;
        return;
      }
      const lines = splitLiveBlockIntoLines(block);
      const contentLines = lines.filter((line) => !isBlankLiveLine(line));
      if (contentLines.length === 0 && multipleBlocks) {
        pendingList = null;
        return;
      }
      if (!pendingList || block.previousElementSibling !== pendingList) {
        pendingList = document.createElement('ul');
        block.before(pendingList);
      }
      (contentLines.length > 0 ? contentLines : [[]]).forEach((line) => {
        caretItem = createLiveTaskItem(line);
        pendingList.appendChild(caretItem);
      });
      block.remove();
    });
  }

  if (caretItem) {
    // The caret goes to the end of the last to-do, so typing carries on there.
    const selection = window.getSelection();
    const caret = document.createRange();
    const host = caretItem.firstElementChild && caretItem.firstElementChild.nodeName === 'P'
      ? caretItem.firstElementChild
      : caretItem;
    const trailingBreak = host.lastChild && host.lastChild.nodeName === 'BR' ? host.lastChild : null;
    if (trailingBreak) caret.setStartBefore(trailingBreak);
    else {
      caret.selectNodeContents(host);
      caret.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(caret);
  }
  commitLiveFormatting();
}

// Enter in a to-do starts another to-do. On an empty one it ends the list
// instead, the way Enter on an empty bullet does: the box is taken off and the
// browser's own handling of an empty item takes over.
function handleLiveTaskItemEnter(e) {
  const selection = window.getSelection();
  if (!selection.rangeCount || !selection.isCollapsed) return false;
  const anchor = selection.anchorNode;
  const element = anchor && (anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement);
  const item = element && element.closest('li');
  if (!item || !previewContent.contains(item)) return false;
  if (!getTaskItemCheckbox(item)) return false;
  if ((item.textContent || '').replace(/ /g, ' ').trim() || item.querySelector('ul, ol, img')) return false;
  if (typeof document.execCommand !== 'function') return false;

  e.preventDefault();
  item.replaceChildren(document.createElement('br'));
  const caret = document.createRange();
  caret.setStart(item, 0);
  caret.collapse(true);
  selection.removeAllRanges();
  selection.addRange(caret);
  document.execCommand('insertParagraph');
  return true;
}

function continueLiveTaskList() {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;
  const anchor = selection.anchorNode;
  const element = anchor && (anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement);
  const item = element && element.closest('li');
  if (!item || !previewContent.contains(item) || getTaskItemCheckbox(item)) return;
  const previous = item.previousElementSibling;
  if (!previous || previous.nodeName !== 'LI' || !getTaskItemCheckbox(previous)) return;

  const caretAtStart = selection.isCollapsed && getCaretCharOffset(item) === 0;
  addTaskCheckboxToItem(item);
  if (!caretAtStart) return;
  const host = item.firstElementChild && item.firstElementChild.nodeName === 'P' ? item.firstElementChild : item;
  const caret = document.createRange();
  caret.setStart(host, 2); // after the box and its space
  caret.collapse(true);
  selection.removeAllRanges();
  selection.addRange(caret);
}

function clearFormattingUniversal() {
  if (!savedLiveSelection) {
    restoreSavedTextareaSelection();
    recordEditorState();
    const ta = markdownTextarea;
    const text = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = text.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = text.length;
    const source = text.substring(lineStart, lineEnd);
    const cleared = source
      .replace(/^(?:#{1,6}\s+|>\s+|[-+*]\s+|\d+\.\s+)/gm, '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|__|~~|==)(.*?)\1/g, '$2')
      .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '$1')
      .replace(/(?<!_)_([^_\n]+)_(?!_)/g, '$1')
      .replace(/`([^`\n]+)`/g, '$1');
    ta.value = text.substring(0, lineStart) + cleared + text.substring(lineEnd);
    ta.selectionStart = lineStart;
    ta.selectionEnd = lineStart + cleared.length;
    ta.focus();
    setModified(true);
    updateStats();
    renderMarkdown();
    generateOutline();
    savedTextareaSelection = null;
    return;
  }

  const range = restoreSavedLiveSelection();
  const block = range && getLiveSelectionBlock(range);
  if (!block) return;
  recordEditorState();
  const paragraph = document.createElement('p');
  paragraph.textContent = block.textContent;
  block.replaceWith(paragraph);
  commitLiveFormatting();
}

// ============================================================
// insertLinePrefix: adds a prefix at the beginning of the current line
// (or each selected line). Used for headings, list markers, blockquotes.
// ============================================================
function insertLinePrefix(prefix) {
  const ta = markdownTextarea;
  recordEditorState();
  const start = ta.selectionStart;
  const end   = ta.selectionEnd;
  const text  = ta.value;

  // Find the start of the first selected line
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  // Find the end of the last selected line
  let lineEnd = text.indexOf('\n', end);
  if (lineEnd === -1) lineEnd = text.length;

  const selectedLines = text.substring(lineStart, lineEnd).split('\n');
  const isHeading = /^#{1,6}\s$/.test(prefix);

  // Toggle: if ALL lines already have this prefix, remove it; otherwise add it
  const allHavePrefix = selectedLines.every(l => l.startsWith(prefix));
  const newLines = allHavePrefix
    ? selectedLines.map(l => l.slice(prefix.length))
    : selectedLines.map(l => prefix + (isHeading ? l.replace(/^#{1,6}\s+/, '') : l));

  const replacement = newLines.join('\n');
  ta.value = text.substring(0, lineStart) + replacement + text.substring(lineEnd);

  // Restore selection roughly
  const newSelStart = lineStart + (allHavePrefix ? Math.max(0, start - lineStart - prefix.length) : start - lineStart + prefix.length);
  ta.selectionStart = Math.max(lineStart, Math.min(newSelStart, lineStart + replacement.length));
  ta.selectionEnd   = lineStart + replacement.length;

  ta.focus();
  setModified(true);
  updateStats();
  clearTimeout(window._renderTimer);
  window._renderTimer = setTimeout(() => { renderMarkdown(); generateOutline(); }, 80);
}

// --- Sidebar Collapse / Expand Toggle ---
function showSidebarFilesPane() {
  tabFiles.classList.add('active');
  tabOutline.classList.remove('active');
  paneFiles.classList.add('active');
  paneOutline.classList.remove('active');
}

function toggleSidebar() {
  const isCollapsed = appSidebar.classList.toggle('collapsed');
  if (isCollapsed) {
    sidebarExpandHandle.style.display = 'flex';
  } else {
    sidebarExpandHandle.style.display = 'none';
  }
}

// --- Sidebar Drag-to-Resize ---

// The width the user asked for, which is not always the width on screen: a narrow
// window can force the sidebar below it. Keeping the request lets the sidebar go
// back to its full size when the window has room again, instead of being
// permanently trimmed by one awkward resize.
let sidebarPreferredWidth = SIDEBAR_WIDTH_DEFAULT;

// The upper bound depends on the window, so it is recomputed on every call rather
// than cached: a width restored from a wider screen must still leave the editor
// usable after the window is made narrower.
function clampSidebarWidth(width) {
  const roomForEditor = window.innerWidth - WORKSPACE_MIN_WIDTH;
  const maxWidth = Math.max(SIDEBAR_WIDTH_MIN, Math.min(SIDEBAR_WIDTH_MAX, roomForEditor));
  return Math.round(Math.min(maxWidth, Math.max(SIDEBAR_WIDTH_MIN, width)));
}

// Re-derives the applied width from the stored request. Nothing here measures the
// sidebar back off the page: while its width transition is running such a read
// returns an in-between value, which would then be committed to storage as though
// the user had chosen it.
function applySidebarWidth() {
  const applied = clampSidebarWidth(sidebarPreferredWidth);
  document.documentElement.style.setProperty('--sidebar-width', `${applied}px`);
  return applied;
}

function setSidebarWidth(width, options = {}) {
  const { persist = true } = options;
  sidebarPreferredWidth = Math.round(
    Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, width))
  );
  const applied = applySidebarWidth();
  if (persist) {
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(sidebarPreferredWidth));
  }
  return applied;
}

function applySavedSidebarWidth() {
  const saved = Number.parseInt(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY), 10);
  setSidebarWidth(Number.isFinite(saved) ? saved : SIDEBAR_WIDTH_DEFAULT, { persist: false });
}

function setupSidebarResizer() {
  if (!sidebarResizer) return;

  let pointerId = null;
  let startX = 0;
  let startWidth = 0;
  let currentWidth = 0;

  const onPointerMove = (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    currentWidth = setSidebarWidth(startWidth + (e.clientX - startX), { persist: false });
  };

  const endDrag = (e) => {
    if (pointerId === null || (e && e.pointerId !== pointerId)) return;
    sidebarResizer.releasePointerCapture(pointerId);
    pointerId = null;
    sidebarResizer.classList.remove('resizing');
    bodyElement.classList.remove('sidebar-resizing');
    // Only the final width is worth storing; writing on every move would hit
    // localStorage dozens of times per drag. The width is taken from the last
    // move rather than measured back off the element, which after the class is
    // dropped is a transitioning value.
    setSidebarWidth(currentWidth);
  };

  sidebarResizer.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || appSidebar.classList.contains('collapsed')) return;
    e.preventDefault();
    pointerId = e.pointerId;
    startX = e.clientX;
    // The target width, not the measured one: a drag started while the width
    // transition is still running must continue from where it is heading.
    startWidth = clampSidebarWidth(sidebarPreferredWidth);
    currentWidth = startWidth;
    // Pointer capture keeps the drag alive when the cursor outruns the 5px grip,
    // which it always does — no listeners on document to add and remove.
    sidebarResizer.setPointerCapture(pointerId);
    sidebarResizer.classList.add('resizing');
    bodyElement.classList.add('sidebar-resizing');
  });

  sidebarResizer.addEventListener('pointermove', onPointerMove);
  sidebarResizer.addEventListener('pointerup', endDrag);
  sidebarResizer.addEventListener('pointercancel', endDrag);

  sidebarResizer.addEventListener('dblclick', () => setSidebarWidth(SIDEBAR_WIDTH_DEFAULT));

  // A stored width that no longer fits the window has to be pulled back in, or
  // the editor is left with a sliver after the window is resized down. The
  // request itself is untouched, so widening the window restores it.
  window.addEventListener('resize', applySidebarWidth);
}

// --- View Modes Toggling ---
function setViewMode(mode) {
  clearSplitScrollSync();
  currentViewMode = mode;
  previewContainer.classList.toggle('live-view', mode === 'live');

  // Update UI Button Styles
  btnModeEdit.classList.toggle('active', mode === 'edit');
  btnModeSplit.classList.toggle('active', mode === 'split');
  btnModePreview.classList.toggle('active', mode === 'preview');
  btnModeLive.classList.toggle('active', mode === 'live');

  // Adjust display panels
  if (mode === 'edit') {
    cleanupLiveEditMode();
    editorContainer.classList.remove('hidden');
    previewContainer.classList.add('hidden');
    previewContent.classList.remove('live-edit-mode');
    previewContent.contentEditable = "false";
  } else if (mode === 'split') {
    cleanupLiveEditMode();
    editorContainer.classList.remove('hidden');
    previewContainer.classList.remove('hidden');
    previewContent.classList.remove('live-edit-mode');
    previewContent.contentEditable = "false";
    renderMarkdown();
    requestAnimationFrame(() => scheduleSplitScrollSync(markdownTextarea, previewContainer));
  } else if (mode === 'preview') {
    cleanupLiveEditMode();
    editorContainer.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    previewContent.classList.remove('live-edit-mode');
    previewContent.contentEditable = "false";
    renderMarkdown(); // Fresh parse for preview view
  } else if (mode === 'live') {
    editorContainer.classList.add('hidden');
    previewContainer.classList.remove('hidden');
    renderLiveEditMode();
  }

  updateFindReplaceAvailability();
  requestAnimationFrame(updateLiveScrollControls);
  breakHistoryCoalescing();
  focusActiveEditor();
}

// Scroll fires many times per frame, and updateActiveLiveHeading walks every
// heading and reads offsetTop. Collapsing the work into one animation frame keeps
// a large document scrollable instead of thrashing layout on each event.
let liveViewportUpdateHandle = null;

function scheduleLiveViewportUpdate() {
  if (liveViewportUpdateHandle !== null) return;
  liveViewportUpdateHandle = requestAnimationFrame(() => {
    liveViewportUpdateHandle = null;
    updateLiveScrollControls();
    updateActiveLiveHeading();
    updateLiveHeadingNavPosition();
  });
}

// Jumping the document to an edge takes the heading list with it, so the outline
// on the left lines up with what is actually on screen.
function scrollLiveDocumentToEdge(edge) {
  const toBottom = edge === 'bottom';
  previewContainer.scrollTo({ top: toBottom ? previewContainer.scrollHeight : 0 });
  if (liveHeadingNav) {
    liveHeadingNav.scrollTop = toBottom ? liveHeadingNav.scrollHeight : 0;
  }
  scheduleLiveViewportUpdate();
}

function updateLiveScrollControls() {
  if (!btnScrollTop || !btnScrollBottom) return;

  const maxScrollTop = Math.max(0, previewContainer.scrollHeight - previewContainer.clientHeight);
  const isScrollable = maxScrollTop > 2;
  btnScrollTop.disabled = !isScrollable || previewContainer.scrollTop <= 2;
  btnScrollBottom.disabled = !isScrollable || previewContainer.scrollTop >= maxScrollTop - 2;
}

function getRecentItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_ITEMS_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(item =>
      item &&
      (item.type === 'file' || item.type === 'folder') &&
      typeof item.path === 'string' &&
      item.path.trim()
    ).slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

function saveRecentItems(items) {
  localStorage.setItem(RECENT_ITEMS_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_RECENT_ITEMS)));
  renderRecentItems();
}

function addRecentItem(type, itemPath) {
  if (!itemPath) return;
  const normalizedPath = itemPath.trim();
  const items = getRecentItems().filter(item =>
    !(item.type === type && item.path.toLowerCase() === normalizedPath.toLowerCase())
  );
  items.unshift({ type, path: normalizedPath, openedAt: Date.now() });
  saveRecentItems(items);
}

function removeRecentItem(type, itemPath) {
  const items = getRecentItems().filter(item =>
    !(item.type === type && item.path === itemPath)
  );
  saveRecentItems(items);
}

function closeRecentMenu() {
  if (!recentMenu || !btnRecent) return;
  recentMenu.classList.remove('open');
  btnRecent.setAttribute('aria-expanded', 'false');
}

function getContextCreationDirectory() {
  if (selectedIsDir && selectedPathForContextMenu) {
    return selectedPathForContextMenu;
  }
  return currentSidebarDir;
}

function getContextTargetPaths() {
  if (selectedPathForContextMenu && selectedFileTreePaths.has(selectedPathForContextMenu)) {
    return Array.from(selectedFileTreePaths);
  }
  return selectedPathForContextMenu ? [selectedPathForContextMenu] : [];
}

function updateFileContextMenuState(hasNodeTarget) {
  const targetPaths = getContextTargetPaths();
  const selectedCount = targetPaths.length;
  const isSingle = selectedCount === 1;
  const canCreateInTarget = selectedIsDir || !hasNodeTarget;

  ctxRefreshSidebar.style.display = currentSidebarDir ? 'flex' : 'none';
  ctxOpenItem.style.display = isSingle && hasNodeTarget ? 'flex' : 'none';
  ctxShowInFolder.style.display = isSingle && hasNodeTarget ? 'flex' : 'none';
  ctxCopyPath.style.display = selectedCount > 0 ? 'flex' : 'none';
  ctxCreateMarkdownFile.style.display = canCreateInTarget ? 'flex' : 'none';
  ctxCreateFolder.style.display = canCreateInTarget ? 'flex' : 'none';
  ctxRenameItem.style.display = isSingle && hasNodeTarget ? 'flex' : 'none';
  ctxDeleteItem.style.display = selectedCount > 0 && hasNodeTarget ? 'flex' : 'none';
  ctxDeleteItem.innerHTML = `<i data-lucide="trash-2"></i> ${selectedCount > 1 ? `Delete ${selectedCount} Items` : 'Delete'}`;
}

function getPathDisplayName(itemPath) {
  const parts = itemPath.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] || itemPath;
}

function renderRecentItems() {
  if (!recentList || !btnClearRecent) return;
  const items = getRecentItems();
  recentList.replaceChildren();
  btnClearRecent.disabled = items.length === 0;

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'recent-empty';
    empty.textContent = 'No recent files or folders';
    recentList.appendChild(empty);
    return;
  }

  items.forEach(item => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recent-item';
    button.title = item.path;
    button.setAttribute('role', 'menuitem');

    const icon = document.createElement('i');
    icon.setAttribute('data-lucide', item.type === 'folder' ? 'folder' : 'file-text');

    const text = document.createElement('span');
    text.className = 'recent-item-text';

    const name = document.createElement('span');
    name.className = 'recent-item-name';
    name.textContent = getPathDisplayName(item.path);

    const itemPath = document.createElement('span');
    itemPath.className = 'recent-item-path';
    itemPath.textContent = item.path;

    text.append(name, itemPath);
    button.append(icon, text);
    button.addEventListener('click', () => openRecentItem(item));
    recentList.appendChild(button);
  });

  if (window.lucide) lucide.createIcons();
}

async function openRecentItem(item) {
  closeRecentMenu();

  if (item.type === 'folder') {
    const loaded = await loadSidebarDirectory(item.path);
    if (!loaded) {
      removeRecentItem(item.type, item.path);
      return;
    }
    currentSidebarDir = item.path;
    document.getElementById('btn-new-file-sidebar').style.display = 'flex';
    return;
  }

  const existingTab = getDocTabByPath(item.path);
  if (existingTab) {
    activateDocTab(existingTab.id);
    return;
  }

  const previousOffset = getActiveEditorOffset();
  const readResult = await window.electronAPI.readFile(item.path);
  if (!readResult.success) {
    removeRecentItem(item.type, item.path);
    await showAlert(`The recent file is no longer available:\n${item.path}\n\n${readResult.error}`);
    focusActiveEditor(previousOffset);
    return;
  }

  loadFile(item.path, readResult.content, readResult.fileName);
}

// --- Formatting Helpers ---
function insertFormatting(prefix, suffix) {
  recordEditorState();
  const start = markdownTextarea.selectionStart;
  const end = markdownTextarea.selectionEnd;
  const text = markdownTextarea.value;
  const selectedText = text.substring(start, end);

  const replacement = prefix + selectedText + suffix;
  markdownTextarea.value = text.substring(0, start) + replacement + text.substring(end);

  // Reset cursor selection to encompass formatting
  markdownTextarea.focus();
  markdownTextarea.selectionStart = start + prefix.length;
  markdownTextarea.selectionEnd = start + prefix.length + selectedText.length;

  // Trigger update
  setModified(true);
  updateStats();
  if (currentViewMode === 'live') {
    renderLiveEditMode();
  } else {
    renderMarkdown();
  }
}

// --- Stats Generator ---
function updateStats() {
  const text = markdownTextarea.value;
  const trimmedText = text.trim();
  const words = trimmedText ? trimmedText.split(/\s+/).filter(w => w.length > 0).length : 0;

  // Count Chinese characters (excluding spaces/newlines)
  const chineseChars = text.match(/[\u4e00-\u9fa5]/g);
  const chineseCharCount = chineseChars ? chineseChars.length : 0;

  const characters = text.length;
  const noSpaceCharacters = text.replace(/\s/g, '').length;

  // Average reading speed: 200 words per minute
  const readingTime = Math.ceil(words / 200);

  wordCountSpan.innerText = `${words} word${words === 1 ? '' : 's'}`;
  if (chineseCharCountSpan) {
    chineseCharCountSpan.innerText = `${chineseCharCount} 汉字`;
  }
  if (charNoSpacesCountSpan) {
    charNoSpacesCountSpan.innerText = `${noSpaceCharacters} char${noSpaceCharacters === 1 ? '' : 's'} (no spaces)`;
  }
  charCountSpan.innerText = `${characters} char${characters === 1 ? '' : 's'}`;
  readTimeSpan.innerText = `${readingTime} min read`;
}

// --- Markdown Renderer ---
// Configured once at startup rather than inside renderMarkdown(): the app opens
// straight into live mode, which never calls renderMarkdown, so live editing used
// to parse with marked's defaults (breaks: false) while preview and export used
// breaks: true. The same document rendered differently in the two views, and a
// single newline inside a paragraph was dropped on the next live re-render —
// Turndown maps <br> back to "\n", which only round-trips when breaks is on.
function configureMarkdownRenderer() {
  marked.setOptions({
    breaks: true,
    gfm: true,
    headerIds: true,
    mangle: false
  });
  // The highlight button writes ==text== in source mode and <mark> in live mode,
  // and Turndown maps <mark> back to ==text==. Standard Markdown has no highlight
  // syntax, so without this the marks rendered as literal "==" and vanished from
  // live mode on the next re-render (mode or file switch).
  if (typeof marked.use === 'function') {
    marked.use({
      extensions: [highlightMarkdownExtension],
      renderer: { checkbox: renderTaskCheckbox },
      walkTokens: promoteEmptyTaskItem
    });
  }
}

// marked renders task boxes disabled, which made every to-do read-only. The
// click is handled by handleTaskCheckboxClick, which writes the change back to
// the Markdown source instead of only flipping the box on screen.
function renderTaskCheckbox({ checked }) {
  return `<input type="checkbox" class="task-list-checkbox"${checked ? ' checked=""' : ''}>`;
}

// GFM needs a space after "[ ]", so a to-do with no text yet ("- [ ]") rendered
// as the literal brackets. Live mode serialises a freshly inserted empty to-do
// exactly that way (the trailing space is trimmed), so without this the box
// turned into text on the next re-render.
function promoteEmptyTaskItem(token) {
  if (token.type !== 'list_item' || token.task) return;
  const match = /^\[([ xX])\]$/.exec((token.text || '').trim());
  if (!match) return;
  token.task = true;
  token.checked = match[1] !== ' ';
  token.text = '';
  token.tokens = [];
}

const highlightMarkdownExtension = {
  name: 'highlight',
  level: 'inline',
  start(src) {
    const index = src.indexOf('==');
    return index < 0 ? undefined : index;
  },
  tokenizer(src) {
    const match = /^==(?=\S)([\s\S]*?\S)==(?!=)/.exec(src);
    if (!match) return undefined;
    return {
      type: 'highlight',
      raw: match[0],
      text: match[1],
      tokens: this.lexer.inlineTokens(match[1])
    };
  },
  renderer(token) {
    return `<mark>${this.parser.parseInline(token.tokens)}</mark>`;
  }
};

function renderMarkdown() {
  const markdownText = markdownTextarea.value;
  const rawHtml = marked.parse(markdownText);
  // Sanitize to prevent scripts running inside preview
  const safeHtml = DOMPurify.sanitize(rawHtml);

  previewContent.innerHTML = safeHtml;
  syncMermaidDiagrams();
}

// --- Mermaid diagrams ---
// A ```mermaid fence stays in the document as its ordinary <pre><code> block, so
// Turndown keeps writing it back unchanged. The drawing goes in a sibling host
// whose SVG lives in a shadow root: outerHTML, textContent and the caret/find
// text walkers never see it, so it cannot leak into the Markdown or shift the
// character offsets that undo and find rely on.
const MERMAID_HOST_CLASS = 'mermaid-diagram';
const MERMAID_SOURCE_CLASS = 'mermaid-source';
const MERMAID_RENDER_DEBOUNCE_MS = 300;
const mermaidSvgCache = new Map(); // `${theme}\n${source}` -> { svg } | { error }
const mermaidHostState = new WeakMap(); // host -> key it currently shows
let mermaidRenderSeq = 0;
let mermaidSyncTimer = null;
let mermaidInitializedTheme = null;

function isMermaidAvailable() {
  return typeof mermaid !== 'undefined' && typeof mermaid.render === 'function';
}

function isMermaidSourceBlock(node) {
  if (!node || node.nodeName !== 'PRE') return false;
  const code = node.firstElementChild;
  return Boolean(code && code.nodeName === 'CODE' && code.classList.contains('language-mermaid'));
}

function isMermaidHost(node) {
  return Boolean(node && node.nodeType === 1 && node.classList && node.classList.contains(MERMAID_HOST_CLASS));
}

function getMermaidTheme() {
  const bg = getComputedStyle(document.body).getPropertyValue('--bg-primary').trim();
  const match = /^#([0-9a-f]{6})$/i.exec(bg);
  if (!match) return 'default';
  const value = parseInt(match[1], 16);
  const luminance = (0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255;
  return luminance < 0.5 ? 'dark' : 'default';
}

function ensureMermaidInitialized(theme) {
  if (mermaidInitializedTheme === theme) return;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme });
  mermaidInitializedTheme = theme;
}

function createMermaidHost() {
  const host = document.createElement('div');
  host.className = MERMAID_HOST_CLASS;
  host.contentEditable = 'false';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>:host{display:block}.wrap{display:flex;justify-content:center;overflow-x:auto}' +
    '.wrap svg{max-width:100%;height:auto}.error{white-space:pre-wrap;font:12px/1.5 monospace;color:#e5534b;' +
    'padding:8px 12px;border:1px dashed currentColor;border-radius:6px}</style><div class="wrap"></div>';
  return host;
}

function paintMermaidHost(host, pre, result) {
  const wrap = host.shadowRoot.querySelector('.wrap');
  if (result.error) {
    wrap.innerHTML = '<div class="error"></div>';
    wrap.firstChild.textContent = `Mermaid 渲染失败：${result.error}`;
  } else {
    wrap.innerHTML = result.svg;
  }
  // A broken diagram keeps its source on screen so it can be fixed in place.
  pre.classList.toggle('mermaid-error', Boolean(result.error));
}

async function renderMermaidSource(source, theme) {
  const key = `${theme}\n${source}`;
  if (mermaidSvgCache.has(key)) return mermaidSvgCache.get(key);
  ensureMermaidInitialized(theme);
  let result;
  try {
    const { svg } = await mermaid.render(`mk-mermaid-${++mermaidRenderSeq}`, source);
    result = { svg };
  } catch (err) {
    result = { error: (err && err.message) || String(err) };
  }
  if (mermaidSvgCache.size > 200) mermaidSvgCache.clear();
  mermaidSvgCache.set(key, result);
  return result;
}

// Bring every mermaid fence in the rendered pane in line with its drawing:
// create missing hosts, redraw changed ones and drop hosts whose fence is gone.
function syncMermaidDiagrams() {
  clearTimeout(mermaidSyncTimer);
  mermaidSyncTimer = null;
  if (!previewContent || !isMermaidAvailable() || typeof previewContent.querySelectorAll !== 'function') return;

  previewContent.querySelectorAll(`.${MERMAID_HOST_CLASS}`).forEach((host) => {
    if (!isMermaidSourceBlock(host.previousElementSibling)) host.remove();
  });

  const pres = Array.from(previewContent.querySelectorAll('pre'));
  if (pres.length === 0) return;
  const theme = getMermaidTheme();

  for (const pre of pres) {
    if (!isMermaidSourceBlock(pre)) {
      pre.classList.remove(MERMAID_SOURCE_CLASS, 'mermaid-error');
      continue;
    }
    if (!pre.classList.contains(MERMAID_SOURCE_CLASS)) pre.classList.add(MERMAID_SOURCE_CLASS);

    let host = pre.nextElementSibling;
    // A pasted copy of a host comes without its shadow root, so it cannot draw.
    if (isMermaidHost(host) && !host.shadowRoot) {
      host.remove();
      host = null;
    }
    if (!isMermaidHost(host)) {
      host = createMermaidHost();
      pre.after(host);
    }

    const source = pre.textContent.replace(/\s+$/, '');
    const key = `${theme}\n${source}`;
    if (mermaidHostState.get(host) === key) continue;
    mermaidHostState.set(host, key);

    if (!source.trim()) {
      paintMermaidHost(host, pre, { svg: '' });
      continue;
    }
    const cached = mermaidSvgCache.get(key);
    if (cached) {
      paintMermaidHost(host, pre, cached);
      continue;
    }
    renderMermaidSource(source, theme).then((result) => {
      if (mermaidHostState.get(host) === key && host.isConnected) paintMermaidHost(host, pre, result);
    });
  }
}

function scheduleMermaidSync() {
  if (!isMermaidAvailable()) return;
  clearTimeout(mermaidSyncTimer);
  mermaidSyncTimer = setTimeout(syncMermaidDiagrams, MERMAID_RENDER_DEBOUNCE_MS);
}

// Live mode shows the drawing and folds the fence away until the caret is in it.
function updateMermaidEditingState() {
  if (currentViewMode !== 'live' || !previewContent) return;
  const selection = window.getSelection();
  const anchor = selection && selection.rangeCount ? selection.anchorNode : null;
  let active = null;
  if (anchor && previewContent.contains(anchor)) {
    const element = anchor.nodeType === 1 ? anchor : anchor.parentElement;
    active = element && element.closest(`pre.${MERMAID_SOURCE_CLASS}`);
  }
  previewContent.querySelectorAll(`pre.${MERMAID_SOURCE_CLASS}.mermaid-editing`).forEach((pre) => {
    if (pre !== active) pre.classList.remove('mermaid-editing');
  });
  if (active && !active.classList.contains('mermaid-editing')) active.classList.add('mermaid-editing');
}

// Clicking a drawing in live mode opens its source with the caret at the start.
function handleMermaidHostMouseDown(e) {
  if (currentViewMode !== 'live' || e.button !== 0) return;
  const host = e.target && e.target.closest && e.target.closest(`.${MERMAID_HOST_CLASS}`);
  if (!host || !previewContent.contains(host)) return;
  const pre = host.previousElementSibling;
  if (!isMermaidSourceBlock(pre)) return;
  e.preventDefault();
  pre.classList.add('mermaid-editing');
  previewContent.focus({ preventScroll: true });
  const range = document.createRange();
  range.setStart(pre.firstElementChild, 0);
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

// The drawings live in shadow roots, which innerHTML leaves out. Exports get a
// copy of the pane with each drawing inlined in place of its folded source.
function getExportableRenderedHtml() {
  const clone = previewContent.cloneNode(true);
  const originals = previewContent.querySelectorAll(`.${MERMAID_HOST_CLASS}`);
  clone.querySelectorAll(`.${MERMAID_HOST_CLASS}`).forEach((host, index) => {
    const original = originals[index];
    const wrap = original && original.shadowRoot && original.shadowRoot.querySelector('.wrap');
    host.removeAttribute('contenteditable');
    host.setAttribute('style', 'display:flex;justify-content:center;margin-bottom:1.2em');
    host.innerHTML = wrap ? wrap.innerHTML : '';
    const pre = host.previousElementSibling;
    if (pre && pre.classList.contains(MERMAID_SOURCE_CLASS) && !pre.classList.contains('mermaid-error')) {
      pre.remove();
    }
  });
  return clone.innerHTML;
}

// --- Document Outline Generator ---
// The live outline maps its Nth entry onto the Nth rendered <h*>, so this list has
// to agree with what Markdown actually renders. A bare line scan does not: a `#`
// inside a fenced code block is not a heading, and a Setext underline makes one
// without any `#` at all. Either mismatch shifts every later outline entry, so
// clicking a chapter jumps to the wrong one.
function getMarkdownHeaders() {
  const lines = markdownTextarea.value.split('\n');
  const headers = [];

  // The text is optional: `###` on its own still renders as an empty heading, and
  // leaving it out would shift the outline while a heading is being typed.
  const atxRegex = /^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/;
  const fenceRegex = /^ {0,3}(`{3,}|~{3,})/;
  const setextRegex = /^ {0,3}(=+|-+)\s*$/;

  let openFence = null;

  lines.forEach((line, index) => {
    const fenceMatch = line.match(fenceRegex);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (openFence === null) openFence = marker;
      else if (openFence === marker) openFence = null;
      return;
    }
    if (openFence !== null) return;

    const atxMatch = line.match(atxRegex);
    if (atxMatch) {
      headers.push({ level: atxMatch[1].length, text: atxMatch[2] || '', lineIndex: index });
      return;
    }

    // A Setext underline turns the paragraph line above it into a heading. Only a
    // plain paragraph qualifies, which rules out `---` acting as a rule, YAML front
    // matter, a list item or a table divider.
    const setextMatch = line.match(setextRegex);
    if (!setextMatch || index === 0) return;

    const previous = lines[index - 1];
    const isParagraph = previous.trim() !== '' &&
      !fenceRegex.test(previous) &&
      !atxRegex.test(previous) &&
      !setextRegex.test(previous) &&
      !/^ {0,3}([-*+]|\d+[.)])\s/.test(previous) &&
      !/^ {0,3}>/.test(previous) &&
      !previous.includes('|');
    if (!isParagraph) return;

    headers.push({
      level: setextMatch[1][0] === '=' ? 1 : 2,
      text: previous.trim(),
      lineIndex: index - 1
    });
  });

  return headers;
}

function generateOutline() {
  const headers = getMarkdownHeaders();
  renderLiveHeadingNav(headers);

  if (headers.length === 0) {
    outlineView.innerHTML = `
      <div class="outline-placeholder">
        <p>No headers found in document</p>
      </div>
    `;
    return;
  }

  let outlineHtml = '';
  headers.forEach(header => {
    outlineHtml += `
      <a class="outline-item h${header.level}" data-line="${header.lineIndex}">
        ${header.text}
      </a>
    `;
  });

  outlineView.innerHTML = outlineHtml;

  // Outline navigation click handlers
  outlineView.querySelectorAll('.outline-item').forEach(item => {
    item.addEventListener('click', (e) => {
      const lineIndex = parseInt(e.target.getAttribute('data-line'));
      if (currentViewMode === 'live') {
        scrollToLiveHeading(lineIndex);
      } else {
        scrollToLine(lineIndex);
      }
    });
  });
}

function getLiveHeadingNavLabel(text) {
  const normalizedText = (text || '').trim();
  return normalizedText.length > 15
    ? `${normalizedText.slice(0, 15)}...`
    : normalizedText;
}

let lastHeadingNavSignature = null;

function renderLiveHeadingNav(headers) {
  if (!liveHeadingNav) return;

  // Rebuilding hundreds of buttons (each with two listeners) on every debounce
  // tick is wasted work whenever the headings themselves did not change.
  const signature = headers.map((header) => `${header.level}\u0000${header.lineIndex}\u0000${header.text}`).join('\u0001');
  if (signature === lastHeadingNavSignature) {
    updateLiveHeadingNavPosition();
    return;
  }
  lastHeadingNavSignature = signature;

  liveHeadingNav.replaceChildren();

  if (headers.length === 0) {
    liveHeadingNav.classList.add('empty');
    liveHeadingNav.style.transform = '';
    return;
  }

  liveHeadingNav.classList.remove('empty');
  headers.forEach((header) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `live-heading-nav-item h${header.level}`;
    button.dataset.line = String(header.lineIndex);
    button.title = header.text;
    button.textContent = getLiveHeadingNavLabel(header.text);
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => scrollToLiveHeading(header.lineIndex));
    liveHeadingNav.appendChild(button);
  });
  updateLiveHeadingNavPosition();
}

function updateLiveHeadingNavPosition() {
  if (!liveHeadingNav || currentViewMode !== 'live' || liveHeadingNav.classList.contains('empty')) return;
  liveHeadingNav.style.transform = `translateY(${previewContainer.scrollTop}px)`;
}

function scrollToLine(lineIndex) {
  const text = markdownTextarea.value;
  const lines = text.split('\n');

  // Calculate total characters up to the target line
  let charIndex = 0;
  for (let i = 0; i < lineIndex; i++) {
    charIndex += lines[i].length + 1; // +1 for the newline character
  }

  markdownTextarea.focus();
  markdownTextarea.selectionStart = charIndex;
  markdownTextarea.selectionEnd = charIndex;

  // Scroll to cursor
  const textareaHeight = markdownTextarea.clientHeight;
  // ~25.5px line height
  markdownTextarea.scrollTop = (lineIndex * 25.5) - (textareaHeight / 4);
}

function scrollToLiveHeading(lineIndex) {
  if (currentViewMode !== 'live') {
    scrollToLine(lineIndex);
    return;
  }

  const heading = getLiveHeadingElements()[getLiveHeadingIndexForLine(lineIndex)];
  if (!heading) {
    scrollToLine(lineIndex);
    return;
  }

  const targetTop = heading.offsetTop - Math.max(12, previewContainer.clientHeight * 0.12);
  previewContainer.scrollTo({ top: Math.max(0, targetTop) });
  requestAnimationFrame(() => updateActiveLiveHeading(heading));
}

function getLiveHeadingIndexForLine(lineIndex) {
  const headers = getMarkdownHeaders();
  return headers.findIndex((header) => header.lineIndex === lineIndex);
}

// Re-querying every heading on each scroll frame is the expensive half of this
// function; the list only changes when the document does, and the live mutation
// observer already knows when that happens.
let liveHeadingElements = null;

function invalidateLiveHeadingElements() {
  liveHeadingElements = null;
}

function getLiveHeadingElements() {
  if (liveHeadingElements === null) {
    liveHeadingElements = Array.from(previewContent.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  }
  return liveHeadingElements;
}

function updateActiveLiveHeading(activeHeading = null) {
  if (!liveHeadingNav || currentViewMode !== 'live') return;
  const headings = getLiveHeadingElements();
  const headerButtons = Array.from(liveHeadingNav.querySelectorAll('.live-heading-nav-item'));
  if (headings.length === 0 || headerButtons.length === 0) return;

  let activeIndex = activeHeading ? headings.indexOf(activeHeading) : -1;
  if (activeIndex === -1) {
    const threshold = previewContainer.scrollTop + Math.max(24, previewContainer.clientHeight * 0.16);
    for (let index = headings.length - 1; index >= 0; index--) {
      if (headings[index].offsetTop <= threshold) {
        activeIndex = index;
        break;
      }
    }
    if (activeIndex === -1) activeIndex = 0;
  }

  headerButtons.forEach((button, index) => {
    button.classList.toggle('active', index === activeIndex);
  });
}

// --- File Operations ---

// Not window.alert(): once that closes, Electron leaves the page without keyboard
// focus, and the editor refuses typing until the window is refocused.
function showAlert(message) {
  return window.electronAPI.alert(message);
}

let unsavedPromptResolve = null;

function resolveUnsavedPrompt(choice) {
  if (!unsavedPromptResolve) return;
  const resolve = unsavedPromptResolve;
  unsavedPromptResolve = null;
  unsavedModal.style.display = 'none';
  resolve(choice);
}

function showUnsavedPrompt() {
  if (!isModified) return Promise.resolve('discard');
  unsavedModal.style.display = 'flex';
  return new Promise((resolve) => {
    unsavedPromptResolve = resolve;
    requestAnimationFrame(() => btnUnsavedSave.focus({ preventScroll: true }));
  });
}

// ============================================================
// Document Tabs
// ============================================================

const OPEN_TABS_STORAGE_KEY = 'open-doc-tabs';
const UNTITLED_BASE_NAME = 'Untitled';

function getFileNameFromPath(filePath) {
  return filePath.split(/[/\\]/).pop();
}

function isSameOrInsidePath(candidate, basePath) {
  if (!candidate || !basePath) return false;
  return candidate === basePath ||
    candidate.startsWith(`${basePath}/`) ||
    candidate.startsWith(`${basePath}\\`);
}

function getNextUntitledName() {
  const used = new Set(docTabs.filter(tab => !tab.filePath).map(tab => tab.fileName));
  let name = `${UNTITLED_BASE_NAME}.md`;
  for (let index = 2; used.has(name); index++) {
    name = `${UNTITLED_BASE_NAME}-${index}.md`;
  }
  return name;
}

function createDocTab({ filePath = null, fileName = null, content = '' } = {}) {
  return {
    id: nextDocTabId++,
    filePath,
    fileName: fileName || (filePath ? getFileNameFromPath(filePath) : getNextUntitledName()),
    content,
    originalContent: content,
    isModified: false,
    history: createDocumentHistory(),
    viewState: null
  };
}

function getActiveDocTab() {
  return docTabs.find(tab => tab.id === activeDocTabId) || null;
}

function getDocTabByPath(filePath) {
  return filePath ? docTabs.find(tab => tab.filePath === filePath) || null : null;
}

// A blank, untouched untitled tab is a placeholder: opening a file replaces it
// instead of leaving an empty "Untitled.md" tab behind.
function isPlaceholderDocTab(tab) {
  return Boolean(tab) && !tab.filePath && !tab.isModified && tab.content === '' &&
    markdownTextarea.value === '' && tab.history.undoLength === 0;
}

function getModifiedDocTabCount() {
  return docTabs.filter(tab => tab.isModified).length;
}

function setModified(value) {
  isModified = Boolean(value);
  unsavedIndicator.style.display = isModified ? 'inline-block' : 'none';
  const tab = getActiveDocTab();
  if (tab && tab.isModified !== isModified) {
    tab.isModified = isModified;
    updateDocTabElement(tab);
    reportDirtyDocTabs();
  }
}

function reportDirtyDocTabs() {
  if (window.electronAPI && typeof window.electronAPI.setDirtyCount === 'function') {
    window.electronAPI.setDirtyCount(getModifiedDocTabCount());
  }
}

// Writes the live editor state back into the active tab's snapshot.
function stashActiveDocTab() {
  const tab = getActiveDocTab();
  if (!tab) return;
  flushPendingLiveDerivedUpdates();
  const state = captureEditorState();
  tab.filePath = currentFilePath;
  tab.content = markdownTextarea.value;
  tab.originalContent = originalContent;
  tab.isModified = isModified;
  tab.viewState = { ...state, viewMode: currentViewMode };
}

function updateActiveDocHeader() {
  const tab = getActiveDocTab();
  currentFilename.innerText = tab ? tab.fileName : 'Untitled.md';
  currentFilepathStatus.innerText = currentFilePath || 'New File';
}

function updateSidebarActiveFile() {
  document.querySelectorAll('.tree-node.file').forEach(node => {
    node.classList.toggle('active', Boolean(currentFilePath) && node.getAttribute('data-path') === currentFilePath);
  });
}

function resetFindStateForDocumentSwitch() {
  findMatches = [];
  findLiveRanges = [];
  findCurrentIndex = -1;
  findStartOffset = 0;
  clearFindHighlight();
  if (findCountSpan) {
    findCountSpan.textContent = '';
    findCountSpan.className = 'find-count';
  }
}

// Loads a tab's snapshot into the shared editor and renders it.
function activateDocTab(tabId, options = {}) {
  const { focus = true } = options;
  const target = docTabs.find(tab => tab.id === tabId);
  if (!target) return false;
  if (target.id !== activeDocTabId) stashActiveDocTab();

  activeDocTabId = target.id;
  currentFilePath = target.filePath;
  originalContent = target.originalContent;
  editorHistory = target.history;
  breakHistoryCoalescing();
  lastKnownLiveCaretOffset = target.viewState && target.viewState.liveOffset >= 0 ? target.viewState.liveOffset : 0;
  markdownTextarea.value = target.content;
  setModified(target.isModified);
  updateActiveDocHeader();
  updateSidebarActiveFile();
  resetFindStateForDocumentSwitch();

  updateStats();
  if (currentViewMode === 'live') {
    renderLiveEditMode();
  } else {
    renderMarkdown();
  }
  generateOutline();
  renderDocTabs();
  saveOpenDocTabs();

  if (focus) {
    const viewState = target.viewState;
    if (!viewState) {
      focusActiveEditor(0, { scrollTop: 0 });
    } else {
      const isLive = currentViewMode === 'live';
      const sameFamily = (viewState.viewMode === 'live') === isLive;
      const offset = isLive
        ? (viewState.liveOffset >= 0 ? viewState.liveOffset : 0)
        : Math.max(0, Math.min(viewState.selectionStart, target.content.length));
      const scrollTop = sameFamily
        ? (isLive ? viewState.liveScrollTop : viewState.textareaScrollTop)
        : 0;
      focusActiveEditor(offset, { scrollTop });
    }
  }
  return true;
}

// Opens a document in a tab: focuses the existing tab for that path, reuses a
// blank placeholder tab, or appends a new tab after the active one.
function loadFile(filePath, content, fileName) {
  const existing = getDocTabByPath(filePath);
  if (existing) {
    activateDocTab(existing.id);
    return existing;
  }

  const active = getActiveDocTab();
  const tab = createDocTab({ filePath, fileName: fileName || getFileNameFromPath(filePath), content });
  if (isPlaceholderDocTab(active)) {
    const index = docTabs.indexOf(active);
    docTabs.splice(index, 1, tab);
    activeDocTabId = null;
  } else {
    const index = active ? docTabs.indexOf(active) + 1 : docTabs.length;
    docTabs.splice(index, 0, tab);
  }
  activateDocTab(tab.id);
  return tab;
}

// 1. New File (opens a fresh untitled tab)
async function newFile() {
  const active = getActiveDocTab();
  if (isPlaceholderDocTab(active)) {
    focusActiveEditor(0);
    return;
  }
  const tab = createDocTab();
  const index = active ? docTabs.indexOf(active) + 1 : docTabs.length;
  docTabs.splice(index, 0, tab);
  activateDocTab(tab.id);
}

function removeDocTab(tabId) {
  const index = docTabs.findIndex(tab => tab.id === tabId);
  if (index === -1) return;
  const wasActive = tabId === activeDocTabId;
  docTabs.splice(index, 1);

  if (docTabs.length === 0) {
    activeDocTabId = null;
    const tab = createDocTab();
    docTabs.push(tab);
    activateDocTab(tab.id);
  } else if (wasActive) {
    activeDocTabId = null;
    activateDocTab(docTabs[Math.min(index, docTabs.length - 1)].id);
  } else {
    renderDocTabs();
    saveOpenDocTabs();
  }
  reportDirtyDocTabs();
}

let isClosingDocTab = false;

async function closeDocTab(tabId, options = {}) {
  const { force = false } = options;
  const tab = docTabs.find(item => item.id === tabId);
  if (!tab || isClosingDocTab) return false;

  if (!force && tab.isModified) {
    isClosingDocTab = true;
    try {
      // The prompt and Save act on the active document, so show the tab first.
      if (tab.id !== activeDocTabId) activateDocTab(tab.id);
      const previousOffset = getActiveEditorOffset();
      const choice = await showUnsavedPrompt();
      if (choice === 'cancel') {
        focusActiveEditor(previousOffset);
        return false;
      }
      if (choice === 'save' && !await saveFile()) return false;
    } finally {
      isClosingDocTab = false;
    }
  }

  removeDocTab(tab.id);
  return true;
}

function closeActiveDocTab() {
  if (isModalOpen()) return;
  if (activeDocTabId !== null) closeDocTab(activeDocTabId);
}

// Closes several tabs in order. Each modified tab asks on its own, and Cancel
// stops the whole batch, leaving the remaining tabs open.
async function closeDocTabs(tabIds, options = {}) {
  const { keepActiveId = null } = options;
  for (const tabId of tabIds) {
    if (!docTabs.some(tab => tab.id === tabId)) continue;
    const closed = await closeDocTab(tabId);
    if (!closed) return false;
  }
  if (keepActiveId !== null && keepActiveId !== activeDocTabId && docTabs.some(tab => tab.id === keepActiveId)) {
    activateDocTab(keepActiveId);
  }
  return true;
}

function getTabCloseGroups(tabId) {
  const index = docTabs.findIndex(tab => tab.id === tabId);
  return {
    others: docTabs.filter(tab => tab.id !== tabId).map(tab => tab.id),
    right: index === -1 ? [] : docTabs.slice(index + 1).map(tab => tab.id),
    saved: docTabs.filter(tab => !tab.isModified).map(tab => tab.id),
    all: docTabs.map(tab => tab.id)
  };
}

// The sidebar can only reveal a file that lives under the folder it shows.
function canRevealInSidebar(filePath) {
  return Boolean(filePath && currentSidebarDir && filePath !== currentSidebarDir &&
    isSameOrInsidePath(filePath, currentSidebarDir));
}

async function revealFileInSidebar(filePath) {
  if (!canRevealInSidebar(filePath)) return;
  // Expand every folder between the opened root and the file.
  const relative = filePath.slice(currentSidebarDir.length);
  const separator = filePath[currentSidebarDir.length];
  const segments = relative.split(/[/\\]/).filter(Boolean);
  let dirPath = currentSidebarDir;
  segments.slice(0, -1).forEach(segment => {
    dirPath = `${dirPath}${separator}${segment}`;
    openDirectories.add(dirPath);
  });

  if (appSidebar.classList.contains('collapsed')) toggleSidebar();
  showSidebarFilesPane();
  await loadSidebarDirectory(currentSidebarDir);

  const node = Array.from(dirTree.querySelectorAll('.tree-node.file'))
    .find(item => item.getAttribute('data-path') === filePath);
  if (!node) return;
  node.scrollIntoView({ block: 'center' });
  node.classList.remove('reveal-flash');
  void node.offsetWidth;
  node.classList.add('reveal-flash');
}

function hideTabContextMenu() {
  if (!tabContextMenu) return;
  tabContextMenu.style.display = 'none';
  tabContextMenuTabId = null;
}

function showTabContextMenu(tabId, clientX, clientY) {
  const tab = docTabs.find(item => item.id === tabId);
  if (!tab || !tabContextMenu) return;
  if (contextMenu) contextMenu.style.display = 'none';
  if (editorContextMenu) editorContextMenu.style.display = 'none';

  tabContextMenuTabId = tabId;
  const groups = getTabCloseGroups(tabId);
  const setDisabled = (id, disabled) => {
    const button = document.getElementById(id);
    if (button) button.disabled = disabled;
  };
  setDisabled('tctx-close-others', groups.others.length === 0);
  setDisabled('tctx-close-right', groups.right.length === 0);
  setDisabled('tctx-close-saved', groups.saved.length === 0);
  setDisabled('tctx-copy-path', !tab.filePath);
  setDisabled('tctx-show-in-folder', !tab.filePath);
  setDisabled('tctx-reveal-sidebar', !canRevealInSidebar(tab.filePath));
  showContextMenuAt(tabContextMenu, clientX, clientY);
}

async function runTabContextAction(action) {
  const tabId = tabContextMenuTabId;
  hideTabContextMenu();
  const tab = docTabs.find(item => item.id === tabId);
  if (!tab) return;
  const groups = getTabCloseGroups(tabId);

  switch (action) {
    case 'close':
      await closeDocTab(tabId);
      break;
    case 'close-others':
      await closeDocTabs(groups.others, { keepActiveId: tabId });
      break;
    case 'close-right':
      await closeDocTabs(groups.right, { keepActiveId: tabId });
      break;
    case 'close-saved':
      await closeDocTabs(groups.saved);
      break;
    case 'close-all':
      await closeDocTabs(groups.all);
      break;
    case 'copy-path':
      if (tab.filePath && window.electronAPI.copyText) window.electronAPI.copyText(tab.filePath);
      focusActiveEditor();
      break;
    case 'show-in-folder':
      if (tab.filePath) {
        const result = await window.electronAPI.showItemInFolder(tab.filePath);
        if (!result.success) await showAlert(`Error showing item: ${result.error}`);
      }
      break;
    case 'reveal-sidebar':
      await revealFileInSidebar(tab.filePath);
      break;
    default:
      break;
  }
}

function setupTabContextMenu() {
  if (!tabContextMenu) return;
  // Keep the editor caret where it is while using the menu.
  tabContextMenu.addEventListener('mousedown', (e) => e.preventDefault());
  [
    ['tctx-close', 'close'],
    ['tctx-close-others', 'close-others'],
    ['tctx-close-right', 'close-right'],
    ['tctx-close-saved', 'close-saved'],
    ['tctx-close-all', 'close-all'],
    ['tctx-copy-path', 'copy-path'],
    ['tctx-show-in-folder', 'show-in-folder'],
    ['tctx-reveal-sidebar', 'reveal-sidebar']
  ].forEach(([id, action]) => {
    const button = document.getElementById(id);
    if (button) button.addEventListener('click', () => runTabContextAction(action));
  });
  document.addEventListener('click', (e) => {
    if (!tabContextMenu.contains(e.target)) hideTabContextMenu();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && tabContextMenu.style.display !== 'none') hideTabContextMenu();
  });
  window.addEventListener('blur', hideTabContextMenu);
  window.addEventListener('resize', hideTabContextMenu);
  if (docTabsContainer) docTabsContainer.addEventListener('scroll', hideTabContextMenu, { passive: true });
}

function cycleDocTab(step) {
  if (docTabs.length < 2) return;
  const index = docTabs.findIndex(tab => tab.id === activeDocTabId);
  const nextIndex = (index + step + docTabs.length) % docTabs.length;
  activateDocTab(docTabs[nextIndex].id);
}

// Keeps open tabs pointing at files that were renamed or moved on disk.
function remapDocTabPaths(oldPath, newPath) {
  let changed = false;
  docTabs.forEach(tab => {
    if (!isSameOrInsidePath(tab.filePath, oldPath)) return;
    tab.filePath = newPath + tab.filePath.slice(oldPath.length);
    tab.fileName = getFileNameFromPath(tab.filePath);
    if (tab.id === activeDocTabId) currentFilePath = tab.filePath;
    changed = true;
  });
  if (!changed) return;
  updateActiveDocHeader();
  renderDocTabs();
  saveOpenDocTabs();
}

function getDocTabsInsidePaths(paths) {
  return docTabs.filter(tab => paths.some(itemPath => isSameOrInsidePath(tab.filePath, itemPath)));
}

function updateDocTabElement(tab) {
  if (!docTabsContainer) return;
  const element = docTabsContainer.querySelector(`[data-tab-id="${tab.id}"]`);
  if (!element) return;
  element.classList.toggle('modified', tab.isModified);
  element.classList.toggle('active', tab.id === activeDocTabId);
  element.title = tab.filePath || tab.fileName;
  const title = element.querySelector('.doc-tab-title');
  if (title) title.textContent = tab.fileName;
  const closeButton = element.querySelector('.doc-tab-close');
  if (closeButton) closeButton.title = tab.isModified ? '未保存 · 关闭 (Ctrl+W)' : '关闭 (Ctrl+W)';
}

let draggedDocTabId = null;

function clearDocTabDropMarkers() {
  docTabsContainer.querySelectorAll('.drop-before, .drop-after').forEach(el => {
    el.classList.remove('drop-before', 'drop-after');
  });
}

function createDocTabElement(tab) {
  const element = document.createElement('div');
  element.className = 'doc-tab';
  element.dataset.tabId = String(tab.id);
  element.setAttribute('role', 'tab');
  element.draggable = true;

  const title = document.createElement('span');
  title.className = 'doc-tab-title';
  element.appendChild(title);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'doc-tab-close';
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', '关闭标签页');
  element.appendChild(closeButton);

  // Keep the editor caret where it is while clicking tab chrome.
  element.addEventListener('mousedown', (e) => {
    if (e.button === 1 || e.button === 2) e.preventDefault();
  });
  element.addEventListener('click', (e) => {
    if (e.target.closest('.doc-tab-close')) {
      e.stopPropagation();
      closeDocTab(tab.id);
      return;
    }
    if (tab.id !== activeDocTabId) activateDocTab(tab.id);
  });
  element.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    showTabContextMenu(tab.id, e.clientX, e.clientY);
  });
  element.addEventListener('auxclick', (e) => {
    if (e.button !== 1) return;
    e.preventDefault();
    closeDocTab(tab.id);
  });

  element.addEventListener('dragstart', (e) => {
    draggedDocTabId = tab.id;
    element.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-doc-tab', String(tab.id));
  });
  element.addEventListener('dragend', () => {
    draggedDocTabId = null;
    element.classList.remove('dragging');
    clearDocTabDropMarkers();
  });
  element.addEventListener('dragover', (e) => {
    if (draggedDocTabId === null || draggedDocTabId === tab.id) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = element.getBoundingClientRect();
    const after = e.clientX > rect.left + rect.width / 2;
    clearDocTabDropMarkers();
    element.classList.add(after ? 'drop-after' : 'drop-before');
  });
  element.addEventListener('dragleave', () => {
    element.classList.remove('drop-before', 'drop-after');
  });
  element.addEventListener('drop', (e) => {
    if (draggedDocTabId === null || draggedDocTabId === tab.id) return;
    e.preventDefault();
    const rect = element.getBoundingClientRect();
    const after = e.clientX > rect.left + rect.width / 2;
    const moving = docTabs.find(item => item.id === draggedDocTabId);
    clearDocTabDropMarkers();
    if (!moving) return;
    docTabs.splice(docTabs.indexOf(moving), 1);
    const targetIndex = docTabs.indexOf(tab) + (after ? 1 : 0);
    docTabs.splice(targetIndex, 0, moving);
    renderDocTabs();
    saveOpenDocTabs();
  });

  return element;
}

function renderDocTabs() {
  if (!docTabsContainer) return;
  const fragment = document.createDocumentFragment();
  docTabs.forEach(tab => {
    const element = createDocTabElement(tab);
    fragment.appendChild(element);
  });
  docTabsContainer.replaceChildren(fragment);
  docTabs.forEach(updateDocTabElement);

  const activeElement = docTabsContainer.querySelector('.doc-tab.active');
  if (activeElement && typeof activeElement.scrollIntoView === 'function') {
    activeElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

let isRestoringDocTabs = false;

function saveOpenDocTabs() {
  if (isRestoringDocTabs) return;
  const paths = docTabs.filter(tab => tab.filePath).map(tab => tab.filePath);
  const active = getActiveDocTab();
  try {
    localStorage.setItem(OPEN_TABS_STORAGE_KEY, JSON.stringify({
      paths,
      activePath: active && active.filePath ? active.filePath : null
    }));
  } catch {
    // Storage is a convenience; a full or unavailable store must not break editing.
  }
}

function readSavedDocTabs() {
  try {
    const saved = JSON.parse(localStorage.getItem(OPEN_TABS_STORAGE_KEY) || 'null');
    if (!saved || !Array.isArray(saved.paths)) return null;
    return {
      paths: saved.paths.filter(item => typeof item === 'string' && item),
      activePath: typeof saved.activePath === 'string' ? saved.activePath : null
    };
  } catch {
    return null;
  }
}

// Reopens the files that were open last session, in their saved order. A file
// opened meanwhile (e.g. double-clicked in Finder) keeps the focus.
async function restoreOpenDocTabs() {
  const saved = readSavedDocTabs();
  if (!saved || saved.paths.length === 0) return;
  const focusTabIdBefore = activeDocTabId;
  const placeholder = getActiveDocTab();

  isRestoringDocTabs = true;
  const restored = [];
  try {
    for (const filePath of saved.paths) {
      if (getDocTabByPath(filePath)) continue;
      const result = await window.electronAPI.readFile(filePath);
      if (!result || !result.success) continue;
      restored.push(createDocTab({ filePath, fileName: result.fileName || getFileNameFromPath(filePath), content: result.content }));
    }
  } finally {
    isRestoringDocTabs = false;
  }
  if (restored.length === 0) {
    saveOpenDocTabs();
    return;
  }

  const userOpenedSomething = activeDocTabId !== focusTabIdBefore || !isPlaceholderDocTab(getActiveDocTab());
  if (!userOpenedSomething && isPlaceholderDocTab(placeholder)) {
    docTabs.splice(docTabs.indexOf(placeholder), 1, ...restored);
    activeDocTabId = null;
    const activeTab = restored.find(tab => tab.filePath === saved.activePath) || restored[0];
    activateDocTab(activeTab.id);
    return;
  }

  docTabs.unshift(...restored);
  renderDocTabs();
  saveOpenDocTabs();
}

function setupDocTabs() {
  if (docTabs.length === 0) {
    const tab = createDocTab({ content: markdownTextarea.value });
    docTabs.push(tab);
    activeDocTabId = tab.id;
    renderDocTabs();
  }

  if (btnNewTab) btnNewTab.addEventListener('click', () => newFile());
  setupTabContextMenu();
  if (docTabsContainer) {
    docTabsContainer.addEventListener('dblclick', (e) => {
      if (e.target === docTabsContainer) newFile();
    });
    // Vertical wheel scrolls the tab strip sideways when tabs overflow.
    docTabsContainer.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        docTabsContainer.scrollLeft += e.deltaY;
      }
    }, { passive: true });
  }

  if (window.electronAPI) {
    if (typeof window.electronAPI.onCloseActiveTab === 'function') {
      window.electronAPI.onCloseActiveTab(() => closeActiveDocTab());
    }
    if (typeof window.electronAPI.onCloseCancelled === 'function') {
      window.electronAPI.onCloseCancelled(() => focusActiveEditor());
    }
  }

  restoreOpenDocTabs();
}

// 2. Open File
async function openFile() {
  const previousOffset = getActiveEditorOffset();
  const fileData = await window.electronAPI.openFile();
  if (fileData) {
    loadFile(fileData.filePath, fileData.content, fileData.fileName);
    addRecentItem('file', fileData.filePath);
  } else {
    focusActiveEditor(previousOffset);
  }
}

// 3. Save File
// Marks a tab saved. The write is async, so the user may have switched to
// another tab meanwhile — then only that tab's snapshot is updated.
function markDocTabSaved(tab, content, newPath = null) {
  if (!tab) return;
  if (newPath) {
    tab.filePath = newPath;
    tab.fileName = getFileNameFromPath(newPath);
  }
  tab.originalContent = content;

  if (tab.id === activeDocTabId) {
    if (newPath) currentFilePath = newPath;
    originalContent = content;
    setModified(markdownTextarea.value !== content);
    updateActiveDocHeader();
    updateSidebarActiveFile();
  } else {
    tab.isModified = tab.content !== content;
    reportDirtyDocTabs();
  }
  updateDocTabElement(tab);
  if (newPath) saveOpenDocTabs();
}

async function saveFile() {
  if (currentViewMode === 'live') {
    initTurndown();
    syncLiveContentToTextarea();
  }

  const tab = getActiveDocTab();
  const content = markdownTextarea.value;
  const previousOffset = getActiveEditorOffset();
  const refocus = () => {
    if (!tab || tab.id === activeDocTabId) focusActiveEditor(previousOffset);
  };

  if (currentFilePath) {
    const result = await window.electronAPI.writeFile(currentFilePath, content);
    if (result.success) {
      markDocTabSaved(tab, content);
      refocus();
      return true;
    }
    await showAlert(`Error saving file: ${result.error}`);
    refocus();
    return false;
  }

  // Save As
  const newPath = await window.electronAPI.saveFileAs(tab ? tab.fileName : undefined);
  if (!newPath) {
    refocus();
    return false;
  }

  const duplicate = getDocTabByPath(newPath);
  const result = await window.electronAPI.writeFile(newPath, content);
  if (!result.success) {
    await showAlert(`Error saving file: ${result.error}`);
    refocus();
    return false;
  }

  // Another tab still showing the old contents of the overwritten file would
  // write them back on its next save, so it gives way to this one.
  if (duplicate && duplicate !== tab) removeDocTab(duplicate.id);
  markDocTabSaved(tab, content, newPath);

  // If sidebar directory is open, refresh it to include the new file
  if (currentSidebarDir) {
    loadSidebarDirectory(currentSidebarDir);
  }
  refocus();
  return true;
}

// 4. Open Folder / Sidebar Directory View
let currentSidebarDir = null;
async function openFolder() {
  const previousOffset = getActiveEditorOffset();
  const folderData = await window.electronAPI.openDirectory();
  if (folderData) {
    const loaded = await loadSidebarDirectory(folderData.dirPath);
    if (!loaded) {
      focusActiveEditor(previousOffset);
      return;
    }
    currentSidebarDir = folderData.dirPath;
    addRecentItem('folder', folderData.dirPath);
    // Show 'New File' button in sidebar header once folder is open
    document.getElementById('btn-new-file-sidebar').style.display = 'flex';
  }
  focusActiveEditor(previousOffset);
}

async function refreshSidebarDirectory() {
  if (!currentSidebarDir) return false;
  return loadSidebarDirectory(currentSidebarDir);
}

async function openContextMenuItem() {
  const targetPath = selectedPathForContextMenu;
  if (!targetPath) return;

  if (selectedIsDir) {
    if (openDirectories.has(targetPath)) {
      openDirectories.delete(targetPath);
    } else {
      openDirectories.add(targetPath);
    }
    if (currentSidebarDir) await loadSidebarDirectory(currentSidebarDir);
    return;
  }

  await openSidebarFile(targetPath);
}

// Refresh/Load Directory Tree
async function loadSidebarDirectory(dirPath) {
  const result = await window.electronAPI.listMarkdown(dirPath);
  if (result.success) {
    sidebarFilesData = result.files;
    const currentSort = sortDropdown ? sortDropdown.value : (localStorage.getItem('sidebar-sort-by') || 'name');
    const sortedTree = sortFiles(sidebarFilesData, currentSort);
    visibleFilePaths = collectVisibleFilePaths(sortedTree);
    pruneSelectedFileTreePaths();
    renderDirectoryTree(sortedTree, dirTree);
    if (paneSortContainer) {
      paneSortContainer.style.display = 'block';
    }
    if (btnRefreshSidebar) {
      btnRefreshSidebar.style.display = 'flex';
    }
    return true;
  } else {
    sidebarFilesData = [];
    visibleFilePaths = [];
    selectedFileTreePaths.clear();
    dirTree.innerHTML = `<div class="tree-placeholder"><p>Error loading folder: ${result.error}</p></div>`;
    if (paneSortContainer) {
      paneSortContainer.style.display = 'none';
    }
    if (btnRefreshSidebar) {
      btnRefreshSidebar.style.display = 'none';
    }
    await showAlert(`Error loading folder: ${result.error}`);
    return false;
  }
}

function collectVisibleFilePaths(files) {
  const paths = [];
  const walk = (items) => {
    items.forEach((item) => {
      if (item.isDirectory) {
        if (openDirectories.has(item.path) && item.children) {
          walk(item.children);
        }
        return;
      }
      paths.push(item.path);
    });
  };
  walk(files || []);
  return paths;
}

function refreshVisibleFilePathsFromData() {
  const currentSort = sortDropdown ? sortDropdown.value : (localStorage.getItem('sidebar-sort-by') || 'name');
  visibleFilePaths = collectVisibleFilePaths(sortFiles(sidebarFilesData, currentSort));
  pruneSelectedFileTreePaths();
}

function pruneSelectedFileTreePaths() {
  const available = new Set(visibleFilePaths);
  selectedFileTreePaths = new Set(Array.from(selectedFileTreePaths).filter((itemPath) => available.has(itemPath)));
  if (lastSelectedFilePath && !available.has(lastSelectedFilePath)) {
    lastSelectedFilePath = selectedFileTreePaths.size ? Array.from(selectedFileTreePaths).at(-1) : null;
  }
}

function updateTreeSelectionClasses() {
  document.querySelectorAll('.tree-node.file').forEach((node) => {
    node.classList.toggle('selected', selectedFileTreePaths.has(node.getAttribute('data-path')));
  });
}

function updateFileTreeSelection(filePath, event) {
  if (event.shiftKey && lastSelectedFilePath) {
    const startIndex = visibleFilePaths.indexOf(lastSelectedFilePath);
    const endIndex = visibleFilePaths.indexOf(filePath);
    if (startIndex !== -1 && endIndex !== -1) {
      const [from, to] = startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
      selectedFileTreePaths = new Set(visibleFilePaths.slice(from, to + 1));
    } else {
      selectedFileTreePaths = new Set([filePath]);
    }
  } else if (event.ctrlKey || event.metaKey) {
    if (selectedFileTreePaths.has(filePath)) {
      selectedFileTreePaths.delete(filePath);
    } else {
      selectedFileTreePaths.add(filePath);
    }
    lastSelectedFilePath = filePath;
  } else {
    selectedFileTreePaths = new Set([filePath]);
    lastSelectedFilePath = filePath;
  }

  updateTreeSelectionClasses();
}

async function openSidebarFile(filePath) {
  const existingTab = getDocTabByPath(filePath);
  if (existingTab) {
    activateDocTab(existingTab.id);
    return true;
  }

  const previousOffset = getActiveEditorOffset();
  const readResult = await window.electronAPI.readFile(filePath);
  if (readResult.success) {
    loadFile(filePath, readResult.content, readResult.fileName || filePath.split(/[/\\]/).pop());
    return true;
  }

  await showAlert(`Error reading file: ${readResult.error}`);
  focusActiveEditor(previousOffset);
  return false;
}

// Sort Directory Tree recursively
function sortFiles(files, sortBy) {
  if (!files || !Array.isArray(files)) return [];

  // Create copies recursively to avoid mutating cached tree state in-place
  const sorted = files.map(file => {
    const copy = { ...file };
    if (copy.isDirectory && copy.children) {
      copy.children = sortFiles(copy.children, sortBy);
    }
    return copy;
  });

  return sorted.sort((a, b) => {
    // Keep directories first
    if (a.isDirectory && !b.isDirectory) return -1;
    if (!a.isDirectory && b.isDirectory) return 1;

    let compareVal = 0;
    if (sortBy === 'name') {
      compareVal = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    } else if (sortBy === 'birthtime') {
      compareVal = (b.birthtime || 0) - (a.birthtime || 0);
    } else if (sortBy === 'mtime') {
      compareVal = (b.mtime || 0) - (a.mtime || 0);
    } else if (sortBy === 'size') {
      compareVal = (b.size || 0) - (a.size || 0);
    }

    // Stable sort fallback to name sorting
    if (compareVal === 0) {
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    }
    return compareVal;
  });
}

// Sidebar shortcut mirrors the context-menu action: a Markdown file by default.
const btnNewFileSidebar = document.getElementById('btn-new-file-sidebar');
if (btnNewFileSidebar) {
  btnNewFileSidebar.addEventListener('click', () => {
    if (currentSidebarDir) {
      showInputDialog('Create New File', 'Untitled', 'Enter filename', async (val) => {
        if (!val) return false;
        const formattedName = getNewFileName(val, DEFAULT_NEW_FILE_EXTENSION);
        const result = await window.electronAPI.createInDir(currentSidebarDir, formattedName);
        if (result.success) {
          await loadSidebarDirectory(currentSidebarDir);
          loadFile(result.filePath, '', result.fileName);
          return true;
        } else {
          await showAlert(`Error creating file: ${result.error}`);
          return false;
        }
      });
    } else {
      newFile();
    }
  });
}

function renderDirectoryTree(files, container, depth = 0) {
  // Clear container only on root call
  if (depth === 0) {
    container.innerHTML = '';
  }

  if (files.length === 0 && depth === 0) {
    container.innerHTML = `
      <div class="tree-placeholder">
        <i data-lucide="info"></i>
        <p>No markdown files found in directory</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  files.forEach(file => {
    const node = document.createElement('div');
    node.className = `tree-node ${file.isDirectory ? 'directory' : 'file'} ${(!file.isDirectory && file.isEmpty) ? 'empty-file' : ''}`;
    node.setAttribute('data-path', file.path);

    // Match styles
    if (currentFilePath === file.path) {
      node.classList.add('active');
    }
    if (!file.isDirectory && selectedFileTreePaths.has(file.path)) {
      node.classList.add('selected');
    }

    // Set indentation
    node.style.paddingLeft = `${12 + depth * 16}px`;

    // Inner icon & text
    let iconName = file.isDirectory ? 'folder' : 'file-text';
    let chevronName = 'chevron-right';
    if (file.isDirectory && openDirectories.has(file.path)) {
      iconName = 'folder-open';
      chevronName = 'chevron-down';
    }

    node.innerHTML = file.isDirectory
      ? `
        <i class="node-chevron" data-lucide="${chevronName}"></i>
        <i class="node-icon" data-lucide="${iconName}"></i>
        <span class="node-name"></span>
      `
      : `
        <i class="node-spacer" data-lucide="minus"></i>
        <i class="node-icon" data-lucide="${iconName}"></i>
        <span class="node-name"></span>
      `;

    // The name is written as text, not interpolated into the markup above: a
    // file called `<img onerror=...>.md` is a legal name on disk and used to be
    // parsed as HTML here.
    node.querySelector('.node-name').textContent = file.name;
    // A name too long for the sidebar is cut off with an ellipsis, so hovering
    // the row is the only way left to read it in full.
    node.title = file.name;

    container.appendChild(node);

    // Event click handlers
    if (file.isDirectory) {
      makeTreeNodeDraggable(node, file);

      // Sub-node container
      const subContainer = document.createElement('div');
      subContainer.className = 'tree-sub-container';
      subContainer.style.display = openDirectories.has(file.path) ? 'block' : 'none';
      container.appendChild(subContainer);

      // Render children recursively
      if (file.children && file.children.length > 0) {
        renderDirectoryTree(file.children, subContainer, depth + 1);
      }

      node.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = openDirectories.has(file.path);
        if (isOpen) {
          openDirectories.delete(file.path);
          subContainer.style.display = 'none';
          node.querySelector('.node-chevron').setAttribute('data-lucide', 'chevron-right');
          node.querySelector('.node-icon').setAttribute('data-lucide', 'folder');
        } else {
          openDirectories.add(file.path);
          subContainer.style.display = 'block';
          node.querySelector('.node-chevron').setAttribute('data-lucide', 'chevron-down');
          node.querySelector('.node-icon').setAttribute('data-lucide', 'folder-open');
        }
        refreshVisibleFilePathsFromData();
        updateTreeSelectionClasses();
        lucide.createIcons();
      });

      // Directory drag and drop dropzone
      node.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        node.classList.add('drag-over');
      });
      node.addEventListener('dragleave', (e) => {
        e.stopPropagation();
        node.classList.remove('drag-over');
      });
      node.addEventListener('drop', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        node.classList.remove('drag-over');

        const transferPaths = e.dataTransfer.getData('application/x-markdown-edit-paths');
        const fallbackPath = e.dataTransfer.getData('text/plain');
        let srcPaths = [fallbackPath].filter(Boolean);
        if (transferPaths) {
          try {
            const parsedPaths = JSON.parse(transferPaths);
            if (Array.isArray(parsedPaths)) {
              srcPaths = parsedPaths.filter(Boolean);
            }
          } catch {
            srcPaths = [fallbackPath].filter(Boolean);
          }
        }
        const destDir = file.path;

        if (srcPaths.length > 0 && !srcPaths.includes(destDir)) {
          const result = await window.electronAPI.moveItems(srcPaths, destDir);
          if (result.moved && result.moved.length > 0) {
            result.moved.forEach((movedItem) => {
              remapDocTabPaths(movedItem.oldPath, movedItem.newPath);
            });
            selectedFileTreePaths = new Set(result.moved.map((movedItem) => movedItem.newPath));
            lastSelectedFilePath = result.moved.at(-1).newPath;
          }
          if (currentSidebarDir) await loadSidebarDirectory(currentSidebarDir);
          if (!result.success) {
            const details = result.errors && result.errors.length
              ? result.errors.map((item) => `${item.path}: ${item.error}`).join('\n')
              : result.error;
            await showAlert(`Some items could not be moved:\n${details}`);
          }
        }
      });
    } else {
      makeTreeNodeDraggable(node, file);

      node.addEventListener('click', async (e) => {
        e.stopPropagation();
        updateFileTreeSelection(file.path, e);
        if (e.ctrlKey || e.metaKey || e.shiftKey) {
          return;
        }
        await openSidebarFile(file.path);
      });
    }
  });

  // Re-create icons for new elements
  lucide.createIcons();
}

function makeTreeNodeDraggable(node, file) {
  node.draggable = true;
  node.addEventListener('dragstart', (e) => {
    e.stopPropagation();

    let paths = [file.path];
    if (!file.isDirectory) {
      if (!selectedFileTreePaths.has(file.path)) {
        selectedFileTreePaths = new Set([file.path]);
        lastSelectedFilePath = file.path;
        updateTreeSelectionClasses();
      }
      paths = Array.from(selectedFileTreePaths);
    }

    e.dataTransfer.setData('application/x-markdown-edit-paths', JSON.stringify(paths));
    e.dataTransfer.setData('text/plain', file.path);
    e.dataTransfer.effectAllowed = 'move';

    node.classList.add('dragging');
    document.querySelectorAll('.tree-node.file.selected').forEach((selectedNode) => {
      selectedNode.classList.add('dragging');
    });
  });
  node.addEventListener('dragend', () => {
    document.querySelectorAll('.tree-node.dragging').forEach((draggingNode) => {
      draggingNode.classList.remove('dragging');
    });
  });
}

// --- Export Functions ---
async function exportPdf() {
  // Grab the rendered HTML inside previewContent
  const htmlContent = getExportableRenderedHtml();
  if (!htmlContent || htmlContent.trim() === '') {
    await showAlert('Document is empty, nothing to export.');
    return;
  }

  // Derive target file name
  let defaultName = 'Untitled.pdf';
  if (currentFilePath) {
    const parts = currentFilePath.split(/[/\\]/);
    const fileNameWithoutExt = parts[parts.length - 1].replace(/\.[^/.]+$/, "");
    defaultName = `${fileNameWithoutExt}.pdf`;
  }

  const result = await window.electronAPI.exportPdf(htmlContent, defaultName);
  if (result.success) {
    await showAlert(`Successfully exported PDF to: ${result.filePath}`);
  } else if (!result.canceled) {
    await showAlert(`Failed to export PDF: ${result.error}`);
  }
}

async function exportHtml() {
  const htmlContent = getExportableRenderedHtml();
  if (!htmlContent || htmlContent.trim() === '') {
    await showAlert('Document is empty, nothing to export.');
    return;
  }

  let defaultName = 'Untitled.html';
  if (currentFilePath) {
    const parts = currentFilePath.split(/[/\\]/);
    const fileNameWithoutExt = parts[parts.length - 1].replace(/\.[^/.]+$/, "");
    defaultName = `${fileNameWithoutExt}.html`;
  }

  const result = await window.electronAPI.exportHtml(htmlContent, defaultName);
  if (result.success) {
    await showAlert(`Successfully exported HTML to: ${result.filePath}`);
  } else if (!result.canceled) {
    await showAlert(`Failed to export HTML: ${result.error}`);
  }
}

// --- Live Edit Mode Helpers (contenteditable + Turndown) ---

let turndownService = null;

// Walks parents rather than using closest(): Turndown hands its rules nodes from
// its own DOM implementation, where only the tree links are guaranteed.
function isInsideHeading(node) {
  for (let current = node && node.parentNode; current; current = current.parentNode) {
    if (/^H[1-6]$/.test(current.nodeName || '')) return true;
  }
  return false;
}

// Other breaks alongside this one are skipped: a run of trailing <br> is still
// just a placeholder, and the caller only asks about content around it.
function hasSiblingContent(node, direction) {
  const step = direction === 'before' ? 'previousSibling' : 'nextSibling';
  for (let sibling = node[step]; sibling; sibling = sibling[step]) {
    if (sibling.nodeName === 'BR') continue;
    if (sibling.nodeType === 1) return true;
    if ((sibling.textContent || '').trim() !== '') return true;
  }
  return false;
}

function initTurndown() {
  if (!turndownService && typeof TurndownService !== 'undefined') {
    turndownService = new TurndownService({
      headingStyle: 'atx',
      hr: '---',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced'
    });

    // Avoid escaping markdown characters
    turndownService.escape = function (string) {
      return string;
    };

    // Rendering runs with breaks:true, so a plain newline already round-trips to
    // <br>. Turndown's default "  \n" would silently add trailing spaces to every
    // soft line break in the source on each live re-render.
    // That equivalence holds inside a paragraph only. A Markdown heading ends at
    // the line break, so serialising a heading's <br> as "\n" moves the rest of
    // the heading into a block of its own: the break the user just deleted comes
    // back as a paragraph split on the next render, and an otherwise empty
    // heading serialises to a bare "#" and loses its content. Inside a heading
    // the break has to stay literal HTML, which marked passes through unchanged.
    turndownService.addRule('lineBreak', {
      filter: 'br',
      replacement: function (_content, node) {
        if (!isInsideHeading(node)) return '\n';
        // Chromium parks a placeholder <br> at the end of a block so the last
        // line stays visible; a paragraph loses it to the trailing trim, but a
        // literal <br> would make it permanent. A break that is all the heading
        // has left still has to survive, or the heading serialises to a bare "#"
        // and marked drops it on the next render.
        const isPlaceholder = hasSiblingContent(node, 'before') &&
          !hasSiblingContent(node, 'after');
        return isPlaceholder ? '' : '<br>';
      }
    });

    // Chromium also parks a placeholder <br> in a list item that holds nothing
    // but a to-do box. As "\n" it would split the item and leave a stray
    // indented blank line in the source.
    turndownService.addRule('listItemPlaceholderBreak', {
      filter: function (node) {
        return node.nodeName === 'BR' && node.parentNode && node.parentNode.nodeName === 'LI' &&
          !isInsideHeading(node) && !hasSiblingContent(node, 'after');
      },
      replacement: function () {
        return '';
      }
    });

    // Turndown keeps only text content, so a to-do box vanished on the first
    // live-mode serialise and "- [ ] task" came back as a plain "- task".
    turndownService.addRule('taskListCheckbox', {
      filter: function (node) {
        return node.nodeName === 'INPUT' &&
          String(node.getAttribute('type') || '').toLowerCase() === 'checkbox';
      },
      replacement: function (_content, node) {
        const next = node.nextSibling;
        const spaced = next && next.nodeType === 3 && /^\s/.test(next.nodeValue || '');
        return (node.hasAttribute('checked') ? '[x]' : '[ ]') + (spaced ? '' : ' ');
      }
    });

    // Turndown has no strikethrough rule either: <del> kept its text but lost
    // the ~~ markers, so a struck-through line was un-struck on save.
    turndownService.addRule('strikethrough', {
      filter: ['del', 's', 'strike'],
      replacement: function (content) {
        return content.trim() ? `~~${content}~~` : content;
      }
    });

    // Convert each HTML table once. Handling tr/td independently causes body
    // rows to be mistaken for headers and repeatedly reintroduces | --- | rows.
    turndownService.addRule('tables', {
      filter: 'table',
      replacement: function (_content, node) {
        return tableElementToMarkdown(node);
      }
    });

    // Turndown has no rule for <mark> and keeps only its text, which dropped
    // every live-mode highlight as soon as the document was serialised.
    turndownService.addRule('highlight', {
      filter: 'mark',
      replacement: function (content) {
        return content.trim() ? `==${content}==` : content;
      }
    });

  }
}

function normalizeTableCellMarkdown(cell) {
  const markdown = turndownService.turndown(cell.innerHTML || cell.textContent || '');
  return markdown
    .replace(/\r?\n+/g, '<br>')
    .replace(/\|/g, '\\|')
    .trim();
}

function isMarkdownDividerCell(text) {
  return /^:?-{3,}:?$/.test((text || '').trim());
}

function tableElementToMarkdown(table) {
  const rows = Array.from(table.querySelectorAll('tr'))
    .map((row) => {
      const cells = Array.from(row.children).filter((cell) => cell.matches('th, td'));
      return {
        isHeader: row.closest('thead') !== null || cells.some((cell) => cell.tagName === 'TH'),
        cells: cells.map(normalizeTableCellMarkdown)
      };
    })
    .filter((row) => row.cells.length > 0)
    .filter((row) => !row.cells.every(isMarkdownDividerCell));

  if (rows.length === 0) return '';

  const columnCount = Math.max(...rows.map((row) => row.cells.length));
  const normalizeRow = (row) => {
    const cells = row.cells.slice();
    while (cells.length < columnCount) cells.push('');
    return `| ${cells.map((cell) => cell || ' ').join(' | ')} |`;
  };

  const explicitHeaderIndex = rows.findIndex((row) => row.isHeader);
  const headerIndex = explicitHeaderIndex >= 0 ? explicitHeaderIndex : 0;
  const header = rows[headerIndex];
  const bodyRows = rows.filter((_, index) => index !== headerIndex);
  const divider = `| ${Array.from({ length: columnCount }, () => '---').join(' | ')} |`;

  return `\n\n${[normalizeRow(header), divider, ...bodyRows.map(normalizeRow)].join('\n')}\n\n`;
}

// --- Cursor preservation utilities for contentEditable re-render ---

// Get the character offset of the caret within a contentEditable container
function getCaretCharOffset(container) {
  const selection = window.getSelection();
  if (!selection.rangeCount || !container.contains(selection.anchorNode)) return -1;
  const range = selection.getRangeAt(0);
  const preRange = range.cloneRange();
  preRange.selectNodeContents(container);
  preRange.setEnd(range.startContainer, range.startOffset);
  return preRange.toString().length;
}

// Restore the caret to a specific character offset within a contentEditable container
function setCaretCharOffset(container, offset) {
  if (offset < 0) return;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
  let currentOffset = 0;
  let node;
  while ((node = walker.nextNode())) {
    const nodeLen = node.textContent.length;
    if (currentOffset + nodeLen >= offset) {
      const range = document.createRange();
      range.setStart(node, Math.min(offset - currentOffset, nodeLen));
      range.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    currentOffset += nodeLen;
  }

  // An empty live document contains only <p><br></p>, so there is no text
  // node for the walker to target. Put the caret inside its first block.
  if (offset === 0 && container.firstElementChild) {
    const range = document.createRange();
    range.setStart(container.firstElementChild, 0);
    range.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return;
  }

  // If offset exceeds content length, place cursor at end
  const range = document.createRange();
  range.selectNodeContents(container);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

// --- Block-level rendering: only re-render when user CLICKS into a different block ---
// Keyboard actions (Enter, arrows, Ctrl+A) never trigger re-render, avoiding
// cursor jumps, empty-line loss, and selection reset issues.

// Tracked by element reference, never by index: pressing Enter or deleting a
// paragraph shifts every later block's index, so a stored index silently starts
// pointing at a different block — which meant edited blocks were never
// re-rendered while untouched ones got rewritten through a Turndown round trip.
let lastActiveBlock = null;
let liveEditedBlocks = new WeakSet();  // Blocks the user actually typed in

// Turning the whole live document back into Markdown on every keystroke is O(document):
// on a 250KB file that is ~9000 Turndown conversions per key press, which pins the
// renderer's main thread and eventually takes the window down. Instead each top-level
// block caches its Markdown, and a MutationObserver marks only the blocks that actually
// changed, so a keystroke re-converts one block. The observer (rather than the input
// event) is the source of truth because table edits, context-menu formatting and
// execCommand all mutate the DOM through paths the input handler does not see.
let liveBlockMarkdownCache = new WeakMap();
let liveDirtyBlocks = new Set();
let liveMutationObserver = null;
let liveCachePrimeHandle = null;

function getTopLevelLiveBlock(node) {
  let current = node;
  while (current && current.parentNode !== previewContent) {
    current = current.parentNode;
  }
  return current && current.parentNode === previewContent ? current : null;
}

function collectLiveMutations(records) {
  if (records.length > 0) invalidateLiveHeadingElements();
  for (const record of records) {
    const block = getTopLevelLiveBlock(record.target);
    if (block) liveDirtyBlocks.add(block);
    if (record.target === previewContent) {
      record.addedNodes.forEach((node) => {
        const added = getTopLevelLiveBlock(node);
        if (added) liveDirtyBlocks.add(added);
      });
    }
  }
}

function flushLiveMutations() {
  if (liveMutationObserver) collectLiveMutations(liveMutationObserver.takeRecords());
}

function resetLiveBlockCache() {
  liveBlockMarkdownCache = new WeakMap();
  liveDirtyBlocks.clear();
}

function startLiveMutationObserver() {
  // Without an observer there is no reliable way to know which blocks changed,
  // and serving stale cached Markdown would silently lose edits — so in that
  // case caching stays off and every block is reconverted.
  if (typeof MutationObserver !== 'function') return;
  if (!liveMutationObserver) {
    liveMutationObserver = new MutationObserver(collectLiveMutations);
  }
  liveMutationObserver.observe(previewContent, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true
  });
}

function stopLiveMutationObserver() {
  if (!liveMutationObserver) return;
  liveMutationObserver.takeRecords();
  liveMutationObserver.disconnect();
  liveMutationObserver = null;
}

// A freshly rendered document has an empty cache, so the first keystroke after a
// re-render would pay the full conversion cost. Fill the cache during idle time
// instead, in slices small enough not to block a frame.
const LIVE_CACHE_PRIME_CHUNK = 40;

function cancelLiveCachePriming() {
  if (liveCachePrimeHandle === null) return;
  if (typeof cancelIdleCallback === 'function') cancelIdleCallback(liveCachePrimeHandle);
  else clearTimeout(liveCachePrimeHandle);
  liveCachePrimeHandle = null;
}

function scheduleLiveCachePriming(startIndex = 0) {
  cancelLiveCachePriming();
  const schedule = typeof requestIdleCallback === 'function'
    ? requestIdleCallback
    : (callback) => setTimeout(callback, 32);

  liveCachePrimeHandle = schedule(() => {
    liveCachePrimeHandle = null;
    if (currentViewMode !== 'live' || !turndownService || !liveMutationObserver) return;

    const blocks = previewContent.children;
    const end = Math.min(blocks.length, startIndex + LIVE_CACHE_PRIME_CHUNK);
    for (let i = startIndex; i < end; i++) {
      const block = blocks[i];
      if (liveDirtyBlocks.has(block) || liveBlockMarkdownCache.has(block)) continue;
      if (isEmptyLiveBlock(block)) continue;
      liveBlockMarkdownCache.set(block, turndownService.turndown(block.outerHTML).trim());
    }
    if (end < blocks.length) scheduleLiveCachePriming(end);
  });
}

// Clean up live edit mode listeners when switching away
function cleanupLiveEditMode() {
  flushPendingLiveDerivedUpdates();
  cancelLiveCachePriming();
  stopLiveMutationObserver();
  resetLiveBlockCache();
  previewContent.removeEventListener('input', handleLiveEditInput);
  previewContent.removeEventListener('beforeinput', handleLiveBeforeInput);
  previewContent.removeEventListener('mouseup', handleLiveMouseUp);
  previewContent.removeEventListener('blur', handleLiveEditBlur);
  previewContent.removeEventListener('paste', handleLivePaste);
  previewContent.removeEventListener('copy', handleLiveCopy);
  previewContent.removeEventListener('cut', handleLiveCut);
  lastActiveBlock = null;
  liveEditedBlocks = new WeakSet();
}

// Find the top-level block element containing the cursor
function getCurrentLiveBlock() {
  const sel = window.getSelection();
  if (!sel.rangeCount) return null;
  const node = sel.anchorNode;
  if (!node || !previewContent.contains(node)) return null;
  return getTopLevelLiveBlock(node);
}

// Whitespace and blank-line placeholders parked at the very end of the source.
// Almost every tool writes at least one trailing newline, and older saves left
// the placeholder paragraph behind as well.
const TRAILING_BLANK_TAIL = /(?:\s|<p>(?:\s|&nbsp;|\u00a0|<br\s*\/?>)*<\/p>)+$/i;

// Parse markdown to HTML while preserving empty lines that would otherwise
// be collapsed by marked.parse() (standard Markdown ignores extra blank lines)
function parseMarkdownPreservingEmptyLines(markdown) {
  if (!markdown.trim()) return '<p><br></p>';

  // Newlines at the end of a file are padding, not content. Expanding them below
  // would render a blank line the document never had, and serialising sent that
  // line straight back into the file — so once one document picked up a trailing
  // blank line, every document saved afterwards grew one too.
  const body = markdown.replace(TRAILING_BLANK_TAIL, '');

  // Detect runs of 3+ newlines in older files and upgrade them to explicit
  // HTML paragraphs. Markdown normally collapses these runs.
  const processed = body.replace(/\n{3,}/g, (match) => {
    const extraBlanks = Math.max(1, Math.floor((match.length - 1) / 2));
    let result = '\n\n';
    for (let i = 0; i < extraBlanks; i++) {
      result += `${EMPTY_LINE_MARKDOWN}\n\n`;
    }
    return result;
  });

  let html = marked.parse(processed);
  // Normalize legacy placeholders to editable blank paragraphs.
  html = html.replace(/<p>&nbsp;<\/p>/g, '<p><br></p>');
  html = html.replace(/<p>\u00A0<\/p>/g, '<p><br></p>');
  return DOMPurify.sanitize(html);
}

function handleEmptyLiveAreaMouseDown(event) {
  if (currentViewMode !== 'live' || markdownTextarea.value.trim() !== '') return;
  if (event.target.closest('.live-scroll-controls')) return;
  if (event.target.closest('.live-heading-nav')) return;

  event.preventDefault();
  previewContent.focus({ preventScroll: true });
  setCaretCharOffset(previewContent, 0);
}

// Whitespace the source file ends with. The rendered document has no way to show
// it and no way to edit it, so it is set aside at render time and appended again
// on serialise rather than being silently stripped out of the user's file.
let liveTrailingWhitespace = '';

function renderLiveEditMode() {
  initTurndown();
  const markdownText = markdownTextarea.value;
  liveTrailingWhitespace = markdownText.trim() ? (/\s*$/.exec(markdownText)[0]) : '';
  previewContent.classList.add('live-edit-mode');

  // Enable contenteditable for the entire area
  previewContent.contentEditable = "true";

  // The rebuild replaces every node, so the observer must not be running (its
  // records would be meaningless) and the per-block cache must start over.
  cancelLiveCachePriming();
  stopLiveMutationObserver();

  // Parse Markdown to HTML, preserving empty lines
  previewContent.innerHTML = parseMarkdownPreservingEmptyLines(markdownText);
  syncMermaidDiagrams();

  resetLiveBlockCache();
  invalidateLiveHeadingElements();
  startLiveMutationObserver();
  scheduleLiveCachePriming();

  // Reset block tracking
  lastActiveBlock = null;
  liveEditedBlocks = new WeakSet();

  // Bind events (remove first to avoid duplicates)
  previewContent.removeEventListener('input', handleLiveEditInput);
  previewContent.addEventListener('input', handleLiveEditInput);

  previewContent.removeEventListener('beforeinput', handleLiveBeforeInput);
  previewContent.addEventListener('beforeinput', handleLiveBeforeInput);

  previewContent.removeEventListener('mouseup', handleLiveMouseUp);
  previewContent.addEventListener('mouseup', handleLiveMouseUp);

  previewContent.removeEventListener('blur', handleLiveEditBlur);
  previewContent.addEventListener('blur', handleLiveEditBlur);

  previewContent.removeEventListener('paste', handleLivePaste);
  previewContent.addEventListener('paste', handleLivePaste);

  previewContent.removeEventListener('copy', handleLiveCopy);
  previewContent.addEventListener('copy', handleLiveCopy);

  previewContent.removeEventListener('cut', handleLiveCut);
  previewContent.addEventListener('cut', handleLiveCut);

  requestAnimationFrame(updateLiveScrollControls);
  renderLiveHeadingNav(getMarkdownHeaders());
  requestAnimationFrame(() => {
    updateLiveHeadingNavPosition();
    updateActiveLiveHeading();
  });
}

// Re-render ONLY the single block that was just left — all other blocks
// (including empty paragraphs) remain untouched in the DOM
function reRenderSingleBlock(blockElement) {
  const rawText = blockElement.textContent;
  if (!rawText.trim()) return; // Don't touch empty blocks

  // Use Turndown to convert the block's HTML back to Markdown first,
  // preserving structure (lists, headings, code blocks, etc.)
  // Then re-parse that Markdown to get properly rendered HTML.
  const blockMarkdown = turndownService.turndown(blockElement.outerHTML);
  if (!blockMarkdown.trim()) return;

  const html = DOMPurify.sanitize(marked.parse(blockMarkdown));
  const temp = document.createElement('div');
  temp.innerHTML = html;

  // Replace the old block with new rendered element(s)
  const parent = blockElement.parentNode;
  const nextSibling = blockElement.nextSibling;
  parent.removeChild(blockElement);
  while (temp.firstChild) {
    parent.insertBefore(temp.firstChild, nextSibling);
  }
  syncMermaidDiagrams();
}

// Re-render only when the user CLICKS into a different block (not on keyboard)
function handleLiveMouseUp(e) {
  // A right-click only opens the context menu. Re-rendering the previously edited
  // block here would replace the very nodes the menu action has just captured,
  // so the formatting would land on detached elements and appear to do nothing.
  if (e && e.button === 2) return;

  requestAnimationFrame(() => {
    if (currentViewMode !== 'live') return;

    const currentBlock = getCurrentLiveBlock();
    if (!currentBlock) return;

    if (lastActiveBlock && currentBlock !== lastActiveBlock) {
      // Only re-render the previous block if user actually typed in it
      if (liveEditedBlocks.has(lastActiveBlock)) {
        liveEditedBlocks.delete(lastActiveBlock);
        if (previewContent.contains(lastActiveBlock)) {
          reRenderSingleBlock(lastActiveBlock);
        }
      }
      syncLiveContentToTextarea();
      lastActiveBlock = getCurrentLiveBlock();
    } else {
      lastActiveBlock = currentBlock;
    }
  });
}

// Sync contentEditable HTML → markdown textarea (no re-render)
// A heading the user emptied out is as blank as an empty paragraph. Left off this
// list it serialised through Turndown instead, writing a literal "## <br>" into
// the file for a line that shows nothing.
const EMPTY_LIVE_BLOCK_TAGS = /^(?:P|DIV|H[1-6])$/;

function isEmptyLiveBlock(node) {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
  if (!EMPTY_LIVE_BLOCK_TAGS.test(node.nodeName)) return false;

  // Cheap reject first: cloning every block on every serialize is itself O(document).
  if ((node.textContent || '').replace(/\u00a0/g, '').trim() !== '') return false;

  const clone = node.cloneNode(true);
  clone.querySelectorAll('br').forEach(br => br.remove());
  const hasVisibleMedia = Boolean(clone.querySelector('img, video, audio, iframe, table, hr, input, svg, canvas'));
  return !hasVisibleMedia;
}

function getLiveBlockMarkdown(node) {
  if (liveMutationObserver && !liveDirtyBlocks.has(node) && liveBlockMarkdownCache.has(node)) {
    return liveBlockMarkdownCache.get(node);
  }
  const markdown = turndownService.turndown(node.outerHTML).trim();
  liveBlockMarkdownCache.set(node, markdown);
  liveDirtyBlocks.delete(node);
  return markdown;
}

function serializeLiveEditMarkdown() {
  flushLiveMutations();

  const blocks = Array.from(previewContent.childNodes).map(node => {
    // A diagram is drawn from the fence before it and holds no Markdown itself.
    if (isMermaidHost(node)) return '';

    if (isEmptyLiveBlock(node)) {
      liveBlockMarkdownCache.delete(node);
      liveDirtyBlocks.delete(node);
      return EMPTY_LINE_MARKDOWN;
    }

    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent.trim();
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      return getLiveBlockMarkdown(node);
    }

    return '';
  }).filter(Boolean);

  // Blocks left dirty here are no longer in the document.
  liveDirtyBlocks.clear();

  // Blank lines at the end are never written back. Chromium parks an empty
  // paragraph after the last block of a contentEditable, and the placeholder it
  // serialises to would be read back as real content on the next open — the
  // document gaining one more trailing blank line every time it is edited.
  // This also drops an empty document down to '' (its one browser-made
  // paragraph is exactly such a trailing blank).
  while (blocks.length > 0 && blocks[blocks.length - 1] === EMPTY_LINE_MARKDOWN) {
    blocks.pop();
  }
  if (blocks.length === 0) return '';

  // The source's own trailing newline is invisible in the rendered view, so it
  // cannot have been edited there. Carrying it through unchanged keeps merely
  // opening a file and clicking away from reporting unsaved changes.
  return blocks.join('\n\n') + liveTrailingWhitespace;
}

// Word counts and the outline both rebuild DOM from the whole document. They are
// display-only, so they run once typing pauses instead of on every keystroke —
// mirroring what the plain textarea path already does with its render debounce.
const LIVE_STATS_DEBOUNCE_MS = 120;
let liveStatsTimer = null;

function scheduleLiveDerivedUpdates() {
  clearTimeout(liveStatsTimer);
  liveStatsTimer = setTimeout(() => {
    liveStatsTimer = null;
    updateStats();
    generateOutline();
  }, LIVE_STATS_DEBOUNCE_MS);
}

function flushPendingLiveDerivedUpdates() {
  if (liveStatsTimer === null) return;
  clearTimeout(liveStatsTimer);
  liveStatsTimer = null;
  updateStats();
  generateOutline();
}

function syncLiveContentToTextarea() {
  if (!turndownService) return;

  const markdown = serializeLiveEditMarkdown();

  if (markdownTextarea.value !== markdown) {
    markdownTextarea.value = markdown;
    setModified(true);
    scheduleLiveDerivedUpdates();
  }
}

function handleLiveEditInput(e) {
  if (e && e.inputType === 'insertParagraph') continueLiveTaskList();
  // Only sync HTML→Markdown, do NOT re-render while user is typing
  syncLiveContentToTextarea();
  scheduleLiveViewportUpdate();
  scheduleMermaidSync();
  // Mark the current block as modified so it gets re-rendered when user clicks away
  const block = getCurrentLiveBlock();
  if (block) liveEditedBlocks.add(block);
}

// Chromium's plain-text serialisation of the document is not the document's own
// line structure: it puts a blank line between every pair of <p> blocks. Two
// paragraphs sitting on adjacent lines on screen therefore paste out with an
// empty line between them — the blank line the user just deleted coming straight
// back — and a blank line they kept comes back as three. Copying has to follow
// what the document looks like, the way the rest of live mode does.
const LIVE_COPY_HTML_MARKER = '<!--mk-live-copy-->';

const LIVE_BLOCK_TAGS = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|TABLE|THEAD|TBODY|TR|HR)$/;

// marked writes a newline between the blocks it renders, and those whitespace
// text nodes travel with any copy of the document. They are markup, not content:
// counted as lines they put a blank line back between every pair of blocks, and
// pasted back contentEditable wraps each one in a paragraph of its own, so a copy
// round trip grew exactly the blank lines this whole path exists to avoid.
function stripMarkupWhitespace(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const markup = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.textContent.trim()) continue;
    // Whitespace inside a code block is the code itself.
    if (node.parentElement && node.parentElement.closest('pre, code')) continue;
    // Only whitespace that sits against a block is markup. The space between two
    // words of a sentence borders text, and has to stay.
    const bordersBlock = [node.previousSibling, node.nextSibling].some(
      sibling => sibling && sibling.nodeType === Node.ELEMENT_NODE &&
        LIVE_BLOCK_TAGS.test(sibling.nodeName));
    if (bordersBlock) markup.push(node);
  }
  markup.forEach(node => node.remove());
}

function liveSelectionToPlainText(range) {
  // innerText is defined in terms of layout, so the staged copy has to sit in
  // the document to be measured. Anything that takes it out of layout (a
  // detached node, display:none) degrades innerText to textContent and loses
  // every line break in the selection.
  const staging = document.createElement('div');
  staging.style.cssText = 'position:fixed;left:-99999px;top:0';
  staging.appendChild(range.cloneContents());
  stripMarkupWhitespace(staging);
  document.body.appendChild(staging);

  try {
    // Chromium parks a placeholder <br> inside an otherwise empty block to keep
    // it visible. It stands for no line of its own, so left in place it doubles
    // every blank line the user did keep.
    staging.querySelectorAll('p, div, h1, h2, h3, h4, h5, h6').forEach(block => {
      if (!isEmptyLiveBlock(block)) return;
      block.querySelectorAll('br').forEach(br => br.remove());
    });

    // innerText gives a <p> a blank line on either side but a <div> only a
    // single break. The staged copy is never shown to anyone, so retagging it
    // costs nothing and makes one paragraph worth exactly one line.
    staging.querySelectorAll('p').forEach(paragraph => {
      const line = document.createElement('div');
      while (paragraph.firstChild) line.appendChild(paragraph.firstChild);
      paragraph.replaceWith(line);
    });

    // Read per top-level block and joined, rather than taken off the container
    // in one go: a block emptied above has no innerText of its own, so reading
    // the whole container would drop the blank lines that are still content.
    return Array.from(staging.childNodes)
      .map(node => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent;
        // A <pre> ends with the source's own closing newline, which the layout
        // does not draw as a line of its own. The break between blocks is the
        // join's job, so a block never carries its own.
        return (node.innerText || '').replace(/\n$/, '');
      })
      .join('\n')
      .replace(/\n+$/, '');
  } finally {
    staging.remove();
  }
}

// Every HTML insertion goes through here so none of it carries marked's
// between-block newlines into the document, where contentEditable turns each one
// into an empty paragraph — a blank line the user never typed, which then
// serialises into the file and is still there after switching files.
function insertLiveHtml(html) {
  const rendered = document.createElement('div');
  rendered.innerHTML = DOMPurify.sanitize(html);
  stripMarkupWhitespace(rendered);
  // execCommand keeps the browser's own caret and selection handling, and fires
  // input so the block cache stays in step.
  document.execCommand('insertHTML', false, rendered.innerHTML);
}

function handleLiveCopy(e) {
  const clipboard = e.clipboardData;
  if (!clipboard) return;

  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  if (!previewContent.contains(range.commonAncestorContainer)) return;

  const richText = document.createElement('div');
  richText.appendChild(range.cloneContents());
  stripMarkupWhitespace(richText);

  e.preventDefault();
  clipboard.setData('text/plain', liveSelectionToPlainText(range));
  // Writing text/plain replaces the whole clipboard, so the rich-text flavour
  // has to be put back by hand or a paste into a document editor arrives with
  // its formatting stripped. The marker lets a paste back into this editor
  // recognise its own HTML and keep the block structure, which the single
  // newlines above deliberately no longer carry.
  clipboard.setData('text/html', LIVE_COPY_HTML_MARKER + richText.innerHTML);
}

function handleLiveCut(e) {
  handleLiveCopy(e);
  // The copy declined this selection, so the browser's own cut still applies.
  if (!e.defaultPrevented) return;

  // preventDefault also stopped the browser from removing the selection.
  // execCommand does not fire beforeinput, which is where the live editor's
  // history hangs, so the pre-cut state is recorded the way a paste does.
  breakHistoryCoalescing();
  recordEditorState();
  document.execCommand('delete');
  breakHistoryCoalescing();
}

// The plain textarea already forces plain-text paste; the contentEditable did not,
// so clipboard HTML from a browser went straight into the document unsanitised —
// span/style soup that Turndown mangles, and a large paste that floods the DOM.
function handleLivePaste(e) {
  const clipboard = e.clipboardData || window.clipboardData;
  if (!clipboard) return;

  e.preventDefault();
  // A paste is its own undo step, never merged into the surrounding typing run.
  breakHistoryCoalescing();

  // Copied out of this editor: the block structure is already in the HTML and is
  // ours to reinstate. The plain-text path below would read the single newline
  // that now separates two paragraphs as a soft break and merge them into one.
  const clipboardHtml = clipboard.getData('text/html') || '';
  if (clipboardHtml.includes(LIVE_COPY_HTML_MARKER)) {
    recordEditorState();
    insertLiveHtml(clipboardHtml.replace(LIVE_COPY_HTML_MARKER, ''));
    breakHistoryCoalescing();
    return;
  }

  const plainText = clipboard.getData('text/plain');
  if (plainText) {
    // Chromium fires input but NOT beforeinput for execCommand, and the live
    // editor's history hangs off beforeinput — so a paste never reached the undo
    // stack. Pasting over a selection replaced the whole document with no way
    // back. Record the pre-paste state here, the way the textarea paste does.
    recordEditorState();
    // execCommand keeps the browser's own caret and selection handling, and
    // fires input so the block cache stays in step.
    if (/\r?\n/.test(plainText)) {
      // Chromium's insertText splits the text on every newline into its own block,
      // so each blank line between paragraphs lands as an empty block that
      // serialises to a permanent <p><br></p> placeholder — a normal document
      // pastes in with dozens of stray blank lines, and its headings and lists
      // stay literal text. Parsing the clipboard as Markdown gives real blocks and
      // lets blank lines do what they mean: separate paragraphs.
      insertLiveHtml(marked.parse(plainText));
    } else {
      // A single line has no block structure to recover, and must stay inline so
      // pasting a word mid-sentence does not break the paragraph in two.
      document.execCommand('insertText', false, plainText);
    }
  }
  breakHistoryCoalescing();
}

function handleLiveBeforeInput(e) {
  if (!isRestoringHistory && !(e.inputType || '').startsWith('history')) {
    recordEditorState(e.inputType, e.data);
  }
  if (e.inputType === 'insertParagraph') handleLiveTaskItemEnter(e);
}

function handleLiveEditBlur(e) {
  // A click on the editor context menu must not rebuild the live DOM: the action
  // about to run still holds a Range into the current nodes, and re-rendering
  // would detach them so the formatting silently applies to discarded elements.
  if (e && e.relatedTarget && editorContextMenu && editorContextMenu.contains(e.relatedTarget)) return;

  const cursorSelection = window.getSelection();
  if (!previewContent.contains(cursorSelection.anchorNode)) {
    // Leaving the editor ends the current typing run, so the next edit starts a
    // fresh undo step rather than merging into the one before the blur.
    breakHistoryCoalescing();
    // The rebuild resets the container's scroll, which reads as the page jumping
    // around when focus comes back. Put it back where the reader left it.
    const scrollTop = previewContainer.scrollTop;
    syncLiveContentToTextarea();
    flushPendingLiveDerivedUpdates();
    renderLiveEditMode();
    previewContainer.scrollTop = scrollTop;
    scheduleLiveViewportUpdate();
  }
}

// --- Custom Input Modal Dialog Helper ---
let currentModalCallback = null;
let isInputModalSubmitting = false;

function closeInputDialog() {
  inputModal.style.display = 'none';
  currentModalCallback = null;
  isInputModalSubmitting = false;
  btnModalConfirm.disabled = false;
  btnModalCancel.disabled = false;
}

async function submitInputDialog() {
  if (isInputModalSubmitting) return;

  const value = modalInputFilename.value.trim();
  if (!value) {
    modalInputFilename.focus();
    return;
  }

  if (!currentModalCallback) {
    closeInputDialog();
    return;
  }

  isInputModalSubmitting = true;
  btnModalConfirm.disabled = true;
  btnModalCancel.disabled = true;

  try {
    const shouldClose = await currentModalCallback(value);
    if (shouldClose === false) {
      isInputModalSubmitting = false;
      btnModalConfirm.disabled = false;
      btnModalCancel.disabled = false;
      requestAnimationFrame(() => {
        modalInputFilename.focus();
        modalInputFilename.select();
      });
      return;
    }
    closeInputDialog();
  } catch (error) {
    await showAlert(`Operation failed: ${error.message}`);
    isInputModalSubmitting = false;
    btnModalConfirm.disabled = false;
    btnModalCancel.disabled = false;
    requestAnimationFrame(() => {
      modalInputFilename.focus();
      modalInputFilename.select();
    });
  }
}

function showInputDialog(title, defaultValue, placeholder, confirmCallback) {
  document.querySelector('#input-modal h3').innerText = title;
  modalInputFilename.value = defaultValue;
  modalInputFilename.placeholder = placeholder;
  currentModalCallback = confirmCallback;
  isInputModalSubmitting = false;
  btnModalConfirm.disabled = false;
  btnModalCancel.disabled = false;

  inputModal.style.display = 'flex';
  requestAnimationFrame(() => {
    modalInputFilename.focus();
    modalInputFilename.select();
  });
}
