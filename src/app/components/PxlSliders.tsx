'use strict'

import Typography from '@mui/material/Typography';
import Slider from '@mui/material/Slider';
import React from 'react'
import IconButton from '@mui/material/IconButton';
import ResizeGridIcon from './ResizeGridIcon';
import { GridCountType, MAX_EDIT_GRID_SIZE } from './gridTypes';
import { useState } from 'react';
import styles from "./slider.module.css";
import FormControlLabel from '@mui/material/FormControlLabel';
import Tooltip from '@mui/material/Tooltip';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';

const marks = [
    {
        value: 1,
        label: '×1',
    },
    {
        value: MAX_EDIT_GRID_SIZE,
        label: `×${MAX_EDIT_GRID_SIZE}`,
    },
];

type Props = {
    grid: GridCountType,
    setGrid: any,
    className: string,
    onScale: (maxSize: number) => void,
};

type MyState = {
    displaySliders: boolean;
};

export default function Sliders(params: Props) {

    const [states, setStates] = useState<MyState>({
        displaySliders: false,
    })
    const [scaleOpen, setScaleOpen] = useState(false);
    const [scaleSize, setScaleSize] = useState(30);

    const handleChangeWidth = (event: Event, newValue: number | number[]) => {
        newValue = Array.isArray(newValue) ? newValue[0] : newValue;
        const grid: GridCountType = { rowsCount: params.grid.rowsCount, colsCount: newValue };
        params.setGrid(grid)
    };

    const handleChangeHeight = (event: Event, newValue: number | number[]) => {
        newValue = Array.isArray(newValue) ? newValue[0] : newValue;
        const grid: GridCountType = { rowsCount: newValue, colsCount: params.grid.colsCount };
        params.setGrid(grid)
    };

    const handleClick = () => {
        setStates({ ...states, displaySliders: !states.displaySliders })
    };

    const handleClose = () => {
        setStates({ ...states, displaySliders: false })
    };

    return (
        <>
            <Tooltip arrow title="サイズ変更" disableInteractive>
                <div className={styles.dMd50}>
                    <FormControlLabel className='mx-auto' value="resize" control={<IconButton aria-label="サイズ変更" onClick={handleClick} className={params.className}>
                        <ResizeGridIcon />
                    </IconButton>} label={<Typography className={styles.dMdNone}>サイズ変更</Typography>} />
                </div>
            </Tooltip>
            {states.displaySliders ? <div className={styles.popover}>
                <div className={styles.cover} onClick={handleClose} />
                <div className={styles.panel} >
                    <Typography id="width-slider-label" gutterBottom>
                        横
                        <span id="width-value">{params.grid.colsCount}</span>
                    </Typography>
                    <Slider aria-labelledby="width-slider-label" value={params.grid.colsCount} step={1} marks={marks} min={1} max={MAX_EDIT_GRID_SIZE} valueLabelDisplay="auto" onChange={handleChangeWidth} />
                    <Typography id="height-slider-label" gutterBottom>
                        縦
                        <span id="height-value">{params.grid.rowsCount}</span>
                    </Typography>
                    <Slider aria-labelledby="height-slider-label" value={params.grid.rowsCount} step={1} marks={marks} min={1} max={MAX_EDIT_GRID_SIZE} valueLabelDisplay="auto" onChange={handleChangeHeight} />
                    <Button onClick={() => {
                        setScaleSize(Math.max(params.grid.colsCount, params.grid.rowsCount));
                        setStates({ displaySliders: false });
                        setScaleOpen(true);
                    }}>絵を拡大・縮小</Button>
                </div>
            </div> : null}
            <Dialog open={scaleOpen} onClose={() => setScaleOpen(false)} aria-labelledby="scale-grid-title">
                <DialogTitle id="scale-grid-title">絵のマス数を変更</DialogTitle>
                <DialogContent>
                    <Typography id="scale-grid-label">長い辺：{scaleSize}マス（縦横比を維持）</Typography>
                    <Slider aria-labelledby="scale-grid-label" value={scaleSize} min={1} max={MAX_EDIT_GRID_SIZE}
                        valueLabelDisplay="auto" onChange={(_, value) => setScaleSize(Array.isArray(value) ? value[0] : value)} />
                    <Typography variant="body2">縮小すると細部が失われます。取り消しで元に戻せます。</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setScaleOpen(false)}>キャンセル</Button>
                    <Button variant="contained" onClick={() => { params.onScale(scaleSize); setScaleOpen(false); }}>変更する</Button>
                </DialogActions>
            </Dialog>
        </ >
    )
}
