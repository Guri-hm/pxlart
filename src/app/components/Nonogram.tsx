"use client";

import { Dispatch, SetStateAction, useState, useRef, useEffect, useMemo } from 'react';
import NonogramCanvas from '../components/NonogramCanvas';
import GridCanvas from '../components/GridCanvas';
import ColHintsCanvas from '../components/ColHintsCanvas';
import RowHintsCanvas from '../components/RowHintsCanvas';
import BgCanvas from '../components/BgCanvas';
import { Cursors, CursorType } from '../components/Cursors';
import ColorPicker from '../components/ColorPicker';
import EraserIcon from '../components/EraserIcon';
import useResizeObserver from '../components/useResizeObserver';
import { AlertColor, AlertMessageType } from '../components/alertTypes';
import { CustomizedSnackbars } from '../components/CustomizedSnackbars';
import useWindowSize from '../hooks/useWindowSize';
import IconButton from '@mui/material/IconButton';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import ModeIcon from '@mui/icons-material/Mode';
import InfoIcon from '@mui/icons-material/Info';
import RestartAltSharpIcon from '@mui/icons-material/RestartAltSharp';
import Tooltip from '@mui/material/Tooltip';
import Checkbox from '@mui/material/Checkbox';
import Radio from '@mui/material/Radio';
import Card from '@mui/material/Card';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { Mode, ModeType } from '../components/modeTypes'
import { ColorType, AllStrokesType, NonogramAnswerType, StorokesStrageType, NonogramSettings } from '../components/strokeTypes'
import { GridCountType, defaultPxlSize, CanvasWrapper } from '../components/gridTypes'
import { HintType } from '../components/HintTypes'
import ClearIcon from '@mui/icons-material/Clear';
import ResetDialog from '../components/ResetDialog'
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { Timer, calcTimerFromStrokes } from './Timer';
import { readNonogramStatus, saveNonogramStatus, removeNonogramStatus, markNonogramCompleted } from './useNonogramStatus';
import { coordinate } from './GetPositionInfo';
import useStrokes, { blackColor } from '@/app/hooks/useStrokes';
import { ResultType, enmStatus } from "./NonogramResultType"
import ConfirmationDialog from './ConfirmationDialog';
import MsgProvider from '../context/MsgProvider';
import JoyStickArea from './JoyStickArea';
import styles from "./icon.module.css";
import CloseIcon from '@mui/icons-material/Close';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import SpeedDial from '@mui/material/SpeedDial';
import SpeedDialIcon from '@mui/material/SpeedDialIcon';
import SpeedDialAction from '@mui/material/SpeedDialAction';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import BackupIcon from '@mui/icons-material/Backup';
import PrintIcon from '@mui/icons-material/Print';
import QRCode from "./qrcode";

