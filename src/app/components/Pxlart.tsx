"use client";
import { Dispatch, SetStateAction, useState, useRef, useEffect } from 'react';
import GridCanvas from '../components/GridCanvas';
import BgCanvas from '../components/BgCanvas';
import { InfoArea } from '../components/InfoArea';
import { getDictRGBA, getHex, invertColor } from '../components/rgba';
import { coordinate } from "../components/GetPositionInfo";
import { CursorType } from '../components/Cursors';
import ColorPicker from '../components/ColorPicker';
import Sliders from '../components/PxlSliders';
import EraserIcon from '../components/EraserIcon';
import NonogramIcon from '../components/NonogramIcon';
import PngIcon from '../components/PngIcon';
import CsvIcon from '../components/CsvIcon';
import useResizeObserver from '../components/useResizeObserver';
import UploadButton from '../components/PixelizeButton';
import { AlertColor, AlertMessageType } from '../components/alertTypes';
import { CustomizedSnackbars } from '../components/CustomizedSnackbars';
import useWindowSize from '../hooks/useWindowSize';
import IconButton from '@mui/material/IconButton';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import ModeIcon from '@mui/icons-material/Mode';
import InfoIcon from '@mui/icons-material/Info';
import RestartAltSharpIcon from '@mui/icons-material/RestartAltSharp';
import Tooltip from '@mui/material/Tooltip';
import Checkbox from '@mui/material/Checkbox';
import GridOffIcon from '@mui/icons-material/GridOff';
import GridOnIcon from '@mui/icons-material/GridOn';
import Radio from '@mui/material/Radio';
import FormatColorFillIcon from '@mui/icons-material/FormatColorFill';
import Card from '@mui/material/Card';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import { Mode, ModeType } from '../components/modeTypes'
import { ColorType, AllStrokesType, CurrentStrokeType, PxlArrayType, PxlType } from '../components/strokeTypes'
import { GridCountType, defaultPxlSize, CanvasWrapper, MAX_NONOGRAM_GRID_SIZE } from '../components/gridTypes'
import BinarizationDialog from '../components/BinarizationDialog';
import ResetDialog from '../components/ResetDialog';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { ArtSnapshot, SavedArt, readArtDraft, readArtLibrary, readLegacyArt, saveArtDraft, snapshotArt, writeArtLibrary } from './usePxlStatus';
import ArtLibraryDialog from './ArtLibraryDialog';
import useStrokes, { blackColor, Trasparent } from '../hooks/useStrokes';
import PxlArtCanvas from './PxlArtCanvas';
import JoyStickArea from './JoyStickArea';
import MsgProvider from '../context/MsgProvider';
import styles from "./icon.module.css";
import CloseIcon from '@mui/icons-material/Close';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import SpeedDial from '@mui/material/SpeedDial';
import SpeedDialIcon from '@mui/material/SpeedDialIcon';
import SpeedDialAction from '@mui/material/SpeedDialAction';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import BackupIcon from '@mui/icons-material/Backup';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import Utils from '../utils/utils';
import ColorizeIcon from '@mui/icons-material/Colorize';
import TabUnselectedIcon from '@mui/icons-material/TabUnselected';
import SettingsOverscanIcon from '@mui/icons-material/SettingsOverscan';
import Brightness1Icon from '@mui/icons-material/Brightness1';
import Brightness5Icon from '@mui/icons-material/Brightness5';
import ContrastIcon from '@mui/icons-material/Contrast';
import GrayscaleDialog from './GrayscaleDialog';
import CsvDialog from './CsvDialog';


