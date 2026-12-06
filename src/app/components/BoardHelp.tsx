import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';

export default function BoardHelp({ isNonogram }: { isNonogram: boolean }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <IconButton aria-label="操作方法" title="操作方法" onClick={() => setOpen(true)}>
                <HelpOutlineIcon />
            </IconButton>
            <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby="board-help-title">
                <DialogTitle id="board-help-title">操作方法</DialogTitle>
                <DialogContent>
                    {isNonogram ? (
                        <ul>
                            <li>数字をヒントに、ペンでマスを塗ります。</li>
                            <li>塗らないマスには×マークを付けられます。消しゴムで取り消せます。</li>
                            <li>間違ったマスを塗ると残り時間が減ります。一時保存で途中経過を保存できます。</li>
                        </ul>
                    ) : (
                        <ul>
                            <li>ペン、塗りつぶし、消しゴムなどを選んでドット絵を描きます。</li>
                            <li>サイズ変更で縦・横を100マスまで設定できます。</li>
                            <li>「絵を拡大・縮小」では縦横比を維持してマス数を変えます。縮小すると細部は失われます。</li>
                            <li>お絵描きロジックにするには縦・横を30マス以下にしてください。</li>
                            <li>Ctrl+Z で取り消し、Ctrl+Y または Ctrl+Shift+Z でやり直しできます。</li>
                        </ul>
                    )}
                    <p>拡大・縮小ボタンで表示を調整し、スティックまたは矢印キーで盤面を移動できます。中央に戻すボタンで移動をリセットできます。</p>
                </DialogContent>
                <DialogActions><Button onClick={() => setOpen(false)}>閉じる</Button></DialogActions>
            </Dialog>
        </>
    );
}
