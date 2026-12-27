// The static content script is the normal entry point. Already-open tabs may
// miss it during an unpacked extension update, especially on SPA navigation.
const followPage = /^https:\/\/space\.bilibili\.com\/[1-9]\d*\/relation\/follow\/?(?:[?#]|$)/;
const checking = new Set();

async function ensureLauncher(tab) {
  if (!tab.id || !followPage.test(tab.url) || checking.has(tab.id)) return;
  checking.add(tab.id);
  try {
    const ready = await chrome.tabs.sendMessage(tab.id, { type: 'check-follow-launcher' },
      { frameId: 0 }).catch(() => false);
    if (ready) return;
    // Re-check the destination after messaging, in case the tab navigated.
    const current = await chrome.tabs.get(tab.id);
    if (!followPage.test(current.url)) return;
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [0] },
      files: ['follow-page.js'],
    });
  } catch (error) {
    // Don't retry on a closed tab or override the user's site access choice.
    if (!/No tab with id|Frame .* removed|tab was closed/i.test(error.message)) {
      console.warn('无法显示关注管理器，请检查扩展对 space.bilibili.com 的访问权限。');
    }
  } finally {
    checking.delete(tab.id);
  }
}

async function restoreOpenFollowPages() {
  const spaces = await chrome.tabs.query({ url: 'https://space.bilibili.com/*' });
  await Promise.all(spaces.map(ensureLauncher));
}
function checkNavigation(_id, change, tab) {
  if (change.status === 'complete' || (change.url && tab.status === 'complete')) {
    void ensureLauncher(tab);
  }
}
chrome.runtime.onInstalled.addListener(restoreOpenFollowPages);
chrome.tabs.onUpdated.addListener(checkNavigation);

// Keep the toolbar shortcut as a standalone alternative to the in-page manager.
chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('index.html');
  const [open] = await chrome.tabs.query({ url, currentWindow: true });
  if (open) {
    await chrome.tabs.update(open.id, { active: true });
  } else {
    await chrome.tabs.create({ url });
  }
});
