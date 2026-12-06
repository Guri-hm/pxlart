'use client'
import { useEffect, useMemo, useState } from 'react';
import { DndContext, useSensor, useSensors, MouseSensor as LibMouseSensor, TouchSensor as LibTouchSensor } from "@dnd-kit/core";
import { Draggable } from './Draggable';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import Grid from '@mui/material/Grid';
import { Droppable } from "./Droppable";
import { CustomizedSnackbars } from '../components/CustomizedSnackbars';
import MsgProvider from '../context/MsgProvider';
import { AlertColor, AlertMessageType } from '../components/alertTypes';
import DeleteDialog from '../components/DeleteDialog';
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import { isNonogramCompleted, readNonogramStatus } from './useNonogramStatus';

//評価部分はクライエント側での読込
//遅延読込しないと、ブラウザのコンソールにエラーが出る
const color = "rgb(" + (~~(256 * Math.random())) + ", " + (~~(256 * Math.random())) + ", " + (~~(256 * Math.random())) + ")";

const theme = createTheme({
    components: {
        // Name of the component
        MuiCard: {
            styleOverrides: {
                // Name of the slot
                root: {
                    // Some CSS
                    userSelect: "none",
                    margin: 1,
                    borderLeft: color,
                    borderLeftWidth: "4px",
                    borderLeftStyle: "solid",
                },
            },
        },
    },
    typography: {
        htmlFontSize: 10,
        fontFamily: [
            'DotGothic16',
        ].join(','),
    }
});

type Props = {
    items: Nonogram[],
}

export type Nonogram = {
    title: string,
    answer: string,
    uuid: string,
    created_at: string,
    id: number,
    view_count: number,
    evaluation: number,
    delete_flag: number,
    rows?: number | null,
    cols?: number | null
}
function shouldHandleEvent(element: HTMLElement | null) {
    let cur = element;

    while (cur) {
        if (cur.dataset && cur.dataset.dndkitDisabledDndFlag) {
            return false;
        }
        cur = cur.parentElement;
    }

    return true;
}

// LibMouseSensor を override してドラッグ無効にする
class MouseSensor extends LibMouseSensor {
    static activators = [
        {
            eventName: "onMouseDown" as const,
            handler: ({ nativeEvent: event }: React.MouseEvent): boolean => {
                return shouldHandleEvent(event.target as HTMLElement);
            },
        },
    ];
}
class TouchSensor extends LibTouchSensor {
    static activators = [
        {
            eventName: "onTouchStart" as const,
            handler: ({ nativeEvent: event }: React.TouchEvent): boolean => {
                return shouldHandleEvent(event.target as HTMLElement);
            },
        },
    ];
}
export default function NonogramCards(params: Props) {
    const [message, setMessage] = useState<AlertMessageType>({ type: AlertColor.info, message: "", open: false });
    const [dialog, setDialog] = useState({
        open: false,
        uuid: '',
    })
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('recent');
    const [statusFilter, setStatusFilter] = useState('all');
    const [removed, setRemoved] = useState<string[]>([]);
    const [playStates, setPlayStates] = useState<Record<string, { started: boolean; completed: boolean }>>({});
    const [storageError, setStorageError] = useState(false);

    useEffect(() => {
        const states: Record<string, { started: boolean; completed: boolean }> = {};
        let failed = false;
        for (const item of params.items) {
            try {
                const saved = readNonogramStatus(item.uuid);
                states[item.uuid] = { started: !!saved && saved.strokes.length > 0, completed: isNonogramCompleted(item.uuid) };
            } catch (error) {
                console.error('プレイ状態を読み込めませんでした', error);
                failed = true;
            }
        }
        setPlayStates(states);
        setStorageError(failed);
    }, [params.items]);

    const items = useMemo(() => {
        const matching = params.items.filter(item => {
            if (removed.includes(item.uuid) || !(item.title ?? '').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) return false;
            const state = playStates[item.uuid];
            if (statusFilter === 'playing') return state?.started;
            if (statusFilter === 'completed') return state?.completed;
            if (statusFilter === 'unplayed') return state && !state.started && !state.completed;
            return true;
        });
        if (sort === 'recent') return matching;
        return [...matching].sort((a, b) => {
            if (sort === 'views') return b.view_count - a.view_count;
            if (sort === 'difficulty') return b.evaluation - a.evaluation;
            return sort === 'oldest' ? Date.parse(a.created_at) - Date.parse(b.created_at) : Date.parse(b.created_at) - Date.parse(a.created_at);
        });
    }, [params.items, removed, query, sort, statusFilter, playStates]);

    const removeDOM = (uuid: string) => {
        setRemoved(previous => [...previous, uuid]);
    }
    const mouseSensor = useSensor(MouseSensor);
    const touchSensor = useSensor(TouchSensor);
    const sensors = useSensors(mouseSensor, touchSensor);

    return (
        <MsgProvider setMsg={setMessage} msg={message}>

            <ThemeProvider theme={theme}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
                    <TextField label="タイトルを検索" value={query} onChange={event => setQuery(event.target.value)} size="small" />
                    <TextField select label="並び替え" value={sort} onChange={event => setSort(event.target.value)} size="small" sx={{ minWidth: 140 }}>
                        <MenuItem value="recent">最近更新された順</MenuItem>
                        <MenuItem value="newest">新しい順</MenuItem>
                        <MenuItem value="oldest">古い順</MenuItem>
                        <MenuItem value="views">閲覧数順</MenuItem>
                        <MenuItem value="difficulty">難易度順</MenuItem>
                    </TextField>
                    <TextField select label="プレイ状態" value={statusFilter} onChange={event => setStatusFilter(event.target.value)} size="small" sx={{ minWidth: 140 }}>
                        <MenuItem value="all">すべて</MenuItem>
                        <MenuItem value="unplayed">未プレイ</MenuItem>
                        <MenuItem value="playing">プレイ途中</MenuItem>
                        <MenuItem value="completed">クリア済み</MenuItem>
                    </TextField>
                </Stack>
                {storageError && <Alert severity="warning">一部のプレイ状態を読み込めませんでした。ブラウザの保存データを確認してください。</Alert>}
                <p>{items.length}件</p>
                <DndContext
                    sensors={sensors}
                    modifiers={[restrictToWindowEdges]}
                    onDragEnd={(event) => {
                        const { over, active } = event;
                        if (over == null || active.data.current == null) {
                            return;
                        }
                        // setMessage({ type: AlertColor.success, message: active.data.current.uuid, open: true })
                        let uuid: string = active.data.current.uuid;
                        setDialog({ open: true, uuid: uuid })
                    }}
                >
                    <Grid container spacing={3} sx={{ padding: 1 }}>
                        {items.map((item: Nonogram) =>
                            <Grid key={item.id} item xs={6} sm={4} md={3}>
                                <Draggable key={item.id} item={item} playState={playStates[item.uuid]} />
                            </Grid >
                        )}
                    </Grid>
                    <CustomizedSnackbars></CustomizedSnackbars>
                    <Droppable id="dropArea"></Droppable>
                </DndContext>
                <DeleteDialog state={dialog} setState={setDialog} event={removeDOM}></DeleteDialog>
            </ThemeProvider>
        </MsgProvider>

    );
};