export default function Pxlart() {

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { clearCanvas, getCtx, getPxlColor, drawAllstroke, getCsvUrl } = useStrokes();
  type pickerState = {
    displayColorPicker: boolean;
    color: ColorType;
    cursorHoverColor: ColorType;
  };
  const [pickerState, setPickerState] = useState<pickerState>({
    displayColorPicker: false,
    color: blackColor,
    cursorHoverColor: Trasparent
  })

  const [colorList, setColorList] = useState<string[]>([]);
  const [whiteTheme, setWhiteTheme] = useState<boolean>(true);
  const [themeMode, setThemeMode] = useState<string>("#f7f7f7");
  const [gridVisible, setGridVisible] = useState<boolean>(true);
  const [infoVisible, setInfoVisible] = useState<boolean>(false);
  const [zoomRatio, setZoomRatio] = useState<number>(1);
  const [transformOrigin, setTransformOrigin] = useState<CursorType>({ x: 0, y: 0 });
  const [pan, setPan] = useState<CursorType>({ x: 0, y: 0 });
  const [canvasPoint, setCanvasPoint] = useState<coordinate>({ offsetX: 0, offsetY: 0 });
  const [col, setCol] = useState<number>(0);
  const [row, setRow] = useState<number>(0);
  const [grid, setGrid] = useState<GridCountType>({ rowsCount: 20, colsCount: 20 });
  const [pxlSize, setPxlSize] = useState<number>(defaultPxlSize);
  const [openReset, setOpenReset] = useState(false)
  const [openBinarization, setOpenBinarization] = useState(false)
  const [openGrayscale, setOpenGrayscale] = useState(false)
  const [openCsvDialog, setOpenCsvDialog] = useState(false)
  const [storageReady, setStorageReady] = useState(false);
  const [draftAvailable, setDraftAvailable] = useState(true);
  const [draftReadFailed, setDraftReadFailed] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<ArtSnapshot | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryAvailable, setLibraryAvailable] = useState(true);
  const [library, setLibrary] = useState<SavedArt[]>([]);
  const [hasLegacy, setHasLegacy] = useState(false);
  const [message, setMessage] = useState<AlertMessageType>({ type: AlertColor.info, message: "", open: false });
  const [wrapperSize, setWrapperSize] = useState<CanvasWrapper>();
  const [drawMode, setMode] = useState<ModeType>(Mode.DRAW);
  const [allStrokes, setAllStrokesState] = useState<AllStrokesType>({ strokes: [] });
  // undo したストローク情報を保存
  const [undoStrokes, setUndoStrokes] = useState<AllStrokesType>({
    strokes: []
  });
  const setAllStrokes: Dispatch<SetStateAction<AllStrokesType>> = (value) => {
    setAllStrokesState(value);
    setUndoStrokes({ strokes: [] });
  };
  const [open, setOpen] = useState(false);
  const { yyyyMMddHHmmss } = Utils();
  const handleOpen = () => setOpen(true);
  const handleClose = () => setOpen(false);
  useEffect(() => {
    // HTML と BODY に対してスタイルを動的に適用
    document.documentElement.style.touchAction = 'none';
    document.body.style.touchAction = 'none';

    // クリーンアップ関数で元に戻す
    return () => {
      document.documentElement.style.touchAction = '';
      document.body.style.touchAction = '';
    };
  }, []);

  // キーボードショートカット: Ctrl+Z → undo / Ctrl+Y or Ctrl+Shift+Z → redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((!e.ctrlKey && !e.metaKey) || e.altKey || document.querySelector('[role="dialog"]')) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'y' && !e.shiftKey) || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [allStrokes, undoStrokes, pxlSize]);
  useEffect(() => {
    try {
      const draft = readArtDraft();
      if (draft && (draft.strokes.length > 0 || draft.grid.rowsCount !== 20 || draft.grid.colsCount !== 20)) setPendingDraft(draft);
    } catch (error) {
      console.error('作業中の絵を読み込めませんでした', error);
      setDraftAvailable(false);
      setDraftReadFailed(true);
      setMessage({ type: AlertColor.error, message: '自動保存データを読み込めません。上書きを防ぐため自動保存を停止しました。', open: true });
    } finally {
      setStorageReady(true);
    }
    try {
      setLibrary(readArtLibrary());
    } catch (error) {
      console.error('作品一覧を読み込めませんでした', error);
      setLibraryAvailable(false);
      setMessage({ type: AlertColor.error, message: '作品一覧を読み込めません。保存データは変更していません。', open: true });
    }
    try {
      setHasLegacy(readLegacyArt() !== null);
    } catch (error) {
      console.error('旧一時保存を読み込めませんでした', error);
      setMessage({ type: AlertColor.error, message: '旧一時保存を読み込めません。保存データは変更していません。', open: true });
    }
  }, []);

  const persistDraft = (snapshot: ArtSnapshot) => {
    try {
      saveArtDraft(snapshot);
      setDraftAvailable(true);
      return true;
    } catch (error) {
      console.error('作業中の絵を保存できませんでした', error);
      setDraftAvailable(false);
      setMessage({ type: AlertColor.error, message: '自動保存できません。ブラウザの保存容量や設定を確認してください。', open: true });
      return false;
    }
  };

  useEffect(() => {
    if (!storageReady || !draftAvailable || pendingDraft) return;
    persistDraft(snapshotArt(allStrokes, grid));
  }, [storageReady, draftAvailable, pendingDraft, allStrokes, grid]);

  const applySnapshot = (snapshot: ArtSnapshot) => {
    const restored: AllStrokesType = { strokes: snapshot.strokes.length ? [{ pxl: snapshot.strokes }] : [] };
    clearCanvas(canvasRef);
    drawAllstroke(canvasRef, restored, pxlSize);
    setAllStrokes(restored);
    setGrid(snapshot.grid);
    setZoomRatio(1);
    setPan({ x: 0, y: 0 });
  };

  const restoreDraft = () => {
    if (!pendingDraft) return;
    applySnapshot(pendingDraft);
    setPendingDraft(null);
    setMessage({ type: AlertColor.success, message: '作業中の絵を復元しました', open: true });
  };

  const startFresh = () => {
    if (!persistDraft({ grid: { rowsCount: 20, colsCount: 20 }, strokes: [] })) return;
    setPendingDraft(null);
  };

  const saveLibrary = (name: string): boolean => {
    try {
      const current = readArtLibrary();
      let id: string;
      do { id = `${Date.now()}-${Math.random().toString(36).slice(2)}`; } while (current.some(item => item.id === id));
      const next = [{ ...snapshotArt(allStrokes, grid), id, name, updatedAt: Date.now() }, ...current];
      writeArtLibrary(next);
      setLibrary(next);
      setMessage({ type: AlertColor.success, message: '作品を保存しました', open: true });
      return true;
    } catch (error) {
      console.error('作品を保存できませんでした', error);
      setMessage({ type: AlertColor.error, message: '作品を保存できません。保存容量や設定を確認してください。', open: true });
      return false;
    }
  };

  const updateLibrary = (id: string, action: 'load' | 'overwrite' | 'delete') => {
    try {
      const current = readArtLibrary();
      const item = current.find(art => art.id === id);
      if (!item) throw new Error('作品が見つかりません');
      if (action === 'load') {
        applySnapshot(item);
        setLibraryOpen(false);
        setMessage({ type: AlertColor.success, message: '作品を読み込みました', open: true });
        return;
      }
      const next = action === 'delete' ? current.filter(art => art.id !== id) :
        current.map(art => art.id === id ? { ...art, ...snapshotArt(allStrokes, grid), updatedAt: Date.now() } : art);
      writeArtLibrary(next);
      setLibrary(next);
      setMessage({ type: AlertColor.success, message: action === 'delete' ? '作品を削除しました' : '作品を上書きしました', open: true });
    } catch (error) {
      console.error('作品を操作できませんでした', error);
      setMessage({ type: AlertColor.error, message: '作品を操作できません。保存データやブラウザの設定を確認してください。', open: true });
    }
  };

  const loadLegacyArt = () => {
    try {
      const legacy = readLegacyArt();
      if (!legacy) throw new Error('旧一時保存がありません');
      applySnapshot(legacy);
      setLibraryOpen(false);
      setMessage({ type: AlertColor.success, message: '旧一時保存を読み込みました', open: true });
    } catch (error) {
      console.error('旧一時保存を読み込めませんでした', error);
      setMessage({ type: AlertColor.error, message: '旧一時保存を読み込めません。', open: true });
    }
  };

  useEffect(() => {

    addNewColor(`rgba(${pickerState.color.r}, ${pickerState.color.g}, ${pickerState.color.b}, ${pickerState.color.a})`)

  }, [pickerState.color]);

  const handleThemeModeChange = (isWhiteMode: boolean) => {
    if (isWhiteMode) {
      setThemeMode("#f7f7f7");
    } else {
      setThemeMode("#131313");
    }
    setWhiteTheme(isWhiteMode);
  };

  const handleModeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMode(event.target.value);
  };
  const handleModeClick = (event: any) => {
    //React.MouseEvent<HTMLInputElement>にするとtarget.valueが存在しないと警告される
    drawMode == Mode.SELECT ? event.target.value = Mode.DRAW : "";
    drawMode == Mode.MOVE ? event.target.value = Mode.SELECT : "";

    setMode(event.target.value);
  };

  const addNewColor = (rgba: string) => {
    // colorList の最後尾の要素を取得
    const lastColor = colorList[colorList.length - 1];

    // 最後尾の要素が rgba と同じでない場合のみ追加
    if (lastColor !== rgba) {
      if (colorList.length > 5) {
        colorList.shift();
      }
      setColorList([...colorList, rgba]);
    }
  }

  type ColorResult = {
    hex: string;
    rgb: {
      a: number;
      r: number;
      g: number;
      b: number;
    };
  };
  // const changeTextColor = (color: ColorResult) => {
  //   // setPickerState({ ...pickerState, color: color.rgb });
  // }

  const handleClickOpen = () => {
    setOpenReset(true);
  };

  const theme = createTheme({
    typography: {
      htmlFontSize: 10,
      fontFamily: [
        'DotGothic16',
      ].join(','),
    }
  });

  const resetStrokes = () => {
    clearCanvas(canvasRef);
    setAllStrokes({ strokes: [] });
    setGrid({ colsCount: 20, rowsCount: 20 });
    setZoomRatio(1);
    setPan({ x: 0, y: 0 });
  }

  const divElm = useRef<HTMLDivElement>(null)
  const handleResize = (entries: any) => {
    //この関数内の処理は初期レンダリング時の内容が継続するため、関数外で変化した値が反映されない
    const width = divElm.current!.clientWidth;
    const height = divElm.current!.clientHeight;
    setWrapperSize({ width: width, height: height });
  }
  useResizeObserver([divElm], handleResize);

  const [winWidth, winHeight] = useWindowSize();


  const handleValueChange = (event: React.SyntheticEvent, newValue: string) => {
    const rgba: ColorType | null = getDictRGBA(newValue);
    if (rgba == null) {
      return;
    }
    setPickerState({ ...pickerState, color: rgba });
  };
  const InitializeBinalizationDialog = () => {
    if (grid.rowsCount > MAX_NONOGRAM_GRID_SIZE || grid.colsCount > MAX_NONOGRAM_GRID_SIZE) {
      setMessage({ type: AlertColor.warning, message: `お絵描きロジックは縦・横ともに${MAX_NONOGRAM_GRID_SIZE}マス以下です。サイズを変更してください。`, open: true });
      return;
    }
    setOpenBinarization(true);
  };
  const InitializeGrayscaleDialog = () => {
    setOpenGrayscale(true);
  };
  const exportCsv = () => {
    try {
      const url: string = getCsvUrl(canvasRef, allStrokes, grid, pxlSize);
      let link = document.createElement("a");
      link.href = url;
      link.download = `${yyyyMMddHHmmss()}.csv`;
      link.click();
    }
    catch (error) {
      if (error instanceof Error) {
        setMessage({ type: AlertColor.error, message: error.message, open: true })
      } else {
        setMessage({ type: AlertColor.error, message: "予期しないエラーが発生しました", open: true })
      }
    }
  };

  const importCsv = (importedStrokes: AllStrokesType, importedGrid: GridCountType) => {
    clearCanvas(canvasRef);
    drawAllstroke(canvasRef, importedStrokes, pxlSize);
    setAllStrokes(importedStrokes);
    setGrid(importedGrid);
    setUndoStrokes({ strokes: [] });
    setMessage({ type: AlertColor.success, message: "CSVから読み込みました", open: true });
  };

  const scaleArt = (maxSize: number) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setMessage({ type: AlertColor.error, message: "盤面を取得できません", open: true });
      return;
    }
    const scale = maxSize / Math.max(grid.colsCount, grid.rowsCount);
    const newGrid = {
      colsCount: Math.max(1, Math.round(grid.colsCount * scale)),
      rowsCount: Math.max(1, Math.round(grid.rowsCount * scale)),
    };
    if (newGrid.colsCount === grid.colsCount && newGrid.rowsCount === grid.rowsCount) return;
    const ctx = getCtx(canvas);
    const pixels: PxlType[] = [];
    for (let r = 0; r < newGrid.rowsCount; r++) {
      for (let c = 0; c < newGrid.colsCount; c++) {
        const source = {
          c: Math.floor((c + 0.5) * grid.colsCount / newGrid.colsCount),
          r: Math.floor((r + 0.5) * grid.rowsCount / newGrid.rowsCount),
        };
        const color = getPxlColor(ctx, source, pxlSize);
        if (color.a > 0) pixels.push({ c, r, color, mode: Mode.DRAW });
      }
    }
    setAllStrokes({
      strokes: [{ pxl: pixels, resize: { previousStrokes: allStrokes.strokes, previousGrid: grid, newGrid } }],
    });
    setGrid(newGrid);
  };

  const saveAsImage = () => {
    let link = document.createElement("a");
    link.href = canvasRef.current!.toDataURL("image/png");
    link.download = `${yyyyMMddHHmmss()}.png`;
    link.click();
    setMessage({ type: AlertColor.success, message: "画像として保存します", open: true })
  };

  //取り消し
  const undo = () => {
    if (allStrokes.strokes.length == 0) {
      return;
    }
    const lastStroke = allStrokes.strokes.slice(-1)[0];
    const nowUndoStrokes = undoStrokes.strokes;
    setUndoStrokes({
      strokes: [...nowUndoStrokes, lastStroke]
    });

    if (lastStroke.resize) {
      setAllStrokesState({ strokes: lastStroke.resize.previousStrokes });
      setGrid(lastStroke.resize.previousGrid);
      return;
    }
    clearCanvas(canvasRef);
    // すべてのストローク情報から最後の配列を取り除く
    const newAllStrokes: AllStrokesType = {
      strokes: allStrokes.strokes.slice(0, -1)
    };

    drawAllstroke(canvasRef, newAllStrokes, pxlSize);

    // 最新のすべてのストローク情報を保存
    setAllStrokesState({ strokes: [...newAllStrokes.strokes] });
  };


  const redo = () => {

    if (undoStrokes.strokes.length == 0) return;

    const lastStroke = undoStrokes.strokes.slice(-1)[0];

    // undoStrokes の一番後ろのストロークを削除する
    const newUndoStrokes = undoStrokes.strokes.slice(0, -1);
    setUndoStrokes({ strokes: [...newUndoStrokes] });

    if (lastStroke.resize) {
      setAllStrokesState({ strokes: [lastStroke] });
      setGrid(lastStroke.resize.newGrid);
    } else {
      drawAllstroke(canvasRef, { strokes: [lastStroke] }, pxlSize);
      setAllStrokesState({ strokes: [...allStrokes.strokes, lastStroke] });
    }
  };

  const [showSubMenu, setShowSubMenu] = useState(false);

  const actions = [
    {
      icon: <ColorLensIcon />, name: '色', action: () => {
        setPickerState({ ...pickerState, displayColorPicker: !pickerState.displayColorPicker })
      }
    },
    {
      icon: <ModeIcon />, name: 'ペン', action: () => {
        setMode(Mode.DRAW);
      }
    },
    {
      icon: <FormatColorFillIcon />, name: '塗りつぶし', action: () => {
        setMode(Mode.FILL);
      }
    },
    {
      icon: <EraserIcon />, name: '消しゴム', action: () => {
        setMode(Mode.ERASE);
      }
    },
    {
      icon: <BackupIcon />, name: '作品の保存・読込', action: () => {
        setLibraryOpen(true);
      }
    },
    {
      icon: <MoreHorizIcon />, name: 'すべて表示', action: () => {
        setShowSubMenu((prev) => !prev);
      }
    },
  ];


  return (
    <>
      <MsgProvider setMsg={setMessage} msg={message}>
        <ThemeProvider theme={theme}>
          {!draftAvailable && <Alert severity="error" action={!draftReadFailed && <Button onClick={() => persistDraft(snapshotArt(allStrokes, grid))}>再試行</Button>}>作業中の絵の自動保存が停止しています。</Alert>}
          <InfoArea visible={infoVisible} setVisible={setInfoVisible} zoomRatio={zoomRatio} canvasPoint={canvasPoint} col={col} row={row} color={pickerState.cursorHoverColor} />
          <div className='d-flex f-grow-1' style={{ backgroundColor: themeMode }}>
            <div className={`slide-menu-wrapper ${showSubMenu ? "show" : ""}`}>
              <div className="slide-menu">
                <Card className="toolBox grid" style={{ height: winHeight - 200 }} variant="outlined">

                  <ColorPicker color={pickerState.color}
                    addNewColor={addNewColor} state={pickerState} setState={setPickerState} />
                  <Tooltip arrow title="ペン" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="pen" control={<Radio
                        checked={drawMode === Mode.DRAW}
                        onChange={handleModeChange}
                        value={Mode.DRAW}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.DRAW }}
                        icon={<ModeIcon />}
                        checkedIcon={<ModeIcon color="primary" />}
                        className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>ペン</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="塗りつぶし" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="fill" control={<Radio
                        checked={drawMode === Mode.FILL}
                        onChange={handleModeChange}
                        value={Mode.FILL}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.FILL }}
                        icon={<FormatColorFillIcon />}
                        checkedIcon={<FormatColorFillIcon color="primary" />} className={styles.iconStyle} />} label={<Typography className={styles.dMdNone}>塗りつぶし</Typography>} />

                    </div>
                  </Tooltip>
                  <Tooltip arrow title="消しゴム" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="erase" control={<Radio
                        checked={drawMode === Mode.ERASE}
                        onChange={handleModeChange}
                        value={Mode.ERASE}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.ERASE }}
                        icon={<EraserIcon />}
                        checkedIcon={<EraserIcon colorName="primary" />} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>消しゴム</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="スポイトツール" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="spuit" control={<Radio
                        checked={drawMode === Mode.SPUIT}
                        onChange={handleModeChange}
                        value={Mode.SPUIT}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.SPUIT }}
                        icon={<ColorizeIcon />}
                        checkedIcon={<ColorizeIcon color="primary" />} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>スポイトツール</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="範囲選択" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="select" control={<Radio
                        checked={drawMode === Mode.SELECT || drawMode === Mode.MOVE}
                        onClick={handleModeClick}
                        value={Mode.SELECT}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.SELECT }}
                        icon={<TabUnselectedIcon />}
                        checkedIcon={<TabUnselectedIcon color="primary" />} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>範囲選択</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="移動ツール" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="move" control={<Radio
                        disabled={!(drawMode === Mode.SELECT || drawMode === Mode.MOVE)}
                        checked={drawMode === Mode.MOVE}
                        onClick={() => setMode(drawMode === Mode.MOVE ? Mode.SELECT : Mode.MOVE)}
                        value={Mode.MOVE}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.MOVE }}
                        icon={<SettingsOverscanIcon />}
                        checkedIcon={<SettingsOverscanIcon color="primary" />} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>移動ツール</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="取り消し" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="undo" control={<IconButton aria-label="undo" onClick={() => undo()} className={styles.iconStyle}>
                        <UndoIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>取り消し</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="やり直し" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="redo" control={<IconButton aria-label="redo" onClick={() => redo()} className={styles.iconStyle}>
                        <RedoIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>やり直し</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="リセット" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="reset" control={<IconButton aria-label="reset" onClick={() => handleClickOpen()} className={styles.iconStyle}>
                        <RestartAltSharpIcon color="error" />
                      </IconButton>} label={<Typography className={styles.dMdNone}>リセット</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="グリッド表示" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="grid" control={<Checkbox aria-label="grid"
                        icon={<GridOffIcon />}
                        checkedIcon={<GridOnIcon />} checked={gridVisible} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setGridVisible(event.target.checked)} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>グリッド表示</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="テーマ" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="theme" control={<Checkbox aria-label="theme"
                        icon={<Brightness1Icon />}
                        checkedIcon={<Brightness5Icon />} checked={whiteTheme} onChange={(event: React.ChangeEvent<HTMLInputElement>) => handleThemeModeChange(event.target.checked)} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>テーマ</Typography>} />
                    </div>
                  </Tooltip>
                  <Sliders grid={grid} setGrid={setGrid} className={styles.iconStyle} onScale={scaleArt} />
                  <Tooltip arrow title="画像から作成" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="pixelize" control={<UploadButton allStrokes={allStrokes} setAllStrokes={setAllStrokes} setGrid={setGrid} className={styles.iconStyle}></UploadButton>} label={<Typography className={styles.dMdNone}>画像から作成</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="作品を保存" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="save" control={<IconButton aria-label="作品を保存" onClick={() => setLibraryOpen(true)} className={styles.iconStyle}>
                        <BackupIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>作品を保存</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="保存した作品" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="load" control={<IconButton aria-label="保存した作品" onClick={() => setLibraryOpen(true)} className={styles.iconStyle}>
                        <CloudDownloadIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>保存した作品</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="PNG形式で保存" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="saveAsImage" control={<IconButton aria-label="saveAsImage" onClick={() => saveAsImage()} className={styles.iconStyle}>
                        <PngIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>PNG形式で保存</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="CSV" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="csv" control={<IconButton aria-label="csv" onClick={() => setOpenCsvDialog(true)} className={styles.iconStyle}>
                        <CsvIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>CSV</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="白黒変換" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="grayscale" control={<IconButton aria-label="grayscale" onClick={() => InitializeGrayscaleDialog()} className={styles.iconStyle}>
                        <ContrastIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>白黒変換</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="お絵描きロジック変換" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="nonogram" control={<IconButton aria-label="binarization" onClick={() => InitializeBinalizationDialog()} className={styles.iconStyle}>
                        <NonogramIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>お絵描きロジック変換</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="情報" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="info" control={<Checkbox aria-label="info"
                        icon={<InfoIcon />}
                        checkedIcon={<InfoIcon />} checked={infoVisible} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setInfoVisible(event.target.checked)} className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>情報</Typography>} />
                    </div>
                  </Tooltip>
                </Card>
                <IconButton aria-label="close" onClick={() => setShowSubMenu(false)} className={`${styles.iconStyleForSlider} ${styles.closeIcon} ${styles.largeIcon} ${styles.dMdNone}`}>
                  <CloseIcon />
                </IconButton>
              </div>
            </div>
            <div className="pxl-container f-grow-1" ref={divElm} >

              <div className="board-layer" style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}>
                <BgCanvas grid={grid} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} bgColor="" transformOrigin={transformOrigin} />
                <PxlArtCanvas canvasRef={canvasRef} grid={grid} drawMode={drawMode} pxlSize={pxlSize} rgba={pickerState.color} setPickerState={setPickerState} setCol={setCol} setRow={setRow} setCanvasPoint={setCanvasPoint} setAllStrokes={setAllStrokes} allStrokes={allStrokes} canvasPoint={canvasPoint} zoomRatio={zoomRatio} setZoomRatio={setZoomRatio} setPxlSize={setPxlSize} wrapperSize={wrapperSize} setTransformOrigin={setTransformOrigin} transformOrigin={transformOrigin} col={col} row={row} />
                <GridCanvas grid={grid} visible={gridVisible} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} transformOrigin={transformOrigin} />
              </div>
              <div className={styles.quickTools} role="group" aria-label="よく使う操作">
                <IconButton size="small" aria-label="色を変更" title="色を変更"
                  onClick={() => setPickerState(previous => ({ ...previous, displayColorPicker: !previous.displayColorPicker }))}>
                  <ColorLensIcon style={{ color: getHex(pickerState.color) }} />
                </IconButton>
                <IconButton size="small" aria-label="ペンに切り替え" title="ペン" aria-pressed={drawMode === Mode.DRAW}
                  color={drawMode === Mode.DRAW ? 'primary' : 'default'} onClick={() => setMode(Mode.DRAW)}>
                  <ModeIcon />
                </IconButton>
                <IconButton size="small" aria-label="消しゴムに切り替え" title="消しゴム" aria-pressed={drawMode === Mode.ERASE}
                  color={drawMode === Mode.ERASE ? 'primary' : 'default'} onClick={() => setMode(Mode.ERASE)}>
                  <EraserIcon colorName={drawMode === Mode.ERASE ? 'primary.main' : undefined} />
                </IconButton>
                <IconButton size="small" aria-label="取り消し" title="取り消し (Ctrl+Z)" disabled={allStrokes.strokes.length === 0} onClick={undo}>
                  <UndoIcon />
                </IconButton>
                <IconButton size="small" aria-label="やり直し" title="やり直し (Ctrl+Y / Ctrl+Shift+Z)" disabled={undoStrokes.strokes.length === 0} onClick={redo}>
                  <RedoIcon />
                </IconButton>
                {Array.from(new Set([...colorList].reverse())).slice(0, 3).map((rgba, index) => (
                  <button key={`${rgba}-${index}`} type="button" className={styles.quickColor} style={{ backgroundColor: rgba }}
                    aria-label={`色 ${getHex(rgba)}`} title={getHex(rgba)} onClick={() => {
                      const color = getDictRGBA(rgba);
                      if (color) setPickerState(previous => ({ ...previous, color }));
                    }} />
                ))}
              </div>
              <Box sx={{ height: '100%', width: 100, transform: 'translateZ(0px)', flexGrow: 1 }} className={`${styles.dMdNone} events-none`}>
                <SpeedDial
                  ariaLabel="SpeedDial controlled open example"
                  sx={{ position: 'absolute', bottom: 16, left: 16 }}
                  icon={<SpeedDialIcon />}
                  onClose={handleClose}
                  onOpen={(_, reason) => { if (reason === 'toggle') handleOpen(); }}
                  open={open}
                >
                  {actions.map((action, index) => (
                    <SpeedDialAction
                      key={index}
                      icon={action.icon}
                      tooltipTitle={action.name}
                      onClick={() => { action.action(); handleClose(); }}
                      tooltipOpen
                      tooltipPlacement='right'
                    />
                  ))}
                </SpeedDial>
              </Box>
              <JoyStickArea setPan={setPan} zoomRatio={zoomRatio} setZoomRatio={setZoomRatio} drawMode={drawMode} grid={grid} />
            </div>
          </div >
          <Dialog open={pendingDraft !== null} aria-labelledby="art-restore-title">
            <DialogTitle id="art-restore-title">前回の作業を復元しますか？</DialogTitle>
            <DialogContent>「最初から」を選ぶと作業中の自動保存が置き換わります。名前を付けて保存した作品は残ります。</DialogContent>
            <DialogActions><Button onClick={startFresh}>最初から</Button><Button variant="contained" onClick={restoreDraft}>復元</Button></DialogActions>
          </Dialog>
          {libraryAvailable && <ArtLibraryDialog open={libraryOpen} items={library} onClose={() => setLibraryOpen(false)}
            onSave={saveLibrary} onLoad={id => updateLibrary(id, 'load')} onOverwrite={id => updateLibrary(id, 'overwrite')}
            onDelete={id => updateLibrary(id, 'delete')} hasLegacy={hasLegacy} onLoadLegacy={loadLegacyArt} />}
          {!libraryAvailable && libraryOpen && <Dialog open onClose={() => setLibraryOpen(false)}><DialogTitle>作品一覧を読み込めません</DialogTitle><DialogContent>保存データは変更していません。ブラウザの保存設定を確認してください。</DialogContent><DialogActions><Button onClick={() => setLibraryOpen(false)}>閉じる</Button></DialogActions></Dialog>}
          <ResetDialog open={openReset} setOpen={setOpenReset} clickEvent={resetStrokes} ></ResetDialog>
          <BinarizationDialog open={openBinarization} setOpen={setOpenBinarization} canvasRef={canvasRef} grid={grid} pxlSize={pxlSize} allStrokes={allStrokes}></BinarizationDialog>
          <GrayscaleDialog open={openGrayscale} setOpen={setOpenGrayscale} canvasRef={canvasRef} grid={grid} pxlSize={pxlSize} allStrokes={allStrokes} setAllStrokes={setAllStrokes}></GrayscaleDialog>
          <CsvDialog
            open={openCsvDialog}
            onClose={() => setOpenCsvDialog(false)}
            onExport={exportCsv}
            onImport={importCsv}
            onError={(msg) => setMessage({ type: AlertColor.error, message: msg, open: true })}
          />
          <CustomizedSnackbars></CustomizedSnackbars>
          <Box sx={{ mx: 'auto', height: 30 }}>
            <BottomNavigation showLabels onChange={handleValueChange} sx={{ height: 'auto' }}>
              {colorList.map((rgba, index) => (
                <BottomNavigationAction key={index} label={getHex(rgba)} style={{ backgroundColor: rgba, flexBasis: 'auto', width: 'auto', minWidth: 'unset', color: invertColor(getHex(rgba)), height: 30 }} value={rgba} />
              ))}
            </BottomNavigation>
          </Box >
          <div style={{
            backgroundColor: "rgba(" + [pickerState.color.r, pickerState.color.g, pickerState.color.b, pickerState.color.a].join(',') + ")",
            height: '20px'
          }}></div>
        </ThemeProvider>
      </MsgProvider>
    </>
  )
}
