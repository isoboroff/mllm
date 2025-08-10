/* eslint-disable @typescript-eslint/no-explicit-any */
import * as React from 'react'
import './App.css'
import { AppBar, Box, Button, createTheme, Grid, Stack, TextField, ThemeProvider, Toolbar } from '@mui/material';
import ChatTarget from './ChatTarget';
import SearchResults from './SearchResults';

export const Actions = Object.freeze({
    SET_QUESTION: 'SET_QUESTION',
    SET_RESPONSE: 'SET_RESPONSE'
})

export type State = {
    question: string;
    box1_response: string;
}

function createInitialState(): State {
    return {
        question: '',
        box1_response: ''
    };
}

function reducer(state: any, action: any): State {
    switch (action.type) {
        case Actions.SET_QUESTION:
            return { ...state, question: action.payload };
        case Actions.SET_RESPONSE:
            return { ...state, box1_response: action.payload };
        default:
            return state;
    }
}

// These contexts are for components down the tree to be able
// to see the state and call the dispatch function
export const AppDispatch = React.createContext<any>(null);
export const AppState = React.createContext<State | null>(null);

function App() {
    const [state, dispatch] = React.useReducer(reducer, null, createInitialState);
    const [Question, setQuestion] = React.useState('');

    const theme = createTheme({
        components: {
            MuiTextField: {
                styleOverrides: {
                    root: {
                        overflowY: 'auto',
                    },
                },
            },
        },
    });

    const sendQuestion = () => {
        dispatch({ type: Actions.SET_QUESTION, payload: Question });
    };

    return (
        <AppDispatch.Provider value={dispatch}>
            <AppState.Provider value={state}>

                <ThemeProvider theme={theme}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
                        <AppBar position="static">
                            <Toolbar>Million LLM Question Development Tool</Toolbar>
                        </AppBar>
                        <Stack sx={{ flex: 1, overflow: 'hidden' }}>
                            <Grid container spacing={1} sx={{ height: '100%' }}>
                                <Grid size={4} sx={{ height: '100%' }}>
                                    <Stack spacing={1} sx={{ height: '100%' }}>
                                        <Box sx={{ p: 1, width: '100%', flex: 1, overflow: 'hidden' }}>
                                            <Stack sx={{ height: '100%', overflow: 'hidden' }}>
                                                <Button variant="outlined" sx={{ width: '100%' }}
                                                    onClick={() => sendQuestion()}
                                                >Send!
                                                </Button>
                                                <TextField
                                                    fullWidth multiline variant='filled'
                                                    placeholder='Type your question here.'
                                                    sx={{
                                                        '& .MuiInputBase-root': { height: '100%', alignItems: 'start' },
                                                        '& .MuiInputBase-inputMultiline': { align: 'top' },
                                                        height: '100%', overflow: 'auto'
                                                    }}
                                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuestion(e.target.value)} />
                                            </Stack>
                                        </Box>
                                        <Box sx={{ p: 1, width: '100%', flex: 1, overflow: 'hidden' }}>
                                            <ChatTarget label='Qwen' endpoint='/qwen' />
                                        </Box>
                                    </Stack>
                                </Grid>
                                <Grid size={4} sx={{ height: '100%' }}>
                                    <Stack spacing={1} sx={{ height: '100%' }}>
                                        <Box sx={{ p: 1, width: '100%', flex: 1, overflow: 'hidden' }}>
                                            <ChatTarget label='Gemini' endpoint='/azure' />
                                        </Box>
                                        <Box sx={{ p: 1, width: '100%', flex: 1, overflow: 'hidden' }}>
                                            <ChatTarget label='gpt4o' endpoint='/azure' />
                                        </Box>
                                    </Stack>
                                </Grid>
                                <Grid size={4}>
                                    <SearchResults />
                                </Grid>
                            </Grid>
                        </Stack>
                    </Box>
                </ThemeProvider>
            </AppState.Provider>
        </AppDispatch.Provider >
    );
}

export default App
