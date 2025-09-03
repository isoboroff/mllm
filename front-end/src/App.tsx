/* eslint-disable @typescript-eslint/no-explicit-any */
import * as React from "react";
import "./App.css";
import {
  AppBar,
  Box,
  Button,
  createTheme,
  Grid,
  Stack,
  TextField,
  ThemeProvider,
  Toolbar,
} from "@mui/material";
import ChatTarget from "./ChatTarget";

export const Actions = Object.freeze({
  SET_QUESTION: "SET_QUESTION",
  SET_RESPONSE: "SET_RESPONSE",
  SET_SAVED: "SET_SAVED",
});

export type State = {
  question: string;
  responses: string[];
  saved: boolean;
};

function createInitialState(): State {
  return {
    question: "",
    responses: [],
    saved: false,
  };
}

function reducer(state: any, action: any): State {
  switch (action.type) {
    case Actions.SET_QUESTION:
      return {
        ...state,
        question: action.payload,
        responses: [],
        saved: false,
      };
    case Actions.SET_RESPONSE:
      return {
        ...state,
        responses: [...state.responses, action.payload],
        saved: false,
      };
    case Actions.SET_SAVED:
      return { ...state, saved: action.payload };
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
  const [Question, setQuestion] = React.useState("");

  const theme = createTheme({
    components: {
      MuiTextField: {
        styleOverrides: {
          root: {
            overflowY: "auto",
          },
        },
      },
    },
  });

  const sendQuestion = () => {
    dispatch({ type: Actions.SET_QUESTION, payload: Question });
  };

  const save_question = () => {
    fetch("save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: state.question,
        responses: state.responses,
      }),
    })
      .then((response) => {
        if (!response.ok)
          throw new Error(`Response status: ${response.status}`);
        dispatch({ type: Actions.SET_SAVED, payload: true });
      })
      .catch((error) => {
        console.error("Error fetching data:", error);
      });
  };

  const get_random_question = () => {
    fetch("random_question")
      .then((response) => response.text())
      .then((text) => {
        setQuestion(text);
      });
  };

  return (
    <AppDispatch.Provider value={dispatch}>
      <AppState.Provider value={state}>
        <ThemeProvider theme={theme}>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              height: "100vh",
              overflow: "hidden",
            }}
          >
            <AppBar position="static">
              <Toolbar>Million LLM Question Development Tool</Toolbar>
            </AppBar>
            <Stack sx={{ flex: 1, overflow: "hidden" }}>
              <Grid container spacing={1} sx={{ height: "100%" }}>
                <Grid size={6} sx={{ height: "100%" }}>
                  <Stack spacing={1} sx={{ height: "100%" }}>
                    <Box
                      sx={{ p: 1, width: "100%", flex: 1, overflow: "hidden" }}
                    >
                      <Stack sx={{ height: "100%", overflow: "hidden" }}>
                        <Stack direction="row">
                          <Button
                            variant="outlined"
                            sx={{ width: "34%" }}
                            onClick={() => sendQuestion()}
                          >
                            Send!
                          </Button>
                          <Button
                            variant="outlined"
                            sx={{ width: "33%" }}
                            disabled={
                              state.saved ||
                              state.question.length === 0 ||
                              state.responses.length !== 3
                            }
                            onClick={() => save_question()}
                          >
                            Save
                          </Button>
                          <Button
                            variant="outlined"
                            sx={{ width: "33%" }}
                            onClick={() => get_random_question()}
                          >
                            Random
                          </Button>
                        </Stack>
                        <TextField
                          fullWidth
                          multiline
                          variant="filled"
                          placeholder="Type your question here."
                          value={Question}
                          sx={{
                            "& .MuiInputBase-root": {
                              height: "100%",
                              alignItems: "start",
                            },
                            "& .MuiInputBase-inputMultiline": { align: "top" },
                            height: "100%",
                            overflow: "auto",
                          }}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setQuestion(e.target.value)
                          }
                        />
                      </Stack>
                    </Box>
                    <Box
                      sx={{ p: 1, width: "100%", flex: 1, overflow: "hidden" }}
                    >
                      <ChatTarget label="GPT5-nano" endpoint="gpt5nano" />
                    </Box>
                  </Stack>
                </Grid>
                <Grid size={6} sx={{ height: "100%" }}>
                  <Stack spacing={1} sx={{ height: "100%" }}>
                    <Box
                      sx={{ p: 1, width: "100%", flex: 1, overflow: "hidden" }}
                    >
                      <ChatTarget label="Phi4" endpoint="phi4" />
                    </Box>
                    <Box
                      sx={{ p: 1, width: "100%", flex: 1, overflow: "hidden" }}
                    >
                      <ChatTarget label="gpt4o" endpoint="gpt4o" />
                    </Box>
                  </Stack>
                </Grid>
              </Grid>
            </Stack>
          </Box>
        </ThemeProvider>
      </AppState.Provider>
    </AppDispatch.Provider>
  );
}

export default App;
