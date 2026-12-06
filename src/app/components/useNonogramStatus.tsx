import { StorokesStrageType } from './strokeTypes';

const LEGACY_KEY = `${process.env.domain}${process.env.clientPort}/nonogram`;
const keyFor = (uuid: string) => `${LEGACY_KEY}/${encodeURIComponent(uuid)}`;
const completedKeyFor = (uuid: string) => `${LEGACY_KEY}/completed/${encodeURIComponent(uuid)}`;

function isSavedPixel(pixel: unknown): boolean {
    if (typeof pixel !== 'object' || pixel === null ||
        !('r' in pixel) || !Number.isInteger(pixel.r) || typeof pixel.r !== 'number' || pixel.r < 0 ||
        !('c' in pixel) || !Number.isInteger(pixel.c) || typeof pixel.c !== 'number' || pixel.c < 0 ||
        !('mode' in pixel) || !['draw', 'mark', 'erase'].includes(String(pixel.mode))) return false;
    if (pixel.mode === 'erase') return true;
    if (!('color' in pixel) || typeof pixel.color !== 'object' || pixel.color === null) return false;
    const color = pixel.color;
    if (!('r' in color) || !('g' in color) || !('b' in color) || !('a' in color)) return false;
    return [color.r, color.g, color.b, color.a].every(value => typeof value === 'number' && Number.isFinite(value));
}

function parseStatus(json: string): StorokesStrageType {
    const value: unknown = JSON.parse(json);
    if (typeof value !== 'object' || value === null ||
        !('uuid' in value) || typeof value.uuid !== 'string' ||
        !('count' in value) || typeof value.count !== 'number' || !Number.isFinite(value.count) ||
        ('settings' in value && (typeof value.settings !== 'object' || value.settings === null ||
            !('timeLimit' in value.settings) || typeof value.settings.timeLimit !== 'boolean' ||
            !('autoCheck' in value.settings) || typeof value.settings.autoCheck !== 'boolean')) ||
        !('strokes' in value) || !Array.isArray(value.strokes) ||
        !value.strokes.every(isSavedPixel)) {
        throw new Error('保存データの形式が不正です');
    }
    return value as StorokesStrageType;
}

export function isNonogramCompleted(uuid: string): boolean {
    return localStorage.getItem(completedKeyFor(uuid)) === 'true';
}

export function markNonogramCompleted(uuid: string): void {
    localStorage.setItem(completedKeyFor(uuid), 'true');
}

export function readNonogramStatus(uuid: string): StorokesStrageType | null {
    const current = localStorage.getItem(keyFor(uuid));
    if (current !== null) {
        const status = parseStatus(current);
        if (status.uuid !== uuid) throw new Error('保存データの問題 ID が一致しません');
        return status;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy === null) return null;
    const status = parseStatus(legacy);
    return status.uuid === uuid ? status : null;
}

export function saveNonogramStatus(status: StorokesStrageType): void {
    if (!status.uuid) throw new Error('問題 ID がありません');
    const legacy = localStorage.getItem(LEGACY_KEY);
    const removeLegacy = legacy !== null && parseStatus(legacy).uuid === status.uuid;
    localStorage.setItem(keyFor(status.uuid), JSON.stringify(status));
    if (removeLegacy) {
        localStorage.removeItem(LEGACY_KEY);
    }
}

export function removeNonogramStatus(uuid: string): void {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy !== null && parseStatus(legacy).uuid === uuid) {
        localStorage.removeItem(LEGACY_KEY);
    }
    localStorage.removeItem(keyFor(uuid));
}
