import { AllStrokesType, CurrentStrokeType } from './strokeTypes';
import { GridCountType, MAX_EDIT_GRID_SIZE } from './gridTypes';

const LEGACY_KEY = `${process.env.domain}${process.env.clientPort}/edit`;
const DRAFT_KEY = `${LEGACY_KEY}/draft`;
const LIBRARY_KEY = `${LEGACY_KEY}/library`;

export type ArtSnapshot = { grid: GridCountType; strokes: CurrentStrokeType };
export type SavedArt = ArtSnapshot & { id: string; name: string; updatedAt: number };

function isPixel(value: unknown): boolean {
    if (typeof value !== 'object' || value === null ||
        !('c' in value) || typeof value.c !== 'number' || !Number.isInteger(value.c) ||
        !('r' in value) || typeof value.r !== 'number' || !Number.isInteger(value.r) ||
        !('mode' in value) || !['draw', 'erase'].includes(String(value.mode))) return false;
    if (!('color' in value) || value.color === undefined || value.color === null) return true;
    if (typeof value.color !== 'object') return false;
    const color = value.color;
    if (!('r' in color) || !('g' in color) || !('b' in color) || !('a' in color)) return false;
    return [color.r, color.g, color.b, color.a].every(part => part === null || (typeof part === 'number' && Number.isFinite(part)));
}

function isSnapshot(value: unknown): value is ArtSnapshot {
    if (typeof value !== 'object' || value === null ||
        !('grid' in value) || typeof value.grid !== 'object' || value.grid === null ||
        !('rowsCount' in value.grid) || typeof value.grid.rowsCount !== 'number' ||
        !Number.isInteger(value.grid.rowsCount) || value.grid.rowsCount < 1 || value.grid.rowsCount > MAX_EDIT_GRID_SIZE ||
        !('colsCount' in value.grid) || typeof value.grid.colsCount !== 'number' ||
        !Number.isInteger(value.grid.colsCount) || value.grid.colsCount < 1 || value.grid.colsCount > MAX_EDIT_GRID_SIZE ||
        !('strokes' in value) || !Array.isArray(value.strokes)) return false;
    return value.strokes.every(isPixel);
}

export function snapshotArt(allStrokes: AllStrokesType, grid: GridCountType): ArtSnapshot {
    const pixels = new Map<string, CurrentStrokeType[number]>();
    for (let i = allStrokes.strokes.length - 1; i >= 0; i--) {
        const stroke = allStrokes.strokes[i].pxl;
        for (let j = stroke.length - 1; j >= 0; j--) {
            const pixel = stroke[j];
            const key = `${pixel.c},${pixel.r}`;
            if (!pixels.has(key)) pixels.set(key, pixel);
        }
    }
    return { grid: { ...grid }, strokes: Array.from(pixels.values()) };
}

export function readLegacyArt(): ArtSnapshot | null {
    const json = localStorage.getItem(LEGACY_KEY);
    if (json === null) return null;
    const strokes: unknown = JSON.parse(json);
    if (!Array.isArray(strokes) || !strokes.every(isPixel)) throw new Error('旧保存データの形式が不正です');
    let rowsCount = 5, colsCount = 5;
    for (const pixel of strokes) {
        rowsCount = Math.max(rowsCount, pixel.r + 1);
        colsCount = Math.max(colsCount, pixel.c + 1);
    }
    if (rowsCount > MAX_EDIT_GRID_SIZE || colsCount > MAX_EDIT_GRID_SIZE) {
        throw new Error('旧保存データの盤面が大きすぎます');
    }
    return { grid: { rowsCount, colsCount }, strokes };
}

export function readArtDraft(): ArtSnapshot | null {
    const json = localStorage.getItem(DRAFT_KEY);
    if (json === null) return readLegacyArt();
    const value: unknown = JSON.parse(json);
    if (!isSnapshot(value)) throw new Error('自動保存データの形式が不正です');
    return value;
}

export function saveArtDraft(snapshot: ArtSnapshot): void {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot));
}

export function readArtLibrary(): SavedArt[] {
    const json = localStorage.getItem(LIBRARY_KEY);
    if (json === null) return [];
    const value: unknown = JSON.parse(json);
    if (!Array.isArray(value) || !value.every(item => isSnapshot(item) &&
        'id' in item && typeof item.id === 'string' &&
        'name' in item && typeof item.name === 'string' &&
        'updatedAt' in item && typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt))) {
        throw new Error('作品一覧の形式が不正です');
    }
    return value as SavedArt[];
}

export function writeArtLibrary(items: SavedArt[]): void {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
}
