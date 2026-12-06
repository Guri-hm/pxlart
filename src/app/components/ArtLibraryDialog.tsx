import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { SavedArt } from './usePxlStatus';

type Props = {
    open: boolean;
    items: SavedArt[];
    onClose: () => void;
    onSave: (name: string) => boolean;
    onLoad: (id: string) => void;
    onOverwrite: (id: string) => void;
    onDelete: (id: string) => void;
    hasLegacy: boolean;
    onLoadLegacy: () => void;
};

export default function ArtLibraryDialog(props: Props) {
    const [name, setName] = useState('');
    const [confirmation, setConfirmation] = useState<{ action: 'load' | 'overwrite' | 'delete' | 'legacy'; id: string } | null>(null);
    const confirm = () => {
        if (!confirmation) return;
        if (confirmation.action === 'load') props.onLoad(confirmation.id);
        if (confirmation.action === 'overwrite') props.onOverwrite(confirmation.id);
        if (confirmation.action === 'delete') props.onDelete(confirmation.id);
        if (confirmation.action === 'legacy') props.onLoadLegacy();
        setConfirmation(null);
    };
    const labels = {
        load: '現在の作業内容を置き換えて読み込みますか？',
        overwrite: 'この作品を現在の作業内容で上書きしますか？',
        delete: 'この作品を削除しますか？',
        legacy: '現在の作業内容を旧一時保存で置き換えますか？',
    };
    return (
        <>
            <Dialog open={props.open} onClose={props.onClose} fullWidth maxWidth="sm" aria-labelledby="art-library-title">
                <DialogTitle id="art-library-title">作品の保存・読み込み</DialogTitle>
                <DialogContent>
                    <Typography>作品はこのブラウザに保存されます。作業中の絵は別に自動保存されます。</Typography>
                    <TextField label="作品名" value={name} onChange={event => setName(event.target.value)} inputProps={{ maxLength: 50 }} fullWidth margin="normal" />
                    <Button variant="contained" disabled={!name.trim()} onClick={() => { if (props.onSave(name.trim())) setName(''); }}>新しい作品として保存</Button>
                    {props.hasLegacy && <div><Button onClick={() => setConfirmation({ action: 'legacy', id: '' })}>旧一時保存を読み込む</Button></div>}
                    {props.items.length === 0 && <Typography sx={{ mt: 2 }}>保存した作品はありません。</Typography>}
                    {props.items.map(item => (
                        <div key={item.id} style={{ marginTop: 16 }}>
                            <Typography>{item.name}（{item.grid.colsCount} × {item.grid.rowsCount}）</Typography>
                            <Typography variant="caption">{new Date(item.updatedAt).toLocaleString()}</Typography>
                            <div>
                                <Button onClick={() => setConfirmation({ action: 'load', id: item.id })}>読み込む</Button>
                                <Button onClick={() => setConfirmation({ action: 'overwrite', id: item.id })}>上書き</Button>
                                <Button color="error" onClick={() => setConfirmation({ action: 'delete', id: item.id })}>削除</Button>
                            </div>
                        </div>
                    ))}
                </DialogContent>
                <DialogActions><Button onClick={props.onClose}>閉じる</Button></DialogActions>
            </Dialog>
            <Dialog open={confirmation !== null} onClose={() => setConfirmation(null)} aria-labelledby="art-confirm-title">
                <DialogTitle id="art-confirm-title">{confirmation && labels[confirmation.action]}</DialogTitle>
                <DialogActions>
                    <Button onClick={() => setConfirmation(null)}>キャンセル</Button>
                    <Button onClick={confirm} variant="contained">実行</Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
