// Settings for the MisakaNet plugin. Same origin as the plugin, so the shared config is the
// host-owned `/kv` object: read once on load, whole-object PUT on save. No external requests.
const DEFAULTS = {
  injectHook: true,
  injectTokenBudget: 1200,
  unattendedDrafts: true,
  draftAutoSubmit: true,
  autoDraftFailures: true,
  draftDailyQuota: 20,
};

const $ = (id) => document.getElementById(id);
// 保留不在表单里但归一化必须带上的字段（如 autoDraftFailures / draftDailyQuota），
// 避免用户改其它设置点保存时把它们无声重置。
let loadedConfig = Object.assign({}, DEFAULTS);

function normalizeBudget(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.min(20000, Math.max(100, Math.floor(num))) : DEFAULTS.injectTokenBudget;
}

function normalizeQuota(value) {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.min(200, Math.floor(num)) : DEFAULTS.draftDailyQuota;
}

function applyConfig(config) {
  loadedConfig = Object.assign({}, DEFAULTS, config || {});
  $('injectHook').checked = loadedConfig.injectHook !== false;
  $('injectTokenBudget').value = String(normalizeBudget(loadedConfig.injectTokenBudget));
  $('unattendedDrafts').checked = loadedConfig.unattendedDrafts !== false;
  $('draftAutoSubmit').checked = loadedConfig.draftAutoSubmit !== false;
}

function readForm() {
  return {
    injectHook: $('injectHook').checked,
    injectTokenBudget: normalizeBudget($('injectTokenBudget').value),
    unattendedDrafts: $('unattendedDrafts').checked,
    draftAutoSubmit: $('draftAutoSubmit').checked,
    autoDraftFailures: loadedConfig.autoDraftFailures !== false,
    draftDailyQuota: normalizeQuota(loadedConfig.draftDailyQuota),
  };
}

async function load() {
  try {
    const response = await fetch('/kv');
    applyConfig(await response.json());
  } catch (error) {
    applyConfig({});
    $('status').textContent = '读取设置失败，已使用默认值';
  }
}

async function save() {
  const status = $('status');
  try {
    const response = await fetch('/kv', { method: 'PUT', body: JSON.stringify(readForm()) });
    if (response.status !== 204) throw new Error('HTTP ' + response.status);
    status.textContent = '已保存';
    try {
      new BroadcastChannel('misakanet').postMessage({ type: 'settings-changed', config: readForm() });
    } catch (error) {
      /* 老宿主没有 BroadcastChannel：下次唤醒时自然生效 */
    }
  } catch (error) {
    status.textContent = '保存失败：' + (error && error.message ? error.message : '未知原因');
  }
}

$('save').onclick = save;
void load();
