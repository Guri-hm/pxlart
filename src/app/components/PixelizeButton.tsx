import { ChangeEvent, Dispatch, SetStateAction, useContext, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Slider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import FileButton from './FileButton';
import PixelizeIcon from './PixelizeIcon';
import { AlertColor } from './alertTypes';
import { AllStrokesType, PxlType } from './strokeTypes';
import { GridCountType, MAX_EDIT_GRID_SIZE } from './gridTypes';
import { Mode } from './modeTypes';
import { MsgContext } from '../context/MsgContext';
import Overlay from './Overlay';

type Props = {
    allStrokes: AllStrokesType;
    setAllStrokes: Dispatch<SetStateAction<AllStrokesType>>;
    setGrid: Dispatch<SetStateAction<GridCountType>>;
    className: string;
};

function isPixelMatrix(value: unknown): value is number[][][] {
    if (!Array.isArray(value) || value.length < 1 || value.length > MAX_EDIT_GRID_SIZE) return false;
    const width = Array.isArray(value[0]) ? value[0].length : 0;
    if (width < 1 || width > MAX_EDIT_GRID_SIZE) return false;
    return value.every(row => Array.isArray(row) && row.length === width &&
        row.every(pixel => Array.isArray(pixel) && pixel.length === 3 &&
            pixel.every(channel => Number.isInteger(channel) && channel >= 0 && channel <= 255)));
}

export default function PixelizeButton({ allStrokes, setAllStrokes, setGrid, className }: Props) {
    const [image, setImage] = useState<File | null>(null);
    const [maxSize, setMaxSize] = useState(30);
    const [uploading, setUploading] = useState(false);
    const { setMsg } = useContext(MsgContext);

    const changeUploadFile = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) setImage(file);
    };

    const upload = async () => {
        if (!image) return;
        const formData = new FormData();
        formData.append('image', image);
        formData.append('max_size', String(maxSize));
        setImage(null);
        setUploading(true);
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/app/pxlart/`, {
                method: 'POST',
                body: formData,
            });
            if (!response.ok) {
                throw new Error(response.status === 413 ? '画像が大きすぎます' : `画像の変換に失敗しました (${response.status})`);
            }
            const result: unknown = await response.json();
            if (typeof result === 'object' && result !== null && 'result' in result && result.result === 'false') {
                throw new Error('message' in result && typeof result.message === 'string' ? result.message : '画像の変換に失敗しました');
            }
            if (!isPixelMatrix(result)) throw new Error('画像の変換結果が不正です');
            if (Math.max(result.length, result[0].length) !== maxSize) {
                throw new Error('指定したサイズに対応していません。サーバーを更新してください');
            }
            const strokes: PxlType[] = [];
            result.forEach((row, r) => row.forEach(([red, green, blue], c) => {
                if (red === 255 && green === 255 && blue === 255) return;
                strokes.push({ c, r, color: { r: red, g: green, b: blue, a: 1 }, mode: Mode.DRAW });
            }));
            setAllStrokes({ strokes: [...allStrokes.strokes, { pxl: strokes }] });
            setGrid({ colsCount: result[0].length, rowsCount: result.length });
            setMsg({ type: AlertColor.success, message: '画像から作成しました', open: true });
        } catch (error) {
            setMsg({ type: AlertColor.error, message: error instanceof Error ? error.message : '画像の変換に失敗しました', open: true });
        } finally {
            setUploading(false);
        }
    };

    return (
        <>
            {uploading && <Overlay />}
            <FileButton className={`primary w-100 ${className}`} name="image" onChange={changeUploadFile} icon={PixelizeIcon} />
            <Dialog open={image !== null} onClose={() => setImage(null)} aria-labelledby="image-size-title">
                <DialogTitle id="image-size-title">画像の変換サイズ</DialogTitle>
                <DialogContent>
                    <Typography id="image-size-label">長い辺：{maxSize}マス（縦横比を維持）</Typography>
                    <Slider aria-labelledby="image-size-label" value={maxSize} min={1} max={MAX_EDIT_GRID_SIZE}
                        valueLabelDisplay="auto" onChange={(_, value) => setMaxSize(Array.isArray(value) ? value[0] : value)} />
                    <Typography variant="body2">お絵描きロジックにするには縦・横を30マス以下にしてください。</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setImage(null)}>キャンセル</Button>
                    <Button onClick={upload} variant="contained">変換</Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