export default function Nonogram({
  params,
  searchParams,
}: {
  params: NonogramAnswerType;
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { clearCanvas, getGridForStrokes, getBinarizedStrokes, drawAllstroke, getCurrentCanvasStrokes } = useStrokes();

  const [colorList, setColorList] = useState<string[]>([]);
  const [rgba, setRGBA] = useState<ColorType>(blackColor);
  const [gridVisible, setGridVisible] = useState<boolean>(true);
  const [infoVisible, setInfoVisible] = useState<boolean>(true);
  const [zoomRatio, setZoomRatio] = useState<number>(1);
  const [canvasPoint, setCanvasPoint] = useState<coordinate>({ offsetX: 0, offsetY: 0 });
  const [col, setCol] = useState<number>(0);
  const [row, setRow] = useState<number>(0);
  const [grid, setGrid] = useState<GridCountType>({ rowsCount: 5, colsCount: 5 });
  const [pxlSize, setPxlSize] = useState<number>(defaultPxlSize);
  const [openReset, setOpenReset] = useState(false)
  const [storageReady, setStorageReady] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [storageReadFailed, setStorageReadFailed] = useState(false);
  const [savedProgress, setSavedProgress] = useState<StorokesStrageType | null>(null);
  const [settings, setSettings] = useState<NonogramSettings>({ timeLimit: true, autoCheck: true });
  const [started, setStarted] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [message, setMessage] = useState<AlertMessageType>({ type: AlertColor.info, message: "", open: false });
  const [wrapperSize, setWrapperSize] = useState<CanvasWrapper>();
  const [colHints, setColHints] = useState<HintType[]>([]);
  const [rowHints, setRowHints] = useState<HintType[]>([]);
  const [drawMode, setMode] = useState<ModeType>(Mode.DRAW);
  const [count, setCount] = useState(() => calcTimerFromStrokes(params.strokes));
  const [allStrokes, setAllStrokesState] = useState<AllStrokesType>({ strokes: [] });
  const [redoStrokes, setRedoStrokes] = useState<AllStrokesType>({ strokes: [] });
  const [historyBase, setHistoryBase] = useState(0);
  const setAllStrokes: Dispatch<SetStateAction<AllStrokesType>> = (value) => {
    setAllStrokesState(value);
    setRedoStrokes({ strokes: [] });
    setHasPlayed(true);
  };
  const currentStrokes = useMemo(() => getCurrentCanvasStrokes(allStrokes), [allStrokes]);
  const [resultDaialog, setResultDaialog] = useState<ResultType>({ open: false, result: enmStatus.MISS });
  const recordedCompletion = useRef(false);
  const [transformOrigin, setTransformOrigin] = useState<CursorType>({ x: 0, y: 0 });
  const [pan, setPan] = useState<CursorType>({ x: 0, y: 0 });
  const [open, setOpen] = useState(false);
  const handleOpen = () => setOpen(true);
  const handleClose = () => setOpen(false);
  type ColorResult = {
    hex: string;
    rgb: {
      a: number;
      r: number;
      g: number;
      b: number;
    };
  };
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
  useEffect(() => {
    setGrid(getGridForStrokes(getBinarizedStrokes(params.strokes, params.threshold)));
    try {
      if (!params.uuid) throw new Error('問題 ID がありません');
      const saved = readNonogramStatus(params.uuid);
      if (saved && saved.strokes.length > 0) {
        setSavedProgress(saved);
        setCount(saved.count);
      }
    } catch (error) {
      console.error('途中経過を読み込めませんでした', error);
      setStorageAvailable(false);
      setStorageReadFailed(true);
      setMessage({ type: AlertColor.error, message: '保存データを読み込めません。自動保存は停止しています。', open: true });
    } finally {
      setStorageReady(true);
    }
  }, []);

  const persistProgress = () => {
    try {
      saveNonogramStatus({ strokes: currentStrokes, uuid: params.uuid, count, settings });
      setStorageAvailable(true);
      return true;
    } catch (error) {
      console.error('途中経過を保存できませんでした', error);
      setStorageAvailable(false);
      setMessage({ type: AlertColor.error, message: '途中経過を保存できません。ブラウザの保存容量や設定を確認してください。', open: true });
      return false;
    }
  };

  useEffect(() => {
    if (!storageReady || !storageAvailable || !started || savedProgress || resultDaialog.open || (settings.timeLimit && count <= 0) ||
      (!hasPlayed && allStrokes.strokes.length === 0)) return;
    persistProgress();
  }, [storageReady, storageAvailable, started, savedProgress, resultDaialog.open, count, allStrokes, hasPlayed, settings]);

  useEffect(() => {
    if (!resultDaialog.open || resultDaialog.result !== enmStatus.SUCCESS || recordedCompletion.current) return;
    recordedCompletion.current = true;
    try {
      if (!params.uuid) throw new Error('問題 ID がありません');
      markNonogramCompleted(params.uuid);
    } catch (error) {
      console.error('クリア状態を保存できませんでした', error);
      setMessage({ type: AlertColor.error, message: 'クリア状態を保存できませんでした。', open: true });
    }
  }, [resultDaialog.open, resultDaialog.result, params.uuid]);

  const loadNonogramStatus = () => {
    if (!savedProgress) return;
    const restored = { strokes: [{ pxl: savedProgress.strokes }] };
    setAllStrokes(restored);
    setHistoryBase(1);
    setHasPlayed(true);
    setCount(savedProgress.count);
    setSettings(savedProgress.settings ?? { timeLimit: true, autoCheck: true });
    clearCanvas(canvasRef);
    drawAllstroke(canvasRef, restored, pxlSize);
    setSavedProgress(null);
    setStarted(true);
    setMessage({ type: AlertColor.success, message: "途中経過を復元しました", open: true });
  };

  const startFresh = () => {
    try {
      if (!params.uuid) throw new Error('問題 ID がありません');
      removeNonogramStatus(params.uuid);
      setSavedProgress(null);
      setCount(calcTimerFromStrokes(params.strokes));
    } catch (error) {
      console.error('途中経過を削除できませんでした', error);
      setMessage({ type: AlertColor.error, message: '保存データを削除できません。復元して続けてください。', open: true });
    }
  };

  const saveCurrentProgress = () => {
    if (!storageReady || !started || savedProgress) return;
    if (storageReadFailed) {
      setMessage({ type: AlertColor.error, message: '保存データを確認できないため保存できません。ページを再読み込みしてください。', open: true });
      return;
    }
    if (persistProgress()) {
      setHasPlayed(true);
      setMessage({ type: AlertColor.success, message: "途中経過を保存しました", open: true });
    }
  };

  const undo = () => {
    if (allStrokes.strokes.length <= historyBase || resultDaialog.open) return;
    const operation = allStrokes.strokes[allStrokes.strokes.length - 1];
    const previous = { strokes: allStrokes.strokes.slice(0, -1) };
    setAllStrokesState(previous);
    setRedoStrokes({ strokes: [...redoStrokes.strokes, operation] });
    clearCanvas(canvasRef);
    drawAllstroke(canvasRef, previous, pxlSize);
  };

  const redo = () => {
    if (redoStrokes.strokes.length === 0 || resultDaialog.open) return;
    const operation = redoStrokes.strokes[redoStrokes.strokes.length - 1];
    const next = { strokes: [...allStrokes.strokes, operation] };
    setAllStrokesState(next);
    setRedoStrokes({ strokes: redoStrokes.strokes.slice(0, -1) });
    clearCanvas(canvasRef);
    drawAllstroke(canvasRef, next, pxlSize);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || document.querySelector('[role="dialog"]')) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((key === 'y' && !event.shiftKey) || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [allStrokes, redoStrokes, historyBase, pxlSize, resultDaialog.open]);

  const handleModeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMode(event.target.value);
  };
  const addNewColor = (rgba: string) => {
    if (colorList.length > 5) {
      colorList.shift();
    }
    setColorList([...colorList, rgba])
  }

  const changeTextColor = (color: ColorResult) => {
    setRGBA(color.rgb);
  }

  const handleClickOpen = () => {
    setOpenReset(true);
  };

  const resetStrokes = () => {
    clearCanvas(canvasRef);
    setAllStrokes({ strokes: [] });
    setHistoryBase(0);
    setHasPlayed(true);
    setZoomRatio(1);
    setPan({ x: 0, y: 0 });
    setCount(calcTimerFromStrokes(params.strokes))

  }

  const print = () => {
    window.print();

  }

  const theme = createTheme({
    typography: {
      htmlFontSize: 10
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: (themeParam) => ({
          html: { fontSize: "62.5%" },
        }),
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            "@media print": {
              display: 'none',
            },
          },
        },
      },
    }
  });

  const divElm = useRef<HTMLDivElement>(null)
  const handleResize = (entries: any) => {
    //この関数内の処理は初期レンダリング時の内容が継続するため、関数外で変化した値が反映されない
    const width = divElm.current!.clientWidth;
    const height = divElm.current!.clientHeight;
    setWrapperSize({ width: width, height: height });
  }
  useResizeObserver([divElm], handleResize);
  const [showSubMenu, setShowSubMenu] = useState(false);
  type pickerState = {
    displayColorPicker: boolean;
    color: {
      [value: string]: number
    };
  };
  const [pickerState, setPickerState] = useState<pickerState>({
    displayColorPicker: false,
    color: rgba,
  })
  const [winWidth, winHeight] = useWindowSize();

  const actions = [
    {
      icon: <ClearIcon />, name: '×マーク', action: () => {
        setMode(Mode.MARK);
      }
    },
    {
      icon: <ModeIcon />, name: 'ペン', action: () => {
        setMode(Mode.DRAW);
      }
    },
    {
      icon: <EraserIcon />, name: '消しゴム', action: () => {
        setMode(Mode.ERASE);
      }
    },
    {
      icon: <MoreHorizIcon />, name: 'すべて表示', action: () => {
        setShowSubMenu((prev) => !prev);
      }
    },
  ];
  const uri = typeof window !== 'undefined' ? new URL(window.location.href) : undefined;

  // const uri = new URL(window.location.href);

  return (
    <>
      <MsgProvider msg={message} setMsg={setMessage}>
        <ThemeProvider theme={theme}>
          <Timer visible={infoVisible && settings.timeLimit} setVisible={setInfoVisible} setResultDaialog={setResultDaialog} seconds={count} setSeconds={setCount}
            running={started && settings.timeLimit && storageReady && !savedProgress && !openReset && !resultDaialog.open} />
          {!storageAvailable && <Alert severity="error" className="no-print">自動保存が停止しています。ブラウザの保存設定を確認してください。</Alert>}
          <h3 className='text-center m-10'>{params.title}</h3>
          <div className='d-none'>
            {uri && (
              <QRCode url={`${uri.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/nonogram/${params.uuid}`}></QRCode>
            )}
          </div>
          <div className='d-flex f-grow-1'>
            <div className={`no-print slide-menu-wrapper ${showSubMenu ? "show" : ""}`}>
              <div className="slide-menu">
                <Card className="toolBox grid" style={{ height: winHeight - 200 }}>
                  <ColorPicker color={rgba}
                    onChange={changeTextColor} addNewColor={addNewColor} state={pickerState} setState={setPickerState} />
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
                  <Tooltip arrow title="×マーク" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="mark" control={<Radio
                        checked={drawMode === Mode.MARK}
                        onChange={handleModeChange}
                        value={Mode.MARK}
                        name="radio-buttons"
                        inputProps={{ 'aria-label': Mode.MARK }}
                        icon={<ClearIcon />}
                        checkedIcon={<ClearIcon color="primary" />}
                        className={styles.iconStyle}
                      />} label={<Typography className={styles.dMdNone}>×マーク</Typography>} />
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
                  <Tooltip arrow title="リセット" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="reset" control={<IconButton aria-label="reset" onClick={() => handleClickOpen()} className={styles.iconStyle}>
                        <RestartAltSharpIcon color="error" />
                      </IconButton>} label={<Typography className={styles.dMdNone}>リセット</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="一時保存" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="save" control={<IconButton aria-label="save" onClick={saveCurrentProgress} className={styles.iconStyle}>
                        <BackupIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>一時保存</Typography>} />
                    </div>
                  </Tooltip>
                  <Tooltip arrow title="印刷" disableInteractive>
                    <div className={styles.dMd50}>
                      <FormControlLabel className='mx-auto' value="print" control={<IconButton aria-label="print" onClick={() => print()} className={styles.iconStyle}>
                        <PrintIcon />
                      </IconButton>} label={<Typography className={styles.dMdNone}>印刷</Typography>} />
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
            <div className="pxl-container f-grow-1 p-10-print" ref={divElm} >
              <div className="board-layer" style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}>
                <ColHintsCanvas grid={grid} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} colHints={colHints} transformOrigin={transformOrigin}></ColHintsCanvas>
                <RowHintsCanvas grid={grid} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} rowHints={rowHints} transformOrigin={transformOrigin}></RowHintsCanvas>
                <BgCanvas grid={grid} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} bgColor="white" transformOrigin={transformOrigin} />
                {/* <AnswerPxlCanvas grid={grid} visible={gridVisible} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} /> */}
                <NonogramCanvas canvasRef={canvasRef} grid={grid} drawMode={drawMode} pxlSize={pxlSize} rgba={rgba} setCol={setCol} setRow={setRow} setCanvasPoint={setCanvasPoint} setAllStrokes={setAllStrokes} allStrokes={allStrokes} canvasPoint={canvasPoint} zoomRatio={zoomRatio} setZoomRatio={setZoomRatio} setPxlSize={setPxlSize} wrapperSize={wrapperSize} count={count} active={started} autoCheck={settings.autoCheck} timeLimit={settings.timeLimit} nonogramStrokes={params} setColHints={setColHints} setCount={setCount} setRowHints={setRowHints} setResultDaialog={setResultDaialog} setTransformOrigin={setTransformOrigin} transformOrigin={transformOrigin} setPickerState={setPickerState} />
                <GridCanvas grid={grid} visible={gridVisible} zoomRatio={zoomRatio} canvasPoint={canvasPoint} pxlSize={pxlSize} transformOrigin={transformOrigin} />
              </div>
              <div className={`${styles.quickTools} no-print`} role="group" aria-label="よく使う操作">
                <IconButton aria-label="色を変更" title="色を変更" onClick={() => setPickerState(previous => ({ ...previous, displayColorPicker: !previous.displayColorPicker }))}>
                  <ColorLensIcon style={{ color: `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})` }} />
                </IconButton>
                <IconButton aria-label="ペンに切り替え" title="ペン" aria-pressed={drawMode === Mode.DRAW}
                  color={drawMode === Mode.DRAW ? 'primary' : 'default'} onClick={() => setMode(Mode.DRAW)}><ModeIcon /></IconButton>
                <IconButton aria-label="×マークに切り替え" title="×マーク" aria-pressed={drawMode === Mode.MARK}
                  color={drawMode === Mode.MARK ? 'primary' : 'default'} onClick={() => setMode(Mode.MARK)}><ClearIcon /></IconButton>
                <IconButton aria-label="消しゴムに切り替え" title="消しゴム" aria-pressed={drawMode === Mode.ERASE}
                  color={drawMode === Mode.ERASE ? 'primary' : 'default'} onClick={() => setMode(Mode.ERASE)}><EraserIcon colorName={drawMode === Mode.ERASE ? 'primary.main' : undefined} /></IconButton>
                <IconButton aria-label="取り消し" title="取り消し" disabled={allStrokes.strokes.length <= historyBase || resultDaialog.open} onClick={undo}><UndoIcon /></IconButton>
                <IconButton aria-label="やり直し" title="やり直し" disabled={redoStrokes.strokes.length === 0 || resultDaialog.open} onClick={redo}><RedoIcon /></IconButton>
              </div>
              <Box sx={{ height: '100%', width: 100, transform: 'translateZ(0px)', flexGrow: 1 }} className={`${styles.dMdNone} events-none no-print`}>
                <SpeedDial
                  ariaLabel="メニュー"
                  sx={{ position: 'absolute', bottom: 16, left: 16 }}
                  icon={<SpeedDialIcon />}
                  onClose={handleClose}
                  onOpen={handleOpen}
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
              <JoyStickArea setPan={setPan} zoomRatio={zoomRatio} setZoomRatio={setZoomRatio} drawMode={drawMode} grid={grid} isNonogram />
            </div>
          </div >
          <div className='d-none print text-center'>
            <div>下のQRコードを読み取って解答してください</div>
            {uri && (
              <QRCode url={`${uri.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/nonogram/${params.uuid}`}></QRCode>
            )}
          </div>
          <Dialog open={savedProgress !== null} aria-labelledby="nonogram-restore-title">
            <DialogTitle id="nonogram-restore-title">前回の途中経過を復元しますか？</DialogTitle>
            <DialogContent>「最初から」を選ぶと、この問題の保存データを削除します。</DialogContent>
            <DialogActions>
              <Button onClick={startFresh}>最初から</Button>
              <Button onClick={loadNonogramStatus} variant="contained" autoFocus>復元</Button>
            </DialogActions>
          </Dialog>
          <Dialog open={storageReady && savedProgress === null && !started} aria-labelledby="nonogram-settings-title">
            <DialogTitle id="nonogram-settings-title">遊び方を選択</DialogTitle>
            <DialogContent>
              <FormControlLabel control={<Checkbox checked={settings.timeLimit} onChange={event => setSettings(previous => ({ ...previous, timeLimit: event.target.checked }))} />} label="制限時間あり" />
              <FormControlLabel control={<Checkbox checked={settings.autoCheck} onChange={event => setSettings(previous => ({ ...previous, autoCheck: event.target.checked }))} />} label="ミスを自動判定" />
              <Typography>自動判定をオフにすると、間違いを自分で修正できます。元の絵と一致すると正解です。</Typography>
            </DialogContent>
            <DialogActions><Button variant="contained" onClick={() => setStarted(true)}>開始</Button></DialogActions>
          </Dialog>
          <ResetDialog open={openReset} setOpen={setOpenReset} clickEvent={resetStrokes} ></ResetDialog>
          <CustomizedSnackbars></CustomizedSnackbars>
          {resultDaialog?.open && <><ConfirmationDialog openDialog={resultDaialog} setOpenDialog={setResultDaialog} nonogramStrokes={params} canvasRef={canvasRef}></ConfirmationDialog></>}
        </ThemeProvider >
      </MsgProvider >

    </>
  )
}
