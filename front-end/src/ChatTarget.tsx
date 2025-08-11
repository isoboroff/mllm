/* eslint-disable @typescript-eslint/no-explicit-any */
import { Paper, Skeleton, Typography } from "@mui/material";

import * as React from "react";
import { AppState, AppDispatch, State, Actions } from "./App";
import Markdown from "react-markdown";

export type ChatTargetProps = {
  label: string;
  endpoint: string;
};

function ChatTarget(props: ChatTargetProps) {
  const state = React.useContext<State | null>(AppState);
  const dispatch = React.useContext<any>(AppDispatch);
  const [response, setResponse] = React.useState(null);

  // This is not endpoint specific, all that is
  // handled by the back-end.  Here in the interface
  // we don't need to know those details, it's all
  // the same.
  const send = async (question: string) => {
    setResponse(null);
    fetch(props.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: question }),
    })
      .then((response) => response.json())
      .then((data) => {
        dispatch({
          type: Actions.SET_RESPONSE,
          payload: { source: props.endpoint, response: data },
        });
        setResponse(data);
      })
      .catch((error) => {
        console.error("Error fetching data:", error);
      });
  };

  React.useEffect(() => {
    if (state != null && state.question != null && state.question.length > 0) {
      send(state.question);
    }
  }, [state && state.question]);

  return response ? (
    <>
      <Typography variant="h5"> {props.label} </Typography>
      <Paper
        elevation={2}
        sx={{ p: 1, height: "100%", overflowY: "auto", textAlign: "left" }}
      >
        <Typography component={Markdown}>{response}</Typography>
      </Paper>
    </>
  ) : (
    <>
      <Typography variant="h5"> {props.label} </Typography>
      <Skeleton variant="rounded" height="100%" />{" "}
    </>
  );
}

export { ChatTarget as default };
