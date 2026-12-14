export const SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1yUBr5wUcgJuRvgdfL6qZuM9OAFpY2UMS9IBzJX911Y8/edit?gid=0#gid=0';

export const DRIVE_FOLDER_URL =
  'https://drive.google.com/drive/folders/1dFQTsTGFzcB7bs-U8zGL4a05gjsYPHxN';

export const GITHUB_REPO_URL = 'https://github.com/dme-wq/rkd-housekeeping-records';

export const RKD_LOGO_URL =
  'https://static.wixstatic.com/media/68b92a_d71e34133826499983234774dea1945b~mv2.png/v1/fill/w_186,h_156,al_c,q_85,usm_0.66_1.00_0.01,enc_avif,quality_auto/RKD-Logo.png';

export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyEwsBdZkFh8uxbPYr1d59q-YGWsPx1BtKsSiGUUanGECuIJtgpHxBjxKTRM-AULLIWZA/exec';

export const DEFAULT_SWEEPERS = ['Ramesh', 'Kela', 'Bali', 'Kanwar Bhan Ji'];

export const DEFAULT_TASK_SUGGESTIONS = [
  'Floor Cleaning',
  'Department Cleaning',
  'Washroom Sanitization',
  'Corridor Mopping',
  'Dusting & Trash Collection',
  'Glass & Door Cleaning',
  'Lobby & Reception Cleaning',
];

const STORAGE_GAS_URL_KEY = 'rkd_hk_gas_webapp_url';
const STORAGE_SWEEPER_TASKS_KEY = 'rkd_hk_sweeper_tasks_v1';

export function getGasWebAppUrl(): string {
  const fromLocal = localStorage.getItem(STORAGE_GAS_URL_KEY);
  if (fromLocal === '__DEMO__') return '';
  if (fromLocal && fromLocal.trim()) return fromLocal.trim();
  const fromEnv = (import.meta.env.VITE_GAS_WEBAPP_URL as string | undefined) || '';
  return fromEnv.trim() || DEFAULT_GAS_WEBAPP_URL;
}

export function setGasWebAppUrl(url: string): void {
  const trimmed = url.trim();
  if (trimmed === '__DEMO__') {
    localStorage.setItem(STORAGE_GAS_URL_KEY, '__DEMO__');
  } else if (trimmed) {
    localStorage.setItem(STORAGE_GAS_URL_KEY, trimmed);
  } else {
    localStorage.removeItem(STORAGE_GAS_URL_KEY);
  }
}

export function getStoredSweeperTasks(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_SWEEPER_TASKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

export function rememberSweeperTask(sweeperName: string, task: string): void {
  const cleanSweeper = sweeperName.trim();
  const cleanTask = task.trim();
  if (!cleanSweeper || !cleanTask) return;

  const map = getStoredSweeperTasks();
  const existing = map[cleanSweeper] || [];
  const filtered = existing.filter((t) => t.toLowerCase() !== cleanTask.toLowerCase());
  map[cleanSweeper] = [cleanTask, ...filtered].slice(0, 15);
  try {
    localStorage.setItem(STORAGE_SWEEPER_TASKS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}
