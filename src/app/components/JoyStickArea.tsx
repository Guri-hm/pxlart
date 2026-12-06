import { Dispatch, SetStateAction, useEffect, useRef } from 'react';
import IconButton from '@mui/material/IconButton';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import { Joystick } from 'react-joystick-component';
import { CursorType } from './Cursors';
import BoardHelp from './BoardHelp';
import { GridCountType } from './gridTypes';
import { Mode, ModeType } from './modeTypes';
import Zoom from './Zoom';
import styles from './joystick.module.css';

type Props = {
    setPan: Dispatch<SetStateAction<CursorType>>;
    zoomRatio: number;
    setZoomRatio: Dispatch<SetStateAction<number>>;
    drawMode: ModeType;
    grid: GridCountType;
    isNonogram?: boolean;
};

const toolNames: Record<string, string> = {
    [Mode.DRAW]: 'ペン',
    [Mode.ERASE]: '消しゴム',
    [Mode.FILL]: '塗りつぶし',
    [Mode.MARK]: '×マーク',
    [Mode.SPUIT]: 'スポイト',
    [Mode.SELECT]: '範囲選択',
    [Mode.MOVE]: '選択範囲の移動',
};

export default function JoyStickArea({ setPan, zoomRatio, setZoomRatio, drawMode, grid, isNonogram = false }: Props) {
    const velocity = useRef({ x: 0, y: 0 });
    const frame = useRef<number | null>(null);
    const previousTime = useRef<number | null>(null);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('[role="dialog"]')) return;
            if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="menu"], [role="menuitem"]')) return;
            const directions: Record<string, CursorType> = {
                ArrowLeft: { x: -40, y: 0 },
                ArrowRight: { x: 40, y: 0 },
                ArrowUp: { x: 0, y: -40 },
                ArrowDown: { x: 0, y: 40 },
            };
            const direction = directions[event.key];
            if (!direction) return;
            event.preventDefault();
            setPan(previous => ({ x: previous.x + direction.x, y: previous.y + direction.y }));
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            if (frame.current !== null) cancelAnimationFrame(frame.current);
        };
    }, [setPan]);

    const move = (event: { x: number | null; y: number | null }) => {
        velocity.current = { x: event.x ?? 0, y: -(event.y ?? 0) };
        if (frame.current !== null) return;
        const tick = (time: number) => {
            const elapsed = previousTime.current === null ? 0 : Math.min(time - previousTime.current, 50);
            previousTime.current = time;
            const { x, y } = velocity.current;
            setPan(previous => ({
                x: previous.x + x * 240 * elapsed / 1000,
                y: previous.y + y * 240 * elapsed / 1000,
            }));
            frame.current = requestAnimationFrame(tick);
        };
        frame.current = requestAnimationFrame(tick);
    };

    const stop = () => {
        if (frame.current !== null) cancelAnimationFrame(frame.current);
        frame.current = null;
        previousTime.current = null;
        velocity.current = { x: 0, y: 0 };
    };

    return (
        <div className={`${styles.joystickArea} ${styles.noPrint} ${isNonogram ? '' : styles.withMenu}`} role="group" aria-label="盤面の表示操作">
            <div className={styles.help}>盤面：横 {grid.colsCount} × 縦 {grid.rowsCount}</div>
            <div className={styles.help}>選択中：{toolNames[drawMode] ?? drawMode}　｜　移動：スティック / 矢印キー</div>
            <div className={styles.controls}>
                <BoardHelp isNonogram={isNonogram} />
                <Zoom zoomRatio={zoomRatio} setZoomRatio={setZoomRatio} />
                <IconButton aria-label="盤面を中央に戻す" title="盤面を中央に戻す" onClick={() => setPan({ x: 0, y: 0 })}>
                    <CenterFocusStrongIcon />
                </IconButton>
                <div aria-label="盤面移動スティック">
                    <Joystick stickSize={32} size={56} move={move} stop={stop} baseColor="#f3f3f3" stickColor="#6e7575" />
                </div>
            </div>
        </div>
    );
}
